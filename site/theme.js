// Run in the head so a saved choice applies before the first paint.
(() => {
  const key = 'agentic-library.appearance'
  const system = matchMedia('(prefers-color-scheme: dark)')
  const sheet = document.querySelector('link[data-dark]')
  const zh = document.documentElement.lang.startsWith('zh')
  const labels = zh ? ['跟随系统', '浅色', '深色'] : ['System', 'Light', 'Dark']
  const modes = ['system', 'light', 'dark']
  let mode = 'system'
  let toggle, select, palette

  function isDark() {
    return mode === 'system' ? system.matches : mode === 'dark'
  }

  function apply() {
    const dark = isDark()
    const scheme = dark ? 'dark' : 'light'
    document.documentElement.style.colorScheme = scheme
    if (sheet) sheet.media = dark ? 'all' : 'not all'
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.media = meta.dataset.scheme === scheme ? 'all' : 'not all'
    }
    if (!toggle) return
    select.value = mode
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
      mode = modes.includes(saved) ? saved : 'system'
    } catch {} // Storage may be disabled. Keep the in-page selection.
    apply()
  }

  function choose(value) {
    mode = value
    try { localStorage.setItem(key, mode) } catch {}
    apply()
  }

  restore()
  system.addEventListener('change', () => { if (mode === 'system') apply() })
  window.addEventListener('storage', event => { if (!event.key || event.key === key) restore() })
  window.addEventListener('pageshow', event => { if (event.persisted) restore() })

  const icon = path => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
  const moon = icon('M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z')
  const sun = icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5')
  document.addEventListener('DOMContentLoaded', () => {
    palette = document.querySelector('[data-md-component="palette"]')
    const host = document.querySelector('.nav-tools, body > nav .tools, .masthead, .md-header__inner') || document.querySelector('body > nav')
    if (!host) return // Legacy redirect.
    const group = document.createElement('div')
    group.className = 'appearance'
    group.innerHTML = `<button type="button"></button><label>${icon('M6 9l6 6 6-6')}<select></select></label>`
    toggle = group.querySelector('button')
    select = group.querySelector('select')
    select.title = zh ? '外观模式' : 'Appearance'
    select.setAttribute('aria-label', select.title)
    modes.forEach((value, i) => select.add(new Option(labels[i], value)))
    toggle.onclick = () => choose(isDark() ? 'light' : 'dark')
    select.onchange = () => choose(select.value)
    if (palette) {
      palette.before(group)
      palette.style.display = 'none'
    } else if (host.matches('.tools')) {
      host.prepend(group)
    } else {
      host.append(group)
    }
    apply()
  })
})()
