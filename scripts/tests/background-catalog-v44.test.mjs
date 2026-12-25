import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import test from 'node:test';
import {stripTypeScriptTypes} from 'node:module';
const source = name => fs.readFileSync(name, 'utf8');
const js = name => stripTypeScriptTypes(source(name).replace(/^import .*;$/gm,'').replace(/export /g,''));
const snapshot = js('src/startupSnapshot.ts');
const manager = js('src/notificationManager.ts');
const catalog = h => ({items:[{id:'1'}],updatedAt:`2026-11-22T${h}:00Z`,clientRevision:h});
function disk() {
  const files = new Map();
  const FileSystem = {documentDirectory:'/',readDirectoryAsync:async()=>Array.from(files.keys(),p=>p.slice(1)),
    readAsStringAsync:async p=>files.get(p),writeAsStringAsync:async(p,v)=>files.set(p,v),
    moveAsync:async({from,to})=>{files.set(to,files.get(from));files.delete(from);}, deleteAsync:async p=>files.delete(p)};
  const restart = () => vm.runInNewContext(snapshot+';({saveStartupSnapshot, readStartupSnapshot})',{FileSystem});
  return {FileSystem,restart};
}
test('closed-app worker without subscriptions updates durable catalog; offline restart sees it', async()=>{
  let work;const d = disk(); const old = catalog('11:02'), fresh = catalog('12:45');let registered = false;
  const ctx = {FileSystem:d.FileSystem,Platform:{OS:'android'},Notifications:{setNotificationHandler(){},setNotificationChannelAsync(){},AndroidImportance:{HIGH:1}},
    TaskManager:{isTaskDefined:()=>false,defineTask:(_,cb)=>work=cb,isAvailableAsync:async()=>true,isTaskRegisteredAsync:async()=>false},
    BackgroundTask:{registerTaskAsync:async()=>{registered=true},BackgroundTaskResult:{Success:'ok',Failed:'fail'}},
    getBundledContent:()=>old,readStartupSnapshot:d.restart().readStartupSnapshot,loadCachedBootstrapContent:async()=>null,loadCachedLiveContent:async()=>null,
    prepareLiveContent:()=>async base=>{assert.equal(base.updatedAt,old.updatedAt);await d.restart().saveStartupSnapshot(fresh);return {...fresh,source:'remote'};}};
  const init = vm.runInNewContext(manager+';initializeEpisodeAlertSystem',ctx); await init();assert.ok(registered); assert.match(await vm.runInNewContext('readCatalogBackgroundStatus()',ctx),/گزارشی از اجرای پس‌زمینه ثبت نشده/);
  assert.equal(await work(),'ok');assert.match(await vm.runInNewContext('readCatalogBackgroundStatus()',ctx),/کاتالوگ تازه دریافت شد/);assert.equal((await d.restart().readStartupSnapshot(old.updatedAt)).updatedAt,fresh.updatedAt);
});
test('older late write and interrupted publication cannot roll back offline restart',async()=>{
  const d=disk(), fresh=catalog('12:45'), old=catalog('11:02');
  await d.restart().saveStartupSnapshot(fresh);await d.restart().saveStartupSnapshot(old);
  d.FileSystem.moveAsync=async()=>{throw Error('no space')};await assert.rejects(d.restart().saveStartupSnapshot(catalog('13:45')));
  assert.equal((await d.restart().readStartupSnapshot(old.updatedAt)).updatedAt,fresh.updatedAt);
});
test('return from Recent Apps offline restores worker snapshot, without treating resume as cold start',async()=>{
  const app=source('App.tsx');
  const resume=app.match(/if \(returningFromBackground\) \{([\s\S]*?)\} else/)[1];
  const d=disk(), old=catalog('11:02'), fresh=catalog('12:45');
  await d.restart().saveStartupSnapshot(fresh);
  let options;
  vm.runInNewContext(resume,{reloadContent:(_,o)=>{options=o;}});
  assert.equal(options.silent,true);
  const restore=app.slice(app.indexOf('const restoreSaved ='),app.indexOf('const online = await onlinePromise'));
  let visible=old;
  await vm.runInNewContext(`(async()=>{${restore}})()`,{initialLoad:false,options,contentRef:{current:old}, readStartupSnapshot:d.restart().readStartupSnapshot,startupFallbackContentRef:{},applyContent:c=>{visible=c;}});
  assert.equal(visible.updatedAt,fresh.updatedAt);
});
test('cached restore does not dismiss loading before remote verification; deadline is independent',()=>{
  const app=source('App.tsx'), start=app.indexOf('const snapshot = restoreSaved ?'), end=app.indexOf('const online = await onlinePromise',start);
  assert.ok(start>=0 && end>start);assert.doesNotMatch(app.slice(start,end),/dismissStartup\(\)/); assert.match(app,/startupFallbackTimer = setTimeout/);
});

