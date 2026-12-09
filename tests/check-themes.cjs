const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const [specShell, screenshotDir] = process.argv.slice(2);
if (!specShell || !screenshotDir) throw new Error('Usage: node tests/check-themes.cjs SPECSHELL_CHECKOUT SCREENSHOT_DIR');
const { _electron } = require(path.join(path.resolve(specShell), 'node_modules/playwright'));
const project = path.resolve(__dirname, '..');
const binary = path.join(path.resolve(specShell), 'node_modules/electron/dist/electron');

async function run() {
  const fixture = await fs.readFile(path.join(__dirname, 'preview.html'));
  const sharedCss = await fs.readFile(path.join(project, 'themes/shared.css'), 'utf8');
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fixture);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  await fs.mkdir(screenshotDir, { recursive: true });
  try {
    for (const theme of ['frutiger-aero', 'vista-aero', 'original']) {
      const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'aero-shell-test-'));
      const config = path.join(profile, 'config');
      const styles = path.join(config, 'specshell/styles');
      await fs.mkdir(styles, { recursive: true });
      if (theme !== 'original') {
        const palette = await fs.readFile(path.join(project, 'themes', theme + '.css'), 'utf8');
        const cssWithoutEmbeddedWallpaper = (palette + sharedCss).replace(
          /url\("data:image\/webp;base64,[A-Za-z0-9+/]+=*"\)/g, '',
        );
        assert.doesNotMatch(cssWithoutEmbeddedWallpaper, /@import\b|\burl\s*\(/i);
        await fs.writeFile(path.join(styles, 'custom.css'), palette + '\n' + sharedCss);
      }
      let shell;
      try {
        shell = await _electron.launch({
          executablePath: binary,
          args: [path.resolve(specShell)],
          env: {
            ...process.env,
            NODE_ENV: 'test',
            SPECSHELL_E2E_URL: 'http://127.0.0.1:' + server.address().port,
            XDG_CONFIG_HOME: config,
            XDG_DATA_HOME: path.join(profile, 'data'),
            XDG_CACHE_HOME: path.join(profile, 'cache'),
          },
        });
        const page = await shell.firstWindow();
        await page.getByRole('heading', { name: 'A weekend by the water' }).waitFor();
        const readRadius = () => page.locator('[data-user-message-bubble]').evaluate(el => getComputedStyle(el).borderRadius);
        const expected = { 'frutiger-aero': '12px', 'vista-aero': '4px', original: '0px' }[theme];
        await page.waitForFunction(value => getComputedStyle(document.querySelector('[data-user-message-bubble]')).borderRadius === value, expected);
        assert.equal(await readRadius(), expected);
        await page.screenshot({ path: path.join(screenshotDir, theme + '.png') });
        const editor = page.getByRole('textbox', { name: 'Message' });
        await editor.fill('A sample draft');
        assert.equal(await editor.inputValue(), 'A sample draft');
        if (theme === 'frutiger-aero') {
          const selectedLink = page.getByRole('link', { name: 'A weekend by the water' });
          const selected = page.locator('.history-row').filter({ has: selectedLink });
          const hoverLink = page.getByRole('link', { name: 'Notes for the studio' });
          const hover = page.locator('.history-row').filter({ has: hoverLink });
          const selectedBackground = await selected.evaluate(el => getComputedStyle(el).backgroundImage);
          assert.match(selectedBackground, /201, 236, 158/);
          assert.equal(await selectedLink.evaluate(el => getComputedStyle(el).backgroundImage), 'none');
          await hoverLink.hover();
          assert.match(await hover.evaluate(el => getComputedStyle(el).backgroundImage), /184, 233, 244/);
          assert.equal(await hoverLink.evaluate(el => getComputedStyle(el).backgroundImage), 'none');
          assert.equal(await hover.locator('.history-title').evaluate(el => getComputedStyle(el).backgroundImage), 'none');
          await hover.getByRole('button', { name: 'Chat actions' }).hover();
          await page.waitForFunction(() => [...document.querySelectorAll(".history-row")].some(row => row.matches(":hover") && getComputedStyle(row).backgroundImage !== "none"));
          assert.match(await hover.evaluate(el => getComputedStyle(el).backgroundImage), /184, 233, 244/);
          assert.equal(await hover.getByRole('button').evaluate(el => getComputedStyle(el).backgroundImage), 'none');
          await selectedLink.hover();
          assert.equal(await selected.evaluate(el => getComputedStyle(el).backgroundImage), selectedBackground);
          await hover.evaluate(el => el.dataset.appActionSidebarThreadSelected = 'true');
          assert.match(await hover.evaluate(el => getComputedStyle(el).backgroundImage), /201, 236, 158/);
          await hover.evaluate(el => delete el.dataset.appActionSidebarThreadSelected);
          await page.mouse.move(400, 90);
          await editor.clear();
          await editor.blur();
          const main = page.locator('main');
          const readBackground = () => main.evaluate(el => getComputedStyle(el).backgroundImage);
          assert.doesNotMatch(await readBackground(), /data:image/);
          const article = page.locator('article');
          const conversation = await article.innerHTML();
          await article.evaluate(article => {
            const thread = article.parentElement;
            article.replaceChildren(Object.assign(document.createElement('h1'), { textContent: 'What’s on your mind?' }));
            article.style.textAlign = 'center';
            thread.style.display = 'grid';
            thread.style.placeItems = 'center';
          });
          const wallpaper = await readBackground();
          assert.match(wallpaper, /data:image\/webp;base64,/);
          assert.equal(await page.evaluate(async background => {
            const img = new Image();
            img.src = background.match(/url\("([^"]+)"\)/)[1];
            await img.decode();
            return img.naturalWidth > 0;
          }, wallpaper), true);
          await page.screenshot({ path: path.join(screenshotDir, 'frutiger-aero-new-chat.png') });
          await article.evaluate((el, html) => { el.innerHTML = html; }, conversation);
        }
        if (theme !== 'original') {
          await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
          assert.equal(await readRadius(), '0px');
        }
        await page.setViewportSize({ width: 600, height: 700 });
        assert.equal(await page.locator('#app-shell-sidebar').isVisible(), false);
        assert.equal(await editor.isVisible(), true);
        console.log(theme + ': startup CSS, responsive composer, and text entry passed');
      } finally {
        if (shell) await shell.close();
        await fs.rm(profile, { recursive: true, force: true });
      }
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
