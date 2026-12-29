import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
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
test('public publication endpoint can certify a catalog while the private origin is unavailable',async()=>{
  assert.ok(config.includes('EXPO_PUBLIC_CATALOG_BASE_URL'));
  const publicUrl='https://published.example.test/catalog-manifest.json';
  const rawUrl='https://raw.githubusercontent.com/u/r/main/catalog-manifest.json';
  const code=service.slice(service.indexOf('let lastCatalogHeadProbe ='),service.indexOf('/**\n * Apply the current cumulative'));
  const check=vm.runInNewContext(stripTypeScriptTypes(code)+';fetchRemoteManifest',{
    REMOTE_CONTENT_MANIFEST_URL:publicUrl, remoteRepositoryUrlCandidates:()=>[publicUrl,rawUrl],
    AbortController,setTimeout,clearTimeout,cacheMetadata:{},asString:v=>String(v||''),asNumber:v=>Number(v||0),
    fetch:async url=>url.startsWith(publicUrl)
      ? {ok:true,json:async()=>({revision:'verified',clientRevision:'published',catalogUpdatedAt:'2026-12-30'})}
      : {ok:false}
  });
  assert.equal((await check(true)).clientRevision,'published');
  assert.ok(config.includes('https://miladmahmoudinia-prog.github.io/Aparatchi-Content/'));
});
test('one persistent root navigation cannot be displaced by detail hydration or IMDb',()=>{
  const detail=app.slice(app.indexOf('function DetailModal({'),app.indexOf('function PersonProfileModal({'));
  const root=app.slice(app.indexOf('function AppContent('));
  assert.doesNotMatch(detail,/<Modal|<BottomNavigation|detailInsets/);
  assert.match(detail,/style=\{styles.detailScreen\}/);
  assert.match(detail,/style=\{styles.detailScroll\}/);
  assert.equal((app.match(/<BottomNavigation\b/g)||[]).length,1);
  assert.match(root,/<\/SafeAreaView>\s*<View style=\{\[styles.bottomNavigationSafeArea, \{ paddingBottom: Math.max\(appInsets.bottom, 8\) \}\]\}>/);
  assert.ok(root.indexOf('<ImdbRankingScreen ranking=') < root.indexOf('<DetailModal'));
  assert.ok(root.indexOf('<DetailModal') < root.indexOf('<BottomNavigation'));
  assert.match(app,/bottomNavigationSafeArea: \{ flexShrink: 0/);
  assert.match(app,/detailScreen: \{ \.\.\.absoluteFillObject, zIndex: 400/);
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
