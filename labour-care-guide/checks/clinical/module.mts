// Where the checks find the module's clinical folder and this spec.
//
// The module is the folder named by LCG_MODULE_DIR, or this module's own folder when it is not
// set. The planted faults (../faults/) set it to a faulty copy. The spec is always this folder's
// own: the checks compare the module with the approved text, never with a copy of it.
//
// Only what "The slice's interface" of the spec names is imported: alert-table.ts, alerts.ts
// and entry.ts in src/clinical/, and the names they export there.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const checksDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const ownModuleDir = dirname(checksDir);
export const moduleDir = resolve(process.env['LCG_MODULE_DIR'] ?? ownModuleDir);

async function load(file: string): Promise<Record<string, unknown>> {
  return (await import(pathToFileURL(join(moduleDir, 'src', 'clinical', file)).href)) as Record<
    string,
    unknown
  >;
}

export type NumberRule = {
  kind: 'number';
  below?: number;
  atOrBelow?: number;
  atOrAbove?: number;
  above?: number;
};
export type Rule =
  | NumberRule
  | { kind: 'coded'; values: string[]; alertValues: string[] }
  | { kind: 'timeAtOneDilatation' }
  | { kind: 'never'; values: string[] };

export interface AlertLine {
  row: number;
  key: string;
  section: string;
  observation: string;
  recordedAs: string;
  howOftenFirstStage: string;
  howOftenSecondStage: string;
  alertWhen: string;
  source: string;
  rule: Rule;
  printed: string;
}

export interface TimeRule {
  rule: string;
  text: string;
  source: string;
  dilatation?: number;
  hours?: number;
  hoursNulliparous?: number;
  hoursMultiparous?: number;
}

const table = await load('alert-table.ts');
const alerts = await load('alerts.ts');
const entry = await load('entry.ts');

export const ALERT_TABLE = table['ALERT_TABLE'] as AlertLine[];
export const TIME_RULES = table['TIME_RULES'] as TimeRule[];
export const GUIDE_INSTRUCTION = table['GUIDE_INSTRUCTION'] as string;
export const isAlert = alerts['isAlert'] as (key: string, value: number | string) => boolean;
export const lineFor = alerts['lineFor'] as (key: string) => AlertLine | undefined;
export const readNumber = entry['readNumber'] as (
  key: string,
  typed: string,
) => { empty?: true; value?: number; refused?: unknown; min?: number; max?: number };
export const mayStart = entry['mayStart'] as (dilatation: number) => boolean;
export const refuseTime = entry['refuseTime'] as (
  observedAt: number,
  now: number,
  activeLabourDiagnosedAt?: number,
) => 'inTheFuture' | 'beforeActiveLabour' | null | undefined | '' | false;

/** The spec's text, from this folder. */
export const specText = readFileSync(join(ownModuleDir, 'specs', 'labour-care-guide.md'), 'utf8');

/** The rows of the markdown table that follows the heading, as trimmed cells. */
export function tableAfter(heading: string): string[][] {
  const start = specText.indexOf(`\n${heading}\n`);
  if (start < 0) throw new Error(`The spec has no heading "${heading}"`);
  const lines = specText.slice(start + heading.length + 2).split('\n');
  const rows: string[][] = [];
  let inTable = false;
  for (const line of lines) {
    if (line.startsWith('|')) {
      inTable = true;
      rows.push(
        line
          .slice(1, line.endsWith('|') ? -1 : undefined)
          .split('|')
          .map((c) => c.trim()),
      );
    } else if (inTable) break;
  }
  // Drop the heading row and the |---| row.
  return rows.slice(2);
}
