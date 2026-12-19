// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.mg { color: #161616; padding: 1rem 1.5rem 3rem; }
.mg h2 { font-size: 1.75rem; font-weight: 600; margin: 0 0 1rem; }
.mg h3 { font-size: 1.125rem; font-weight: 600; margin: 1rem 0 0.5rem; }
.mg-head { display: flex; gap: 1rem; align-items: center; margin-bottom: 1rem; }
.mg-head h2 { margin: 0; }
.mg-layout { display: flex; gap: 1.5rem; align-items: flex-start; }
.mg-main { flex: 1; min-width: 0; }
.mg-band { background: #fcf4d6; border: 1px dashed #f1c21b; padding: 0.75rem 1rem; margin-bottom: 1rem; display: flex; gap: 1rem; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.mg-notice { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.5rem 1rem; margin-bottom: 1rem; }
.mg-error-box { background: #fff1f1; border-left: 4px solid #da1e28; padding: 0.5rem 1rem; margin-bottom: 1rem; }
.mg button { font: inherit; cursor: pointer; padding: 0.375rem 0.875rem; border: 1px solid #0f62fe; background: #fff; color: #0f62fe; }
.mg button:disabled { cursor: not-allowed; color: #8d8d8d; border-color: #c6c6c6; background: #f4f4f4; }
.mg button.mg-primary { background: #0f62fe; color: #fff; }
.mg button.mg-primary:disabled { background: #c6c6c6; color: #8d8d8d; }
.mg-totals { display: flex; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap; }
.mg-total { flex: 1; min-width: 9rem; border: 1px solid #e0e0e0; padding: 0.75rem 1rem; }
.mg-total small { display: block; color: #525252; font-size: 0.875rem; }
.mg-total strong { font-size: 1.75rem; font-weight: 600; }
.mg-comps { border: 1px solid #e0e0e0; margin-bottom: 1rem; }
.mg-comp { display: grid; grid-template-columns: 9rem 8rem 16rem 1fr 6rem; gap: 0.75rem; align-items: center; padding: 0.5rem 1rem; border-top: 1px solid #e0e0e0; }
.mg-comp:first-child { border-top: 0; }
.mg-bar { background: #e0e0e0; height: 0.75rem; }
.mg-bar > span { display: block; height: 100%; background: #0f62fe; }
.mg-comp[data-state="full"] .mg-bar > span, .mg-comp[data-state="over"] .mg-bar > span { background: #da1e28; }
.mg-mono { font-family: ui-monospace, monospace; color: #525252; }
.mg-red { color: #da1e28; font-weight: 600; }
.mg-tabs { display: flex; gap: 0.5rem; border-bottom: 1px solid #e0e0e0; margin-bottom: 1rem; }
.mg .mg-tab { border: 0; border-bottom: 3px solid transparent; background: none; color: #525252; padding: 0.75rem 1rem; }
.mg .mg-tab[aria-selected="true"] { border-bottom-color: #0f62fe; color: #161616; font-weight: 600; }
.mg-count { background: #e0e0e0; border-radius: 1rem; padding: 0 0.5rem; font-size: 0.75rem; margin-left: 0.375rem; }
.mg-empty { padding: 0.75rem 1rem; color: #525252; }
.mg-table { border-collapse: collapse; width: 100%; font-size: 0.875rem; margin-bottom: 1.5rem; }
.mg-table th, .mg-table td { border-top: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; text-align: left; vertical-align: top; }
.mg-table th { background: #f4f4f4; font-weight: 600; }
.mg-quiet { color: #525252; font-size: 0.875rem; display: block; }
.mg-actions { display: flex; gap: 0.375rem; flex-wrap: wrap; }
.mg-tag { display: inline-block; font-size: 0.75rem; padding: 0.125rem 0.5rem; border-radius: 1rem; background: #e0e0e0; color: #161616; white-space: nowrap; }
.mg-tag[data-band="short"] { background: #a7f0ba; color: #044317; }
.mg-tag[data-band="medium"] { background: #fddc69; color: #483700; }
.mg-tag[data-band="long"], .mg-tag[data-tone="red"] { background: #ffd7d9; color: #750e13; }
.mg-panel { width: 26rem; flex: none; background: #fff; border: 1px solid #e0e0e0; position: sticky; top: 1rem; }
.mg-panel > header { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; background: #f4f4f4; font-weight: 600; }
.mg-panel-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.875rem; }
.mg-panel-body label, .mg-panel-body legend { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.mg-panel-body fieldset { border: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; margin: 0; }
.mg-panel-body input[type="text"], .mg-panel-body input[type="datetime-local"], .mg-panel-body select, .mg-panel-body textarea { box-sizing: border-box; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; width: 100%; height: 2.5rem; }
.mg-panel-body textarea { height: 4rem; padding: 0.5rem 0.75rem; }
.mg-panel-body [aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.mg-radios label, .mg-check { display: flex; align-items: center; gap: 0.5rem; color: #161616; font-size: 1rem; cursor: pointer; margin: 0.25rem 0; }
.mg-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.mg-summary { background: #f4f4f4; padding: 0.625rem 0.875rem; font-size: 0.875rem; }
.mg-buttons { display: flex; gap: 0.5rem; }
.mg-buttons button { flex: 1; }
.mg-view dt { color: #525252; font-size: 0.75rem; text-transform: uppercase; margin-top: 0.5rem; }
.mg-view dd { margin: 0; }
.mg-facts { display: grid; grid-template-columns: 12rem 1fr; gap: 0.25rem 1rem; margin: 0 0 1rem; }
.mg-facts dt { color: #525252; } .mg-facts dd { margin: 0; }
`;
