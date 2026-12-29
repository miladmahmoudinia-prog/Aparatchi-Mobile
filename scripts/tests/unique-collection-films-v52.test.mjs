import { readBundle } from '../bundle-transport.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { uniqueCollectionFilms, sameCollectionFilm } from '../../src/collectionMembers.ts';
const texas = {type:'movie', id:'normal', name:'Texas', nameFa:'تگزاس', year:2018, imdb:'tt1234567', access:'free', collectionId:'tmdb:123', collectionOrder:1};
const operator = {...texas, id:'operator', nameFa:'تگزاس (ویژه اینترنت همراه)', access:'operator', operatorOnly:true};
const sequel = {...texas, id:'sequel', name:'Texas 2', nameFa:'تگزاس ۲', imdb:'tt7654321', year:2019, collectionOrder:2};
test('ordinary and operator versions count once, but a real sequel counts separately', () => {
  assert.deepEqual(uniqueCollectionFilms([operator, texas]).map(f=>f.id), ['normal']);
  assert.deepEqual(uniqueCollectionFilms([operator, texas, sequel]).map(f=>f.id), ['normal','sequel']);
  assert.deepEqual(uniqueCollectionFilms([operator, texas, sequel], 'operator').map(f=>f.id), ['operator','sequel']);
  assert.equal(uniqueCollectionFilms([operator,texas]).length >= 2, false);
});
test('with no IMDb, match cleaned exact title + year; never strip sequel numbers or merge conflicting IMDb IDs', () => {
  const normal={...texas, imdb:undefined, name:undefined};
  const special={...operator, imdb:undefined, name:undefined};
  assert.ok(sameCollectionFilm(normal,special));
  assert.equal(uniqueCollectionFilms([normal,special]).length,1);
  assert.equal(uniqueCollectionFilms([normal,{...special, year:2019}]).length,2);
  assert.equal(uniqueCollectionFilms([normal,{...special, nameFa:'تگزاس ۲'}]).length,2);
  assert.equal(uniqueCollectionFilms([texas,{...operator,imdb:'tt9999999'}]).length,2);
  assert.equal(uniqueCollectionFilms([texas,special,{...operator,imdb:'tt9999999'}]).length,2);
});
test('collection folders and detail rail use the same unique-film rule',()=>{
  const app=fs.readFileSync('App.tsx','utf8');
  assert.match(app,/const members = uniqueCollectionFilms\(rawMembers\)/);
  assert.match(app,/return uniqueCollectionFilms\(members, item.id\)/);
  assert.match(app,/\.filter\(\(group\) => group.members.length >= 2\)/);
  assert.match(app,/if \(members.length < 2\) return null;/);
});
test('audit distinct-film counts against bundled real data', {skip:!fs.existsSync('src/catalogBootstrap.json')},()=>{
  const {items}=readBundle();
  const groups=new Map();
  for (const film of items) {
    if (film.type!=='movie'||!film.collectionId) continue;
    const id=String(film.collectionId).replace(/^(?:collection:)+/,'').replace(/^(\d+)$/,'tmdb:$1');
    groups.set(id,[...(groups.get(id)||[]),film]);
  }
  let removedFolders=0, duplicates=0;
  const affected=[];
  for(const [id,members] of groups){
    const unique=uniqueCollectionFilms(members);
    duplicates+=members.length-unique.length;
    if(members.length>=2&&unique.length<2) {removedFolders++;affected.push({id,title:members[0].name,entries:members.length});}
    for(const film of unique) assert.ok(members.includes(film));
  }
  console.log('Collection variant audit:',JSON.stringify({duplicates,removedFolders,affected}));
});
