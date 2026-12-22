import datetime
import json
from html import escape as esc

from game_meta import SITE, SELF_HOSTED
import blog_pages

PATH = '/daily'
GAMES = ['wordle', 'grid-blitz', 'cipher-break', 'lifeline-hangman', 'vowel-vault']
LABEL = {'wordle': 'Wordle', 'grid-blitz': 'Grid Blitz', 'cipher-break': 'Cipher Break',
         'lifeline-hangman': 'Hangman', 'vowel-vault': 'Vowel Vault'}
TITLE = 'Daily Word Puzzles: Wordle and 4 More Free Dailies | Addicting Word Games'
DESC = ('Five free daily word puzzles in one place: Wordle, Grid Blitz, Cipher Break, Lifeline Hangman and Vowel Vault. '
        'Track your streak and share a spoiler-free result.')
FAQ = [
    ('When do the daily puzzles change?', 'Each daily changes at midnight in your own time zone. The countdown on this page shows how long until the next set.'),
    ('Is everyone playing the same puzzles?', 'Yes. Each daily is generated from the date, so everyone gets the same Wordle word, Grid Blitz board, cipher, hangman word and vault list on the same day.'),
    ('Does the shared result give away the answers?', 'No. The result text shows coloured squares, scores and times only. It never includes the Wordle answer, the hangman word or any words you found.'),
    ('How is my streak counted?', 'Each game keeps its own daily streak. The overall streak on this page counts consecutive days on which you finished at least one daily puzzle.'),
    ('Do I need an account?', 'No. Results and streaks are saved in this browser with local storage. Clearing site data resets them, and they do not sync between devices.'),
]

CSS = (
    '<style>.dl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin:12px 0 4px}'
    '.dl-card{display:flex;flex-direction:column;gap:6px;background:#fff;border-radius:14px;padding:16px;box-shadow:0 2px 10px rgba(0,0,0,.1);border:2px solid transparent}'
    '.dl-card.done{border-color:#15803d}.dl-card h2{font-size:19px;margin:0;color:#111827}.dl-card p{margin:0;font-size:15px;color:#374151}'
    '.dl-st{font-weight:700;color:#1e3a8a;min-height:1.4em}.dl-card.done .dl-st{color:#166534}'
    '.dl-card .cta{margin:auto 0 0;text-align:center}.dl-sum{display:flex;flex-wrap:wrap;gap:10px 22px;font-size:16px;margin:6px 0 2px}'
    '.dl-sum b{font-size:22px;color:#111827}.dl-out{white-space:pre-wrap;font:16px/1.45 ui-monospace,Menlo,Consolas,monospace;'
    'background:#f9fafb;border:1px solid #d1d5db;border-radius:10px;padding:12px;margin:8px 0;min-height:3em}'
    '.dl-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.dl-row button{font:700 16px Arial,sans-serif;border:0;cursor:pointer;'
    'padding:12px 20px;border-radius:24px;background:#1e3a8a;color:#fff}.dl-row button.s{background:#374151}'
    '.dl-row button:disabled{background:#9ca3af;cursor:not-allowed}.dl-row button:focus-visible,.dl-card a:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}'
    '#dl-msg{font-weight:700;color:#166534;min-height:1.4em}</style>'
)


def _cards():
    out = []
    for slug in GAMES:
        m = SELF_HOSTED[slug]
        out.append(
            f'<div class="dl-card" data-g="{slug}"><h2>{esc(m["title"])}</h2><p>{esc(m["tagline"])}</p>'
            f'<div class="dl-st" aria-live="polite">Play today</div>'
            f'<a class="cta" href="{m["path"]}" aria-label="Play today\'s {esc(m["title"])}">Play today</a></div>')
    return ''.join(out)


