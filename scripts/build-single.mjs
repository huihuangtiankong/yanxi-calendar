import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const appDir = path.join(root, 'app');
const releaseDir = path.join(root, 'release');
fs.mkdirSync(releaseDir, { recursive: true });

let html = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(appDir, 'styles.css'), 'utf8');
const js = fs.readFileSync(path.join(appDir, 'app.js'), 'utf8');
const favicon = fs.readFileSync(path.join(appDir, 'icons', 'favicon.svg'), 'utf8');
const touchIcon = fs.readFileSync(path.join(appDir, 'icons', 'icon-192.png')).toString('base64');
if (js.includes('</script')) throw new Error('app.js contains a closing script tag and cannot be inlined safely');

html = html
  .replace(/\s*<link rel="manifest"[^>]*>\s*/g, '\n')
  .replace(/\s*<link rel="icon"[^>]*>\s*/g, '\n')
  .replace(/\s*<link rel="apple-touch-icon"[^>]*>\s*/g, '\n')
  .replace(
    '<link rel="stylesheet" href="styles.css">',
    `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(favicon)}">\n  <link rel="apple-touch-icon" href="data:image/png;base64,${touchIcon}">\n  <style>\n${css}\n  </style>`
  )
  .replace(/\s*<script src="app\.js"><\/script>\s*/, () => `\n  <script>window.__YANXI_SINGLE_FILE__ = true;</script>\n  <script>\n${js}\n  </script>\n`);

const outFile = path.join(releaseDir, '研习日历-单文件版.html');
fs.writeFileSync(outFile, html, 'utf8');
const extraCopy = path.join(releaseDir, 'yanxi-calendar-single.html');
fs.writeFileSync(extraCopy, html, 'utf8');
console.log(`single-file build written: ${outFile} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
