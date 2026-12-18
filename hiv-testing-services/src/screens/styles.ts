// The module's own look, in one place. Colours are Carbon's, so it sits with the rest of the app.
export const styles = `
.hts { padding: 1rem 1.5rem 3rem; color: #161616; }
.hts h2 { font-size: 1.75rem; font-weight: 600; margin: 0; }
.hts h3 { font-size: 1.125rem; font-weight: 600; margin: 1.5rem 0 0.75rem; }
.hts p { margin: 0 0 0.75rem; }
.hts-head { display: flex; align-items: center; gap: 0.75rem; margin: 0.5rem 0 1rem; }
.hts-head h2 { flex: 1; }
.hts-status { padding: 0.875rem 1rem; margin-bottom: 0.75rem; border-left: 4px solid; font-size: 1rem; }
.hts-status[data-tone="blue"] { background: #edf5ff; border-color: #0f62fe; }
.hts-status[data-tone="green"] { background: #defbe6; border-color: #24a148; }
.hts-status[data-tone="red"] { background: #fff1f1; border-color: #da1e28; }
.hts-status[data-tone="amber"] { background: #fcf4d6; border-color: #f1c21b; }
.hts-red { color: #da1e28; font-weight: 600; }
.hts-amber { color: #8e6a00; font-weight: 600; }
.hts-green { color: #0e6027; font-weight: 600; }
.hts-quiet { font-size: 0.875rem; color: #525252; }
.hts-empty { font-style: italic; color: #525252; }
.hts-table { width: 100%; border-collapse: collapse; background: #fff; margin-bottom: 0.75rem; }
.hts-table th, .hts-table td { border: 1px solid #e0e0e0; padding: 0.75rem 1rem; text-align: left; vertical-align: top; }
.hts-table th { background: #e8e8e8; font-weight: 600; }
.hts-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.hts-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.hts-form h4 { font-size: 0.75rem; font-weight: 400; letter-spacing: 0.32px; text-transform: uppercase; color: #525252; border-bottom: 1px solid #c6c6c6; padding-bottom: 0.5rem; margin: 0.5rem 0 0; }
.hts-form label.hts-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.hts-form input[type="date"], .hts-form select { width: 100%; box-sizing: border-box; height: 2.5rem; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.hts-form input[aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.hts-radios { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; }
.hts-radios label { display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer; }
.hts-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.hts-error[data-quiet="true"] { color: #525252; }
.hts-final { padding: 0.75rem 1rem; background: #f4f4f4; border-bottom: 1px solid #8d8d8d; min-height: 1.5rem; }
.hts-pill { display: inline-block; border-radius: 1rem; padding: 0.125rem 0.75rem; font-weight: 600; margin-right: 0.5rem; }
.hts-pill[data-value="positive"] { background: #fff1f1; color: #da1e28; }
.hts-pill[data-value="negative"] { background: #defbe6; color: #0e6027; }
.hts-pill[data-value="inconclusive"] { background: #fcf4d6; color: #684e00; }
.hts-buttons { display: flex; margin-top: 1rem; }
.hts-buttons button { flex: 1; }
`;
