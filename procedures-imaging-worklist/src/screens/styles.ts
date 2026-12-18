// The page's own look, in one place. Colours are Carbon's, so it sits with the rest of the app.
export const styles = `
[data-piw] { padding: 1rem 2rem 3rem; color: #161616; }
[data-piw] h1 { font-size: 2rem; font-weight: 400; margin: 0 0 1rem; }
[data-piw][data-panel-open="true"] { padding-right: 27rem; }
.piw-mocked { background: #fcf4d6; border: 1px dashed #b28600; padding: 0.75rem 1rem; margin-bottom: 1.5rem; }
.piw-mocked b { color: #684e00; }
.piw-tabs { display: flex; gap: 0.25rem; border-bottom: 1px solid #e0e0e0; margin-bottom: 1rem; }
.piw-tab { background: none; border: 0; border-bottom: 3px solid transparent; padding: 0.75rem 1rem; font: inherit; color: #525252; cursor: pointer; }
.piw-tab[aria-selected="true"] { color: #161616; font-weight: 600; border-bottom-color: #0f62fe; }
.piw-count { display: inline-block; margin-left: 0.5rem; min-width: 1.5rem; padding: 0 0.5rem; border-radius: 1rem; background: #e0e0e0; font-size: 0.75rem; text-align: center; }
.piw-tools { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; margin-bottom: 1rem; }
.piw-tools input[type="search"], .piw-tools input[type="text"] { width: 20rem; height: 2.5rem; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; box-sizing: border-box; }
.piw-seg { display: inline-flex; border: 1px solid #8d8d8d; }
.piw-seg button { background: #fff; border: 0; padding: 0 1.25rem; height: 2.5rem; font: inherit; cursor: pointer; }
.piw-seg button[aria-pressed="true"] { background: #0f62fe; color: #fff; }
.piw-table { width: 100%; border-collapse: collapse; background: #fff; font-size: 0.875rem; }
.piw-table th { background: #e8e8e8; text-align: left; padding: 0.75rem 1rem; font-weight: 600; }
.piw-table td { padding: 0.75rem 1rem; border-bottom: 1px solid #e0e0e0; vertical-align: top; }
.piw-sub { display: block; font-size: 0.75rem; color: #525252; margin-top: 0.125rem; }
.piw-tag { display: inline-block; padding: 0.125rem 0.625rem; border-radius: 1rem; background: #e0e0e0; font-size: 0.75rem; font-weight: 600; }
.piw-tag[data-urgency="STAT"] { background: #ffd7d9; color: #a2191f; }
.piw-tag[data-mocked] { background: #fcf4d6; color: #684e00; margin-left: 0.25rem; }
.piw-wait[data-over="stat"] { color: #da1e28; font-weight: 600; }
.piw-wait[data-over="routine"] { color: #8e6a00; font-weight: 600; }
.piw-wait i { color: #6f6f6f; }
.piw-actions { display: flex; flex-direction: column; gap: 0.25rem; align-items: flex-start; }
.piw-btn { font: inherit; padding: 0.5rem 1rem; border: 1px solid #8d8d8d; background: #fff; color: #161616; cursor: pointer; white-space: nowrap; }
.piw-btn[data-primary] { background: #0f62fe; border-color: #0f62fe; color: #fff; }
.piw-btn:disabled { background: #c6c6c6; border-color: #c6c6c6; color: #8d8d8d; cursor: not-allowed; }
.piw-empty { color: #525252; padding: 1rem 0; }
.piw-refused { color: #da1e28; margin: 0 0 1rem; }
.piw-panel { position: fixed; top: 3rem; right: 0; bottom: 0; width: 26rem; max-width: 100%; background: #fff; border-left: 1px solid #c6c6c6; box-shadow: -4px 0 12px rgba(0,0,0,0.15); overflow-y: auto; z-index: 9000; }
.piw-panel header { display: flex; justify-content: space-between; align-items: center; background: #e8e8e8; padding: 0.75rem 1rem; font-weight: 600; }
.piw-panel header button { border: 0; background: none; font-size: 1.25rem; cursor: pointer; }
.piw-panel-body { padding: 1rem; }
.piw-ro { margin-bottom: 1rem; }
.piw-ro label, .piw-field label, .piw-field legend { display: block; font-size: 0.75rem; color: #525252; margin-bottom: 0.25rem; padding: 0; }
.piw-field { margin-bottom: 1rem; border: 0; padding: 0; }
.piw-field input[type="datetime-local"], .piw-field textarea { width: 100%; box-sizing: border-box; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; padding: 0.5rem 0.75rem; }
.piw-field textarea { min-height: 5rem; }
.piw-field [data-invalid="true"] { outline: 2px solid #da1e28; }
.piw-field .piw-radio { display: block; margin: 0.25rem 0; }
.piw-error { color: #da1e28; font-size: 0.75rem; margin-top: 0.25rem; }
.piw-buttons { display: flex; }
.piw-buttons .piw-btn { flex: 1; padding: 1rem; }
`;
