import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { categories, englishRules } from '../aigaio/language.js';

test('Aigaio offers English instructions and category labels while retaining Greek-only puzzles', async () => {
  const puzzles = JSON.parse(await readFile(new URL('../aigaio/puzzles.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(categories).sort(), Object.keys(puzzles).sort());
  for (const label of Object.values(categories)) assert.match(label, /^[a-z ]+$/i);
  for (const phrase of Object.values(puzzles).flat()) assert.match(phrase, /^[\p{Script=Greek} ]+$/u);
  assert.match(englishRules, /All answers are in Greek/);
});
