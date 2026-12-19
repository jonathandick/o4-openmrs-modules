// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.ts { color: #161616; padding: 1rem 1.5rem 3rem; }
.ts h2 { font-size: 1.75rem; font-weight: 600; margin: 0 0 1rem; }
.ts h3 { font-size: 1.125rem; font-weight: 600; margin: 0; }
.ts-head { display: flex; gap: 1rem; align-items: center; margin-bottom: 1rem; }
.ts-head h2 { margin: 0; }
.ts-layout { display: flex; gap: 1.5rem; align-items: flex-start; }
.ts-main { flex: 1; min-width: 0; }
.ts-band { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.75rem 1rem; margin-bottom: 1rem; display: flex; gap: 1rem; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.ts-notice { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.5rem 1rem; margin-bottom: 1rem; }
.ts-notice a { color: #0f62fe; cursor: pointer; text-decoration: underline; }
.ts button { font: inherit; cursor: pointer; padding: 0.375rem 0.875rem; border: 1px solid #0f62fe; background: #fff; color: #0f62fe; }
.ts button:disabled { cursor: not-allowed; color: #8d8d8d; border-color: #c6c6c6; background: #f4f4f4; }
.ts button.ts-primary { background: #0f62fe; color: #fff; }
.ts button.ts-primary:disabled { background: #c6c6c6; color: #8d8d8d; }
.ts button.ts-danger { border-color: #da1e28; color: #da1e28; }
.ts-days { display: flex; gap: 0.5rem; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; }
.ts-days input[type="date"] { height: 2.25rem; padding: 0 0.5rem; font: inherit; border: 1px solid #8d8d8d; }
.ts-section { background: #fff; border: 1px solid #e0e0e0; margin-bottom: 1rem; }
.ts-section > header { padding: 0.75rem 1rem; display: flex; gap: 1.5rem; flex-wrap: wrap; align-items: baseline; background: #f4f4f4; }
.ts-section[data-closed="true"] > header { background: #e8e8e8; }
.ts-quiet { color: #525252; font-size: 0.875rem; }
.ts-empty { padding: 0.75rem 1rem; color: #525252; }
.ts-table { border-collapse: collapse; width: 100%; font-size: 0.875rem; }
.ts-table { margin-bottom: 1.5rem; }
.ts-table caption { text-align: left; font-size: 1.125rem; font-weight: 600; padding-bottom: 0.5rem; }
.ts-table { table-layout: fixed; }
.ts-table.ts-list th:nth-child(1) { width: 7rem; } .ts-table.ts-list th:nth-child(2) { width: 14rem; } .ts-table.ts-list th:nth-child(4) { width: 11rem; } .ts-table.ts-list th:nth-child(5) { width: 11rem; } .ts-table.ts-list th:nth-child(6) { width: 18rem; }
.ts-table.ts-chart th:nth-child(1) { width: 11rem; } .ts-table.ts-chart th:nth-child(2) { width: 8rem; } .ts-table.ts-chart th:nth-child(4) { width: 11rem; } .ts-table.ts-chart th:nth-child(5) { width: 11rem; } .ts-table.ts-chart th:nth-child(6) { width: 18rem; }
.ts-table .ts-buttons { flex-wrap: wrap; } .ts-table .ts-buttons button { flex: none; }
.ts-table th, .ts-table td { border-top: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; text-align: left; vertical-align: top; }
.ts-table th { background: #fafafa; font-weight: 600; }
.ts-table tr[data-status="postponed"], .ts-table tr[data-status="cancelled"] { color: #6f6f6f; background: #fafafa; }
.ts-table tr[data-status="postponed"] .ts-struck, .ts-table tr[data-status="cancelled"] .ts-struck { text-decoration: line-through; }
.ts-table td.ts-actions { display: flex; gap: 0.375rem; flex-wrap: wrap; border-top: 1px solid #e0e0e0; }
.ts-red { color: #da1e28; font-weight: 600; }
.ts-amber { color: #8e6a00; font-weight: 600; }
.ts-tag { display: inline-block; font-size: 0.75rem; padding: 0.125rem 0.5rem; border-radius: 1rem; background: #e0e0e0; color: #161616; }
.ts-tag[data-tone="blue"] { background: #d0e2ff; color: #002d9c; }
.ts-tag[data-tone="green"] { background: #a7f0ba; color: #044317; }
.ts-tag[data-tone="amber"] { background: #fddc69; color: #483700; }
.ts-tag[data-tone="red"] { background: #ffd7d9; color: #750e13; }
.ts-panel { width: 26rem; flex: none; background: #fff; border: 1px solid #e0e0e0; position: sticky; top: 1rem; }
.ts-panel > header { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; background: #f4f4f4; font-weight: 600; }
.ts-panel-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.875rem; }
.ts-panel-body label, .ts-panel-body legend { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.ts-panel-body fieldset { border: 0; padding: 0; margin: 0; }
.ts-panel-body input[type="date"], .ts-panel-body input[type="time"], .ts-panel-body input[type="datetime-local"], .ts-panel-body input[type="text"], .ts-panel-body select, .ts-panel-body textarea { box-sizing: border-box; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; width: 100%; height: 2.5rem; }
.ts-panel-body textarea { height: 4rem; padding: 0.5rem 0.75rem; }
.ts-panel-body [aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.ts-checks label, .ts-radios label { display: flex; align-items: center; gap: 0.5rem; color: #161616; font-size: 1rem; cursor: pointer; margin: 0.25rem 0; }
.ts-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.ts-summary { background: #f4f4f4; padding: 0.625rem 0.875rem; font-size: 0.875rem; }
.ts-buttons { display: flex; gap: 0.5rem; }
.ts-buttons button { flex: 1; }
.ts-view dt { color: #525252; font-size: 0.75rem; text-transform: uppercase; margin-top: 0.5rem; }
.ts-view dd { margin: 0; }
.ts-view-field { display: block; }
`;
