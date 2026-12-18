// The module's own look, in one place. Colours are Carbon's.
export const styles = `
.mhf { padding: 1rem 1.5rem 3rem; color: #161616; }
.mhf h2 { font-size: 1.75rem; font-weight: 600; margin: 0; }
.mhf h3 { font-size: 1.125rem; font-weight: 600; margin: 1.5rem 0 0.75rem; }
.mhf p { margin: 0 0 0.75rem; }
.mhf-head { display: flex; align-items: center; gap: 0.75rem; margin: 0.5rem 0 1rem; }
.mhf-head h2 { flex: 1; }
.mhf-banner { padding: 0.875rem 1rem; margin-bottom: 0.75rem; border-left: 4px solid; font-size: 1rem; }
.mhf-banner[data-tone="blue"] { background: #edf5ff; border-color: #0f62fe; }
.mhf-banner[data-tone="red"] { background: #fff1f1; border-color: #da1e28; }
.mhf-banner[data-tone="amber"] { background: #fcf4d6; border-color: #f1c21b; }
.mhf-banner[data-tone="grey"] { background: #f4f4f4; border-color: #8d8d8d; }
.mhf-red { color: #da1e28; font-weight: 600; }
.mhf-amber { color: #8e6a00; font-weight: 600; }
.mhf-quiet { font-size: 0.875rem; color: #525252; }
.mhf-empty { font-style: italic; color: #525252; }
.mhf-figures { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid #e0e0e0; background: #fff; margin: 0.75rem 0; }
.mhf-figure { padding: 0.75rem 1rem; border-right: 1px solid #e0e0e0; }
.mhf-figure:last-child { border-right: 0; }
.mhf-figure .mhf-label { font-size: 0.875rem; color: #525252; }
.mhf-figure .mhf-big { font-size: 1.25rem; font-weight: 600; }
.mhf-table { width: 100%; border-collapse: collapse; background: #fff; margin-bottom: 0.75rem; }
.mhf-table th, .mhf-table td { border: 1px solid #e0e0e0; padding: 0.625rem 0.75rem; text-align: left; vertical-align: top; }
.mhf-table th { background: #e8e8e8; font-weight: 600; }
.mhf-box { background: #fff; border: 1px solid #e0e0e0; padding: 1rem 1.25rem; }
.mhf-chart { background: #fff; border: 1px solid #e0e0e0; }
.mhf-form { padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.mhf-form h4 { font-size: 0.75rem; font-weight: 400; letter-spacing: 0.32px; text-transform: uppercase; color: #525252; border-bottom: 1px solid #c6c6c6; padding-bottom: 0.5rem; margin: 0.5rem 0 0; }
.mhf-form .mhf-label { display: block; font-size: 0.875rem; color: #525252; margin-bottom: 0.25rem; }
.mhf-form .mhf-item .mhf-label { color: #161616; font-size: 1rem; }
.mhf-form input[type="date"], .mhf-form select, .mhf-form textarea { width: 100%; box-sizing: border-box; padding: 0 1rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.mhf-form input[type="date"], .mhf-form select { height: 2.5rem; }
.mhf-form textarea { padding: 0.5rem 1rem; min-height: 4rem; }
.mhf-form input[aria-invalid="true"] { outline: 2px solid #da1e28; outline-offset: -2px; }
.mhf-radios { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; }
.mhf-radios label { display: inline-flex; align-items: center; gap: 0.375rem; cursor: pointer; }
.mhf-error { color: #da1e28; font-size: 0.875rem; margin-top: 0.25rem; }
.mhf-error[data-quiet="true"] { color: #525252; }
.mhf-total { padding: 0.75rem 1rem; background: #f4f4f4; border-bottom: 1px solid #8d8d8d; min-height: 1.5rem; }
.mhf-pill { display: inline-block; border-radius: 1rem; padding: 0.125rem 0.75rem; font-weight: 600; margin: 0 0.5rem; background: #fcf4d6; color: #684e00; }
.mhf-buttons { display: flex; margin-top: 1rem; }
.mhf-buttons button { flex: 1; }
.mhf-summary { background: #f4f4f4; padding: 0.75rem 1rem; }
.mhf-summary div { margin-bottom: 0.25rem; }
`;
