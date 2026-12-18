import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entryHidden } from './chart-entry.ts';

test('the default hides the entry for a man alone', () => {
  assert.equal(entryHidden('male', ['male']), true);
  assert.equal(entryHidden('female', ['male']), false);
  assert.equal(entryHidden('other', ['male']), false);
  assert.equal(entryHidden('unknown', ['male']), false);
});
test('an empty list shows it to everyone', () => {
  for (const sex of ['male', 'female', 'other', 'unknown']) assert.equal(entryHidden(sex, []), false);
});
test('female in the list never hides it', () => {
  const all = ['male', 'other', 'unknown', 'female'];
  assert.equal(entryHidden('female', all), false);
  assert.equal(entryHidden('unknown', all), true);
  assert.equal(entryHidden('other', all), true);
});
test('a sex that cannot be read shows the entry', () => {
  assert.equal(entryHidden(undefined, ['male']), false);
  assert.equal(entryHidden(null, ['male']), false);
});
