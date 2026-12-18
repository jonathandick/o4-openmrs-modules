// Rules G1 to G3 of the spec, through what its interface gives `src/clinical/cgi.ts`: the tables
// CGI_SEVERITY_WORDS and CGI_IMPROVEMENT_WORDS, and cgiWords(kind, value). Pure. Not proven by
// planted faults (a demonstration). The words are compared without regard to case or spacing.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CGI_IMPROVEMENT_WORDS, CGI_SEVERITY_WORDS, cgiWords, tableLines, tableWords } from './module.mts';

const plain = (s: string | null | undefined): string | null | undefined =>
  typeof s === 'string' ? s.toLowerCase().replace(/\s+/g, ' ').trim() : s;

const severity: [number, string][] = [
  [1, 'Normal, not at all ill'],
  [2, 'Borderline mentally ill'],
  [3, 'Mildly ill'],
  [4, 'Moderately ill'],
  [5, 'Markedly ill'],
  [6, 'Severely ill'],
  [7, 'Among the most extremely ill'],
];
const improvement: [number, string][] = [
  [1, 'Very much improved'],
  [2, 'Much improved'],
  [3, 'Minimally improved'],
  [4, 'No change'],
  [5, 'Minimally worse'],
  [6, 'Much worse'],
  [7, 'Very much worse'],
];

describe('G1: CGI-S', () => {
  test('CGI_SEVERITY_WORDS has one line per value 1 to 7, with Guy’s words', () => {
    assert.equal(tableLines(CGI_SEVERITY_WORDS).length, 7);
    for (const [v, words] of severity) assert.equal(plain(tableWords(CGI_SEVERITY_WORDS, v)), plain(words), `CGI-S ${String(v)}`);
  });
  test('each line names its rule, G1, where lines are objects', () => {
    for (const line of tableLines(CGI_SEVERITY_WORDS)) {
      if (line && typeof line === 'object') assert.equal((line as { rule?: unknown }).rule, 'G1');
    }
  });
  test('cgiWords gives the same words for 1 to 7', () => {
    for (const [v, words] of severity) assert.equal(plain(cgiWords('severity', v)), plain(words), `CGI-S ${String(v)}`);
  });
  test('2 is "Borderline mentally ill", not LIME’s "Suspected mentally ill" (C5)', () => {
    assert.equal(plain(cgiWords('severity', 2)), 'borderline mentally ill');
  });
});

describe('G2: CGI-I', () => {
  test('CGI_IMPROVEMENT_WORDS has one line per value 1 to 7, with Guy’s words', () => {
    assert.equal(tableLines(CGI_IMPROVEMENT_WORDS).length, 7);
    for (const [v, words] of improvement) assert.equal(plain(tableWords(CGI_IMPROVEMENT_WORDS, v)), plain(words), `CGI-I ${String(v)}`);
  });
  test('each line names its rule, G2, where lines are objects', () => {
    for (const line of tableLines(CGI_IMPROVEMENT_WORDS)) {
      if (line && typeof line === 'object') assert.equal((line as { rule?: unknown }).rule, 'G2');
    }
  });
  test('cgiWords gives the same words for 1 to 7', () => {
    for (const [v, words] of improvement) assert.equal(plain(cgiWords('improvement', v)), plain(words), `CGI-I ${String(v)}`);
  });
});

describe('G3: a value outside 1 to 7 has no words', () => {
  for (const kind of ['severity', 'improvement'] as const) {
    test(`${kind}: 0 (LIME’s "Not assessed"), 8, −1 and none give null`, () => {
      assert.equal(cgiWords(kind, 0), null);
      assert.equal(cgiWords(kind, 8), null);
      assert.equal(cgiWords(kind, -1), null);
      assert.equal(cgiWords(kind, null), null);
    });
  }
});
