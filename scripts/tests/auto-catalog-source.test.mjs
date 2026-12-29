import test from 'node:test';
import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
const read = path => fs.readFileSync(new URL('../../'+path, import.meta.url),'utf8');
const app=read('App.tsx'), service=read('src/contentService.ts');
const extract=(s,from,to)=>{const a=s.indexOf(from), b=s.indexOf(to,a);assert.ok(a>=0 && b>a);return stripTypeScriptTypes(s.slice(a,b).replace(/^export /gm,''));};
const prepare=extract(service,'export function prepareLiveContent','export async function loadLiveContent');
const manifest={clientRevision:'published-B'};
for(const online of [false,true]) test(`no revision, no big recovery download or false success (online=${online})`,async()=>{
 let requests=0;
 const start=vm.runInNewContext(prepare+';prepareLiveContent',{
  fetchRemoteManifest:async required=>{assert.equal(required,true);requests++;throw Error('source unreachable');},
  loadLiveContent:assert.fail,loadBootstrapContent:assert.fail});
 assert.equal(await start(Promise.resolve(online))({}),null); assert.equal(requests,Number(online));
});
for(const live of [true,false]) test(`one GitHub revision pins delta and recovery (live usable=${live})`,async()=>{
 const base={clientRevision:'A',updatedAt:'old'}, fresh={clientRevision:'published-B'};let probes=0, recoveries=0;
 const start=vm.runInNewContext(prepare+';prepareLiveContent',{
  fetchRemoteManifest:async required=>{assert.equal(required,true);probes++;return manifest;},
  loadLiveContent:async(b,p)=>{assert.equal(b,base);assert.equal(await p,manifest);return live?fresh:null;},
  loadBootstrapContent:async(t,m)=>{assert.equal(t,'old');assert.equal(m,manifest);recoveries++;return fresh;}});
 assert.equal(await start(Promise.resolve(true))(base),fresh);assert.equal(probes,1);assert.equal(recoveries,Number(!live));
});
test('a stale CDN cannot win an automatic check when Raw fails',async()=>{
 const urls=['https://raw.githubusercontent.com/u/r/main/manifest','https://cdn.test/manifest'];const called=[];
 const fetchManifest=vm.runInNewContext(extract(service,'let lastCatalogHeadProbe =','/**\n * Apply the current cumulative')+';fetchRemoteManifest',{
  REMOTE_CONTENT_MANIFEST_URL:urls[0],remoteRepositoryUrlCandidates:()=>urls,AbortController,setTimeout,clearTimeout,
  fetch:async url=>{called.push(url);return url.startsWith(urls[0])?{ok:false}:{ok:true,json:async()=>({revision:'stale'})};}});
 assert.equal(await fetchManifest(true),null);assert.equal(called.length,1);assert.ok(called[0].startsWith(urls[0]));
});
test('commit-SHA pinned CDN certifies source truth when Raw fails',async()=>{
 const sha='0123456789abcdef0123456789abcdef01234567';
 const rawUrl='https://raw.githubusercontent.com/miladmahmoudinia-prog/Aparatchi-Content/main/catalog-manifest.json';
 const pinnedUrl=`https://cdn.jsdelivr.net/gh/miladmahmoudinia-prog/Aparatchi-Content@${sha}/catalog-manifest.json`;
 const called=[];
 const fetchManifest=vm.runInNewContext(extract(service,'let lastCatalogHeadProbe =','/**\n * Apply the current cumulative')+';fetchRemoteManifest',{
  REMOTE_CONTENT_MANIFEST_URL:rawUrl,
  remoteRepositoryUrlCandidates:()=>[rawUrl,'https://cdn.jsdelivr.net/gh/miladmahmoudinia-prog/Aparatchi-Content@main/catalog-manifest.json'],
  fetchLatestRepositoryCommitSha:async()=>sha,
  pinnedCdnUrlFor:()=>pinnedUrl,
  asString:(v,f='')=>typeof v==='string'||typeof v==='number'?String(v).trim():f,
  asNumber:(v,f=0)=>Number.isFinite(Number(v))?Number(v):f,
  cacheMetadata:{},
  AbortController,setTimeout,clearTimeout,
  fetch:async url=>{
   called.push(url);
   if(url.startsWith(rawUrl)) return {ok:false};
   if(url.startsWith(pinnedUrl)) return {ok:true,json:async()=>({revision:'r-new',clientRevision:'cr-new',catalogUpdatedAt:'2026-12-06T00:00:00Z'})};
   return {ok:true,json:async()=>({revision:'stale'})};
  }});
 const result=await fetchManifest(true);
 assert.equal(result?.revision,'r-new');
 assert.equal(result?.clientRevision,'cr-new');
 assert.equal(result?.commitSha,sha);
 assert.ok(called.some(u=>u.startsWith(pinnedUrl)));
 assert.ok(!called.some(u=>u.includes('@main/')));
});
test('manual catalog refresh test button is removed and RECEIVE_BOOT_COMPLETED is enabled',()=>{
 assert.ok(!app.includes('بررسی تغییرات کاتالوگ'));
 const appJson=JSON.parse(read('app.json'));
 assert.ok(appJson.expo.android.permissions.includes('android.permission.RECEIVE_BOOT_COMPLETED'));
});
test('reconnect wakes sync once, with no duplicate from an old startup sample or after disposal',async()=>{
 let listener,seed,removed=false,runs=0;
 const watch=vm.runInNewContext(extract(app,'const watchCatalogReconnect','const isNetworkFailure')+';watchCatalogReconnect',{
  Network:{addNetworkStateListener:f=>(listener=f,{remove:()=>{removed=true;}}),getNetworkStateAsync:()=>new Promise(r=>{seed=r;})}});
 const stop=watch(()=>runs++);listener({isConnected:false});seed({isConnected:true});await new Promise(setImmediate);
 listener({isConnected:true});listener({isConnected:true});assert.equal(runs,1);
 stop();listener({isConnected:false});listener({isConnected:true});assert.ok(removed);assert.equal(runs,1);
});

