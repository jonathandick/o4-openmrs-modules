// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.pd { color: #161616; padding: 1rem 1.5rem 3rem; }
.pd h2 { font-size: 1.75rem; font-weight: 600; margin: 0 0 1rem; }
.pd h3 { font-size: 1.125rem; font-weight: 600; margin: 1.25rem 0 0.5rem; }
.pd-layout { display: flex; gap: 1.5rem; align-items: flex-start; }
.pd-main { flex: 1; min-width: 0; }
.pd-notice { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.5rem 1rem; margin-bottom: 0.75rem; }
.pd-notice-red { background: #fff1f1; border-left: 4px solid #da1e28; padding: 0.5rem 1rem; margin-bottom: 0.75rem; }
.pd-notice-blue { background: #edf5ff; border-left: 4px solid #0f62fe; padding: 0.5rem 1rem; margin-bottom: 0.75rem; }
.pd-error-box { background: #fff1f1; border-left: 4px solid #da1e28; padding: 0.5rem 1rem; margin-bottom: 1rem; display: flex; gap: 1rem; align-items: center; justify-content: space-between; }
.pd button { font: inherit; cursor: pointer; padding: 0.375rem 0.875rem; border: 1px solid #0f62fe; background: #fff; color: #0f62fe; }
.pd button:disabled { cursor: not-allowed; color: #8d8d8d; border-color: #c6c6c6; background: #f4f4f4; }
.pd button.pd-primary { background: #0f62fe; color: #fff; }
.pd button.pd-primary:disabled { background: #c6c6c6; color: #8d8d8d; }
.pd button.pd-danger { border-color: #da1e28; color: #da1e28; }
.pd-search { margin-bottom: 1rem; max-width: 24rem; }
.pd-search label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.pd-search input, .pd-panel-body input[type="text"], .pd-panel-body select { box-sizing: border-box; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; width: 100%; height: 2.5rem; }
.pd-tabs { display: flex; gap: 0.5rem; border-bottom: 1px solid #e0e0e0; margin-bottom: 1rem; }
.pd .pd-tab { border: 0; border-bottom: 3px solid transparent; background: none; color: #525252; padding: 0.75rem 1rem; }
.pd .pd-tab[aria-selected="true"] { border-bottom-color: #0f62fe; color: #161616; font-weight: 600; }
.pd-count { background: #e0e0e0; border-radius: 1rem; padding: 0 0.5rem; font-size: 0.75rem; margin-left: 0.375rem; }
.pd-empty { padding: 0.75rem 1rem; color: #525252; }
.pd-table { border-collapse: collapse; width: 100%; font-size: 0.875rem; margin-bottom: 1.5rem; }
.pd-table th, .pd-table td { border-top: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; text-align: left; vertical-align: top; }
.pd-table th { background: #f4f4f4; font-weight: 600; }
.pd-quiet { color: #525252; font-size: 0.875rem; display: block; }
.pd-tag { display: inline-block; font-size: 0.75rem; padding: 0.125rem 0.5rem; border-radius: 1rem; background: #e0e0e0; color: #161616; white-space: nowrap; }
.pd-tag[data-status="toDispense"], .pd-tag[data-status="partlyDispensed"] { background: #fddc69; color: #483700; }
.pd-tag[data-status="paused"] { background: #d0e2ff; color: #002d9c; }
.pd-tag[data-status="done"], .pd-tag[data-status="dispensed"] { background: #a7f0ba; color: #044317; }
.pd-tag[data-status="declined"] { background: #ffd7d9; color: #750e13; }
.pd-panel { width: 32rem; flex: none; background: #fff; border: 1px solid #e0e0e0; position: sticky; top: 1rem; }
.pd-panel > header { padding: 0.75rem 1rem; background: #f4f4f4; font-weight: 600; }
.pd-panel-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.875rem; }
.pd-panel-body label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.pd-panel-body [aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.pd-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.pd-summary { background: #f4f4f4; padding: 0.625rem 0.875rem; font-size: 0.875rem; }
.pd-buttons { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.pd-card { border: 1px solid #e0e0e0; padding: 0.75rem; display: flex; flex-direction: column; gap: 0.5rem; }
.pd-card-head { display: flex; justify-content: space-between; gap: 0.5rem; align-items: baseline; }
.pd-figures { display: flex; gap: 1.5rem; flex-wrap: wrap; font-size: 0.875rem; }
.pd-figures strong { display: block; font-size: 1rem; }
.pd-events { font-size: 0.8125rem; display: flex; flex-direction: column; gap: 0.375rem; }
.pd-event { border-left: 3px solid #c6c6c6; padding-left: 0.5rem; }
.pd-event[data-counted="false"][data-kind="dispensed"] { border-left-color: #f1c21b; }
`;
