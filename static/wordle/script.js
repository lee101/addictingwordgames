(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var ROWS = 6, LEN = 5;
var EPOCH = Date.UTC(2026, 0, 1);
var PRAISE = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'];
var KEYS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
var params = new URLSearchParams(location.search);
var testMode = params.get('test') === 'true';

var ANSWERS = null, ALLOWED = null;
var settings = Object.assign({ hard: false, cb: false }, AWG.get('wordle:settings', {}));
var dailyLink = params.get('mode') === 'daily';
var mode = dailyLink ? 'daily' : AWG.get('wordle:mode', 'daily');
var G = null;           // current game: {secret, guesses:[], marks:[], cur:'', over, won}
var busy = false;       // true while a row is revealing
var started = false;

function today() { var d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1; }
function blankStats() { return { played: 0, won: 0, streak: 0, max: 0, dist: [0, 0, 0, 0, 0, 0], last: 0 }; }
function stats(m) {
  var s = AWG.get('wordle:stats:' + m, null);
  if (!s && m === 'free') {  // carry over stats from the old Wordle page
    try {
      var o = JSON.parse(localStorage.getItem('wordleStats'));
      if (o && o.played) s = { played: o.played, won: o.won, streak: o.streak, max: o.maxStreak, dist: o.dist, last: 0 };
    } catch (e) {}
  }
  s = Object.assign(blankStats(), s || {});
  // a missed day breaks the daily streak
  if (m === 'daily' && s.streak && s.last < today() - 1) s.streak = 0;
  return s;
}
function saveStats(m, s) { AWG.set('wordle:stats:' + m, s); }

function dailyWord(n) {
  var order = AWG.shuffle(ANSWERS, AWG.rng(20261220));
  return order[(n - 1) % order.length];
}

// two-pass evaluation so repeated letters are marked like the original game
function score(guess, secret) {
  var res = ['x', 'x', 'x', 'x', 'x'], left = {};
  for (var i = 0; i < LEN; i++) {
    if (guess[i] === secret[i]) res[i] = 'g';
    else left[secret[i]] = (left[secret[i]] || 0) + 1;
  }
  for (i = 0; i < LEN; i++) {
    if (res[i] !== 'g' && left[guess[i]]) { res[i] = 'y'; left[guess[i]]--; }
  }
  return res;
}

function persist() {
  if (testMode) return;
  var data = { secret: G.secret, guesses: G.guesses };
  if (mode === 'daily') AWG.set('wordle:daily:' + G.day, data);
  else AWG.set('wordle:free', data);
}

function newGame(m, fresh) {
  if (m === 'free' && params.get('mode') === 'daily') {
    var url = new URL(location.href);
    url.searchParams.delete('mode', 'daily');
    history.replaceState(history.state, '', url.href);
    params = url.searchParams;
  }
  mode = m;
  if (!dailyLink) AWG.set('wordle:mode', m);
  dailyLink = false;
  var saved;
  if (m === 'daily') {
    var d = today();
    saved = AWG.get('wordle:daily:' + d, null);
    G = { day: d, secret: dailyWord(d), guesses: [] };
    if (saved && saved.secret === G.secret) G.guesses = saved.guesses || [];
  } else {
    saved = fresh ? null : AWG.get('wordle:free', null);
    if (saved && saved.secret && ANSWERS.indexOf(saved.secret) >= 0 && !(saved.guesses || []).some(function (g) { return g === saved.secret; }) && (saved.guesses || []).length < ROWS) {
      G = { secret: saved.secret, guesses: saved.guesses || [] };
    } else {
      var w; do { w = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]; } while (G && w === G.secret);
      G = { secret: w, guesses: [] };
    }
  }
  G.cur = ''; G.marks = G.guesses.map(function (g) { return score(g, G.secret); });
  G.won = G.guesses.indexOf(G.secret) >= 0;
  G.over = G.won || G.guesses.length >= ROWS;
  started = false;
  persist();
  render();
}

