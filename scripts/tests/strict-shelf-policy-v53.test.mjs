import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalogShelfIdentity, isKoreanIdentity, isRegionalClassificationPending, animationShelfState, withoutRetiredOperator, remapVisiblePeopleWorks} from '../../src/catalogShelfPolicy.ts';
const series={id:'series',type:'series',name:'Example',nameFa:'نمونه',year:2022,genres:[],categoryKeys:['series','foreign-series'],access:'free'};
const normal={id:'normal',quality:'720',url:'https://example.com/movie.mp4',mode:'download'};
const carrier={id:'carrier',quality:'720',url:'https://example.com/portal',mode:'operator-play',operatorOnly:true};
test('remove retired editions and portal-only rows while preserving direct ordinary media',()=>{
  assert.equal(withoutRetiredOperator({...series,id:'series--operator'}),null);
  assert.equal(withoutRetiredOperator({...series,downloads:[{files:[carrier]}]}),null);
  assert.equal(withoutRetiredOperator({...series,retiredOperatorOnly:true}),null);
  const mixed=withoutRetiredOperator({...series,access:'operator',operatorOnly:true,categoryKeys:['series','mobile-operator'],downloads:[{files:[normal,carrier]}]});
  assert.equal(mixed.access,'free');
  assert.equal(mixed.operatorOnly,false);
  assert.deepEqual(mixed.downloads[0].files,[normal]);
  assert.deepEqual(mixed.categoryKeys,['series']);
  assert.deepEqual(withoutRetiredOperator({...series,categoryKeys:['series','mobile-operator']}).categoryKeys,['series']);
});
test('old numeric actor index still points to correct works after retired row removed',()=>{
  const retired={...series,id:'retired--operator'};
  const other={...series,id:'next'};
  assert.deepEqual(remapVisiblePeopleWorks([series,retired,other],[series,other],{person:[1,2,0,'next']}),{person:['next','series']});
});
test('Rookie Cops and independent Korean production evidence override stale foreign shelf',()=>{
  assert.equal(isKoreanIdentity({...series,name:'Rookie Cops',countryCodes:['US'],originalLanguage:'en',tmdbValidationVersion:7}),true);
  assert.equal(isKoreanIdentity({...series,nameFa:'پلیس‌های تازه‌کار'}),true);
  assert.equal(isKoreanIdentity({...series,originalLanguage:'ko-KR'}),true);
  assert.equal(isKoreanIdentity({...series,originCountryCodes:['KR']}),true);
  assert.equal(isKoreanIdentity({...series,sourceOriginalLanguage:'ko'}),true);
  assert.equal(isKoreanIdentity({...series,countryNames:['South Korea']}),true);
  assert.equal(isKoreanIdentity({...series,originalLanguage:'en',countryCodes:['US','KR'],tmdbValidationVersion:7,sourceOriginalLanguage:'ko',categoryKeys:['korean-series']}),false);
  assert.equal(isKoreanIdentity({...series,name:'Rookie Cops',year:2013}),false);
});
test('verified animation and anime are not foreign series; ambiguous tags do not establish animation',()=>{
  assert.equal(catalogShelfIdentity({...series,isAnimation:true,tmdbValidationVersion:7}).animation,'animation');
  assert.equal(animationShelfState({...series,isAnimation:true,categoryKeys:['animation-series','foreign-series']}),'animation');
  assert.equal(animationShelfState({...series,categoryKeys:['anime-series','foreign-series'],contentKind:'anime-series'}),'anime');
  assert.equal(animationShelfState({...series,genres:['Animation']}),'pending');
  assert.equal(animationShelfState({...series,animationClassificationPending:true}),'pending');
  assert.equal(animationShelfState({...series,genres:['Animation'],tmdbValidationVersion:7,isAnimation:false}),'live');
  assert.equal(animationShelfState({...series,categoryKeys:['animation-series'],contentKind:'animation-series',tmdbValidationVersion:7,isAnimation:false}),'pending');
  assert.equal(animationShelfState({...series,name:'Rookie Cops',isAnimation:true,tmdbValidationVersion:7}),'live');
});
test('home and category paging use the same policy; old operator entry points are hidden',()=>{
  const app=fs.readFileSync('App.tsx','utf8');
  assert.equal((app.match(/if \(VERIFIED_SHELF_FILTERS\.has\(filter\)\) return strictShelfMatch\(item, filter\);/g)||[]).length,1);
  assert.match(fs.readFileSync('src/catalogShelfPolicy.ts','utf8'),/if \(identity\.korean !== filter\.startsWith\('korean-'\)\) return false/);
  assert.doesNotMatch(app,/\{\s*filter:\s*'mobile-operator'/);
  assert.match(app,/const visible = withoutRetiredOperator\(item\);/);
  assert.match(app,/case 'mobile-operator': return false/);
  assert.match(fs.readFileSync('src/contentService.ts','utf8'),/requestedMode\.startsWith\('operator-'\).*return null/);
});

test('all reported Korean TV examples pass against old cached rows and remakes do not',()=>{
 for (const [name,year] of [['Tunnel',2017],['While You Were Sleeping',2017],["Under the Queen’s Umbrella",2022],['Law School',2021],['Poong, the Joseon Psychiatrist',2022]]) {
   assert.equal(isKoreanIdentity({...series,name,year,countryCodes:['US'],originalLanguage:'en',tmdbValidationVersion:7}),true,name);
 }
 assert.equal(isKoreanIdentity({...series,name:'Tunnel',year:2019}),false);
 assert.equal(isRegionalClassificationPending({...series,regionalClassificationPending:true}),true);
 assert.equal(isRegionalClassificationPending({...series,overview:'این سریال کره‌ای درباره...' }),true);
 assert.equal(isRegionalClassificationPending({...series,overview:'A man visits Korea'}),false);
 assert.equal(isRegionalClassificationPending({...series,name:'Tunnel',year:2017,regionalClassificationPending:true}),false);
});

test('reviewed aliases and suspect Korean films are classified consistently',()=>{
 for (const [name,year] of [['Moon River',2025],['Bon Appétit Your Majesty',2025],["I'm Not a Robot",2017],['Cinderella and Four Knights',2016]]) {
   assert.equal(isKoreanIdentity({...series,name,year,countryCodes:['US'],originalLanguage:'en',tmdbValidationVersion:7}),true,name);
 }
 assert.equal(isRegionalClassificationPending({...series,type:'movie',name:'Sample',overview:'این فیلم کره‌ای درباره...',countryCodes:['US'],originalLanguage:'en'}),true);
 assert.equal(isRegionalClassificationPending({...series,type:'movie',name:'Sample',overview:'A man visits Korea'}),false);
});

test('full categories are cached before navigation, including updates beyond the 20 visible cards',async()=>{
 const {browseRecord}=await import('../../src/catalogShelfPolicy.ts');
 const {stripTypeScriptTypes}=await import('node:module');
 const vm=await import('node:vm');
 const app=fs.readFileSync('App.tsx','utf8');
 const cache=new WeakMap();
 const rows=['latest','updated','iranian-movies','foreign-movies','animation-movies','iranian-series','foreign-series','kids','programs','religious','documentaries','short-films'].map(filter=>({filter}));
 const index=Object.create(null);
 const catalog=Array.from({length:7068},(_,i)=>({id:String(i),type:'movie',ir:i%4===0,countryCodes:[i%4===0?'IR':'US'],name:'Fixture',genres:['Drama'],categoryKeys:['movies'],detailPath:'catalog-items/'+i+'.json'}));
 for (const x of catalog) index[x.detailPath]=browseRecord(x,{});
 const build=vm.runInNewContext(stripTypeScriptTypes(app.slice(app.indexOf('const buildHomeCatalogRows ='),app.indexOf('const HomeCatalogSection =')))+';buildHomeCatalogRows',{
   HOME_CATALOG_ROWS:rows,catalogFilterCache:cache,preparedShelves:index,browseRecord,
   HOME_SHELF_LIMIT:20,RECENT_FEED_LIMIT:100,reviewedGeneralDocs:new Set(),
   itemLanguages:()=>['dubbed'],isLatestMovieItem:()=>true,isUpdatedEpisodicItem:()=>false,catalogItemTimestamp:i=>+i.id,
 });
 const rail=build(catalog).find(r=>r.filter==='iranian-movies');
 assert.equal(rail.items.length,20);
 const full=cache.get(catalog).get('iranian-movies');
 assert.equal(full.length,1767);
 assert.equal(full[20],catalog[80]);
 assert.equal(full.at(-1),catalog[7064]);
 assert.equal(cache.get(catalog).get('movie').length,7068);
 assert.equal(cache.get(catalog).get('dubbed').length,5301);
 const changed=[{...catalog[0],ir:false,countryCodes:['US'],detailPath:'new.json'},...catalog.slice(1)];
 build(changed);
 assert.equal(cache.get(changed).get('iranian-movies').length,1766);
 assert.equal(cache.get(changed).get('foreign-movies')[0],changed[0]);
 assert.equal(full.length,1767);
});
