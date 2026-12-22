(function(){
var $=function(id){return document.getElementById(id)};
var A='abcdefghijklmnopqrstuvwxyz',MAXL=6,COST=[3,4,5],S=null,list=null;
var st=AWG.get('lh:state',{coins:5,run:0,bestRun:0,wins:0,losses:0});
function save(){AWG.set('lh:state',st)}
function init(){
  AWG.init({tracks:['calm','lofi','focus'],mood:'calm',howto:'help'});
  var kb=$('kb');A.split('').forEach(function(l){var b=document.createElement('button');b.type='button';b.textContent=l.toUpperCase();b.dataset.l=l;b.setAttribute('aria-label','Letter '+l.toUpperCase());b.onclick=function(){guess(l)};kb.appendChild(b)});
  var bags=$('bags'),h='';for(var i=0;i<MAXL;i++){var x=188+i*7.5;h+='<g class="bag" id="bag'+i+'"><path d="M'+x+' 218V232" stroke="#78350f"/><path d="M'+(x-4.5)+' 232h9l2 9q-6.5 5-13 0z" fill="#d6a45f" stroke="#7c4a12"/></g>'}
  bags.innerHTML=h;
  $('daily').onclick=function(){start('daily')};$('run').onclick=function(){start('run')};
  [1,2,3].forEach(function(n){$('l'+n).onclick=function(){life(n)}});
  $('stats-btn').onclick=stats;
  document.addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;var t=e.target.tagName;if(t==='INPUT'||t==='SELECT')return;
    if(/^[a-z]$/i.test(e.key)){guess(e.key.toLowerCase())}else if(/^[123]$/.test(e.key)){life(+e.key)}});
  AWG.loadList('common').then(function(l){list=l;start('daily')});
}
function pickWord(mode){
  var key=AWG.dayKey(),rng=mode==='daily'?AWG.rng(AWG.hash('lh'+key)):Math.random;
  var minL=mode==='daily'?5:Math.min(8,4+Math.floor(st.run/3)),maxL=mode==='daily'?8:Math.min(8,5+Math.floor(st.run/2));
  var pool=list.slice(0,mode==='daily'?3000:Math.min(list.length,1400+st.run*300)).filter(function(w){return w.length>=minL&&w.length<=maxL&&!/(.)\1\1/.test(w)});
  return pool[Math.floor((typeof rng==='function'?rng():Math.random())*pool.length)]}
function start(mode){
  if(!list)return;var d=AWG.daily('lifeline-hangman');
  if(mode==='run'&&S&&S.mode==='run'&&!S.over&&S.guessed.size===0){}
  S={mode:mode,word:pickWord(mode),guessed:new Set(),lives:MAXL,over:false,rev:new Set(),wind:new Set(),miss:0,usedLife:0};
  if(mode==='run'&&S.over===false&&st.run===undefined)st.run=0;
  $('daily').classList.toggle('primary',mode==='daily');$('run').classList.toggle('primary',mode==='run');
  buildWord();updateAll();$('boom').setAttribute('opacity',0);
  document.querySelectorAll('.bag').forEach(function(b){b.classList.remove('gone')});
  $('balloon').style.transform='translateY(0)';
  msg(mode==='daily'?(d.done()?'You already played today. This one is for practice.':'Daily word '+AWG.dayKey()+'. '+S.word.length+' letters.'):S.word.length+' letters. Run: '+st.run+'.');
  AWG.setMood('calm');sky();
}
function buildWord(){var w=$('word');w.innerHTML='';S.word.split('').forEach(function(c){var s=document.createElement('span');s.className='lh-letter';s.dataset.c=c;w.appendChild(s)});w.setAttribute('aria-label',S.word.length+' letter word')}
function updateAll(){
  var shown=S.word.split('').map(function(c){return S.guessed.has(c)?c:'_'}).join(' ');
  document.querySelectorAll('.lh-letter').forEach(function(e){var c=e.dataset.c;e.textContent=S.guessed.has(c)||S.over&&S.lose?c:'';if(S.over&&S.lose&&!S.guessed.has(c))e.classList.add('lost')});
  $('word').setAttribute('aria-label','Word: '+shown+', '+S.lives+' sandbags left');
  document.querySelectorAll('#kb button').forEach(function(b){var l=b.dataset.l,g=S.guessed.has(l);b.disabled=g||S.over||S.wind.has(l);b.classList.toggle('ok',g&&S.word.indexOf(l)>=0);b.classList.toggle('no',g&&S.word.indexOf(l)<0);b.classList.toggle('wind',S.wind.has(l)&&!g)});
  $('coins').textContent=st.coins;$('streak').textContent=st.run;$('lives').textContent=S.lives;
  [1,2,3].forEach(function(n){$('l'+n).disabled=S.over||st.coins<COST[n-1]||(n===3&&S.lives>=MAXL)});
  var lost=MAXL-S.lives;for(var i=0;i<MAXL;i++)$('bag'+i).classList.toggle('gone',i<lost);
  $('balloon').style.transform='translateY('+(lost*13)+'px)';sky()}
