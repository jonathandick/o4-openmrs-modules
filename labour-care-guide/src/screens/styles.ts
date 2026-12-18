// The record's own look, in one place. Colours are Carbon's, so it sits with the rest of the app.
export const styles = `
.lcg { padding: 1rem 1.5rem 3rem; color: #161616; }
.lcg h2 { font-size: 1.75rem; font-weight: 400; margin: 0 0 1rem; }
.lcg p { margin: 0 0 0.75rem; }
.lcg-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; margin-bottom: 1rem; }
.lcg-header { display: flex; flex-wrap: wrap; gap: 1rem 2.5rem; }
.lcg-header dt { font-size: 0.875rem; color: #525252; }
.lcg-header dd { margin: 0.125rem 0 0; font-size: 1rem; }
.lcg-alerts { background: #fff1f1; border: 1px solid #da1e28; border-left-width: 4px; padding: 1rem 1.25rem; margin-bottom: 1rem; }
.lcg-alerts h3 { font-size: 1rem; font-weight: 600; margin: 0 0 0.5rem; }
.lcg-alerts ul { list-style: disc; margin: 0 0 0.5rem 1.25rem; }
.lcg-quiet { font-size: 0.875rem; color: #525252; }
.lcg-actions { margin-bottom: 1rem; }
.lcg-scroll { overflow-x: auto; }
.lcg-grid { border-collapse: collapse; background: #fff; font-size: 0.875rem; }
.lcg-grid th, .lcg-grid td { border: 1px solid #e0e0e0; padding: 0.5rem 0.75rem; text-align: center; min-width: 4.5rem; height: 2.5rem; white-space: nowrap; }
.lcg-grid th[scope="row"] { text-align: left; font-weight: 400; min-width: 12rem; }
.lcg-grid thead th { background: #f4f4f4; font-weight: 600; }
.lcg-grid .lcg-section th { background: #e0e0e0; text-align: left; font-weight: 600; text-transform: uppercase; letter-spacing: 0.02em; }
.lcg-grid .lcg-alert-column { color: #525252; font-weight: 400; }
.lcg-cell-alert { background: #fff1f1; }
.lcg-grid td { vertical-align: top; position: relative; }
.lcg-valuewrap { display: block; }
.lcg-value { display: block; width: fit-content; margin: 0 auto 0.125rem; padding: 0 0.5rem; border: 2px solid transparent; border-radius: 1rem; cursor: pointer; white-space: nowrap; }
.lcg-value[data-alert="true"] { color: #da1e28; font-weight: 600; border-color: #da1e28; }
.lcg-value[data-voided="true"] { text-decoration: line-through; color: #6f6f6f; }
.lcg-detail { position: fixed; z-index: 7500; background: #161616; color: #fff; font-size: 0.8125rem; padding: 0.375rem 0.625rem; white-space: nowrap; text-align: left; }
.lcg-detail button { display: block; margin-top: 0.375rem; background: #fff; color: #161616; border: 0; padding: 0.25rem 0.5rem; cursor: pointer; font: inherit; }
.lcg-due { display: block; color: #0f62fe; font-size: 0.75rem; font-style: italic; }
.lcg-ended { cursor: pointer; }
.lcg-ended[data-voided="true"] { text-decoration: line-through; color: #6f6f6f; }
.lcg-plan-text { text-align: left; white-space: pre-wrap; font-size: 0.8125rem; padding: 0.25rem; background: #f4f4f4; min-width: 12rem; }
.lcg-earlier { border: 1px dashed #8d8d8d; padding: 0.75rem 1rem; margin-bottom: 1rem; }
.lcg-radio { display: block; margin: 0.25rem 0; font-size: 0.875rem; color: #161616; }
.lcg-warning { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.5rem 0.75rem; margin: 0.5rem 0; font-size: 0.875rem; }
.lcg-field select { width: 100%; height: 2.5rem; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.lcg-field select[data-alert="true"] { outline: 2px solid #da1e28; }
.lcg-form { max-width: 34rem; }
.lcg-field { margin-bottom: 1rem; }
.lcg-field label, .lcg-field legend { display: block; font-size: 0.75rem; color: #525252; margin-bottom: 0.375rem; }
.lcg-field input[type="text"], .lcg-field input[type="datetime-local"], .lcg-field textarea { width: 100%; box-sizing: border-box; height: 2.5rem; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.lcg-field textarea { height: 4.5rem; padding-top: 0.5rem; }
.lcg-field input[data-alert="true"] { outline: 2px solid #da1e28; }
.lcg-field fieldset { border: 0; padding: 0; margin: 0; }
.lcg-field .lcg-choice { display: inline-flex; align-items: center; gap: 0.375rem; margin-right: 1.25rem; font-size: 0.875rem; color: #161616; }
.lcg-red { color: #da1e28; font-size: 0.875rem; margin-top: 0.375rem; }
.lcg-panel { position: fixed; top: 3rem; right: var(--lcg-side-panel-width, 0px); bottom: 0; width: 28rem; max-width: 100vw; background: #fff; border-left: 1px solid #c6c6c6; box-shadow: -4px 0 12px rgba(0,0,0,0.15); z-index: 7000; display: flex; flex-direction: column; }
.lcg-panel-title { background: #e0e0e0; padding: 0.75rem 1rem; font-weight: 600; display: flex; justify-content: space-between; align-items: center; }
.lcg-panel-title button { border: 0; background: none; font-size: 1.25rem; cursor: pointer; }
.lcg-panel-body { padding: 1rem; overflow-y: auto; flex: 1; }
.lcg-panel-body h4 { font-size: 1rem; font-weight: 600; margin: 1rem 0 0.75rem; border-top: 1px solid #e0e0e0; padding-top: 1rem; }
.lcg-workspace-buttons { position: sticky; bottom: 0; display: grid; grid-template-columns: 1fr 1fr; background: #fff; margin: 1rem -1rem -1rem; }
.lcg-workspace-buttons button { max-width: none; width: 100%; }
.lcg-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
.lcg-panel-buttons { display: grid; grid-template-columns: 1fr 1fr; }
.lcg-panel-buttons button { max-width: none; width: 100%; }
`;
