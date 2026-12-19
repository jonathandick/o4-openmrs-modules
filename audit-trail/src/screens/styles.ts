// The page's own look, in one place. Colours are Carbon's.
export const styles = `
[data-audit] { padding: 1rem 2rem 3rem; color: #161616; }
[data-audit] h1 { font-size: 2rem; font-weight: 400; margin: 0 0 1rem; }
[data-audit][data-panel-open="true"] { padding-right: 28rem; }
.aud-band { background: #fcf4d6; border: 1px dashed #b28600; padding: 0.75rem 1rem; margin-bottom: 1.5rem; }
.aud-band b { color: #684e00; }
.aud-tabs { display: flex; gap: 0.25rem; border-bottom: 1px solid #e0e0e0; margin-bottom: 1rem; }
.aud-tab { background: none; border: 0; border-bottom: 3px solid transparent; padding: 0.75rem 1rem; font: inherit; color: #525252; cursor: pointer; }
.aud-tab[aria-selected="true"] { color: #161616; font-weight: 600; border-bottom-color: #0f62fe; }
.aud-filters { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-end; margin-bottom: 1rem; }
.aud-filters label { display: block; font-size: 0.75rem; color: #525252; margin-bottom: 0.25rem; }
.aud-filters select, .aud-filters input { height: 2.5rem; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; box-sizing: border-box; min-width: 10rem; }
.aud-err { color: #da1e28; font-size: 0.75rem; margin-top: 0.25rem; }
.aud-table { width: 100%; border-collapse: collapse; background: #fff; font-size: 0.875rem; }
.aud-table th { background: #e8e8e8; text-align: left; padding: 0.75rem 1rem; font-weight: 600; }
.aud-table td { padding: 0.75rem 1rem; border-bottom: 1px solid #e0e0e0; vertical-align: top; }
.aud-table tr[data-audit-event] { cursor: pointer; }
.aud-table tr[data-audit-event]:hover, .aud-table tr[data-selected="true"] { background: #e8f0fe; }
.aud-sub { display: block; font-size: 0.75rem; color: #525252; margin-top: 0.125rem; }
.aud-tag { display: inline-block; padding: 0.125rem 0.625rem; border-radius: 1rem; background: #e0e0e0; font-size: 0.75rem; font-weight: 600; }
.aud-tag[data-action="created"] { background: #defbe6; color: #0e6027; }
.aud-tag[data-action="voided"], .aud-tag[data-action="loginFailed"] { background: #ffd7d9; color: #a2191f; }
.aud-tag[data-action="loggedIn"] { background: #d0e2ff; color: #0043ce; }
.aud-tag[data-mocked] { background: #fcf4d6; color: #684e00; }
.aud-empty { color: #525252; padding: 1rem 0; }
.aud-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; }
.aud-btn { font: inherit; padding: 0.5rem 1rem; border: 1px solid #8d8d8d; background: #fff; color: #161616; cursor: pointer; }
.aud-btn:disabled { background: #f4f4f4; border-color: #e0e0e0; color: #a8a8a8; cursor: not-allowed; }
.aud-link { background: none; border: 0; color: #0f62fe; cursor: pointer; font: inherit; padding: 0; }
.aud-search { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
.aud-search input { height: 2.5rem; width: 22rem; padding: 0 0.75rem; border: 0; border-bottom: 1px solid #8d8d8d; background: #f4f4f4; font: inherit; }
.aud-results { list-style: none; padding: 0; margin: 0 0 1rem; }
.aud-results li { display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 1rem; border-bottom: 1px solid #e0e0e0; background: #fff; max-width: 40rem; }
.aud-chosen { display: flex; justify-content: space-between; border: 1px solid #c6c6c6; padding: 0.75rem 1rem; margin-bottom: 1rem; background: #fff; }
.aud-notice { background: #edf5ff; border-left: 4px solid #0f62fe; padding: 0.75rem 1rem; margin-bottom: 1rem; }
.aud-failed { color: #da1e28; margin: 0 0 1rem; }
.aud-panel { position: fixed; top: 3rem; right: 0; bottom: 0; width: 26rem; max-width: 100%; background: #fff; border-left: 1px solid #c6c6c6; box-shadow: -4px 0 12px rgba(0,0,0,0.15); overflow-y: auto; z-index: 9000; }
.aud-panel header { display: flex; justify-content: space-between; align-items: center; background: #e8e8e8; padding: 0.75rem 1rem; font-weight: 600; }
.aud-panel header button { border: 0; background: none; font-size: 1.25rem; cursor: pointer; }
.aud-panel-body { padding: 1rem; }
.aud-field { margin-bottom: 1rem; }
.aud-field label { display: block; font-size: 0.75rem; color: #525252; margin-bottom: 0.25rem; }
.aud-actions { display: flex; gap: 1rem; align-items: center; }
`;
