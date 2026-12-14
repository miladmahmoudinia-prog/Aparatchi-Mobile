import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
test('background catalog sync is not gated by episode notification permission', async () => {
  const source = await fs.readFile('src/notificationManager.ts', 'utf8');
  assert.match(source, /minimumInterval: 30/);
  const init = source.slice(source.indexOf('export async function initializeEpisodeAlertSystem'), source.indexOf('if (!TaskManager.isTaskDefined'));
  assert.match(init, /await registerBackgroundCheck\(\)/);
  assert.doesNotMatch(init, /notificationPermissionGranted\(/);
  assert.doesNotMatch(source, /unregisterBackgroundCheck/);
  assert.match(source, /loadLiveContent\(cached \|\| base\)\) \|\| \(await loadBootstrapContent\(\)\)/);
});
test('background refresh waits for disk cache writes', async () => {
  const source = await fs.readFile('src/contentService.ts', 'utf8');
  assert.match(source, /await writeCachedLiveDelta\(rawText, live\)/);
  assert.match(source, /await writeCachedBootstrapPayload\(rawBootstrapText, parsed\)/);
});
