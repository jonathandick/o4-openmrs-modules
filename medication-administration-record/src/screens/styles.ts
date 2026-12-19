// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.mar { padding: 1rem 1.5rem 3rem; color: #161616; }
.mar h2 { font-size: 1.75rem; font-weight: 600; margin: 0; }
.mar p { margin: 0 0 0.75rem; }
.mar-head { display: flex; align-items: center; gap: 0.75rem; margin: 0.5rem 0 1rem; }
.mar-head h2 { flex: 1; }
.mar-head button { cursor: pointer; padding: 0.5rem 1rem; border: 1px solid #0f62fe; background: #fff; color: #0f62fe; font: inherit; }
.mar-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.mar-red { color: #da1e28; font-weight: 600; }
.mar-blue { color: #0f62fe; font-weight: 600; }
.mar-quiet { font-size: 0.875rem; color: #525252; }
.mar-summary { background: #f4f4f4; padding: 0.75rem 1rem; margin-bottom: 0.75rem; }
.mar-scroll { overflow-x: auto; }
.mar-grid { border-collapse: collapse; background: #fff; min-width: 100%; }
.mar-grid th, .mar-grid td { border: 1px solid #e0e0e0; padding: 0.25rem; text-align: center; vertical-align: top; font-size: 0.75rem; }
.mar-grid thead th { background: #e8e8e8; font-weight: 600; }
.mar-grid td[data-now="true"], .mar-grid th[data-now="true"] { background: #edf5ff; }
.mar-grid td { min-width: 3.5rem; }
.mar-grid .mar-order { min-width: 15rem; text-align: left; padding: 0.5rem 0.75rem; font-size: 0.875rem; background: #fff; }
.mar-order strong { display: block; font-size: 1rem; }
.mar-dose { display: block; width: 100%; box-sizing: border-box; padding: 0.25rem; border: 1px solid transparent; background: transparent; font: inherit; font-size: 0.75rem; text-align: center; color: inherit; }
button.mar-dose { cursor: pointer; border-color: currentColor; }
.mar-dose[data-dose-state="due"] { color: #0f62fe; font-weight: 600; background: #d0e2ff; }
.mar-dose[data-dose-state="missed"] { color: #da1e28; font-weight: 600; background: #fff1f1; }
.mar-dose[data-dose-state="givenOnTime"] { color: #198038; font-weight: 600; }
.mar-dose[data-dose-state="givenLate"] { color: #8e6a00; font-weight: 600; background: #fcf4d6; }
.mar-dose[data-dose-state="notGiven"], .mar-dose[data-dose-state="held"] { color: #525252; background: #e8e8e8; }
.mar-dose[data-dose-state="upcoming"] { color: #525252; }
.mar-other { display: block; margin-top: 0.25rem; color: #198038; font-weight: 600; }
.mar-other[data-status="notGiven"], .mar-other[data-status="held"] { color: #525252; }
.mar-records { display: block; font-weight: 400; color: #525252; }
.mar-key { display: flex; flex-wrap: wrap; gap: 0.5rem 1.5rem; margin: 0.75rem 0; font-size: 0.875rem; }
.mar-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.mar-form .mar-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.mar-form input[type="date"], .mar-form input[type="time"], .mar-form select, .mar-form textarea { box-sizing: border-box; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.mar-form select, .mar-form textarea { width: 100%; }
.mar-form input[type="date"], .mar-form input[type="time"], .mar-form select { height: 2.5rem; }
.mar-form textarea { padding: 0.5rem 1rem; min-height: 4rem; }
.mar-form [aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.mar-radios { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; }
.mar-radios label { display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer; }
.mar-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.mar-summary-order { background: #f4f4f4; padding: 0.75rem 1rem; }
.mar-buttons { display: flex; margin-top: 1rem; }
.mar-buttons button { flex: 1; }
`;
