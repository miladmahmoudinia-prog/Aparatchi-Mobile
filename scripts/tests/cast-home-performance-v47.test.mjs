import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';

const app = await readFile(new URL('../../App.tsx', import.meta.url), 'utf8');

test('cast is deduplicated by normalized name even when only one copy has tmdb id', () => {
  const helperStart = app.indexOf('const dedupeCatalogPeople =');
  const helperEnd = app.indexOf('const personRoleTitle =', helperStart);
  const helper = app.slice(helperStart, helperEnd);
  assert.ok(helperStart > 0);
  const dedupe = vm.runInNewContext(stripTypeScriptTypes(helper)+';dedupeCatalogPeople',{
    normalizeComparableText: value => String(value||'').trim().toLowerCase(),
    personName: person => person.name || person.nameFa || 'Unknown',
    optimizedImageUrl: value=>value,
  });
  const result = dedupe([{id:'first',name:'Test Actor',role:'actor'},{id:'second',name:'TEST ACTOR',tmdbId:123,image:'https://example.test/a.jpg',role:'actor'}]);
  assert.equal(result.length,1);
  assert.equal(result[0].tmdbId,123);
  assert.ok(app.includes('dedupeCatalogPeople(item.people || []).sort'));

});

test('opening detail never reparses the full catalog as a recovery step', () => {
  const effectStart = app.indexOf('const summary = selectedItem;');
  const effectEnd = app.indexOf('downloadsRef.current = downloads;', effectStart);
  const effect = app.slice(effectStart, effectEnd);
  assert.ok(!effect.includes('loadContent(false, true)'));
  assert.ok(effect.includes('setTimeout(resolve, 350)'));
});

test('home keeps bounded rendering batches and avoids clipped nested rows', () => {
  const homeStart = app.indexOf('const HomeScreen =');
  const homeEnd = app.indexOf('type CategoryCard', homeStart);
  const home = app.slice(homeStart, homeEnd);
  assert.ok(home.includes('initialNumToRender={4}'));
  assert.ok(home.includes('updateCellsBatchingPeriod={32}'));
  assert.ok(home.includes('windowSize={5}'));
  assert.ok(home.includes('removeClippedSubviews={false}'));
});
