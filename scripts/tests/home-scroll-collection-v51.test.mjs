import { readBundle } from '../bundle-transport.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { harness as artworkHarness } from './helpers/artwork-harness.mjs';
const app=fs.readFileSync('App.tsx','utf8');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const titles=read('src/reviewedCollectionTitles.json'), names=read('src/reviewedCollectionNames.json');
const source=stripTypeScriptTypes(fs.readFileSync('src/collectionTitles.ts','utf8').replace(/^export /gm,''));
const {resolveCollectionLabels,canonicalCollectionId}=vm.runInNewContext(source+';({resolveCollectionLabels,canonicalCollectionId})');
const resolve=(id,members)=>resolveCollectionLabels(id,members,titles,names);

test('collection registry uses canonical ID, same resolver everywhere, and never member-label or generated phonetics',()=>{
 const members=[{name:'Chapter One',nameFa:'قسمت اول',collectionName:'One Mile Collection',collectionNameFa:'دِ وان مایل'},
                {name:'Chapter Two',nameFa:'قسمت دوم',collectionName:'One Mile Collection'}];
 assert.equal(resolve('tmdb:99999',members).titleFa,'یک مایل');
 assert.equal(resolve('collection:334996',members).titleFa,'پسر بتمن');
 assert.equal(resolve('tmdb:99999',[{name:'Chapter One',collectionName:'Chapter One',collectionNameFa:'چپتر وان'}]).titleFa,'مجموعه فیلم‌ها');
 assert.equal(resolve('tmdb:99999',[{name:'Film',collectionName:'دِ فیلْم',collectionNameFa:'دِ فیلْم'}]).titleFa,'مجموعه فیلم‌ها');
 assert.equal(resolve('tmdb:99999',[{name:'Film',collectionName:'Unknown Franchise Collection'}]).titleFa,'Unknown Franchise Collection');
 assert.equal(resolve('tmdb:99999',[{name:'Film',collectionName:'A Collection'},{name:'Another Film',collectionName:'B Collection'}]).titleFa,'مجموعه فیلم‌ها');
 assert.equal(canonicalCollectionId('collection:tmdb:334996'),'tmdb:334996');
 assert.ok(app.includes('localizedCollectionLabels(item.collectionId, members)'));
 assert.ok(app.includes('localizedCollectionLabels(id, members)'));
});

test('Home ranks each candidate once and keeps real cross-shelf membership and stable ties',()=>{
 const source=app.slice(app.indexOf('const buildHomeCatalogRows ='),app.indexOf('const HomeCatalogSection ='));
 let calls=0;
 const cache=new WeakMap();
 const rows=[{filter:'latest',title:'new'},{filter:'updated',title:'updated'},{filter:'foreign-movies',title:'foreign'}];
 const build=vm.runInNewContext(stripTypeScriptTypes(source)+';buildHomeCatalogRows',{
  preparedShelves:{},browseRecord:i=>({shelf:i.type==='movie'?'foreign-movies':'',general:true,iranian:false}),itemLanguages:()=>[],fastCatalogFilterMatch:()=>false,
  HOME_CATALOG_ROWS:rows,RECENT_FEED_LIMIT:100,HOME_SHELF_LIMIT:20,catalogFilterCache:cache,catalogItemTimestamp:item=>{calls++;return item.t;},isLatestMovieItem:item=>item.type==='movie',
  isUpdatedEpisodicItem:item=>item.type==='series',summaryMatchesHomeFilter:(item,filter)=>filter==='foreign-movies'&&item.type==='movie',
 });
 const fixture=Array.from({length:7000},(_,i)=>({id:String(i),type:i%2?'movie':'series',t:i%113}));
 const expected=type=>fixture.filter(x=>x.type===type).sort((a,b)=>b.t-a.t).slice(0,100).map(i=>i.id);
 const actual=build(fixture);
 assert.deepEqual(Array.from(actual[0].items,i=>i.id),expected('movie').slice(0,20));
 assert.deepEqual(Array.from(actual[1].items,i=>i.id),expected('series').slice(0,20));
 assert.equal(actual[2].items.length,20);
 assert.deepEqual(Array.from(cache.get(fixture).get('foreign-movies'),i=>i.id),fixture.filter(i=>i.type==='movie').map(i=>i.id));
 assert.deepEqual(Array.from(cache.get(fixture).get('latest'),i=>i.id),expected('movie'));
 assert.deepEqual(Array.from(cache.get(fixture).get('updated'),i=>i.id),expected('series'));
 assert.equal(calls,fixture.length);
});

test('scrolling queues speculative backup images but the primary is immediate, then retry continues at idle',()=>{
 const h=artworkHarness(); h.setScrolling(true);
 assert.deepEqual([...h.render(['first','second'],true).sources],['first']);
 h.tick(320); assert.deepEqual([...h.render(['first','second'],true).sources],['first']);
 h.setScrolling(false); h.tick(250); assert.deepEqual([...h.render(['first','second'],true).sources],['first','second']);
});

test('Home stops speculative detail requests on gestures and pauses offscreen hero and silent refresh commits',()=>{
 const poster=app.slice(app.indexOf('const PosterCard ='),app.indexOf('function MovieCollectionSection'));
 assert.doesNotMatch(poster,/onPressIn=.*warmDetailArtwork/);
 assert.match(poster,/onPress=\{onOpen\}/);
 assert.doesNotMatch(poster,/warmDetailArtwork\(item\)/);
 assert.ok(app.includes('visibleOffsetRef.current < 420 && !isCatalogInteractionActive()'));
 assert.ok(app.includes('if ((initialLoad && !startupDismissedRef.current) || !hadVisibleCatalog || (force && !options.silent)) setContent(visibleContent)'));
 assert.ok(app.includes('const homeStarsCache = new WeakMap'));
});

test('audit real bundled collection identities without guessing a new translation',{skip:!fs.existsSync('src/catalogBootstrap.json')},()=>{
 const file='src/catalogBootstrap.json';
 const groups=new Map();
 for(const item of readBundle().items||[]) {
  if(item.type!=='movie'||!item.collectionId) continue;
  const k=canonicalCollectionId(item.collectionId), members=groups.get(k)||[];
  members.push(item); groups.set(k,members);
 }
 const visible=[...groups].filter(([,members])=>members.length>=2);
 let verified=0; const pending=[];
 for(const [id,members] of visible) {
  const title=resolve(id,members);
  assert.ok(title.titleFa);
  if(title.verified) verified++;
  else pending.push({id,original:title.official||null});
 }
 console.log('Collection audit:',JSON.stringify({visible:visible.length,reviewed:verified,pending:pending.length,unreviewed:pending}));
});

test('continuous scrolling cannot starve the secondary route',()=>{
 const h=artworkHarness(); h.setScrolling(true);
 const urls=['original','resized','other'];
 assert.deepEqual([...h.render(urls,true).sources],['original']);
 h.tick(320);
 assert.deepEqual([...h.render(urls,true).sources],['original']);
 h.tick(250);
 assert.deepEqual([...h.render(urls,true).sources],['original','resized']);
});