function render() {
  $('tab-daily').setAttribute('aria-selected', mode === 'daily');
  $('tab-free').setAttribute('aria-selected', mode === 'free');
  $('daily-no').textContent = '#' + today();
  var dsaved = AWG.get('wordle:daily:' + today(), null);
  var dailyDone = dsaved && dsaved.guesses && (dsaved.guesses.length >= ROWS || dsaved.guesses.indexOf(dsaved.secret) >= 0);
  $('daily-dot').hidden = !!dailyDone || mode === 'daily';
  var st = stats(mode);
  $('streak').textContent = st.streak;
  $('streak-chip').title = mode === 'daily' ? 'Daily streak' : 'Win streak';
  $('hint').hidden = stats('daily').played + stats('free').played > 0 || G.guesses.length > 0;
  var b = $('board'); b.innerHTML = '';
  for (var r = 0; r < ROWS; r++) {
    var row = document.createElement('div'); row.className = 'wd-row'; row.setAttribute('role', 'row');
    var word = r < G.guesses.length ? G.guesses[r] : (r === G.guesses.length ? G.cur : '');
    for (var c = 0; c < LEN; c++) {
      var t = document.createElement('div'); t.className = 'wd-tile'; t.setAttribute('role', 'gridcell');
      var ch = word[c] || '';
      t.textContent = ch;
      if (ch) t.classList.add('filled');
      if (r < G.guesses.length) { t.classList.add(G.marks[r][c]); t.classList.remove('filled'); }
      t.setAttribute('aria-label', ch ? ch + (r < G.guesses.length ? ' ' + ({ g: 'correct', y: 'present', x: 'absent' })[G.marks[r][c]] : '') : 'empty');
      row.appendChild(t);
    }
    b.appendChild(row);
  }
  renderKeys();
  renderAfter();
}

function keyStates() {
  var ks = {}, rank = { x: 1, y: 2, g: 3 };
  G.guesses.forEach(function (g, r) {
    for (var i = 0; i < LEN; i++) { var m = G.marks[r][i]; if (!ks[g[i]] || rank[m] > rank[ks[g[i]]]) ks[g[i]] = m; }
  });
  return ks;
}

function renderKeys() {
  var kb = $('keyboard'), ks = keyStates();
  if (!kb.firstChild) {
    KEYS.forEach(function (row, i) {
      var div = document.createElement('div'); div.className = 'wd-kb-row' + (i === 1 ? ' mid' : '');
      row.split('').forEach(function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'wd-k';
        if (k === '+') { b.textContent = 'Enter'; b.dataset.k = 'Enter'; b.classList.add('wide'); }
        else if (k === '-') { b.innerHTML = '&#9003;'; b.dataset.k = 'Backspace'; b.classList.add('wide'); b.setAttribute('aria-label', 'Delete'); }
        else { b.textContent = k; b.dataset.k = k; }
        div.appendChild(b);
      });
      kb.appendChild(div);
    });
    kb.addEventListener('click', function (e) { var b = e.target.closest('.wd-k'); if (b) { press(b.dataset.k); b.blur(); } });
  }
  kb.querySelectorAll('.wd-k').forEach(function (b) {
    var k = b.dataset.k; b.classList.remove('g', 'y', 'x');
    if (ks[k]) b.classList.add(ks[k]);
  });
}

function renderAfter() {
  var a = $('after');
  a.hidden = !G.over;
  if (!G.over) return;
  var n = G.guesses.length;
  $('result').innerHTML = G.won
    ? PRAISE[n - 1] + ' Solved in ' + n + '/6' + (mode === 'daily' ? '<small>New daily word in <span data-cd></span></small>' : '')
    : 'The word was <b>' + G.secret.toUpperCase() + '</b>' + (mode === 'daily' ? '<small>New daily word in <span data-cd></span></small>' : '');
  $('next-btn').textContent = mode === 'daily' ? 'Play unlimited' : 'Next word';
  tickCountdowns();
}

