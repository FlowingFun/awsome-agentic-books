// Preserve Material's manual selection until the system appearance changes.
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
function syncBookTheme() {
  const scheme = systemTheme.matches ? 'slate' : 'default';
  const previous = __md_get('library-system-theme');
  __md_set('library-system-theme', scheme);
  if (previous === scheme) return;
  const option = document.querySelector(`input.md-option[data-md-color-scheme="${scheme}"]`);
  if (option && !option.checked) option.click();
}
window.addEventListener('pageshow', syncBookTheme);
systemTheme.addEventListener('change', syncBookTheme);
