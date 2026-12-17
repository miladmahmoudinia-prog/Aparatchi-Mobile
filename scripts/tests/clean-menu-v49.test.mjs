import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app = fs.readFileSync('App.tsx', 'utf8');
test('the side menu displays the real version without temporary device diagnostics', () => {
  const menu = app.slice(app.indexOf('function SideMenuModal('), app.indexOf('function AppContent('));
  assert.ok(menu.includes('نسخه {APP_DISPLAY_VERSION}'));
  assert.ok(menu.includes('entries.map'));
  for (const label of ['آمار این دستگاه', 'زمان کاتالوگ', 'همگام‌سازی پس‌زمینه', 'readCatalogBackgroundStatus']) {
    assert.ok(!menu.includes(label), label);
  }
  assert.ok(!app.includes("openRoot === 'stats'"));
  const appJson = JSON.parse(fs.readFileSync('app.json','utf8'));
  const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
  assert.equal(appJson.expo.version, pkg.version);
  assert.ok(app.includes("const APP_DISPLAY_VERSION = '" + pkg.version + "';"));
});