function row(i) { return $('board').children[i]; }

function shake(msg) {
  var r = row(G.guesses.length); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake');
  AWG.sfx('bad'); AWG.toast(msg, 1300); $('live').textContent = msg;
}

function hardModeError(guess) {
  for (var r = 0; r < G.guesses.length; r++) {
    for (var i = 0; i < LEN; i++) {
      var m = G.marks[r][i], ch = G.guesses[r][i];
      if (m === 'g' && guess[i] !== ch) return ordinal(i + 1) + ' letter must be ' + ch.toUpperCase();
    }
    for (i = 0; i < LEN; i++) {
      if (G.marks[r][i] === 'y' && guess.indexOf(G.guesses[r][i]) < 0) return 'Guess must contain ' + G.guesses[r][i].toUpperCase();
    }
  }
  return '';
}
function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][n] || 'th'); }

function press(k) {
  if (busy || !G) return;
  if (G.over) { if (k === 'Enter' && mode === 'free') newGame('free', true); return; }
  var r = G.guesses.length;
  if (k === 'Enter') return submit();
  if (k === 'Backspace') {
    if (!G.cur) return;
    G.cur = G.cur.slice(0, -1);
    var t = row(r).children[G.cur.length]; t.textContent = ''; t.classList.remove('filled');
    return;
  }
  if (!/^[a-z]$/.test(k) || G.cur.length >= LEN) return;
  if (!started) { started = true; if (window.th) th('track', 'game_started', { game: 'wordle', level: mode + (settings.hard ? '-hard' : '') }); }
  var tile = row(r).children[G.cur.length];
  G.cur += k; tile.textContent = k; tile.classList.remove('filled'); void tile.offsetWidth; tile.classList.add('filled');
  AWG.sfx('tick');
}

function submit() {
  var guess = G.cur;
  if (guess.length < LEN) return shake('Not enough letters');
  if (ALLOWED && !ALLOWED.has(guess) && ANSWERS.indexOf(guess) < 0) return shake('Not in word list');
  if (settings.hard) { var err = hardModeError(guess); if (err) return shake(err); }
  var marks = score(guess, G.secret), r = G.guesses.length, tiles = row(r).children;
  G.guesses.push(guess); G.marks.push(marks); G.cur = '';
  G.won = guess === G.secret; G.over = G.won || G.guesses.length >= ROWS;
  persist();
  $('hint').hidden = true;
  busy = true;
  var step = AWG.reduced ? 0 : 280;
  for (var i = 0; i < LEN; i++) (function (i) {
    var t = tiles[i];
    setTimeout(function () { t.classList.add('flip'); AWG.sfx(marks[i] === 'g' ? 'good' : marks[i] === 'y' ? 'tap' : 'tick'); }, i * step);
    setTimeout(function () { t.classList.remove('filled'); t.classList.add(marks[i]); }, i * step + step);
  })(i);
  setTimeout(function () {
    busy = false;
    renderKeys();
    $('live').textContent = guess.toUpperCase() + ': ' + marks.map(function (m, i) { return guess[i].toUpperCase() + ' ' + ({ g: 'correct', y: 'present', x: 'absent' })[m]; }).join(', ');
    if (G.over) finish(tiles);
  }, LEN * step + 260);
}

