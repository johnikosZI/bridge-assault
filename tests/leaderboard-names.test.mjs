import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkName } from '../telemetry-server/nameFilter.mjs';

const BAD = ['fuck', 'FuUuCk', 'f.u.c.k', 'f u c k', 'Sh1t', 'b!tch', 'BigAss', 'ass', 'Kill Me', 'n1gga', 'hitler88',
  'p0rn', 'ur a loser', 'stupid head', 'Ki11er', 'fart', 't1ts', 'boooob', 'a s s h o l e', '5ex', 'KKK', 'Phuck_U'];
const OK = ['Bridge Assault', 'Titan', 'Johnny', 'Speedy', 'Peacock', 'Skillz', 'Farther', 'Classy', 'Bob',
  'Grape Ape', 'Sussex', 'Ashton', 'Stardust', 'Kyle_99', 'Mia', 'Captain.Rex', 'Assassin', 'Cassandra', 'Dad',
  'Bass Boss', 'Scott', 'Basement', 'Shoe', 'Pass', 'Method', 'Egypt', 'Hoard', 'Simpson', 'Torpedo Tim'];

test('derogatory names are refused, including look-alike spellings', () => {
  for (const n of BAD) assert.ok(checkName(n).error, `${n} should be refused`);
});

test('ordinary names that contain a blocked word still pass', () => {
  for (const n of OK) assert.equal(checkName(n).name, n, `${n} should pass`);
});

test('names are tidied and limited to safe characters', () => {
  assert.equal(checkName('  Rex   Ranger ').name, 'Rex Ranger');
  assert.ok(checkName('ab').error);
  assert.ok(checkName('a'.repeat(17)).error);
  assert.ok(checkName('<script>').error);
  assert.ok(checkName('1234').error);
});
