import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const app = fs.readFileSync('App.tsx', 'utf8');
test('Back retains the native category, collection folder and catalog views without delayed offset jumps', () => {
  const collection = app.slice(app.indexOf('function CollectionBrowserScreen('), app.indexOf('function SearchScreen('));
  assert.doesNotMatch(collection, /scrollToOffset|contentOffset=|setTimeout\(|requestAnimationFrame\(/);
  assert.match(collection, /key="collection-folders"/);
  assert.match(collection, /selected && styles.categorySceneHidden/);
  assert.ok(collection.indexOf('key="collection-folders"') < collection.indexOf('{selected ? ('));
  assert.match(collection, /extraData=\{memberColumns\}/);
  assert.doesNotMatch(collection, /numColumns=|key=\{[^}]*Columns/);
  assert.match(collection, /setSelectedCollectionId\(null\)/);
  assert.match(app, /\{searchMounted \? \(/);
  assert.match(app, /activeTab !== 'search' && styles.categorySceneHidden/);
  assert.match(app, /activeTab !== 'categories' && styles.categorySceneHidden/);
  assert.match(app, /categorySceneHidden: \{ opacity: 0 \}/);
  assert.match(app, /initialNumToRender=\{CATEGORY_CARDS.length\}/);
});
