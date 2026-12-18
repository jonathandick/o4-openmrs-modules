// Plants one of the spec's planted faults in a copy of the module, and prints the copy's folder.
//
//   node labour-care-guide/checks/faults/plant.mjs <fault number> <module folder> <copy's parent folder>
//
// The checks are written without reading the module's code, so a fault is planted through the
// names "The slice's interface" gives, and nothing else: a file of src/clinical/ is renamed to
// <name>.orig.ts and a new file of the same name passes everything through except the one wrong
// thing. Every other file of the module imports the faulty one in its place.
//
// Faults 7, 11, 12, 13 and 15 are in what is not built yet, or in the screens, whose code the
// checks do not read; they cannot be planted here (see ../README.md). Fault 14 is planted in
// the browser instead (browser/support.ts, LCG_PLANT=14): every observation's time is replaced
// by the time of saving on its way to the backend.
//
// Amendment 1: faults 18, 19 and 21 to 25 are planted in `buildGrid` (grid.ts), by changing the
// values of each cell it gives; fault 32 in `secondStageAlert` (second-stage.ts). Both shapes
// are the ones ../clinical/amendment-1.mts fixes. Faults 22 and 23 are screen faults in the spec's
// check plan; planted here they are their pure half (every value of an alerting cell an alert; at
// most three values a cell), and their screen half waits for the code. Faults 26, 27, 28 and 35
// are planted in the browser (LCG_PLANT, browser/support.ts); 17, 20, 29 to 31, 33, 34 and 36 to
// 38 are in the screens or the data folder, whose code these checks do not read.
//
// Amendment 2 names no pure function, so none of its faults is planted here. Faults 39, 41 and 44
// are planted in the browser through the site's settings file and 56 through what is sent to the
// backend (LCG_PLANT, browser/support.ts); the rest need the module's code (see ../README.md).
import { cpSync, existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const [n, from, parent] = process.argv.slice(2);
if (!n || !from || !parent) {
  console.error('usage: plant.mjs <fault number> <module folder> <copy\'s parent folder>');
  process.exit(2);
}

/** @param {string} file @param {(orig: string) => string} body */
function wrap(dir, file, body) {
  const path = join(dir, 'src', 'clinical', file);
  const orig = file.replace(/\.ts$/, '.orig.ts');
  if (!existsSync(path)) throw new Error(`no ${file} in src/clinical/`);
  renameSync(path, join(dir, 'src', 'clinical', orig));
  writeFileSync(path, `// Planted fault ${n}: not the module's code.\nexport * from './${orig}';\n${body(`./${orig}`)}`);
}

/** isAlert passes through except where `wrong` says otherwise. */
const alertFault = (wrong) => (orig) =>
  `import { isAlert as right } from '${orig}';\n` +
  `export function isAlert(key: string, value: number | string): boolean {\n` +
  `  const w = (${wrong})(key, value);\n  return w === undefined ? right(key, value) : w;\n}\n`;

/** ALERT_TABLE or TIME_RULES with one line changed. */
const tableFault = (name, change) => (orig) =>
  `import { ${name} as right } from '${orig}';\n` +
  `export const ${name} = right.map((line: any) => (${change})(line));\n`;

/** buildGrid passes through, then each cell's values are changed by `change(values, context)`. */
const gridFault = (change) => (orig) =>
  `import { buildGrid as right } from '${orig}';\n` +
  `export function buildGrid(...args: any[]): any {\n` +
  `  const g: any = (right as any)(...args);\n` +
  `  const obs: any[] = args[2] ?? [];\n` +
  `  for (const r of g.rows ?? []) for (const c of r.cells ?? []) {\n` +
  `    const stage = (g.columns ?? []).find((x: any) => x.start === c.column)?.stage;\n` +
  `    c.values = (${change})(c.values ?? [], { obs, stage, key: r.key });\n` +
  `  }\n  return g;\n}\n`;

const faults = {
  // 1. FHR alerts at "under 110 or over 160" (160 itself missed).
  1: ['alerts.ts', alertFault(`(k, v) => (k === 'baselineFhr' ? Number(v) < 110 || Number(v) > 160 : undefined)`)],
  // 2. Temperature alerts at 38.0 and over.
  2: ['alerts.ts', alertFault(`(k, v) => (k === 'temperature' ? Number(v) < 35 || Number(v) >= 38 : undefined)`)],
  // 3. Contractions alert at "under 2" (2 itself missed).
  3: ['alerts.ts', alertFault(`(k, v) => (k === 'contractionsPer10Min' ? Number(v) < 2 || Number(v) > 5 : undefined)`)],
  // 4. Fetal position T is not an alert, as in the Guide's first draft.
  4: ['alerts.ts', alertFault(`(k, v) => (k === 'fetalPosition' ? v === 'P' : undefined)`)],
  // 5. Descent 5/5 is shown as an alert.
  5: ['alerts.ts', alertFault(`(k, v) => (k === 'descent' && v === '5/5' ? true : undefined)`)],
  // 6. The 7 cm limit is 4 hours.
  6: ['alert-table.ts', tableFault('TIME_RULES', `(l) => (l.rule === 'C3' ? { ...l, hours: 4 } : l)`)],
  // 8. The second-stage limit ignores parity and is 3 hours for everyone.
  8: ['alert-table.ts', tableFault('TIME_RULES', `(l) => (l.rule === 'C6' ? { ...l, hoursMultiparous: 3 } : l)`)],
  // 9. The printed "Alert" column for pulse reads "<50, ≥120" while the rule is unchanged.
  9: ['alert-table.ts', tableFault('ALERT_TABLE', `(l) => (l.key === 'pulse' ? { ...l, printed: '<50, ≥120' } : l)`)],
  // 10. An empty field is saved as an observation of 0.
  10: [
    'entry.ts',
    (orig) =>
      `import { readNumber as right } from '${orig}';\n` +
      `export function readNumber(key: string, typed: string): any {\n` +
      `  const r: any = right(key, typed);\n  return r && r.empty ? { value: 0 } : r;\n}\n`,
  ],
  // 16. The module starts at 4 cm.
  16: [
    'entry.ts',
    // Both places that keep 4 cm out: the start rule and the plausibility limit for the cervix.
    (orig) =>
      `import { readNumber as right } from '${orig}';\n` +
      `export function mayStart(dilatation: number): boolean {\n  return Number(dilatation) >= 4;\n}\n` +
      `export function readNumber(key: string, typed: string): any {\n` +
      `  return /cervi|dilat/i.test(key) && String(typed).trim() === '4' ? { value: 4 } : right(key, typed);\n}\n`,
  ],
  // 18. A cell shows only its latest value.
  18: ['grid.ts', gridFault(`(vs) => (vs.length ? [vs.reduce((a, b) => (b.time >= a.time ? b : a))] : vs)`)],
  // 19. A cell with an alert shows only the alerting value.
  19: ['grid.ts', gridFault(`(vs) => (vs.some((v) => v.alert) ? vs.filter((v) => v.alert) : vs)`)],
  // 21. A cell is ordered by time of saving.
  21: [
    'grid.ts',
    gridFault(`(vs, o) => [...vs].sort((a, b) => o.obs.findIndex((x) => x.uuid === a.uuid) - o.obs.findIndex((x) => x.uuid === b.uuid))`),
  ],
  // 22. Every value in a cell that holds an alert is red and circled (its pure half).
  22: ['grid.ts', gridFault(`(vs) => (vs.some((v) => v.alert) ? vs.map((v) => ({ ...v, alert: true })) : vs)`)],
  // 23. A cell shows at most three values and "+2 more" (its pure half: the rest are left out).
  23: ['grid.ts', gridFault(`(vs) => vs.slice(0, 3)`)],
  // 24. Two equal values in a cell are shown once.
  24: ['grid.ts', gridFault(`(vs) => vs.filter((v, i) => vs.findIndex((x) => String(x.value) === String(v.value)) === i)`)],
  // 25. In the second stage a cell shows one value, the one furthest from normal.
  25: [
    'grid.ts',
    gridFault(
      `(vs, o) => (o.stage === 'second' && vs.length > 1 ? [vs.reduce((a, b) => (Math.abs(Number(b.value) - 135) > Math.abs(Number(a.value) - 135) ? b : a))] : vs)`,
    ),
  ],
  // 32. The second-stage alert goes on being raised after a transfer (the ending is ignored).
  32: [
    'second-stage.ts',
    (orig) =>
      `import { secondStageAlert as right } from '${orig}';\n` +
      `export function secondStageAlert(parity: number, pushingBeganAt: number, now: number, endedAt?: number): any {\n` +
      `  return right(parity, pushingBeganAt, now);\n}\n`,
  ],
};

const fault = faults[/** @type {keyof typeof faults} */ (n)];
if (!fault) {
  console.error(`Fault ${n} cannot be planted by this script (see ../README.md).`);
  process.exit(2);
}
const copy = resolve(parent, `fault-${n}`, basename(resolve(from)));
mkdirSync(copy, { recursive: true });
cpSync(resolve(from), copy, {
  recursive: true,
  filter: (src) => !src.split(/[\\/]/).includes('node_modules'),
});
wrap(copy, fault[0], fault[1]);
console.log(copy);
