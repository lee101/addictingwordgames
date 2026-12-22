(function(){
var $=function(id){return document.getElementById(id)};
var V='aeiou',N=10,S=null,timer=null,common=null,words=null;
function init(){
  AWG.init({tracks:['upbeat','tense','focus'],mood:'focus',howto:'help'});
  $('play-daily').disabled=true;$('play-free').disabled=true;
  $('play-daily').onclick=function(){start(true)};$('play-free').onclick=function(){start(false)};
  $('f').onsubmit=function(e){e.preventDefault();var v=$('inp').value.trim().toLowerCase();$('inp').value='';if(v)answer(v)};
  $('hint').onclick=hint;$('skip').onclick=function(){next(false,true)};$('stats-btn').onclick=stats;
  door();
  Promise.all([AWG.loadList('common'),AWG.loadList('words')]).then(function(r){common=r[0];words=new Set(r[1]);$('play-daily').disabled=false;$('play-free').disabled=false;note()});
  note();
}
function note(){var d=AWG.daily('vowel-vault');$('menu-note').textContent=(common?'':'Loading words... ')+(d.done()?'Daily done: '+d.state.days[d.today].score+' pts. ':'Daily vaults ready. ')+'Streak '+d.state.streak+'. Best random: '+AWG.get('vowel-vault:best:free',0)+'.'}
function skeleton(w){return w.replace(/[aeiou]/g,'')}
function pickWords(rng){var pool=common.filter(function(w){return w.length>=5&&w.length<=8&&skeleton(w).length>=3&&w.length-skeleton(w).length>=1&&words.has(w)});
  var picked=[],seen={};var sh=AWG.shuffle(pool,rng);
  for(var i=0;i<sh.length&&picked.length<N;i++){var s=skeleton(sh[i]);if(seen[s])continue;seen[s]=1;picked.push(sh[i])}
  picked.sort(function(a,b){return skeleton(a).length-skeleton(b).length});return picked}
function start(daily){
  var seed=daily?AWG.hash('vv'+AWG.dayKey()):(Math.random()*4294967295)>>>0;
  S={daily:daily,list:pickWords(AWG.rng(seed)),i:0,score:0,time:90,combo:1,cracked:0,hints:0,over:false,hint:0,missed:[],got:[],miss:0,marks:[]};
  $('menu').hidden=true;$('game').hidden=false;door();show();hud();AWG.setMood('focus');
  clearInterval(timer);timer=setInterval(function(){if(S.over)return;S.time-=.25;if(S.time<=0){S.time=0;finish()}if(S.time===15)AWG.setMood('tense');if(S.time<=10&&S.time%1===0)AWG.sfx('tick');hud()},250);
  $('inp').focus();
}
function door(){var s=$('door');var h='<g class="door-face"><circle r="104" fill="#334155"/><circle r="98" fill="#94a3b8"/><circle r="88" fill="#64748b"/><circle r="84" fill="#cbd5e1"/>';
  for(var i=0;i<N;i++){var a=i*360/N;h+='<g transform="rotate('+a+')"><rect class="bolt" id="bolt'+i+'" x="-6" y="-100" width="12" height="22" rx="3" fill="#fcd34d" stroke="#92400e"/></g>'}
  h+='<g class="dial" id="dial"><circle r="46" fill="#1e293b"/><circle r="40" fill="#e2e8f0"/>';
  for(var k=0;k<5;k++){var b=k*72;h+='<g transform="rotate('+b+')"><circle cy="-26" r="9" fill="#7c3aed"/><text y="-21.5" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="13" fill="#fff">'+'AEIOU'[k]+'</text></g>'}
  h+='<circle r="9" fill="#475569"/></g></g><g class="gold"><rect x="-70" y="-40" width="140" height="80" rx="10" fill="#1e1b4b"/><circle cx="-30" cy="0" r="22" fill="#fcd34d"/><circle cx="10" cy="8" r="22" fill="#f59e0b"/><circle cx="40" cy="-6" r="20" fill="#fde68a"/></g>';
  s.innerHTML=h;s.classList.remove('open');S&&(S.i=S.i||0)}
function show(){var w=S.list[S.i];S.hint=0;S.revealed={};var el=$('word');el.innerHTML='';
  w.split('').forEach(function(c,i){var t=document.createElement('span');t.className='vv-t'+(V.indexOf(c)>=0?' slot':'');t.dataset.i=i;t.textContent=V.indexOf(c)>=0?'':c;el.appendChild(t)});
  $('count').textContent='Vault '+(S.i+1)+' of '+N;el.setAttribute('aria-label','Word with missing vowels: '+w.split('').map(function(c){return V.indexOf(c)>=0?'blank':c}).join(' '));
  $('msg').textContent='';$('inp').value=''}
function hud(){$('score').textContent=S.score;$('time').textContent=Math.ceil(S.time);$('combo').textContent='x'+S.combo}
function fits(w,t){return w.length===t.length&&w.split('').every(function(c,i){return V.indexOf(t[i])>=0?V.indexOf(c)>=0:c===t[i]})}
function answer(v){if(S.over||S.lock)return;var t=S.list[S.i],slots=t.split('').filter(function(c){return V.indexOf(c)>=0}).length,cand=v;
  if(v.length===slots&&/^[aeiou]+$/.test(v)){var k=0;cand=t.split('').map(function(c){return V.indexOf(c)>=0?v[k++]:c}).join('')}
  var ok=fits(cand,t)&&words.has(cand);
  if(!ok){S.time=Math.max(0,S.time-1);S.combo=1;AWG.sfx('bad');var el=$('word');el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake');
    $('msg').textContent=fits(cand,t)?'That is not in our word list.':'Those letters do not fit the vault.';hud();return}
  document.querySelectorAll('.vv-t').forEach(function(e,i){e.textContent=cand[i];e.classList.remove('slot');e.classList.add('ok');e.style.animationDelay=(i*40)+'ms'});
  S.lock=true;
  var pts=100+t.length*10+(S.combo-1)*25;S.score+=pts;S.cracked++;S.got.push(cand);S.marks.push(S.hint?'y':'g');S.time=Math.min(120,S.time+4+Math.min(S.combo,4));S.combo=Math.min(S.combo+1,6);
  AWG.sfx(S.combo>3?'great':'good');$('msg').textContent='Cracked '+cand.toUpperCase()+'  +'+pts;
  var b=$('bolt'+S.i);if(b){b.style.transform='translateY(16px)';b.setAttribute('fill','#475569')};$('dial').style.transform='rotate('+(S.cracked*72)+'deg)';
  hud();setTimeout(function(){next(true)},650)}
function hint(){if(S.over||S.lock)return;var t=S.list[S.i],tiles=document.querySelectorAll('.vv-t'),done=false;
  for(var i=0;i<t.length&&!done;i++){if(V.indexOf(t[i])>=0&&!S.revealed[i]){S.revealed[i]=1;tiles[i].textContent=t[i];tiles[i].classList.remove('slot');tiles[i].classList.add('hintd');done=true}}
  if(done){S.hints++;S.score=Math.max(0,S.score-30);AWG.sfx('pop');hud();$('msg').textContent='A vowel unlocked.'}}
function next(solved,skip){if(S.over)return;S.lock=false;if(skip){S.missed.push(S.list[S.i]);S.marks.push('x');S.combo=1;AWG.sfx('whoosh')}
  S.i++;if(S.i>=N){finish();return}show();hud();$('inp').focus()}
function finish(){if(S.over)return;S.over=true;clearInterval(timer);
  for(var i=S.i;i<N;i++)if(S.missed.indexOf(S.list[i])<0&&S.got.indexOf(S.list[i])<0){S.missed.push(S.list[i]);S.marks.push('x')}
  var bonus=S.cracked===N?Math.round(S.time*10):0;S.score+=bonus;
  var rank=S.cracked===N?'Master Cracker':S.cracked>=7?'Safe Cracker':S.cracked>=4?'Lockpicker':'Apprentice';
  var r=AWG.best('vowel-vault',S.daily?'daily':'free',S.score);var dd=null;
  if(S.daily){var d=AWG.daily('vowel-vault');if(!d.done())dd=d.record(S.score,{cracked:S.cracked,marks:S.marks.join('')})}
  if(S.cracked===N){$('door').classList.add('open');AWG.sting('victory');AWG.confetti(110);AWG.sfx('win')}else{AWG.sting(S.cracked>=5?'victory':'defeat')}
  hud();var label='Vowel Vault '+(S.daily?'Daily '+AWG.dayKey():'random')+'\n'+rank+': '+S.cracked+'/'+N+' vaults, '+S.score+' pts\n'+S.marks.map(function(m){return m==='g'?'\uD83D\uDFE9':m==='y'?'\uD83D\uDFE8':'\u2B1B'}).join('');
  setTimeout(function(){var d=AWG.dialog('<h2>'+rank+'</h2><div class="vv-big">'+S.score+' pts</div><p>'+S.cracked+' of '+N+' vaults cracked'+(bonus?', +'+bonus+' time bonus':'')+'. '+(r.isNew?'New best! ':'Best: '+r.best+'. ')+(dd?'Daily streak: '+dd.streak+'.':'')+'</p>'
    +'<div class="vv-res">'+S.got.map(function(w){return'<span>'+w+'</span>'}).join('')+S.missed.map(function(w){return'<span class="m">'+w+'</span>'}).join('')+'</div>'
    +'<div class="kit-row"><button class="kit-btn primary" id="again" type="button">Random vaults</button><button class="kit-btn" id="sh" type="button">Share result</button></div>',{onclose:function(){$('game').hidden=true;$('menu').hidden=false;AWG.setMood('focus');note()}});
    d.querySelector('#again').onclick=function(){d.close();setTimeout(function(){start(false)},0)};d.querySelector('#sh').onclick=function(){AWG.share(label)}},S.cracked===N?1400:500)}
function stats(){var d=AWG.daily('vowel-vault');AWG.dialog('<h2>Vowel Vault stats</h2><p>Daily streak: <b>'+d.state.streak+'</b><br>Dailies played: <b>'+d.state.played+'</b><br>Best daily: <b>'+d.state.best+'</b><br>Best random: <b>'+AWG.get('vowel-vault:best:free',0)+'</b></p>')}
window.__vv=function(){return S};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
