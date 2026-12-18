// The page's own look, in one place. Colours are Carbon's, so it sits with the rest of the app.
export const styles = `
.hcp { padding: 1rem 1.5rem 3rem; color: #161616; }
.hcp h2 { font-size: 1.75rem; font-weight: 600; margin: 0; }
.hcp h3 { font-size: 1.125rem; font-weight: 600; margin: 1.5rem 0 0.75rem; }
.hcp p { margin: 0 0 0.75rem; }
.hcp-head { display: flex; align-items: center; gap: 0.75rem; margin: 0.5rem 0 1rem; }
.hcp-head h2 { flex: 1; }
.hcp-tag { display: inline-block; border-radius: 1rem; padding: 0.25rem 0.75rem; font-size: 0.875rem; font-weight: 600; }
.hcp-tag[data-tone="green"] { background: #defbe6; color: #0e6027; }
.hcp-tag[data-tone="grey"] { background: #e0e0e0; color: #393939; }
.hcp-tag[data-tone="red"] { background: #fff1f1; color: #da1e28; }
.hcp-notice { padding: 0.875rem 1rem; margin-bottom: 0.75rem; border-left: 4px solid; }
.hcp-notice[data-tone="red"] { background: #fff1f1; border-color: #da1e28; }
.hcp-notice[data-tone="amber"] { background: #fcf4d6; border-color: #f1c21b; }
.hcp-notice[data-tone="blue"] { background: #edf5ff; border-color: #0f62fe; }
.hcp-grid { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #e0e0e0; background: #fff; margin-bottom: 1rem; }
.hcp-field { padding: 0.75rem 1rem 0.875rem; border-bottom: 1px solid #e0e0e0; }
.hcp-field:nth-child(odd) { border-right: 1px solid #e0e0e0; }
.hcp-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.hcp-value { font-size: 1.125rem; font-weight: 600; }
.hcp-empty { font-style: italic; color: #525252; font-size: 1.125rem; }
.hcp-sub { font-weight: 400; font-size: 0.9375rem; color: #525252; }
.hcp-red { color: #da1e28; }
.hcp-amber { color: #8e6a00; }
.hcp-pill { display: inline-block; margin-left: 0.5rem; border-radius: 1rem; padding: 0.125rem 0.75rem; font-size: 0.875rem; font-weight: 600; }
.hcp-pill[data-reading="notSuppressed"] { background: #fff1f1; color: #da1e28; }
.hcp-pill[data-reading="suppressed"], .hcp-pill[data-reading="undetectable"] { background: #defbe6; color: #0e6027; }
.hcp-pill[data-overdue="true"] { background: #fcf4d6; color: #684e00; }
.hcp-table { width: 100%; border-collapse: collapse; background: #fff; margin-bottom: 0.75rem; }
.hcp-table th, .hcp-table td { border: 1px solid #e0e0e0; padding: 0.75rem 1rem; text-align: left; }
.hcp-table th { background: #e8e8e8; font-weight: 600; }
.hcp-quiet { font-size: 0.875rem; color: #525252; }
.hcp-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.hcp-mocked { font-size: 0.875rem; color: #525252; }
.hcp-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.hcp-form label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.hcp-form input, .hcp-form select { width: 100%; box-sizing: border-box; height: 2.5rem; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.hcp-form input[aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.hcp-form .hcp-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.hcp-form .hcp-fixed { padding: 0.5rem 1rem; background: #f4f4f4; border-bottom: 1px solid #8d8d8d; }
.hcp-buttons { display: flex; margin-top: 1rem; }
.hcp-buttons button { flex: 1; }
`;
