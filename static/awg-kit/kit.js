(function(){
'use strict';
var AWG=window.AWG={};
var ls=function(){try{return window.localStorage}catch(e){return null}}();
AWG.get=function(k,d){try{var v=ls&&ls.getItem('awg:'+k);return v==null?d:JSON.parse(v)}catch(e){return d}};
AWG.set=function(k,v){try{ls&&ls.setItem('awg:'+k,JSON.stringify(v))}catch(e){}};
AWG.reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
AWG.dayKey=function(d){d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
AWG.hash=function(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
AWG.rng=function(seed){var a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
AWG.pick=function(arr,r){return arr[Math.floor(r()*arr.length)]};
AWG.shuffle=function(arr,r){var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(r()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a};
var wp={};
AWG.loadList=function(name){if(!wp[name])wp[name]=fetch('/static/awg-kit/'+name+'.txt').then(function(r){return r.text()}).then(function(t){return t.split('\n').filter(Boolean)});return wp[name]};
AWG.daily=function(game){
  var k=game+':daily',st=AWG.get(k,{streak:0,last:'',best:0,played:0,days:{}});
  return{state:st,today:AWG.dayKey(),done:function(){return!!st.days[AWG.dayKey()]},
    record:function(score,extra){var t=AWG.dayKey();if(st.days[t])return st;var y=new Date();y.setDate(y.getDate()-1);
      st.streak=st.last===AWG.dayKey(y)?st.streak+1:1;st.last=t;st.played++;st.best=Math.max(st.best,score);st.days[t]=Object.assign({score:score},extra||{});
      var ks=Object.keys(st.days).sort();while(ks.length>60)delete st.days[ks.shift()];AWG.set(k,st);return st}}
};
AWG.best=function(game,key,val,higher){var k=game+':best:'+key,b=AWG.get(k,null);if(b==null||(higher===false?val<b:val>b)){AWG.set(k,val);return{best:val,isNew:b!=null,prev:b}}return{best:b,isNew:false,prev:b}};
var toastEl,toastT;
AWG.toast=function(msg,ms){if(!toastEl){toastEl=document.createElement('div');toastEl.className='kit-toast';toastEl.setAttribute('role','status');toastEl.setAttribute('aria-live','polite');document.body.appendChild(toastEl)}
  toastEl.textContent=msg;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('on')},ms||1800)};
AWG.share=function(text){var url=location.origin+location.pathname,full=text+'\n'+url;
  if(navigator.share){return navigator.share({text:text,url:url}).catch(function(){})}
  if(navigator.clipboard&&navigator.clipboard.writeText){return navigator.clipboard.writeText(full).then(function(){AWG.toast('Result copied to clipboard')},function(){AWG.toast('Copy failed')})}
  var ta=document.createElement('textarea');ta.value=full;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');AWG.toast('Result copied to clipboard')}catch(e){}ta.remove();return Promise.resolve()};
AWG.dialog=function(html,opts){opts=opts||{};var d=document.createElement('dialog');d.className='kit-dlg';d.setAttribute('aria-modal','true');
  d.innerHTML='<div class="kit-dlg-in"><button class="kit-ibtn kit-dlg-x" aria-label="Close" type="button">&times;</button>'+html+'</div>';
  d.querySelector('.kit-dlg-x').onclick=function(){d.close()};
  d.addEventListener('close',function(){d.remove();opts.onclose&&opts.onclose()});
  d.addEventListener('click',function(e){if(e.target===d)d.close()});
  document.body.appendChild(d);if(d.showModal)d.showModal();else d.setAttribute('open','');return d};
AWG.confetti=function(n){if(AWG.reduced)return;var c=document.createElement('canvas');c.className='kit-confetti';c.width=innerWidth;c.height=innerHeight;document.body.appendChild(c);
  var x=c.getContext('2d'),cols=['#fbbf24','#34d399','#60a5fa','#f472b6','#a78bfa','#fb923c'],p=[];n=n||90;
  for(var i=0;i<n;i++)p.push({x:c.width/2,y:c.height*.35,vx:(Math.random()-.5)*14,vy:-Math.random()*13-3,s:5+Math.random()*7,r:Math.random()*6,vr:(Math.random()-.5)*.4,c:cols[i%cols.length]});
  var t0=performance.now();(function f(t){var e=t-t0;x.clearRect(0,0,c.width,c.height);p.forEach(function(q){q.vy+=.35;q.x+=q.vx;q.y+=q.vy;q.r+=q.vr;x.save();x.translate(q.x,q.y);x.rotate(q.r);x.fillStyle=q.c;x.globalAlpha=Math.max(0,1-e/2000);x.fillRect(-q.s/2,-q.s/4,q.s,q.s/2);x.restore()});
    if(e<2000)requestAnimationFrame(f);else c.remove()})(t0)};
var S=AWG.get('settings',{music:true,vol:.3,sfx:true});
AWG.settings=S;
var ctx,mGain,sGain,bufs={},cur=null,curName=null,want=null,songLabel=null,unlocked=false,mood='calm',ext=null;
function ac(){if(!ctx){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C();mGain=ctx.createGain();sGain=ctx.createGain();mGain.gain.value=S.music?S.vol:0;sGain.gain.value=S.sfx?.6:0;mGain.connect(ctx.destination);sGain.connect(ctx.destination)}
  if(ctx.state==='suspended')ctx.resume();return ctx}
function fmt(){if(!ext){var a=document.createElement('audio');ext=a.canPlayType&&a.canPlayType('audio/ogg; codecs=opus')?'ogg':'mp3'}return ext}
function load(n){if(bufs[n])return bufs[n];bufs[n]=fetch('/static/audio/awg-'+n+'.'+fmt()).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(b){return new Promise(function(res,rej){ac().decodeAudioData(b,res,rej)})}).catch(function(){bufs[n]=null;return null});return bufs[n]}
var NAMES={calm:'Drift',upbeat:'Bounce',tense:'Countdown',lofi:'Late Study',night:'After Hours',focus:'Marimba Maze'};
function setLabel(){if(songLabel)songLabel.textContent=curName&&S.music?'♪ '+(NAMES[curName]||curName):''}
AWG.setMood=function(n){mood=n;if(!unlocked||!S.music)return;want=n;if(curName===n&&cur)return;
  load(n).then(function(b){if(!b||want!==n||!S.music)return;var c=ac(),g=c.createGain(),s=c.createBufferSource();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g);g.connect(mGain);s.start(0);
    g.gain.linearRampToValueAtTime(1,c.currentTime+(AWG.reduced?.1:1.2));
    if(cur){var o=cur;o.g.gain.cancelScheduledValues(c.currentTime);o.g.gain.setValueAtTime(o.g.gain.value,c.currentTime);o.g.gain.linearRampToValueAtTime(0,c.currentTime+1.2);setTimeout(function(){try{o.s.stop()}catch(e){}},1400)}
    cur={s:s,g:g};curName=n;setLabel()})};
AWG.stopMusic=function(){want=null;if(cur&&ctx){var o=cur;o.g.gain.cancelScheduledValues(ctx.currentTime);o.g.gain.setValueAtTime(o.g.gain.value,ctx.currentTime);o.g.gain.linearRampToValueAtTime(0,ctx.currentTime+.4);setTimeout(function(){try{o.s.stop()}catch(e){}},500);cur=null;curName=null}setLabel()};
AWG.sting=function(n){if(!unlocked||!S.music)return;load(n).then(function(b){if(!b)return;var c=ac(),s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=1;s.connect(g);g.connect(mGain);
  if(mGain.gain.value>0){mGain.gain.cancelScheduledValues(c.currentTime);mGain.gain.setTargetAtTime(S.vol*.25,c.currentTime,.05);setTimeout(function(){mGain.gain.setTargetAtTime(S.music?S.vol:0,ctx.currentTime,.6)},Math.min(b.duration*1000,9000))}s.start(0)})};
function tone(f,d,type,v,t0,sl){var c=ac();if(!c||!S.sfx)return;var o=c.createOscillator(),g=c.createGain(),t=c.currentTime+(t0||0);o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(sl)o.frequency.exponentialRampToValueAtTime(sl,t+d);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v||.25,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(sGain);o.start(t);o.stop(t+d+.05)}
var SFX={tap:function(){tone(520,.07,'triangle',.18)},tick:function(){tone(1200,.03,'square',.06)},
  good:function(){tone(660,.12,'triangle',.25);tone(880,.16,'triangle',.22,.08)},
  great:function(){[523,659,784,1046].forEach(function(f,i){tone(f,.18,'triangle',.22,i*.07)})},
  bad:function(){tone(220,.22,'sawtooth',.16,0,140)},pop:function(){tone(300,.1,'sine',.3,0,700)},
  win:function(){[523,659,784,1046,1318].forEach(function(f,i){tone(f,.3,'triangle',.22,i*.1)})},
  lose:function(){[392,330,262,196].forEach(function(f,i){tone(f,.35,'sawtooth',.12,i*.16)})},
  whoosh:function(){tone(900,.25,'sine',.12,0,200)}};
AWG.sfx=function(n){if(SFX[n])SFX[n]()};
function unlock(){if(unlocked)return;unlocked=true;ac();if(S.music)AWG.setMood(mood)}
['pointerdown','keydown','touchstart'].forEach(function(e){addEventListener(e,unlock,{once:false,passive:true,capture:true})});
document.addEventListener('visibilitychange',function(){if(!ctx)return;if(document.hidden)ctx.suspend();else if(unlocked)ctx.resume()});
function apply(){if(mGain)mGain.gain.setTargetAtTime(S.music?S.vol:0,ctx.currentTime,.1);if(sGain)sGain.gain.setTargetAtTime(S.sfx?.6:0,ctx.currentTime,.1);AWG.set('settings',S)}
function widget(opts){
  var w=document.createElement('div');w.className='kit-snd';
  var pre=document.getElementById('music-toggle')?'awg-':'';
  w.innerHTML='<button class="kit-snd-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Sound and music settings">♫</button>'
  +'<div class="kit-snd-pop" role="group" aria-label="Sound settings">'
  +'<label>Music <button type="button" id="'+pre+'music-toggle" aria-pressed="'+S.music+'">'+(S.music?'On':'Off')+'</button></label>'
  +'<label>Volume <input type="range" id="'+pre+'music-vol" min="0" max="100" value="'+Math.round(S.vol*100)+'" aria-label="Music volume"></label>'
  +'<label>Effects <button type="button" id="'+pre+'sfx-toggle" aria-pressed="'+S.sfx+'">'+(S.sfx?'On':'Off')+'</button></label>'
  +'<label>Track <button type="button" id="'+pre+'music-next">Next</button></label>'
  +'<span class="kit-song" id="'+pre+'song-name" aria-live="polite"></span></div>';
  document.body.appendChild(w);songLabel=w.querySelector('.kit-song');
  var b=w.querySelector('.kit-snd-btn'),mt=w.querySelector('[id$=music-toggle]'),st=w.querySelector('[id$=sfx-toggle]'),vol=w.querySelector('input'),nx=w.querySelector('[id$=music-next]');
  b.onclick=function(){var o=w.classList.toggle('open');b.setAttribute('aria-expanded',o)};
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&w.classList.contains('open')){w.classList.remove('open');b.focus()}});
  document.addEventListener('pointerdown',function(e){if(!w.contains(e.target))w.classList.remove('open')});
  mt.onclick=function(){S.music=!S.music;mt.setAttribute('aria-pressed',S.music);mt.textContent=S.music?'On':'Off';unlock();ac();apply();if(S.music)AWG.setMood(mood);else AWG.stopMusic();setLabel()};
  st.onclick=function(){S.sfx=!S.sfx;st.setAttribute('aria-pressed',S.sfx);st.textContent=S.sfx?'On':'Off';ac();apply();AWG.sfx('good')};
  vol.oninput=function(){S.vol=vol.value/100;ac();apply()};
  var pool=opts.tracks&&opts.tracks.length?opts.tracks:['calm','upbeat'];
  nx.onclick=function(){var i=(pool.indexOf(curName)+1)%pool.length;unlock();if(!S.music){mt.onclick()}AWG.setMood(pool[i])};
  b.title='Sound settings';
}
AWG.init=function(o){
  o=o||{};if(!o.legacyHide)document.body.classList.add('awg-game');
  if(o.mood)mood=o.mood;
  if(o.howto){var hb=document.querySelector('[data-kit-help]');if(hb)hb.onclick=function(){AWG.dialog(document.getElementById(o.howto).innerHTML)}}
  widget(o);
  if(o.legacyHide){var l=document.querySelector(o.legacyHide);if(l)l.style.display='none'}
};
AWG.mood=function(){return mood};
})();
