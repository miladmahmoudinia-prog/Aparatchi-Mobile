import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {stripTypeScriptTypes} from 'node:module';
import {assembleStartup} from '../../src/startupParts.ts';
import {writeBundle, readBundle} from '../bundle-transport.mjs';

test('APK transport grows past 16 MiB without dropping a title or a Unicode character', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'apk-catalog-'));
  const root = pathToFileURL(dir + path.sep);
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const value = {items:[{id:1,title:'فیلم🍿'.repeat(1500000)}, {id:2}]};
  const raw = JSON.stringify(value);
  assert.ok(Buffer.byteLength(raw)>16*1024*1024);
  writeBundle(raw,root);
  assert.deepEqual(readBundle(root),value);
  assert.ok(fs.readdirSync(dir).every(f=>fs.statSync(path.join(dir,f)).size<12000000));
  fs.unlinkSync(new URL('catalogBootstrap.part3.json',root));
  assert.throws(()=>readBundle(root));
  writeBundle('{"items":[{"id":2}]}',root);
  assert.equal(readBundle(root).items.length,1);
  assert.equal(fs.readdirSync(dir).length,2);
});
test('bounded, unordered part downloads only assemble a complete, same-generation archive',async()=>{
  const id='a'.repeat(64), texts=['x'.repeat(1048576),'y'.repeat(1048576),'z'.repeat(1048576),'پایان'];
  const manifest={id, count:4, chars:texts.join('').length};
  let active=0, peak=0;
  const read = async file => {
    assert.ok(file.startsWith('catalog-parts/'+id+'-'));
    const index=Number(file.match(/-(\d+)\.json$/)[1]);
    peak=Math.max(peak,++active);
    await new Promise(resolve=>setTimeout(resolve, index===0?16:1));
    active--;
    return JSON.stringify({id,index,text:texts[index]});
  };
  assert.equal(await assembleStartup(manifest,read),texts.join(''));
  assert.equal(peak,3);
  await assert.rejects(assembleStartup({...manifest,id:'../unsafe'},read));
  await assert.rejects(assembleStartup(manifest,async file=>(await read(file)).replace(id,'b'.repeat(64))));
  await assert.rejects(assembleStartup({...manifest,chars:manifest.chars+1},read));
});
test('reflow keeps ordered blocks with a partial last row and never remounts on density',()=>{
  const app=fs.readFileSync('App.tsx','utf8');
  const src=app.slice(app.indexOf('const catalogGridBlocks ='),app.indexOf('function CatalogListScreen('));
  const split=vm.runInNewContext(stripTypeScriptTypes(src)+';catalogGridBlocks');
  const items=Array.from({length:7047},(_,id)=>({id}));
  const blocks=split(items);
  assert.equal(blocks.at(-1).length,3);
  for(const columns of [2,4,2]) {
    const rows=Array.from(blocks).flatMap(b=>columns===2?[b.slice(0,2),b.slice(2)]:[b]);
    assert.deepEqual(rows.flat(), items);
  }
  const screen=app.slice(app.indexOf('function CatalogListScreen('),app.indexOf('function SimpleSearchScreen('));
  assert.doesNotMatch(screen,/numColumns=|LayoutAnimation|slice\(0, 850\)|key=\{[^}]*columnCount/);
  assert.match(screen,/homeShelfPreviews.get\(catalog\)/);
  assert.doesNotMatch(app,/setBrowseContent/);
});
