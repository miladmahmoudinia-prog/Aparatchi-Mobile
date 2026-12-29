import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {assembleStartup} from '../../src/startupParts.ts';
const service = fs.readFileSync('src/contentService.ts','utf8');
const body = stripTypeScriptTypes(service.slice(service.indexOf('export type LoadedContent')).replace(/^export /gm,''));
const base='https://raw.githubusercontent.com/u/r/main/';
const sha='a'.repeat(40);
const movie=id=>({id,type:'movie',ir:true,name:id,nameFa:id,year:2024,poster:'https://test.invalid/p.jpg',
  downloads:[{id:'d',files:[{id:'f',url:'https://test.invalid/m.mp4',mode:'download'}]}]});
const previous={clientRevision:'previous',version:'1',updatedAt:'2026-12-29T08:00:00Z',items:[movie('removed'),movie('retained')]};
const fresh={...previous,clientRevision:'fresh',updatedAt:'2026-12-30T08:00:00Z',items:[movie('added'),movie('retained')]};
const raw=JSON.stringify(fresh);
const parts={id:'f'.repeat(64),count:1,chars:raw.length};
const manifest={revision:'fresh',clientRevision:'fresh',clientItemCount:2,bootstrapItemCount:2,catalogUpdatedAt:fresh.updatedAt,bootstrapParts:parts};
const response=data=>({ok:true,json:async()=>data,text:async()=>typeof data==='string'?data:JSON.stringify(data)});
for (const mode of ['delta','missing-upsert','failed-part','disk-full']) test('installed app updates without a change in count: '+mode, async()=>{
 let saved=null, recovered=0;
 const runtime={URL,console,Date,AbortController,setTimeout,clearTimeout,assembleStartup,FileSystem:{},CATALOG:[],VERIFIED_IRANIAN_SCHEDULE:[],
  bundledBootstrapJson:previous,CONTENT_REPOSITORY_BASES:[base],CONTENT_REPOSITORY_HEAD_SHA_URL:'https://api.github.com/repos/u/r/commits/main',
  CONTENT_REPOSITORY_CDN_SHA_BASE_TEMPLATE:'https://cdn.test/u/r@{sha}/',
  REMOTE_CONTENT_INDEX_URL:base+'catalog-index.json',REMOTE_CONTENT_URL:base+'catalog.json',REMOTE_CONTENT_DETAIL_BASE_URL:base,
  REMOTE_CONTENT_LIVE_URL:base+'catalog-live-v2.json',REMOTE_CONTENT_MANIFEST_URL:base+'catalog-manifest.json',REMOTE_CONTENT_BOOTSTRAP_URL:base+'catalog-bootstrap.json',
  saveStartupSnapshot:async data=>{if(mode==='disk-full')throw Error('storage');saved=data;},
  fetch:async url=>{
   if(url.includes('commits/main'))return response(sha);
   if(url.includes('catalog-manifest.json'))return response(url.includes(sha)?manifest:{...manifest,clientRevision:'previous',catalogUpdatedAt:previous.updatedAt});
   if(url.includes('catalog-live-v2.json'))return response({...fresh,itemCount:2,itemOrder:['movie:added','movie:retained'],upserts:mode==='delta'||mode==='disk-full'?[movie('added')]:[]});
   if(url.includes('catalog-parts/')){recovered++;return mode==='failed-part'?{ok:false}:response({id:parts.id,index:0,text:raw});}
   throw Error('unrecognized URL');
  }};
 const refresh=vm.runInNewContext(body+';prepareLiveContent',runtime);
 const next=await refresh(Promise.resolve(true),async()=>{},true)({...previous,source:'cache'});
 if(mode==='failed-part'){assert.equal(next,null);assert.equal(saved,null);return;}
 assert.equal(next.clientRevision,'fresh');
 assert.deepEqual(Array.from(next.items,x=>x.id),['added','retained']);
 assert.equal(recovered>0,mode==='missing-upsert');
 assert.equal(next.snapshotSaved,mode!=='disk-full');
 if(mode!=='disk-full')assert.equal(saved.clientRevision,'fresh');
});
