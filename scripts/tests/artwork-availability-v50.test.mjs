import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync('App.tsx','utf8'), service=fs.readFileSync('src/contentService.ts','utf8');
test('mirrored portraits and IMDb posters have raw and CDN fallbacks',()=>{
  const helper=app.slice(app.indexOf('const repositoryArtworkCandidates ='),app.indexOf('const personImageCandidates ='));
  const bases=['https://miladmahmoudinia-prog.github.io/Aparatchi-Content/','https://raw.githubusercontent.com/miladmahmoudinia-prog/Aparatchi-Content/main/','https://cdn.jsdelivr.net/gh/miladmahmoudinia-prog/Aparatchi-Content@main/'];
  const candidates=new Function('CONTENT_REPOSITORY_BASES',helper.replace('(image: string)', '(image)')+'\nreturn repositoryArtworkCandidates;')(bases);
  for (const asset of ['assets/media/people/actor.jpg','assets/media/imdb/poster.jpg']) {
    assert.deepEqual(candidates(bases[0]+asset),[bases[1]+asset,bases[2]+asset,bases[0]+asset]);
    assert.deepEqual(candidates(bases[1]+asset),[bases[1]+asset,bases[2]+asset,bases[0]+asset]);
  }
  assert.ok(app.includes('const repository = repositoryArtworkCandidates(image)'));
  assert.ok(service.includes('CONTENT_REPOSITORY_BASES[1] : CONTENT_REPOSITORY_BASES[0]'));
});
test('category has real first-frame matching entries before cooperative full filtering completes',()=>{
  const list=app.slice(app.indexOf('function CatalogListScreen('),app.indexOf('function SimpleSearchScreen('));
  assert.ok(list.includes('fastCatalogFilterMatch(item, initialFilter)'));
  assert.ok(list.includes('homeShelfPreviews.get(catalog)?.get(initialFilter)'));
  assert.ok(list.includes('preview.filter(item => fastCatalogFilterMatch(item, initialFilter))'));
  assert.ok(list.includes('items.length > firstFrameItems.length'));
  assert.ok(app.includes('onPreview?.(filtered.slice(0, 20))'));
  assert.ok(list.includes(': firstFrameItems'));
  assert.ok(list.includes('cachedItems ?'));
});
test('complete detail without credits keeps valid preview credits',()=>{
  assert.ok(service.includes('people: normalized.people?.length ? normalized.people : summary.people'));
});