function sky(){var f=S?(MAXL-S.lives)/MAXL:0;var c1=['#38bdf8','#7c3aed','#be185d'],c2=['#bae6fd','#fb923c','#fbbf24'];
  var mix=function(a,b,t){var x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16),r=function(s){return Math.round(((x>>s)&255)*(1-t)+((y>>s)&255)*t)};return'rgb('+r(16)+','+r(8)+','+r(0)+')'};
  var t=Math.min(1,f*1.15);$('sk1').setAttribute('stop-color',mix('#38bdf8','#4c1d95',t));$('sk2').setAttribute('stop-color',mix('#bae6fd','#fb923c',t))}
function msg(t){$('msg').textContent=t}
function guess(l){if(!S||S.over||S.guessed.has(l)||S.wind.has(l))return;S.guessed.add(l);
  if(S.word.indexOf(l)>=0){AWG.sfx('good');document.querySelectorAll('.lh-letter[data-c="'+l+'"]').forEach(function(e){e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit')});msg('Yes, '+l.toUpperCase()+' is in the word.')}
  else{S.lives--;S.miss++;AWG.sfx('bad');msg('No '+l.toUpperCase()+'. A sandbag drops.');if(S.lives<=2)AWG.setMood('tense')}
  updateAll();
  if(S.word.split('').every(function(c){return S.guessed.has(c)}))end(true);else if(S.lives<=0)end(false)}
function life(n){if(!S||S.over||st.coins<COST[n-1])return;
  if(n===1){var open=S.word.split('').filter(function(c){return!S.guessed.has(c)});if(open.length<2){msg('Only one letter left, you can do it.');return}var c=open[Math.floor(Math.random()*open.length)];S.guessed.add(c);st.coins-=3;S.usedLife++;AWG.sfx('great');msg('Lantern reveals '+c.toUpperCase()+'.');
    document.querySelectorAll('.lh-letter[data-c="'+c+'"]').forEach(function(e){e.classList.add('rev')})}
  else if(n===2){var bad=A.split('').filter(function(l){return S.word.indexOf(l)<0&&!S.guessed.has(l)&&!S.wind.has(l)});if(!bad.length)return;AWG.shuffle(bad,Math.random).slice(0,4).forEach(function(l){S.wind.add(l)});st.coins-=4;S.usedLife++;AWG.sfx('whoosh');msg('Wind Check clears four wrong letters.')}
  else{if(S.lives>=MAXL)return;S.lives++;st.coins-=5;S.usedLife++;AWG.sfx('good');msg('A sandbag is restored.');if(S.lives>2)AWG.setMood('calm')}
  save();updateAll();
  if(S.word.split('').every(function(c){return S.guessed.has(c)}))end(true)}
function end(win){S.over=true;S.lose=!win;
  var earned=0,pts=0;
  if(win){st.run++;st.bestRun=Math.max(st.bestRun,st.run);st.wins++;earned=2+(S.miss===0?1:0)+Math.min(st.run,5)-1;st.coins+=earned;pts=S.word.length*10+S.lives*20;AWG.sfx('win');AWG.sting('victory');AWG.confetti(90);
    document.querySelectorAll('.lh-letter').forEach(function(e,i){e.style.animationDelay=(i*70)+'ms';e.classList.add('hit')});
    $('balloon').style.transform='translateY(-30px)'}
  else{st.run=0;st.losses++;AWG.sfx('lose');AWG.sting('defeat');$('balloon').style.transform='translateY(88px)';$('boom').setAttribute('opacity',1)}
  save();updateAll();
  var dd=null;if(S.mode==='daily'){var d=AWG.daily('lifeline-hangman');if(!d.done())dd=d.record(win?pts:0,{word:S.word,win:win,lives:S.lives,len:S.word.length})}
  var label='Lifeline Hangman '+(S.mode==='daily'?'Daily '+AWG.dayKey():'run')+'\n'+(win?'Saved the balloon with '+S.lives+' sandbags left':'The balloon landed')+', '+S.word.length+' letters';
  setTimeout(function(){var d=AWG.dialog('<h2>'+(win?'Balloon saved':'Balloon landed')+'</h2><div class="lh-big">'+S.word.toUpperCase()+'</div><p>'+(win?'+'+earned+' coins, '+pts+' points. Run: '+st.run+'.':'The word was '+S.word.toUpperCase()+'. Your run resets.')+(dd?' Daily streak: '+dd.streak+'.':'')+'</p><div class="kit-row"><button class="kit-btn primary" id="nx" type="button">'+(S.mode==='daily'?'Play endless':'Next word')+'</button><button class="kit-btn" id="sh" type="button">Share result</button></div>');
    d.querySelector('#nx').onclick=function(){d.close();start('run')};d.querySelector('#sh').onclick=function(){AWG.share(label)}},win?1100:1300)}
function stats(){var d=AWG.daily('lifeline-hangman');AWG.dialog('<h2>Lifeline Hangman stats</h2><p>Daily streak: <b>'+d.state.streak+'</b><br>Best run: <b>'+st.bestRun+'</b><br>Words saved: <b>'+st.wins+'</b><br>Balloons landed: <b>'+st.losses+'</b><br>Coins: <b>'+st.coins+'</b></p>')}
window.__lh=function(){return S};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
