import { readBundle } from '../bundle-transport.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import test from 'node:test';
import { buildDetailPreviews } from '../build-detail-previews.mjs';
const compile = source => ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;

test('bundled descriptions and people load synchronously from one bucket without marking media complete', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'aparatchi-previews-'));
  try {
    const bundle = readBundle();
    const episodes = Array.from({length:16},(_,i)=>({id:'s1e'+(i+1),seasonNumber:1,episodeNumber:i+1,
      files:[{id:'p'+i,mode:'play',url:'https://cdn.upera.tv/film/'+i+'.m3u8'}]}));
    const show={id:'show16',type:'series',ir:true,detailPath:'catalog-items/show16.json',episodeCount:16,
      latestEpisode:{seasonNumber:1,episodeNumber:16},downloads:episodes,detailLoaded:false};
    await buildDetailPreviews({items:[...bundle.items,show]}, root);
    let reads = 0;
    const previewExports = {};
    vm.runInNewContext(compile(fs.readFileSync(path.join(root,'src/detailPreviews.generated.ts'),'utf8')), {
      exports:previewExports, require: name => {reads++;return JSON.parse(fs.readFileSync(path.join(root,'src',name),'utf8'));},
    });
    assert.equal(reads,0, 'startup must not evaluate story/cast buckets');
    const exports = {};
    const config = new Proxy({CONTENT_REPOSITORY_BASES:['https://example.test/']},{get:(o,k)=>o[k] || 'https://example.test/'});
    vm.runInNewContext(compile(fs.readFileSync('src/contentService.ts','utf8')), {
      exports, URL, console, setTimeout, clearTimeout,
      require:name => {
        if(name==='./detailPreviews.generated') return previewExports;
        if(name==='./bundledTransport') return bundle;
        if(name==='./config') return config;
        if(name==='./startupParts') return {assembleStartup:assert.fail};
        if(name==='./startupSnapshot') return {saveStartupSnapshot:async()=>{}};
        if(name==='./data') return {CATALOG:[],VERIFIED_IRANIAN_SCHEDULE:[]};
        if(name==='expo-file-system/legacy') return {};
        throw Error(name);
      },
    });
    const original = bundle.items.find(i=>i.type==='movie' && i.overview && i.people?.length && i.detailPath);
    const summary = {...original,overview:'',people:[],detailLoaded:false,downloads:[]};
    const result = exports.getCatalogItemPreview(summary);
    assert.equal(reads,1);
    assert.equal(result.overview,original.overview);
    assert.ok(result.people.length > 0 && result.people.every(p=>p.id));
    assert.equal(result.detailLoaded,false);
    assert.equal(result.downloads,summary.downloads);
    const one = {...show,downloads:[episodes[15]]};
    const list=exports.getCatalogItemPreview(one);
    assert.equal(list.downloads.length,16);
    assert.equal(list.detailLoaded,false);
    assert.equal(list.downloads[0].files[0].url,episodes[0].files[0].url);
    assert.equal(exports.getCatalogItemPreview({...one,detailPath:'other.json'}).downloads.length,1);
    const newer = {...summary,detailPath:'catalog-items/new-revision.json'};
    assert.equal(exports.getCatalogItemPreview(newer),newer,'never use stale metadata for a new immutable version');
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});

test('refreshes coalesce and do not move rows during scrolling', () => {
  let now=1000, timer; const exports={}; const calls=[];
  vm.runInNewContext(compile(fs.readFileSync('src/catalogInteraction.ts','utf8')), {
    exports, Date:{now:()=>now}, setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},
  });
  exports.markCatalogInteraction();
  exports.commitCatalogWhenIdle(()=>calls.push('old'));
  exports.commitCatalogWhenIdle(()=>calls.push('new'));
  assert.deepEqual(calls,[]);
  now=1400;exports.markCatalogInteraction();timer();assert.deepEqual(calls,[]);
  now=1901;timer();assert.deepEqual(calls,['new']);
});

test('details retain one cast tree, and grid restoration cannot override a new drag', () => {
  const app=fs.readFileSync('App.tsx','utf8');
  const detail=app.slice(app.indexOf('function DetailModal('),app.indexOf('function PersonProfileModal('));
  assert.equal((detail.match(/<PeopleSection /g)||[]).length,1);
  assert.ok(!detail.includes('{!detailBodyReady ? ('));
  const grid=app.slice(app.indexOf('function CatalogListScreen('),app.indexOf('function SimpleSearchScreen('));
  assert.ok(!grid.includes('.scrollToOffset('));
  assert.ok(grid.includes('contentOffset={initialContentOffset}'));
  const rail=app.slice(app.indexOf('const HorizontalCatalog ='),app.indexOf('const StarPersonButton ='));
  const initial = Number(rail.match(/initialNumToRender=\{(\d+)\}/)?.[1]);
  const batch = Number(rail.match(/maxToRenderPerBatch=\{(\d+)\}/)?.[1]);
  assert.ok(initial >= 1 && initial <= 4, 'only a few initial cards may load');
  assert.ok(batch >= 1 && batch <= 4, 'following cards load in bounded batches, never the whole 100-item feed');
});
