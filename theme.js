(() => { const root = document.documentElement, b = document.getElementById('theme'); function apply() { const dark = root.dataset.theme !== 'light'; b.textContent = dark ? '\u2600' : '\u263e'; const label = dark ? 'Activer le mode clair' : 'Activer le mode sombre'; b.title = label; b.setAttribute('aria-label', label); document.querySelector('meta[name="theme-color"]').content = dark ? '#172522' : '#174c42'; } b.addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; try {
  localStorage.setItem('gnirb-theme', root.dataset.theme);
}
catch (e) { } apply(); }); apply(); })();
