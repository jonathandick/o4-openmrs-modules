// The chart's own look, in one place. Colours are Carbon's, so it sits with the rest of the app.
export const styles = `
.cc { padding: 1rem 1.5rem 3rem; color: #161616; }
.cc h2 { font-size: 1.75rem; font-weight: 400; margin: 0 0 1rem; }
.cc p { margin: 0 0 0.75rem; }
.cc-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; margin-bottom: 1rem; }
.cc-box h3 { font-size: 1rem; font-weight: 600; margin: 0 0 0.75rem; }
.cc-header { display: flex; flex-wrap: wrap; gap: 1rem 2.5rem; }
.cc-header dt { font-size: 0.875rem; color: #525252; }
.cc-header dd { margin: 0.125rem 0 0; font-size: 1rem; }
.cc-quiet { font-size: 0.875rem; color: #525252; }
.cc-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; margin-bottom: 1rem; }
.cc-bar .cc-spacer { flex: 1; }
.cc-day { font-weight: 600; }
.cc-scroll { overflow-x: auto; max-width: 100%; }
.cc-grid { border-collapse: separate; border-spacing: 0; background: #fff; font-size: 0.875rem; border-top: 1px solid #e0e0e0; border-left: 1px solid #e0e0e0; }
.cc-grid th, .cc-grid td { border: 0; border-right: 1px solid #e0e0e0; border-bottom: 1px solid #e0e0e0; padding: 0.25rem 0.5rem; text-align: center; min-width: 4rem; height: 2.25rem; white-space: nowrap; vertical-align: middle; }
.cc-grid th, .cc-grid td { box-sizing: border-box; }
.cc-grid th[scope="row"], .cc-grid .cc-corner { text-align: left; font-weight: 400; width: 14rem; min-width: 14rem; max-width: 14rem; position: sticky; left: 0; background: #fff; z-index: 2; }
.cc-grid .cc-range, .cc-grid .cc-range-head { position: sticky; left: 14rem; width: 7rem; min-width: 7rem; max-width: 7rem; background: #fff; z-index: 2; }
.cc-grid thead .cc-corner, .cc-grid thead .cc-range-head { background: #f4f4f4; }
.cc-grid thead th { background: #f4f4f4; font-weight: 600; }
.cc-grid .cc-section th { background: #e0e0e0; text-align: left; font-weight: 600; }
.cc-section-name { position: sticky; left: 0.5rem; display: inline-block; }
.cc-grid .cc-range { color: #525252; font-size: 0.8125rem; }
.cc-grid tr[data-worked-out="true"] th { font-style: italic; }
.cc-grid td[data-current="true"], .cc-grid th[data-current="true"] { background-color: #edf5ff; }
.cc-grid td[data-has-out="true"] { background-color: #fff1f1; }
.cc-value { display: inline-block; margin: 0 0.125rem; padding: 0 0.5rem; border: 2px solid transparent; border-radius: 1rem; }
.cc-value[data-out-of-range="true"] { color: #da1e28; font-weight: 600; border-color: #da1e28; }
.cc-value[data-not-a-row-value="true"] { color: #6929c4; border: 1px dashed #6929c4; border-radius: 0; }
.cc-note { font-size: 0.8125rem; color: #525252; margin-top: 0.75rem; }
.cc-notchecked { font-size: 0.875rem; color: #6929c4; margin: 0.5rem 0; }
.cc-closed { background: #fcf4d6; border-left: 4px solid #f1c21b; padding: 0.75rem 1rem; margin-bottom: 1rem; }
.cc-form { max-width: 34rem; }
.cc-field { margin-bottom: 1rem; }
.cc-field label, .cc-field legend { display: block; font-size: 0.75rem; color: #525252; margin-bottom: 0.375rem; }
.cc-field input[type="text"], .cc-field input[type="datetime-local"], .cc-field select { width: 100%; box-sizing: border-box; height: 2.5rem; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.cc-field input[data-out-of-range="true"], .cc-field select[data-out-of-range="true"] { outline: 2px solid #da1e28; }
.cc-field input[data-refused="true"] { outline: 2px solid #da1e28; background: #fff1f1; }
.cc-field fieldset { border: 0; padding: 0; margin: 0; }
.cc-choice { display: inline-flex; align-items: center; gap: 0.375rem; margin-right: 1.25rem; font-size: 0.875rem; color: #161616; }
.cc-red { color: #da1e28; font-size: 0.875rem; margin-top: 0.375rem; }
.cc-map { background: #f4f4f4; padding: 0.5rem 0.75rem; font-size: 0.875rem; margin: 0 0 1rem; }
.cc-panel-body h4 { font-size: 1rem; font-weight: 600; margin: 1rem 0 0.75rem; border-top: 1px solid #e0e0e0; padding-top: 1rem; }
.cc-pair { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.75rem; }
.cc-pair2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.75rem; }
.cc-pair4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; }
.cc-workspace-buttons { position: sticky; bottom: 0; display: grid; grid-template-columns: 1fr 1fr; background: #fff; margin: 1rem -1rem -1rem; }
.cc-workspace-buttons button { max-width: none; width: 100%; }
`;
