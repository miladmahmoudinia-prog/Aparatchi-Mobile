import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
const app = fs.readFileSync('App.tsx','utf8');
const service = fs.readFileSync('src/contentService.ts','utf8');
test('catalog transport retains the complete canonical catalog separately from the visible subset', () => {
  assert.match(app,/rawContentRef\.current = nextContent/);
  assert.match(app,/refreshRestoredCatalog\(rawContentRef\.current\)/);
  assert.doesNotMatch(app,/refreshRestoredCatalog\(contentRef\.current\)/);
  assert.match(app,/contentRevisionRef = useRef\(loadedContentRevision\(rawContentRef\.current\)\)/);
  assert.match(service,/base\.clientRevision === manifest\.clientRevision/);
  assert.match(service,/base\.items\.length === manifest\.clientItemCount/);
});
test('heavy mirror parse awaits the foreground quiet gate; initial loading and worker can proceed', () => {
  assert.match(app,/prepareLiveContent\(onlinePromise, waitForForegroundCatalogIdle\)/);
  assert.match(app,/await waitForForegroundCatalogIdle\(\);\s+startupFallbackContentRef\.current = liveContent/);
  assert.match(service,/const rawText = await response\.text\(\);\s+await waitUntilIdle\(\);[\s\S]{0,400}JSON\.parse\(rawText\)/);
  assert.match(service,/const rawBootstrapText = await response\.text\(\);\s+await waitUntilIdle\(\);\s+if \(settled\) return;\s+const rawBootstrap = JSON\.parse/);
});
test('quiet wait does not allow publication while repeated gestures are active', async () => {
  let now=1000, pending=[];
  const script=stripTypeScriptTypes(fs.readFileSync('src/catalogInteraction.ts','utf8').replace(/export /g,''));
  const api=vm.runInNewContext(script+';({markCatalogInteraction,waitForCatalogIdle})',{Date:{now:()=>now},setTimeout:cb=>{pending.push(cb);}});
  let completed=false;
  api.markCatalogInteraction();
  const task=api.waitForCatalogIdle().then(()=>{completed=true;});
  for(let i=0;i<5;i++){now+=120;api.markCatalogInteraction();pending.shift()();await Promise.resolve();assert.equal(completed,false);}
  now+=600;pending.shift()();await task;assert.equal(completed,true);
});