function finish(tiles) {
  var n = G.guesses.length, st = stats(mode);
  st.played++;
  if (G.won) {
    st.won++; st.dist[n - 1]++;
    st.streak = mode === 'daily' ? (st.last === G.day - 1 ? st.streak + 1 : 1) : st.streak + 1;
    st.max = Math.max(st.max, st.streak);
  } else st.streak = 0;
  if (mode === 'daily') st.last = G.day;
  saveStats(mode, st);
  if (window.th) th('track', 'game_completed', { game: 'wordle', level: mode, won: G.won, attempts: n, streak: st.streak });
  if (G.won) {
    for (var i = 0; i < LEN; i++) (function (t, i) { setTimeout(function () { t.classList.remove('flip'); t.classList.add('win'); }, i * 90); })(tiles[i], i);
    AWG.toast(PRAISE[n - 1], 1600); AWG.sfx('win'); AWG.sting('victory');
    if (n <= 4 || st.streak > 1) AWG.confetti(n <= 2 ? 160 : 90);
    if (st.streak > 1) { var c = $('streak-chip'); c.classList.remove('hot'); void c.offsetWidth; c.classList.add('hot'); }
  } else {
    AWG.toast(G.secret.toUpperCase(), 2600); AWG.sfx('lose'); AWG.sting('defeat');
  }
  $('streak').textContent = st.streak;
  renderAfter();
  if (testMode) return;
  setTimeout(function () { showStats(true); }, G.won ? 1500 : 1900);
}

function untilMidnight() {
  var now = new Date(), m = new Date(now); m.setHours(24, 0, 0, 0);
  var s = Math.max(0, Math.floor((m - now) / 1000));
  var p = function (x) { return String(x).padStart(2, '0'); };
  return p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
}
function tickCountdowns() { document.querySelectorAll('[data-cd]').forEach(function (e) { e.textContent = untilMidnight(); }); }
setInterval(function () {
  tickCountdowns();
  if (G && mode === 'daily' && G.day !== today() && !busy) newGame('daily');  // rolled past midnight
}, 1000);

function shareText() {
  var n = G.won ? G.guesses.length : 'X';
  var em = { g: settings.cb ? '\uD83D\uDFE7' : '\uD83D\uDFE9', y: settings.cb ? '\uD83D\uDFE6' : '\uD83D\uDFE8', x: '\u2B1B' };
  var head = 'Infinite Wordle ' + (mode === 'daily' ? '#' + G.day + ' ' : '') + n + '/6' + (settings.hard ? '*' : '');
  var st = stats(mode);
  return head + (st.streak > 1 ? ' \uD83D\uDD25' + st.streak : '') + '\n\n' + G.marks.map(function (m) { return m.map(function (c) { return em[c]; }).join(''); }).join('\n');
}
function share() { if (G && G.over) { AWG.share(shareText()); if (window.th) th('track', 'share', { game: 'wordle', level: mode }); } }

function showStats(ending) {
  var st = stats(mode), max = Math.max.apply(null, st.dist.concat(1));
  var hi = G && G.over && G.won ? G.guesses.length - 1 : -1;
  var html = '<h2>' + (mode === 'daily' ? 'Daily' : 'Unlimited') + ' statistics</h2>'
    + '<div class="wd-stats"><div><b>' + st.played + '</b><span>Played</span></div><div><b>' + (st.played ? Math.round(st.won / st.played * 100) : 0) + '</b><span>Win %</span></div>'
    + '<div><b>' + st.streak + '</b><span>Streak</span></div><div><b>' + st.max + '</b><span>Best</span></div></div>'
    + '<div class="wd-dist"><b>Guess distribution</b>' + st.dist.map(function (v, i) {
      return '<div class="wd-bar">' + (i + 1) + '<i class="' + (i === hi && ending ? 'hi' : '') + '" style="width:' + Math.max(7, v / max * 100) + '%">' + v + '</i></div>';
    }).join('') + '</div>';
  if (G && G.over) {
    html += '<div class="wd-next">' + (mode === 'daily'
      ? '<div><small>Next daily word</small><div class="wd-cd" data-cd>' + untilMidnight() + '</div></div>'
      : '<div><small>' + (G.won ? 'Keep the streak going' : 'Start a new streak') + '</small></div>')
      + '<div class="kit-row" style="margin:0"><button class="kit-btn primary" type="button" data-share>Share</button>'
      + '<button class="kit-btn" type="button" data-next>' + (mode === 'daily' ? 'Play unlimited' : 'Next word') + '</button></div></div>'
      + '<div class="wd-more"><span>More daily puzzles:</span> <a href="/grid-blitz">Grid Blitz</a> <a href="/cipher-break">Cipher Break</a> <a href="/lifeline-hangman">Lifeline Hangman</a></div>';
  }
  var d = AWG.dialog(html);
  var s = d.querySelector('[data-share]'); if (s) s.onclick = share;
  var nx = d.querySelector('[data-next]'); if (nx) nx.onclick = function () { d.close(); next(); };
}

