import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');

test('catalog artwork keeps stable cached URLs while racing independent alternatives', () => {
  const start = source.indexOf('const CatalogArtwork');
  const end = source.indexOf('const localArtworkForItem', start);
  const block = source.slice(start, end);
  assert.ok(block.includes('cachePolicy="memory-disk"'));
  assert.ok(block.includes('transition={transition}'));
  assert.ok(block.includes('recyclingKey={String(primary || fallback || remoteUrl)}'));
  assert.ok(block.includes('priority={transition === 0 && !deferSpeculative'));
});

test('main horizontal catalog keeps Android edge posters mounted without duplicate props', () => {
  const start = source.indexOf('const HorizontalCatalog');
  const end = source.indexOf('const StarPersonButton', start);
  const block = source.slice(start, end);
  assert.equal((block.match(/removeClippedSubviews={false}/g) || []).length, 1);
  assert.ok(block.includes('initialNumToRender={4}'));
  assert.ok(block.includes('maxToRenderPerBatch={2}'));
});


test('home limits initial poster rails and clips offscreen rows only on Android', () => {
  const start = source.indexOf('const HomeScreen = memo(function HomeScreen');
  const end = source.indexOf('type CategoryCardConfig', start);
  const block = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(block.includes("removeClippedSubviews={Platform.OS === 'android'}"));
  assert.ok(block.includes('initialNumToRender={2}'));
  assert.ok(block.includes('maxToRenderPerBatch={2}'));
  assert.ok(block.includes('windowSize={5}'));
  assert.ok(block.includes('.slice(0, 6)'));
});
