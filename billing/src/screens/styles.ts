// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.bl { color: #161616; padding: 1rem 1.5rem 3rem; }
.bl h2 { font-size: 1.75rem; font-weight: 600; margin: 0 0 1rem; }
.bl h3 { font-size: 1.125rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.bl-layout { display: flex; gap: 1.5rem; align-items: flex-start; }
.bl-main { flex: 1; min-width: 0; }
.bl-notice { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.5rem 1rem; margin-bottom: 1rem; }
.bl-error-box { background: #fff1f1; border-left: 4px solid #da1e28; padding: 0.5rem 1rem; margin-bottom: 1rem; display: flex; gap: 1rem; align-items: center; justify-content: space-between; }
.bl button { font: inherit; cursor: pointer; padding: 0.375rem 0.875rem; border: 1px solid #0f62fe; background: #fff; color: #0f62fe; }
.bl button:disabled { cursor: not-allowed; color: #8d8d8d; border-color: #c6c6c6; background: #f4f4f4; }
.bl button.bl-primary { background: #0f62fe; color: #fff; }
.bl button.bl-primary:disabled { background: #c6c6c6; color: #8d8d8d; }
.bl-totals { display: flex; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap; }
.bl-total { flex: 1; min-width: 9rem; border: 1px solid #e0e0e0; padding: 0.75rem 1rem; }
.bl-total small { display: block; color: #525252; font-size: 0.875rem; }
.bl-total strong { font-size: 1.5rem; font-weight: 600; }
.bl-red { color: #da1e28; font-weight: 600; }
.bl-tabs { display: flex; gap: 0.5rem; border-bottom: 1px solid #e0e0e0; margin-bottom: 1rem; }
.bl .bl-tab { border: 0; border-bottom: 3px solid transparent; background: none; color: #525252; padding: 0.75rem 1rem; }
.bl .bl-tab[aria-selected="true"] { border-bottom-color: #0f62fe; color: #161616; font-weight: 600; }
.bl-count { background: #e0e0e0; border-radius: 1rem; padding: 0 0.5rem; font-size: 0.75rem; margin-left: 0.375rem; }
.bl-empty { padding: 0.75rem 1rem; color: #525252; }
.bl-table { border-collapse: collapse; width: 100%; font-size: 0.875rem; margin-bottom: 1.5rem; }
.bl-table th, .bl-table td { border-top: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; text-align: left; vertical-align: top; }
.bl-table th { background: #f4f4f4; font-weight: 600; }
.bl-table .bl-num { text-align: right; white-space: nowrap; }
.bl-quiet { color: #525252; font-size: 0.875rem; display: block; }
.bl-tag { display: inline-block; font-size: 0.75rem; padding: 0.125rem 0.5rem; border-radius: 1rem; background: #e0e0e0; color: #161616; white-space: nowrap; }
.bl-tag[data-status="partlyPaid"] { background: #fddc69; color: #483700; }
.bl-tag[data-status="paid"] { background: #a7f0ba; color: #044317; }
.bl-tag[data-status="waived"] { background: #d0e2ff; color: #002d9c; }
.bl-figures { display: flex; gap: 1.5rem; margin-bottom: 1rem; flex-wrap: wrap; align-items: baseline; }
.bl-figures strong { font-size: 1.5rem; }
.bl-panel { width: 28rem; flex: none; background: #fff; border: 1px solid #e0e0e0; position: sticky; top: 1rem; }
.bl-panel > header { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; background: #f4f4f4; font-weight: 600; }
.bl-panel-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.875rem; }
.bl-panel-body label, .bl-panel-body legend { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.bl-panel-body fieldset { border: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; margin: 0; }
.bl-panel-body input[type="text"], .bl-panel-body select { box-sizing: border-box; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; width: 100%; height: 2.5rem; }
.bl-panel-body [aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.bl-radios label { display: flex; align-items: center; gap: 0.5rem; color: #161616; font-size: 1rem; cursor: pointer; margin: 0.25rem 0; }
.bl-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.bl-summary { background: #f4f4f4; padding: 0.625rem 0.875rem; font-size: 0.875rem; }
.bl-buttons { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.bl-buttons button { flex: 1; }
.bl-line { display: grid; grid-template-columns: 1fr 5rem; gap: 0.5rem; padding: 0.5rem; border: 1px solid #e0e0e0; }
.bl-line-info { grid-column: 1 / -1; display: flex; gap: 0.75rem; align-items: center; justify-content: space-between; font-size: 0.875rem; }
`;
