/* Light / dark mode . Load it in <head> (not deferred) right after dark.css, so the saved mode is set
   before the page paints. Light by default; the moon / sun button switches, and the choice is remembered in this browser
   (localStorage "family-games:theme": every site on the same github.io address shares one storage). The button goes into an element with [data-theme-toggle] when the page
   has one, otherwise it floats in the corner given by <html data-theme-corner="top-right | top-left | bottom-right | bottom-left">. */
(function () {
  'use strict';
  var d = document.documentElement, KEY = 'family-games:theme';
  try { if (localStorage.getItem(KEY) === 'dark') d.setAttribute('data-theme', 'dark'); } catch (e) {}

  window.themeToggle = function () {
    var dark = d.getAttribute('data-theme') !== 'dark';
    if (dark) d.setAttribute('data-theme', 'dark'); else d.removeAttribute('data-theme');
    try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) {}
  };

  var ICONS = '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
            + '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var CSS = '.theme-btn{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;padding:0;border-radius:50%;cursor:pointer;'
          + 'background:rgba(255,255,255,.92);color:#334155;border:1px solid rgba(15,23,42,.18);box-shadow:0 2px 8px rgba(0,0,0,.12);flex:none}'
          + '.theme-btn:hover{background:#fff}.theme-btn svg{width:19px;height:19px}'
          + ':root[data-theme=dark] .theme-btn{background:rgba(20,28,44,.92);color:#e3e9f2;border-color:rgba(255,255,255,.18)}'
          + ':root[data-theme=dark] .theme-btn:hover{background:#1a2438}'
          + '.theme-btn .i-sun{display:none}:root[data-theme=dark] .theme-btn .i-sun{display:block}:root[data-theme=dark] .theme-btn .i-moon{display:none}'
          + '.theme-float{position:fixed;z-index:2147483000;margin:12px}.theme-float.top{top:0}.theme-float.bottom{bottom:0}.theme-float.left{left:0}.theme-float.right{right:0}'
          + '@media print{.theme-btn{display:none!important}}';

  function add() {
    if (document.querySelector('.theme-btn')) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'theme-btn'; b.innerHTML = ICONS;
    b.title = 'Light / dark mode'; b.setAttribute('aria-label', 'Switch between light and dark mode');
    b.addEventListener('click', window.themeToggle);
    var spot = document.querySelector('[data-theme-toggle]');
    if (spot) spot.appendChild(b);
    else {
      var c = (d.getAttribute('data-theme-corner') || 'top-right').split('-');
      b.className += ' theme-float ' + c[0] + ' ' + c[1];
      document.body.appendChild(b);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();
