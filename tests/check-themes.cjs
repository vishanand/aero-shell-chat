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
        assert.doesNotMatch(palette + sharedCss, /@import\b|\burl\s*\(/i);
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
