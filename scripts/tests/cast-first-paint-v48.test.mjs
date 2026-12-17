import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync('App.tsx','utf8'),service=fs.readFileSync('src/contentService.ts','utf8'),config=fs.readFileSync('src/config.ts','utf8');
test('matching lazy preview is painted immediately when a movie opens',()=>{
  const show=app.slice(app.indexOf('const showDetail ='),app.indexOf('const openRootDetail ='));
  assert.ok(show.includes('getCatalogItemPreview(nextItem)'));
  assert.ok(show.includes('setSelectedItem(preview)'));
  assert.ok(show.indexOf('setSelectedItem(preview)')<show.indexOf('loadCatalogItemDetail(nextItem)'));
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