SCRIPT = r'''<script>
(function(){
var G=%s,L=%s;
function get(k){try{var v=localStorage.getItem('awg:'+k);return v==null?null:JSON.parse(v)}catch(e){return null}}
function pad(n){return String(n).padStart(2,'0')}
function dk(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function wn(d){return Math.floor((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(2026,0,1))/864e5)+1}
function back(n){var d=new Date();d.setDate(d.getDate()-n);return d}
function marks(g,s){var r=['x','x','x','x','x'],left={},i;for(i=0;i<5;i++){if(g[i]===s[i])r[i]='g';else left[s[i]]=(left[s[i]]||0)+1}
  for(i=0;i<5;i++){if(r[i]!=='g'&&left[g[i]]){r[i]='y';left[g[i]]--}}return r}
var SQ={g:'\uD83D\uDFE9',y:'\uD83D\uDFE8',x:'\u2B1B'};
function fmt(t){return Math.floor(t/60)+':'+pad(t%%60)}
function wordle(n){var w=get('wordle:daily:'+n);if(!w||!w.guesses||!w.secret)return null;
  var won=w.guesses.indexOf(w.secret)>=0,over=won||w.guesses.length>=6;return{over:over,won:won,w:w}}
function playedOn(d){var k=dk(d),c=0;G.forEach(function(g){if(g==='wordle'){var r=wordle(wn(d));if(r&&r.over)c++}else{var s=get(g+':daily');if(s&&s.days&&s.days[k])c++}});return c}
function render(){
  var now=new Date(),key=dk(now),n=wn(now),done=0,lines=[],best=0;
  var cb=(get('wordle:settings')||{}).cb;
  document.getElementById('dl-date').textContent=now.toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  G.forEach(function(g){
    var card=document.querySelector('[data-g="'+g+'"]'),st=card.querySelector('.dl-st'),a=card.querySelector('a'),txt='Play today',line=null,streak=0;
    if(g==='wordle'){
      card.querySelector('h2').textContent='Wordle #'+n;
      var r=wordle(n),ws=get('wordle:stats:daily')||{};streak=ws.streak&&ws.last>=n-1?ws.streak:0;
      if(r&&r.over){var mk=r.w.guesses.map(function(x){return marks(x,r.w.secret).map(function(c){return c==='g'&&cb?'\uD83D\uDFE7':c==='y'&&cb?'\uD83D\uDFE6':SQ[c]}).join('')});
        txt=(r.won?'Solved in '+r.w.guesses.length+'/6':'Not solved (X/6)');line='Wordle #'+n+' '+(r.won?r.w.guesses.length:'X')+'/6\n'+mk.join('\n')}
      else if(r&&r.w.guesses.length)txt='In progress: '+r.w.guesses.length+'/6 guesses';
    }else{
      var s=get(g+':daily')||{},d=s.days&&s.days[key],y=dk(back(1));streak=s.streak&&(s.last===key||s.last===y)?s.streak:0;
      if(d){
        if(g==='grid-blitz'){txt=d.score+' pts'+(d.words!=null?', '+d.words+' words':'');line='Grid Blitz '+txt}
        else if(g==='cipher-break'){var stars=d.stars||(d.time<90?3:d.time<180?2:1);txt='Cracked in '+fmt(d.time||0);line='Cipher Break '+new Array(stars+1).join('\u2B50')+' '+fmt(d.time||0)}
        else if(g==='lifeline-hangman'){txt=d.win?'Balloon saved'+(d.lives!=null?', '+d.lives+' sandbags left':''):'Balloon landed';
          line='Hangman '+(d.win?'\uD83C\uDF88'+(d.lives!=null?' '+d.lives+'/6':'')+' saved':'\uD83D\uDCA5 landed')}
        else if(g==='vowel-vault'){txt=(d.cracked!=null?d.cracked+'/10 vaults, ':'')+d.score+' pts';
          line='Vowel Vault '+(d.marks?d.marks.split('').map(function(c){return SQ[c]||SQ.x}).join('')+' ':'')+(d.cracked!=null?d.cracked+'/10':d.score+' pts')}
      }
    }
    var isDone=!!line;if(isDone){done++;lines.push(line)}
    best=Math.max(best,streak);
    card.classList.toggle('done',isDone);
    st.textContent=(isDone?'\u2713 '+txt:txt)+(streak>1?' \u00b7 \uD83D\uDD25'+streak+' days':'');
    a.textContent=isDone?'Play again':(txt.indexOf('In progress')===0?'Continue':'Play today');
  });
  var run=0;for(var i=playedOn(now)?0:1;i<400;i++){if(playedOn(back(i)))run++;else break}
  var sweeps=0;for(i=0;i<60;i++)if(playedOn(back(i))===G.length)sweeps++;
  document.getElementById('dl-done').textContent=done+' / '+G.length;
  document.getElementById('dl-run').textContent=run;
  document.getElementById('dl-sweep').textContent=sweeps;
  var out=document.getElementById('dl-out'),btn=document.getElementById('dl-share'),cp=document.getElementById('dl-copy');
  if(done){out.textContent='Addicting Word Games daily '+key+' ('+done+'/'+G.length+')\n'+lines.join('\n')+(run>1?'\n\uD83D\uDD25 '+run+'-day streak':'');btn.disabled=cp.disabled=false}
  else{out.textContent='Finish any daily puzzle above and your spoiler-free result appears here.';btn.disabled=cp.disabled=true}
  var mid=new Date(now);mid.setHours(24,0,0,0);var s2=Math.max(0,Math.round((mid-now)/1000));
  document.getElementById('dl-next').textContent=Math.floor(s2/3600)+'h '+pad(Math.floor(s2%%3600/60))+'m';
}
function text(){return document.getElementById('dl-out').textContent}
var url=location.origin+'/daily',msg=document.getElementById('dl-msg');
function say(t){msg.textContent=t;setTimeout(function(){if(msg.textContent===t)msg.textContent=''},4000)}
function copy(){var full=text()+'\n'+url;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(full).then(function(){say('Result copied to clipboard')},function(){say('Copy failed')});
  else{var ta=document.createElement('textarea');ta.value=full;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');say('Result copied to clipboard')}catch(e){say('Copy failed')}ta.remove()}}
document.getElementById('dl-share').onclick=function(){if(window.th)try{th('track','share',{game:'daily-hub'})}catch(e){}
  if(navigator.share)navigator.share({text:text(),url:url}).catch(function(){});else copy()};
document.getElementById('dl-copy').onclick=copy;
render();setInterval(render,30000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)render()});
})();
</script>'''


