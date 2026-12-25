import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync('App.tsx','utf8'),service=fs.readFileSync('src/contentService.ts','utf8'),config=fs.readFileSync('src/config.ts','utf8');
test('summary paints immediately and matching lazy preview starts after the first frame',()=>{
  const show=app.slice(app.indexOf('const showDetail ='),app.indexOf('const openRootDetail ='));
  assert.ok(show.includes('setSelectedItem(nextItem)'));
  assert.doesNotMatch(show,/getCatalogItemPreview|loadCatalogItemDetail/);
  const hydration=app.slice(app.indexOf('const summary = selectedItem;'),app.indexOf('}, [selectedItem?.detailLoaded'));
  assert.ok(hydration.indexOf('requestAnimationFrame')<hydration.indexOf('getCatalogItemPreview(summary)'));
  assert.ok(hydration.includes('if (cancelled) return;'));
  assert.ok(hydration.includes('loadCatalogItemDetail(activeSummary)'));
  assert.ok(service.includes('preview.detailPath !== summary.detailPath'));
});
test('direct small TMDB portrait wins before proxy; prefetch only the primary per person',()=>{
  const p=app.slice(app.indexOf('const personImageCandidates ='),app.indexOf('const catalogArtworkCandidates ='));
  assert.ok(p.indexOf("'/t/p/w185/'")<p.indexOf('https://wsrv.nl/'));
  assert.ok(app.includes('.map((person) => personImageCandidates(person.image)[0])'));
});
test('public publication endpoint can certify a catalog while the private origin is unavailable',()=>{
  assert.ok(config.includes('EXPO_PUBLIC_CATALOG_BASE_URL'));
  assert.ok(service.includes('candidate === manifestUrl || /raw'));
  assert.ok(config.includes('https://miladmahmoudinia-prog.github.io/Aparatchi-Content/'));
});
test('detail owns bottom navigation and opaque fullscreen modal while root navigation is hidden',()=>{
  assert.match(app,/hardwareAccelerated transparent=\{false\} statusBarTranslucent navigationBarTranslucent/);
  assert.match(app,/pointerEvents=\{selectedItem \|\| imdbRoute \? 'none' : 'auto'\}/);
  assert.match(app,/\(selectedItem \|\| imdbRoute\) && \{ opacity: 0 \}/);
});
test('background refresh does not start during a gesture; IMDb avoids delayed double offset restoration',()=>{
  assert.match(app,/contentLoadInFlightRef\.current \|\| isCatalogInteractionActive\(\) \|\| Date\.now\(\)/);
  assert.match(app,/remoteAccepted \? 45_000 : retryDelayRef\.current/);
  assert.match(app,/contentOffset=\{initialImdbOffset\}/);
  assert.doesNotMatch(app,/setTimeout\(\(\) => fullListRef\.current\?\.scrollToOffset/);
});

test('IMDb full ranking is a root screen rather than a nested native modal',()=>{
  const preview=app.slice(app.indexOf('const ImdbTop100Section ='),app.indexOf('const ImdbRankingScreen ='));
  assert.doesNotMatch(preview,/<Modal/);
  assert.match(app, /<ImdbRankingScreen ranking=/);
});
