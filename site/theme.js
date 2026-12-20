// Run in the head so a saved choice applies before the first paint.
(() => {
  const key = 'agentic-library.appearance'
  const sheet = document.querySelector('link[data-dark]')
  const zh = document.documentElement.lang.startsWith('zh')
  let mode = 'light'
  let toggle, palette

  function apply() {
    const dark = mode === 'dark'
    document.documentElement.style.colorScheme = mode
    if (sheet) sheet.media = dark ? 'all' : 'not all'
    document.querySelector('meta[name="theme-color"]').content = dark ? '#141414' : '#ffffff'
    if (!toggle) return
    toggle.title = zh ? (dark ? '切换到浅色' : '切换到深色') : (dark ? 'Switch to light mode' : 'Switch to dark mode')
    toggle.setAttribute('aria-label', toggle.title)
    toggle.innerHTML = dark ? sun : moon
    // Use Material's own palette controls to refresh book diagrams as well.
    const radio = palette?.querySelector('[data-md-color-scheme="' + (dark ? 'slate' : 'default') + '"]')
    if (radio && !radio.checked) radio.click()
  }

  function restore() {
    try {
      const saved = localStorage.getItem(key)
      mode = saved === 'dark' ? 'dark' : 'light'
    } catch {} // Storage may be disabled. Keep the in-page selection.
    apply()
  }

  function choose(value) {
    mode = value
    try { localStorage.setItem(key, mode) } catch {}
    apply()
  }

  restore()
  window.addEventListener('storage', event => { if (!event.key || event.key === key) restore() })
  window.addEventListener('pageshow', event => { if (event.persisted) restore() })

  const icon = path => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
  const moon = icon('M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z')
  const sun = icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5')
  document.addEventListener('DOMContentLoaded', () => {
    palette = document.querySelector('[data-md-component="palette"]')
    const host = document.querySelector('.nav-tools, body > nav .tools, .masthead, .md-header__inner') || document.querySelector('body > nav')
    if (!host) return // Legacy redirect.
    toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'appearance'
    toggle.onclick = () => choose(mode === 'dark' ? 'light' : 'dark')
    if (palette) {
      palette.before(toggle)
      palette.style.display = 'none'
    } else if (host.matches('.tools')) {
      host.prepend(toggle)
    } else {
      host.append(toggle)
    }
    apply()
  })
})()