function showSettings() {
  var d = AWG.dialog('<h2>Settings</h2><div class="wd-set">'
    + '<label>Hard mode<small>Revealed hints must be used in later guesses</small><input type="checkbox" id="set-hard"' + (settings.hard ? ' checked' : '') + '></label>'
    + '<label>High contrast colours<small>Orange and blue instead of green and yellow</small><input type="checkbox" id="set-cb"' + (settings.cb ? ' checked' : '') + '></label>'
    + '</div><p style="font-size:13px">Music and sound effects: tap &#9835; at the top right.</p>');
  var h = d.querySelector('#set-hard'), c = d.querySelector('#set-cb');
  h.onchange = function () {
    if (h.checked && G.guesses.length && !G.over) { h.checked = false; AWG.toast('Hard mode can only be turned on at the start of a game'); return; }
    settings.hard = h.checked; AWG.set('wordle:settings', settings);
  };
  c.onchange = function () { settings.cb = c.checked; AWG.set('wordle:settings', settings); document.body.classList.toggle('cb', settings.cb); };
}

function next() { if (mode === 'daily') newGame('free'); else newGame('free', true); }

function boot(text) {
  ANSWERS = text.split('\n').map(function (w) { return w.trim(); }).filter(function (w) { return /^[a-z]{5}$/.test(w); });
  document.body.classList.toggle('cb', settings.cb);
  AWG.init({ howto: 'help', tracks: ['calm', 'lofi', 'focus'], mood: 'calm' });
  $('stats-btn').onclick = function () { showStats(false); };
  $('settings-btn').onclick = showSettings;
  $('share-btn').onclick = share;
  $('next-btn').onclick = next;
  $('tab-daily').onclick = function () { if (!busy) newGame('daily'); };
  $('tab-free').onclick = function () { if (!busy) newGame('free'); };
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    var k = e.key === 'Enter' || e.key === 'Backspace' ? e.key : e.key.toLowerCase();
    if (k === 'Enter' || k === 'Backspace' || /^[a-z]$/.test(k)) {
      if (k === 'Enter' && e.target.closest && e.target.closest('button:not(.wd-k)')) return;
      e.preventDefault(); press(k);
    }
  });
  newGame(mode === 'free' ? 'free' : 'daily');
  var load = function () {
    fetch('/static/wordle/allowed.txt?v=1').then(function (r) { return r.text(); }).then(function (t) { ALLOWED = new Set(t.split('\n')); }).catch(function () {});
  };
  if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 2500 }); else setTimeout(load, 800);
  if (testMode) {
    setTimeout(function () {
      G.secret.split('').forEach(function (ch) { press(ch); }); press('Enter');
      setTimeout(function () {
        if (!G.won) return;
        console.log('TEST_PASSED');
        document.body.insertAdjacentHTML('beforeend', '<div id="test-result" style="position:fixed;top:10px;left:10px;background:green;color:white;padding:10px;z-index:9999">TEST PASSED</div>');
      }, 2600);
    }, 300);
  }
}

function start() {
  fetch('/static/wordle/answers.txt?v=1').then(function (r) { return r.text(); }).then(boot).catch(function () {
    boot('crane\nslate\nplant\nghost\nbrick\nflame\nquiet\nstorm\nlemon\ntiger');
  });
}
if (window.AWG) start(); else document.addEventListener('DOMContentLoaded', start);
})();
