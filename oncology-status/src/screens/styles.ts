// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.onc { padding: 1rem 1.5rem 3rem; color: #161616; }
.onc h2 { font-size: 1.75rem; font-weight: 600; margin: 0 0 1rem; }
.onc h3 { font-size: 0.875rem; font-weight: 600; color: #525252; margin: 0 0 0.5rem; text-transform: uppercase; letter-spacing: 0.02em; }
.onc p { margin: 0 0 0.5rem; }
.onc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr)); gap: 1rem; }
.onc-card { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; display: flex; flex-direction: column; gap: 0.25rem; }
.onc-wide { grid-column: 1 / -1; }
.onc-big { font-size: 1.5rem; font-weight: 600; }
.onc-red { color: #da1e28; font-weight: 600; }
.onc-blue { color: #0f62fe; font-weight: 600; }
.onc-green { color: #198038; font-weight: 600; }
.onc-quiet { font-size: 0.875rem; color: #525252; }
.onc-tag { display: inline-block; font-size: 0.75rem; padding: 0.125rem 0.5rem; border-radius: 1rem; background: #e0e0e0; color: #161616; margin-left: 0.5rem; }
.onc-tag[data-tone="red"] { background: #ffd7d9; color: #750e13; }
.onc-tag[data-tone="blue"] { background: #d0e2ff; color: #002d9c; }
.onc-tag[data-tone="green"] { background: #a7f0ba; color: #044317; }
.onc-actions { display: flex; gap: 0.5rem; margin-top: 0.5rem; flex-wrap: wrap; }
.onc-actions button { cursor: pointer; padding: 0.5rem 1rem; border: 1px solid #0f62fe; background: #fff; color: #0f62fe; font: inherit; }
.onc-table { border-collapse: collapse; width: 100%; font-size: 0.875rem; margin-top: 0.5rem; }
.onc-table th, .onc-table td { border-bottom: 1px solid #e0e0e0; padding: 0.375rem 0.5rem; text-align: left; vertical-align: top; }
.onc-table th { background: #f4f4f4; font-weight: 600; }
.onc-note { margin-top: 1rem; font-size: 0.875rem; color: #525252; }
.onc-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.onc-banner { background: #f4f4f4; border-left: 4px solid #0f62fe; padding: 0.75rem 1rem; margin-bottom: 1rem; }
.onc-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.onc-form .onc-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.onc-form input[type="date"], .onc-form input[type="text"], .onc-form input[type="number"], .onc-form select, .onc-form textarea { box-sizing: border-box; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; width: 100%; }
.onc-form input, .onc-form select { height: 2.5rem; }
.onc-form textarea { padding: 0.5rem 1rem; min-height: 4rem; }
.onc-form [aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.onc-radios { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; }
.onc-radios label { display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer; }
.onc-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.onc-summary { background: #f4f4f4; padding: 0.75rem 1rem; }
.onc-buttons { display: flex; margin-top: 1rem; }
.onc-buttons button { flex: 1; }
`;
