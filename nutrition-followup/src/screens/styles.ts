// The module's own look, in one place. Colours are Carbon's, so it sits with the rest of the app.
export const styles = `
.nut { padding: 1rem 1.5rem 3rem; color: #161616; }
.nut h2 { font-size: 1.75rem; font-weight: 600; margin: 0; }
.nut h3 { font-size: 1.125rem; font-weight: 600; margin: 1.5rem 0 0.75rem; }
.nut p { margin: 0 0 0.75rem; }
.nut-head { display: flex; align-items: center; gap: 0.75rem; margin: 0.5rem 0 1rem; }
.nut-head h2 { flex: 1; }
.nut-status { padding: 0.875rem 1rem; margin-bottom: 0.75rem; border-left: 4px solid; font-size: 1rem; }
.nut-status[data-tone="blue"] { background: #edf5ff; border-color: #0f62fe; }
.nut-status[data-tone="green"] { background: #defbe6; border-color: #24a148; }
.nut-status[data-tone="red"] { background: #fff1f1; border-color: #da1e28; }
.nut-status[data-tone="amber"] { background: #fcf4d6; border-color: #8e6a00; }
.nut-red { color: #da1e28; font-weight: 600; }
.nut-amber { color: #8e6a00; font-weight: 600; }
.nut-green { color: #0e6027; font-weight: 600; }
.nut-quiet { font-size: 0.875rem; color: #525252; }
.nut-empty { font-style: italic; color: #525252; }
.nut-cards { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #e0e0e0; background: #fff; margin-bottom: 0.75rem; }
.nut-cards > div { padding: 0.875rem 1rem; }
.nut-cards > div + div { border-left: 1px solid #e0e0e0; }
.nut-cards small { display: block; color: #525252; font-size: 0.875rem; }
.nut-cards strong { display: block; font-size: 1.25rem; font-weight: 600; margin: 0.125rem 0; }
.nut-table { width: 100%; border-collapse: collapse; background: #fff; margin-bottom: 0.75rem; }
.nut-table th, .nut-table td { border: 1px solid #e0e0e0; padding: 0.625rem 1rem; text-align: left; vertical-align: top; }
.nut-table th { background: #e8e8e8; font-weight: 600; }
.nut-table .num { text-align: right; }
.nut-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.nut-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.nut-form h4 { font-size: 0.75rem; font-weight: 400; letter-spacing: 0.32px; text-transform: uppercase; color: #525252; border-bottom: 1px solid #c6c6c6; padding-bottom: 0.5rem; margin: 0.5rem 0 0; }
.nut-form label.nut-label, .nut-form span.nut-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.nut-form input[type="date"], .nut-form input[type="text"] { width: 100%; box-sizing: border-box; height: 2.5rem; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.nut-form input[aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.nut-radios { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; }
.nut-radios label { display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer; }
.nut-radios label[data-disabled="true"] { color: #8d8d8d; cursor: not-allowed; }
.nut-radios.nut-stack { flex-direction: column; gap: 0.5rem; }
.nut-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.nut-error[data-quiet="true"] { color: #525252; }
.nut-worked { padding: 0.75rem 1rem; background: #f4f4f4; border-bottom: 1px solid #8d8d8d; min-height: 1.5rem; }
.nut-pill { display: inline-block; border-radius: 1rem; padding: 0.125rem 0.75rem; font-weight: 600; margin-right: 0.5rem; }
.nut-pill[data-tone="red"] { background: #fff1f1; color: #da1e28; }
.nut-pill[data-tone="green"] { background: #defbe6; color: #0e6027; }
.nut-pill[data-tone="amber"] { background: #fcf4d6; color: #684e00; }
.nut-pill[data-tone="grey"] { background: #e8e8e8; color: #393939; }
.nut-buttons { display: flex; margin-top: 1rem; }
.nut-buttons button { flex: 1; }
`;
