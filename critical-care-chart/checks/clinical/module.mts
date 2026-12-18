// Where the checks find the module's clinical folder and the spec.
//
// The module is the folder named by CCC_MODULE_DIR, or this module's own folder when it is not set.
// The spec is always this folder's own: the checks compare the module with the spec's text.
//
// Only what "The interface a checks session needs" of the spec names is used: `ROWS_TABLE` of
// `src/clinical/rows-table.ts`, and `outOfRange`, `meanArterialPressure`, `urinePerKgPerHour`,
// `fluidLines`, `columnOf` and `fluidDayOf`. The spec lists the functions after `rows-table.ts`
// without saying which file of `src/clinical/` exports each, so every `.ts` file there (not tests)
// is loaded and each name is taken from whichever exports it.
//
// The clock's zone is Asia/Kolkata (UTC+05:30) unless CCC_TZ says otherwise: a clock hour worked
// out in UTC by mistake then starts at half past and is caught.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env['TZ'] = process.env['CCC_TZ'] ?? 'Asia/Kolkata';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['CCC_MODULE_DIR'] ?? ownModuleDir);
const clinicalDir = join(moduleDir, 'src', 'clinical');

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(clinicalDir, file)).href)) as Record<string, unknown>;
}

const exported: Record<string, unknown> = { ...(await load('rows-table.ts')) };
for (const file of readdirSync(clinicalDir).sort()) {
  if (!file.endsWith('.ts') || file.endsWith('.test.ts') || file.endsWith('.d.ts') || file === 'rows-table.ts') continue;
  try {
    for (const [name, value] of Object.entries(await load(file))) if (!(name in exported)) exported[name] = value;
  } catch {
    // A file that does not load on its own in Node (one that draws, say) holds none of the names.
  }
}
function named<T>(name: string): T {
  const value = exported[name];
  if (value === undefined) throw new Error(`src/clinical/ exports no "${name}" (the spec's interface names it)`);
  return value as T;
}

export interface RowLine {
  row: number;
  key: string;
  label: string;
  unit: string;
  moduleLimits: unknown;
  outOfRange: unknown;
  printed: string;
  source: string;
}

export const ROWS_TABLE = named<RowLine[]>('ROWS_TABLE');
export const outOfRange = named<(key: string, value: number | string) => unknown>('outOfRange');
export const meanArterialPressure = named<(systolic: number, diastolic: number) => unknown>('meanArterialPressure');
export const urinePerKgPerHour = named<(urineMl: number, weightKg?: number | null) => unknown>('urinePerKgPerHour');
export const fluidLines = named<(observations: FluidObservation[], dayStart: number) => unknown>('fluidLines');
export const columnOf = named<(time: number) => unknown>('columnOf');
export const fluidDayOf = named<(time: number, startsAt: string) => unknown>('fluidDayOf');

/**
 * An observation as the checks give it to `fluidLines` (the spec does not say; README, "Shapes the
 * checks assume"): its row's key, its value, its time of observation in milliseconds.
 */
export interface FluidObservation {
  key: string;
  value: number;
  time: number;
}

// ---- Reading what the functions give, leniently where the spec does not fix the shape ----

/** A time given back as milliseconds, a Date, or text (`YYYY-MM-DDTHH:MM`, local), as milliseconds. */
export function asMs(x: unknown): number {
  if (typeof x === 'number') return x;
  if (x instanceof Date) return x.getTime();
  if (typeof x === 'string') return /^\d+$/.test(x) ? Number(x) : Date.parse(x.length <= 16 ? `${x}:00` : x);
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    for (const k of ['start', 'column', 'time']) if (k in o) return asMs(o[k]);
  }
  return Number.NaN;
}

/** A local time, "2026-03-10 08:20", as milliseconds in the checks' zone. */
export const t = (local: string): number => Date.parse(local.replace(' ', 'T') + ':00');

/** A number given back as a number, as text ("+100", "0.37"), or as `{ value }`. */
export function asNumber(x: unknown): number | undefined {
  if (x === null || x === undefined || x === '') return undefined;
  if (typeof x === 'number') return Number.isNaN(x) ? undefined : x;
  if (typeof x === 'string') return Number(x.replace('−', '-'));
  if (typeof x === 'object' && 'value' in (x as object)) return asNumber((x as { value: unknown }).value);
  return Number.NaN;
}

export interface Lines {
  inThisHour?: unknown;
  outThisHour?: unknown;
  balanceThisHour?: unknown;
  runningBalance?: unknown;
}

/** The four fluid lines `fluidLines` gives for the column starting at `column`, if any. */
export function linesAt(result: unknown, column: number): Lines | undefined {
  const entries: [unknown, unknown][] =
    result instanceof Map
      ? [...result.entries()]
      : Array.isArray(result)
        ? result.map((r) => [r, r])
        : result && typeof result === 'object'
          ? Object.entries(result as Record<string, unknown>)
          : [];
  for (const [k, v] of entries) if (asMs(k) === column) return v as Lines;
  return undefined;
}

/** A column shows nothing: no line, or all four empty. */
export const showsNothing = (l: Lines | undefined): boolean =>
  l === undefined ||
  [l.inThisHour, l.outThisHour, l.balanceThisHour, l.runningBalance].every((v) => asNumber(v) === undefined);

// ---- The spec's text ----

export const specText = readFileSync(join(ownModuleDir, 'specs', 'critical-care-chart.md'), 'utf8');

/** The rows of the markdown table that follows the heading, as trimmed cells. */
export function tableAfter(heading: string): string[][] {
  const start = specText.indexOf(`\n${heading}\n`);
  if (start < 0) throw new Error(`The spec has no heading "${heading}"`);
  const rows: string[][] = [];
  let inTable = false;
  for (const line of specText.slice(start + heading.length + 2).split('\n')) {
    if (line.startsWith('|')) {
      inTable = true;
      rows.push(line.slice(1, line.endsWith('|') ? -1 : undefined).split('|').map((c) => c.trim()));
    } else if (inTable) break;
  }
  return rows.slice(2); // the heading row and the |---| row
}
