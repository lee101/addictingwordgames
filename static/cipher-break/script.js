(function(){
var $=function(id){return document.getElementById(id)};
var A='ABCDEFGHIJKLMNOPQRSTUVWXYZ',S=null,timer=null;
function init(){
  AWG.init({tracks:['calm','focus','night'],mood:'calm',howto:'help'});
  $('daily').onclick=function(){start(true)};
  $('fresh').onclick=function(){start(false)};
  $('reveal').onclick=reveal;$('check').onclick=check;$('clear').onclick=function(){if(S&&S.sel)assign(S.sel,'')};
  $('stats-btn').onclick=stats;
  var kb=$('kb');A.split('').forEach(function(l){var b=document.createElement('button');b.type='button';b.textContent=l;b.dataset.l=l;b.setAttribute('aria-label','Letter '+l);b.onclick=function(){if(S&&S.sel)assign(S.sel,l)};kb.appendChild(b)});
  document.addEventListener('keydown',key);
  var d=AWG.daily('cipher-break');start(true);
}
function cipherMap(rng){var a=AWG.shuffle(A.split(''),rng);for(var tries=0;tries<50;tries++){var ok=true;for(var i=0;i<26;i++)if(a[i]===A[i]){ok=false;var j=(i+1+Math.floor(rng()*25))%26;var t=a[i];a[i]=a[j];a[j]=t}
  if(ok)break}return a}
function start(daily){
  var Q=window.CIPHER_QUOTES,key=AWG.dayKey(),seed=daily?AWG.hash('cb'+key):(Math.random()*4294967295)>>>0,rng=AWG.rng(seed);
  var qi=daily?AWG.hash('cbq'+key)%Q.length:Math.floor(Math.random()*Q.length);
  var plain=Q[qi].toUpperCase(),map=cipherMap(rng),enc={},dec={};
  for(var i=0;i<26;i++){enc[A[i]]=map[i];dec[map[i]]=A[i]}
  var cells=[],codes={};
  S={daily:daily,key:key,plain:plain,dec:dec,guess:{},locked:{},wrong:{},sel:null,t0:null,elapsed:0,pen:0,over:false,count:{},items:[],reveals:0,checks:0,qi:qi};
  plain.split(' ').forEach(function(w){S.items.push(w.split('').map(function(ch){return A.indexOf(ch)>=0?{p:ch,c:enc[ch]}:{p:ch,punct:true}}))});
  S.items.forEach(function(w){w.forEach(function(x){if(!x.punct){S.count[x.c]=(S.count[x.c]||0)+1}})});
  S.codes=Object.keys(S.count);
  clearInterval(timer);timer=setInterval(tick,500);
  $('quote').classList.remove('won');
  render();disc(0);
  S.sel=firstOpen();updateSel();status(daily?'Daily cipher '+key+'. Select a blank and type a letter.':'Fresh cipher. Select a blank and type a letter.');
  $('daily').classList.toggle('primary',daily);$('fresh').classList.toggle('primary',!daily);
  AWG.setMood('calm');
}
function render(){
  var q=$('quote');q.innerHTML='';
  S.items.forEach(function(w){var d=document.createElement('div');d.className='cb-word';
    w.forEach(function(x){if(x.punct){var s=document.createElement('span');s.className='cb-punct';s.textContent=x.p;d.appendChild(s);return}
      var b=document.createElement('button');b.type='button';b.className='cb-cell';b.dataset.c=x.c;b.setAttribute('aria-label','Coded letter '+x.c);
      b.innerHTML='<span class="g"></span><span class="c">'+x.c+'</span>';b.onclick=function(){select(x.c)};d.appendChild(b)});
    q.appendChild(d)});
  freq();refresh()}
function freq(){var f=$('freq');f.innerHTML='';var mx=Math.max.apply(null,S.codes.map(function(c){return S.count[c]}));
  A.split('').forEach(function(c){var n=S.count[c]||0,i=document.createElement('i');i.style.height=(n?Math.max(6,n/mx*40):2)+'px';i.innerHTML='<b>'+c+'</b>';i.title=c+': '+n;f.appendChild(i)})}
function select(c){S.sel=c;updateSel();AWG.sfx('tap')}
function firstOpen(){for(var i=0;i<S.codes.length;i++){var c=S.codes[i];if(!S.guess[c])return c}return S.codes[0]}
function updateSel(){var cs=document.querySelectorAll('.cb-cell');cs.forEach(function(b){b.classList.toggle('same',b.dataset.c===S.sel);b.classList.toggle('sel',false)});
  var first=document.querySelector('.cb-cell[data-c="'+S.sel+'"]');if(first)first.classList.add('sel')}
function refresh(){var used={};S.codes.forEach(function(c){if(S.guess[c])used[S.guess[c]]=1});
  document.querySelectorAll('.cb-cell').forEach(function(b){var c=b.dataset.c,g=S.guess[c]||'';b.firstChild.textContent=g;b.classList.toggle('bad',!!S.wrong[c]);b.classList.toggle('lock',!!S.locked[c])});
  document.querySelectorAll('#kb button').forEach(function(b){b.classList.toggle('used',!!used[b.dataset.l])});
  var left=S.codes.filter(function(c){return!S.guess[c]}).length;$('left').textContent=left;$('pen').textContent=S.pen;updateSel()}
function assign(c,l){if(S.over||S.locked[c])return;
  if(l){S.codes.forEach(function(o){if(o!==c&&S.guess[o]===l&&!S.locked[o]){S.guess[o]='';delete S.wrong[o]}});
    if(S.codes.some(function(o){return o!==c&&S.guess[o]===l}))return}
  if(!S.t0)S.t0=Date.now();
  S.guess[c]=l;delete S.wrong[c];
  document.querySelectorAll('.cb-cell[data-c="'+c+'"] .g').forEach(function(g){g.parentNode.classList.remove('pop');void g.offsetWidth;g.parentNode.classList.add('pop')});
  AWG.sfx(l?'tap':'pop');disc(l?((l.charCodeAt(0)-c.charCodeAt(0))%26):0);
  refresh();
  if(l){var n=nextOpen(c);if(n){S.sel=n;updateSel()}}
  if(S.codes.every(function(k){return S.guess[k]})){if(S.codes.every(function(k){return S.guess[k]===S.dec[k]}))win();else status('All blanks filled, but something is off. Try Check.')}
}
function nextOpen(c){var i=S.codes.indexOf(c);for(var k=1;k<=S.codes.length;k++){var n=S.codes[(i+k)%S.codes.length];if(!S.guess[n])return n}return null}
function key(e){if(!S||e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target.tagName;if(t==='INPUT'||t==='SELECT'||t==='TEXTAREA')return;
  if(document.querySelector('dialog[open]'))return;
  if(/^[a-z]$/i.test(e.key)){if(S.sel)assign(S.sel,e.key.toUpperCase());e.preventDefault()}
  else if(e.key==='Backspace'||e.key==='Delete'){if(S.sel)assign(S.sel,'');e.preventDefault()}
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft'||e.key==='Tab'&&!e.shiftKey&&false){var i=S.codes.indexOf(S.sel),d=e.key==='ArrowLeft'?-1:1;S.sel=S.codes[(i+d+S.codes.length)%S.codes.length];updateSel();e.preventDefault()}
}
function disc(shift){var s=$('disc');if(!s.dataset.b){var h='<circle r="96" fill="#7a4a0a"/><circle r="92" fill="#e8b04a"/><g id="ro">';
  for(var i=0;i<26;i++){var a=i*360/26;h+='<text transform="rotate('+a+') translate(0 -78)" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="14" fill="#2a1a06">'+A[i]+'</text>'}
  h+='</g><g class="ring" id="ri"><circle r="62" fill="#2a1a06"/><circle r="58" fill="#f3e3bf"/>';
  for(var j=0;j<26;j++){var b=j*360/26;h+='<text transform="rotate('+b+') translate(0 -44)" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="12" fill="#7a1f1f">'+A[j]+'</text>'}
  h+='</g><circle r="14" fill="#7a4a0a"/><circle r="6" fill="#e8b04a"/>';s.innerHTML=h;s.dataset.b=1}
  $('ri').style.transform='rotate('+(shift*360/26)+'deg)'}
function status(t){$('status').textContent=t}
function tick(){if(!S||S.over||!S.t0){$('time').textContent=fmt(S?S.elapsed:0);return}S.elapsed=Math.floor((Date.now()-S.t0)/1000);$('time').textContent=fmt(S.elapsed+S.pen)}
function fmt(s){return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function reveal(){if(S.over||!S.sel)return;var c=S.sel;if(S.locked[c])return;
  if(S.codes.some(function(o){return o!==c&&S.guess[o]===S.dec[c]&&!S.locked[o]}))S.codes.forEach(function(o){if(o!==c&&S.guess[o]===S.dec[c]){S.guess[o]=''}});
  if(!S.t0)S.t0=Date.now();S.guess[c]=S.dec[c];S.locked[c]=1;delete S.wrong[c];S.pen+=30;S.reveals++;AWG.sfx('good');refresh();status('Revealed '+c+' = '+S.dec[c]+'.');
  var n=nextOpen(c);if(n){S.sel=n;updateSel()}
  if(S.codes.every(function(k){return S.guess[k]===S.dec[k]}))win()}
function check(){if(S.over)return;var bad=0;S.codes.forEach(function(c){if(S.guess[c]&&S.guess[c]!==S.dec[c]&&!S.locked[c]){S.wrong[c]=1;bad++}});
  if(!S.t0)S.t0=Date.now();S.pen+=15;S.checks++;refresh();AWG.sfx(bad?'bad':'good');status(bad?bad+' letter'+(bad>1?'s are':' is')+' wrong (crossed out).':'Everything filled in so far is correct.')}
function win(){S.over=true;clearInterval(timer);var t=Math.floor((Date.now()-(S.t0||Date.now()))/1000)+S.pen;
  var score=Math.max(0,1000-t*2),stars=t<90?3:t<180?2:1;
  $('quote').classList.add('won');document.querySelectorAll('.cb-cell').forEach(function(b,i){b.firstChild.style.animationDelay=(i*25)+'ms'});
  var r=AWG.best('cipher-break',S.daily?'daily':'free',t,false);var dd=null;
  if(S.daily){var d=AWG.daily('cipher-break');if(!d.done())dd=d.record(score,{time:t,stars:stars})}
  AWG.sting('victory');AWG.confetti(110);
  var stars_s=new Array(stars+1).join('★')+new Array(4-stars).join('☆');
  var label='Cipher Break '+(S.daily?'Daily '+S.key:'fresh')+'\n'+stars_s+' '+fmt(t)+' ('+S.reveals+' reveals, '+S.checks+' checks)';
  setTimeout(function(){var d=AWG.dialog('<h2>Cipher cracked</h2><div class="cb-stars" aria-label="'+stars+' of 3 stars">'+stars_s+'</div><div class="cb-big">'+fmt(t)+'</div><p>'+(r.isNew?'New best time. ':'Best: '+fmt(r.best)+'. ')+(dd?'Daily streak: '+dd.streak+'. ':'')+'Score '+score+'.</p><p><em>'+S.plain.charAt(0)+S.plain.slice(1).toLowerCase()+'</em></p>'
    +'<div class="kit-row"><button class="kit-btn primary" id="n" type="button">New cipher</button><button class="kit-btn" id="sh" type="button">Share result</button></div>');
    d.querySelector('#n').onclick=function(){d.close();start(false)};d.querySelector('#sh').onclick=function(){AWG.share(label)}},900)}
function stats(){var d=AWG.daily('cipher-break'),b=AWG.get('cipher-break:best:free',null),bd=AWG.get('cipher-break:best:daily',null);
  AWG.dialog('<h2>Cipher Break stats</h2><p>Daily streak: <b>'+d.state.streak+'</b><br>Dailies solved: <b>'+d.state.played+'</b><br>Best daily time: <b>'+(bd==null?'-':fmt(bd))+'</b><br>Best fresh time: <b>'+(b==null?'-':fmt(b))+'</b></p>')}
window.__cb=function(){return S};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
