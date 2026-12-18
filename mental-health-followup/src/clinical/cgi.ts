// Clinical Global Impression (spec rules G1 to G3). Guy 1976; not verified by the project owner.
export const CGI_SEVERITY_WORDS: Array<{ rule: 'G1'; value: number; words: string }> = [
  { rule: 'G1', value: 1, words: 'Normal, not at all ill' },
  { rule: 'G1', value: 2, words: 'Borderline mentally ill' },
  { rule: 'G1', value: 3, words: 'Mildly ill' },
  { rule: 'G1', value: 4, words: 'Moderately ill' },
  { rule: 'G1', value: 5, words: 'Markedly ill' },
  { rule: 'G1', value: 6, words: 'Severely ill' },
  { rule: 'G1', value: 7, words: 'Among the most extremely ill' },
];

export const CGI_IMPROVEMENT_WORDS: Array<{ rule: 'G2'; value: number; words: string }> = [
  { rule: 'G2', value: 1, words: 'Very much improved' },
  { rule: 'G2', value: 2, words: 'Much improved' },
  { rule: 'G2', value: 3, words: 'Minimally improved' },
  { rule: 'G2', value: 4, words: 'No change' },
  { rule: 'G2', value: 5, words: 'Minimally worse' },
  { rule: 'G2', value: 6, words: 'Much worse' },
  { rule: 'G2', value: 7, words: 'Very much worse' },
];

/** G3: the words of a value of 1 to 7; `null` for anything else (the page then shows the number alone). */
export function cgiWords(kind: string, value: number | null): string | null {
  if (value === null || !Number.isInteger(value)) return null;
  const k = kind.toLowerCase().replace(/^cgi[-_ ]?/, '');
  const table = k.startsWith('i') ? CGI_IMPROVEMENT_WORDS : k.startsWith('s') ? CGI_SEVERITY_WORDS : null;
  return table?.find((line) => line.value === value)?.words ?? null;
}
