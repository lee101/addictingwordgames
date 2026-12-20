// On-screen keyboard for keyboard-only canvas games on touch devices.
// Usage: <script defer src="/static/awg-kit/touchkb.js" data-after="#gameCanvas" data-tap-restart="#gameCanvas"></script>
// Each key dispatches a normal keydown on document (key + code), so games need no changes.
// Shown on coarse pointers (phones/tablets) or with ?touch=1.
(function () {
  var s = document.currentScript;
  var after = s.getAttribute('data-after') || 'canvas';
  var restart = s.getAttribute('data-tap-restart');
  var force = /[?&]touch=1/.test(location.search);
  function init() {
    if (!force && !(window.matchMedia && matchMedia('(pointer:coarse)').matches)) return;
    var anchor = document.querySelector(after);
    if (!anchor) return;
    var css = document.createElement('style');
    css.textContent = '.tkb{max-width:560px;margin:8px auto;padding:6px 4px;display:flex;flex-direction:column;gap:6px;background:rgba(15,23,42,.92);backdrop-filter:blur(6px);border-radius:14px;touch-action:manipulation;user-select:none;-webkit-user-select:none}'
      + '.tkb-r{display:flex;gap:4px;justify-content:center}.tkb-r.m{padding:0 5%}'
      + '.tkb button{flex:1 1 0;min-width:0;height:48px;border:0;border-radius:7px;background:#64748b;color:#fff;font:800 17px/1 system-ui,-apple-system,sans-serif;padding:0;cursor:pointer;text-transform:uppercase}'
      + '.tkb button.w{flex:2 1 0;font-size:13px;background:#475569}.tkb button.on{background:#22c55e;transform:scale(.94)}'
      + '@media (max-height:600px){.tkb button{height:40px}}'
      + '.kit-snd{bottom:auto!important;top:10px}.kit-snd-pop{bottom:auto!important;top:56px}';
    document.head.appendChild(css);
    var kb = document.createElement('div');
    kb.className = 'tkb'; kb.setAttribute('aria-label', 'On-screen keyboard');
    ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].forEach(function (row, i) {
      var r = document.createElement('div'); r.className = 'tkb-r' + (i === 1 ? ' m' : '');
      if (i === 2) r.appendChild(btn('Esc', 'Escape', 'Escape', 'w'));
      row.split('').forEach(function (k) { r.appendChild(btn(k, k, 'Key' + k.toUpperCase())); });
      if (i === 2) r.appendChild(btn('Space', ' ', 'Space', 'w'));
      kb.appendChild(r);
    });
    function btn(label, key, code, cls) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.key = key; b.dataset.code = code;
      if (cls) b.className = cls;
      return b;
    }
    function fire(b) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: b.dataset.key, code: b.dataset.code, bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keyup', { key: b.dataset.key, code: b.dataset.code, bubbles: true }));
      b.classList.add('on'); setTimeout(function () { b.classList.remove('on'); }, 90);
      if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
    }
    // pointerdown gives instant response; prevent the follow-up click/focus/zoom
    kb.addEventListener('pointerdown', function (e) { var b = e.target.closest('button'); if (!b) return; e.preventDefault(); fire(b); });
    kb.addEventListener('click', function (e) { e.preventDefault(); });
    anchor.insertAdjacentElement('afterend', kb);
    if (restart) {
      var el = document.querySelector(restart);
      if (el) el.addEventListener('click', function () {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
