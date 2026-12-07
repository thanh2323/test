// node scripts/validate.mjs scene.json [--words words.json] [--no-lint]
import fs from 'fs';
import { loadScene, prepareMedia, checkScene, launchBrowser, openEngine, lintScene, printReport } from './lib/scene.mjs';

const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
if (!a[0]) { console.log('Cách dùng: node scripts/validate.mjs scene.json [--words words.json] [--no-lint]'); process.exit(2); }
const scenePath = a[0], scene = loadScene(scenePath);
const words = opt('--words') ? JSON.parse(fs.readFileSync(opt('--words'), 'utf8')) : null;
const report = checkScene(scene, scenePath, words);
let lint = [];
if (!report.errors.length && !a.includes('--no-lint')) {
  const browser = await launchBrowser();
  try { const page = await openEngine(browser, prepareMedia(scene, scenePath)); lint = await lintScene(page, scene); }
  finally { await browser.close(); }
}
console.log(`Kiểm tra ${scenePath}: ${report.errors.length} lỗi, ${report.warnings.length} chú ý, ${lint.length} vấn đề hình ảnh`);
printReport(report, lint);
process.exit(report.errors.length ? 1 : 0);