test('a fast stale Pages manifest cannot mask a newer Raw revision',async()=>{
 const urls=['https://pages.test/manifest','https://raw.githubusercontent.com/u/r/main/manifest'];
 const fetchManifest=vm.runInNewContext(extract(service,'let lastCatalogHeadProbe =','/**\n * Apply the current cumulative')+';fetchRemoteManifest',{
  REMOTE_CONTENT_MANIFEST_URL:urls[0],remoteRepositoryUrlCandidates:()=>urls,AbortController,setTimeout,clearTimeout,
  asString:v=>String(v||''),asNumber:v=>Number(v||0),cacheMetadata:{},
  fetch:async url=>{
   const newer=url.startsWith(urls[1]);
   if(newer) await new Promise(resolve=>setTimeout(resolve,20));
   return {ok:true,json:async()=>({revision:newer?'fresh':'stale',catalogUpdatedAt:newer?'2026-12-29':'2026-12-28'})};
  }});
 assert.equal((await fetchManifest(true)).revision,'fresh');
});

test('manual refresh checks a commit even if main returns a valid but stale response',async()=>{
 const raw='https://raw.githubusercontent.com/u/r/main/catalog-manifest.json', sha='b'.repeat(40);
 const fetchManifest=vm.runInNewContext(extract(service,'let lastCatalogHeadProbe =','/**\n * Apply the current cumulative')+';fetchRemoteManifest',{
  REMOTE_CONTENT_MANIFEST_URL:raw,remoteRepositoryUrlCandidates:()=>[raw],
  fetchLatestRepositoryCommitSha:async()=>sha,pinnedCdnUrlFor:()=>'',AbortController,setTimeout,clearTimeout,
  asString:v=>String(v||''),asNumber:v=>Number(v||0),cacheMetadata:{},fetch:async url=>{
   const newer=url.includes(sha);
   return {ok:true,json:async()=>({revision:'r',clientRevision:newer?'fresh':'stale',catalogUpdatedAt:newer?'2026-12-30':'2026-12-29'})};
  }});
 const result=await fetchManifest(true,true);
 assert.equal(result.clientRevision,'fresh');
 assert.equal(result.commitSha,sha);
});

test('retired Pages alone cannot mark an offline phone as updated',async()=>{
 const pages='https://miladmahmoudinia-prog.github.io/Aparatchi-Content/catalog-manifest.json';
 const fetchManifest=vm.runInNewContext(extract(service,'let lastCatalogHeadProbe =','/**\n * Apply the current cumulative')+';fetchRemoteManifest',{
  REMOTE_CONTENT_MANIFEST_URL:pages,remoteRepositoryUrlCandidates:()=>[pages],AbortController,setTimeout,clearTimeout,
  fetch:assert.fail});
 assert.equal(await fetchManifest(true),null);
});
