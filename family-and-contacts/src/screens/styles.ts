// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.fc { padding: 1rem 1.5rem 3rem; color: #161616; }
.fc h2 { font-size: 1.75rem; font-weight: 600; margin: 0; }
.fc h3 { font-size: 1.125rem; font-weight: 600; margin: 1.5rem 0 0.75rem; }
.fc p { margin: 0 0 0.75rem; }
.fc-head { display: flex; align-items: center; gap: 0.75rem; margin: 0.5rem 0 1rem; }
.fc-head h2 { flex: 1; }
.fc-banner { padding: 0.875rem 1rem; margin-bottom: 0.75rem; border-left: 4px solid; font-size: 1rem; }
.fc-banner[data-tone="blue"] { background: #edf5ff; border-color: #0f62fe; }
.fc-banner[data-tone="amber"] { background: #fcf4d6; border-color: #f1c21b; }
.fc-red { color: #da1e28; font-weight: 600; }
.fc-quiet { font-size: 0.875rem; color: #525252; }
.fc-empty { font-style: italic; color: #525252; }
.fc-table { width: 100%; border-collapse: collapse; background: #fff; margin-bottom: 0.75rem; }
.fc-table th, .fc-table td { border: 1px solid #e0e0e0; padding: 0.625rem 0.75rem; text-align: left; vertical-align: top; }
.fc-table th { background: #e8e8e8; font-weight: 600; }
.fc-pill { display: inline-block; border-radius: 1rem; padding: 0.125rem 0.75rem; font-weight: 600; margin-right: 0.5rem; background: #fcf4d6; color: #684e00; }
.fc-pill[data-tone="grey"] { background: #e0e0e0; color: #393939; }
.fc-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.fc-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.fc-form .fc-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.fc-form input[type="text"], .fc-form input[type="date"], .fc-form select { width: 100%; box-sizing: border-box; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; height: 2.5rem; }
.fc-form input[aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.fc-radios { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; }
.fc-radios label { display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer; }
.fc-modes { display: flex; border: 1px solid #8d8d8d; }
.fc-modes button { flex: 1; padding: 0.75rem; border: 0; background: #fff; font: inherit; cursor: pointer; }
.fc-modes button[aria-pressed="true"] { background: #0f62fe; color: #fff; }
.fc-results { border: 1px solid #e0e0e0; background: #fff; margin-top: 0.5rem; }
.fc-result { display: block; width: 100%; text-align: left; padding: 0.625rem 0.75rem; border: 0; border-bottom: 1px solid #e0e0e0; border-left: 4px solid transparent; background: #fff; font: inherit; cursor: pointer; }
.fc-result[data-selected="true"] { background: #edf5ff; border-left-color: #0f62fe; }
.fc-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.fc-buttons { display: flex; margin-top: 1rem; }
.fc-buttons button { flex: 1; }
.fc-summary { background: #f4f4f4; padding: 0.75rem 1rem; }
.fc-summary div { margin-bottom: 0.25rem; }
`;