def render():
    games = [SELF_HOSTED[s] for s in GAMES]
    ld = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Daily word puzzles', 'url': SITE + PATH,
          'description': DESC, 'isPartOf': {'@type': 'WebSite', 'name': 'Addicting Word Games', 'url': SITE + '/'},
          'mainEntity': {'@type': 'ItemList', 'itemListElement': [
              {'@type': 'ListItem', 'position': i + 1, 'url': SITE + g['path'], 'name': g['title']} for i, g in enumerate(games)]}}
    faq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}
    inner = (
        CSS + '<h1>Today\'s daily word puzzles</h1>'
        '<p class="d"><span id="dl-date"></span> &middot; new puzzles in <span id="dl-next"></span></p>'
        '<p>Five free dailies, the same for everyone today. Finish any of them, then share one spoiler-free result card.</p>'
        f'<div class="dl-grid">{_cards()}</div>'
        '<section class="card" aria-labelledby="dl-res-h"><h2 id="dl-res-h" style="margin-top:0">Your result today</h2>'
        '<div class="dl-sum"><span>Done today <b id="dl-done">0 / 5</b></span><span>Day streak <b id="dl-run">0</b></span>'
        '<span>Full sweeps (60 days) <b id="dl-sweep">0</b></span></div>'
        '<div id="dl-out" class="dl-out" aria-label="Shareable result text"></div>'
        '<div class="dl-row"><button type="button" id="dl-share" disabled>Share result</button>'
        '<button type="button" class="s" id="dl-copy" disabled>Copy text</button></div>'
        '<p id="dl-msg" role="status" aria-live="polite"></p>'
        '<p class="d">The result shows squares, scores and times only, never the answers, so friends can still play.</p></section>'
        '<section class="card"><h2 style="margin-top:0">How the dailies work</h2><ul>'
        '<li><a href="/wordle">Wordle</a>: guess the 5-letter word in six tries.</li>'
        '<li><a href="/grid-blitz">Grid Blitz</a>: trace as many words as you can on one shared board before the clock runs out.</li>'
        '<li><a href="/cipher-break">Cipher Break</a>: decode a short substitution-cipher saying as fast as you can.</li>'
        '<li><a href="/lifeline-hangman">Lifeline Hangman</a>: save the balloon by guessing the word letter by letter.</li>'
        '<li><a href="/vowel-vault">Vowel Vault</a>: restore the missing vowels in ten words before time runs out.</li>'
        '</ul><p>Want more after the dailies? Try <a href="/typing-tower-defense">Typing Tower Defense</a>, '
        '<a href="/word-search">Word Search</a> or read <a href="/blog/daily-word-puzzle-habits">daily puzzle habits</a>.</p></section>'
        '<section class="card"><h2 style="margin-top:0">Frequently asked questions</h2>'
        + ''.join(f'<h3>{esc(q)}</h3><p>{esc(a)}</p>' for q, a in FAQ) + '</section>'
        + SCRIPT % (json.dumps(GAMES), json.dumps(LABEL))
    )
    crumb = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Addicting Word Games', 'item': SITE + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': 'Daily puzzles', 'item': SITE + PATH}]}
    html = blog_pages.page(TITLE, DESC, PATH, ld, inner, crumb=crumb)
    return html.replace('</head>', f'<script type="application/ld+json">{json.dumps(faq)}</script></head>', 1).replace(
        '<meta property="og:type" content="article">', '<meta property="og:type" content="website">', 1)


def sitemap_extra():
    return f'<url><loc>{SITE}{PATH}</loc><lastmod>{datetime.date.today().isoformat()}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>'
