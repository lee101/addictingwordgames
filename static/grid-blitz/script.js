(function(){
var DICE4=['AAEEGN','ABBJOO','ACHOPS','AFFKPS','AOOTTW','CIMOTU','DEILRX','DELRVY','DISTTY','EEGHNW','EEINSU','EHRTVW','EIOSST','ELRTTY','HIMNUY','HLNNRZ'];
var BAG='EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXZ';
var VOW='AEIOU',PTS=[0,0,0,1,1,2,3,5,11];
var $=function(id){return document.getElementById(id)};
var words=null,prefixes=null,S=null,timer=null;
window.__gb=function(){return S};
function init(){
  AWG.init({tracks:['upbeat','tense','focus'],mood:'upbeat',howto:'help'});
  $('size').value=AWG.get('gb:size','4');
  $('play-daily').onclick=function(){start(true)};
  $('play-free').onclick=function(){start(false)};
  $('size').onchange=function(){AWG.set('gb:size',$('size').value);note()};
  $('typeform').onsubmit=function(e){e.preventDefault();var v=$('word-input').value.trim().toLowerCase();if(v)submitWord(v);$('word-input').value='';preview('')};
  $('word-input').oninput=function(){preview(this.value.toLowerCase())};
  $('clear').onclick=function(){clearPath();$('word-input').value='';preview('')};
  $('end-btn').onclick=function(){finish()};
  $('shuffle-btn').onclick=rotate;
  $('stats-btn').onclick=stats;
  document.addEventListener('keydown',function(e){if(S&&!S.over&&e.target.tagName!=='INPUT'&&/^[a-z]$/i.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){$('word-input').focus()}if(e.key==='Escape'&&S){clearPath();$('word-input').value='';preview('')}});
  AWG.loadList('words').then(function(l){words=new Set(l);prefixes=new Set();l.forEach(function(w){for(var i=2;i<w.length;i++)prefixes.add(w.slice(0,i))});$('play-daily').disabled=false;$('play-free').disabled=false;note()});
  $('play-daily').disabled=true;$('play-free').disabled=true;
  note();
}
function note(){var d=AWG.daily('grid-blitz'),n=$('menu-note');var sz=$('size').value;
  var bd=AWG.get('grid-blitz:best:free'+sz,0);
  n.textContent=(words?'':'Loading dictionary... ')+(d.done()?'Daily done: '+d.state.days[d.today].score+' pts. ':'Daily grid ready. ')+'Streak '+d.state.streak+'. Best free score ('+sz+'x'+sz+'): '+bd+'.'}
function makeBoard(rng,n){
  for(var tries=0;tries<60;tries++){
    var cells=[];
    if(n===4){var ds=AWG.shuffle(DICE4,rng);cells=ds.map(function(d){return d[Math.floor(rng()*6)]})}
    else for(var i=0;i<n*n;i++)cells.push(BAG[Math.floor(rng()*BAG.length)]);
    var v=cells.filter(function(c){return VOW.indexOf(c)>=0}).length;
    if(v<n*n*.28||v>n*n*.5)continue;
    var sol=solve(cells,n);
    if(sol.size>=(n===4?45:90))return{cells:cells,sol:sol}}
  return{cells:cells,sol:solve(cells,n)}}
function nb(i,n){var r=Math.floor(i/n),c=i%n,o=[];for(var dr=-1;dr<=1;dr++)for(var dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;var rr=r+dr,cc=c+dc;if(rr>=0&&rr<n&&cc>=0&&cc<n)o.push(rr*n+cc)}return o}
function solve(cells,n){
  var out=new Map(),L=cells.map(function(c){return c.toLowerCase()}),used=[];
  function go(i,w,path){w+=L[i];used[i]=1;path.push(i);
    if(w.length>=3&&words.has(w)&&!out.has(w))out.set(w,path.slice());
    if(w.length<9&&(prefixes.has(w)||w.length<2)){nb(i,n).forEach(function(j){if(!used[j])go(j,w,path)})}
    used[i]=0;path.pop()}
  for(var i=0;i<cells.length;i++)go(i,'',[]);
  return out}
function start(daily){
  var n=parseInt($('size').value,10),key=AWG.dayKey();
  var seed=daily?AWG.hash('gb'+n+key):(Math.random()*4294967295)>>>0;
  var rng=AWG.rng(seed),b=makeBoard(rng,n);
  S={daily:daily,n:n,cells:b.cells,sol:b.sol,gold:Math.floor(rng()*n*n),found:[],score:0,time:90,max:90,path:[],over:false,key:key,drag:false,longest:''};
  $('menu').hidden=true;$('game').hidden=false;
  build();updateHud();$('found').innerHTML='';preview('');
  AWG.setMood('upbeat');
  clearInterval(timer);var t0=Date.now(),last=S.time;
  timer=setInterval(function(){if(S.over)return;S.time-=.25;if(S.time<=0){S.time=0;finish();return}
    if(Math.ceil(S.time)!==last){last=Math.ceil(S.time);if(S.time<=10)AWG.sfx('tick');if(S.time===15)AWG.setMood('tense')}updateHud()},250);
}
function build(){
  var bd=$('board');bd.innerHTML='';bd.style.gridTemplateColumns='repeat('+S.n+',1fr)';
  S.cells.forEach(function(c,i){var b=document.createElement('button');b.type='button';b.className='gb-tile drop'+(i===S.gold?' gold':'');b.textContent=c;b.dataset.i=i;
    b.style.animationDelay=(i*25)+'ms';b.setAttribute('aria-label',c+', row '+(Math.floor(i/S.n)+1)+' column '+(i%S.n+1)+(i===S.gold?', golden tile':''));
    bd.appendChild(b)});
  var wrap=bd.parentNode;
  wrap.onpointerdown=function(e){var t=hit(e);if(!t)return;S.drag=true;wrap.setPointerCapture&&wrap.setPointerCapture(e.pointerId);clearPath();add(t.i);e.preventDefault()};
  wrap.onpointermove=function(e){if(!S.drag)return;var t=hit(e);if(t)add(t.i)};
  wrap.onpointerup=wrap.onpointercancel=function(){if(!S.drag)return;S.drag=false;var w=pathWord();if(w.length>=3)submitWord(w,true);else clearPath()};
  wrap.onkeydown=null;
}
function hit(e){var bd=$('board'),r=bd.getBoundingClientRect(),tiles=bd.children;
  for(var i=0;i<tiles.length;i++){var b=tiles[i].getBoundingClientRect(),cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2,rad=b.width*.36;
    if(Math.abs(e.clientX-cx)<rad&&Math.abs(e.clientY-cy)<rad)return{i:i}}return null}
function add(i){var p=S.path;if(p.length&&p[p.length-1]===i)return;
  if(p.length>1&&p[p.length-2]===i){p.pop();draw();return}
  if(p.indexOf(i)>=0)return;if(p.length&&nb(p[p.length-1],S.n).indexOf(i)<0)return;
  p.push(i);AWG.sfx('tap');draw()}
function pathWord(){return S.path.map(function(i){return S.cells[i]}).join('').toLowerCase()}
function clearPath(){if(!S)return;S.path=[];draw()}
function draw(){
  var bd=$('board'),tiles=bd.children,wrap=bd.parentNode,wr=wrap.getBoundingClientRect();
  for(var i=0;i<tiles.length;i++)tiles[i].classList.toggle('on',S.path.indexOf(i)>=0);
  var pts=S.path.map(function(i){var b=tiles[i].getBoundingClientRect();return(b.left+b.width/2-wr.left)+','+(b.top+b.height/2-wr.top)}).join(' ');
  $('trail').innerHTML=S.path.length>1?'<polyline points="'+pts+'"/>':'';
  var cw=$('current');cw.className='gb-current';cw.textContent=S.path.length?pathWord():' ';
}
function findPath(w){
  var L=S.cells.map(function(c){return c.toLowerCase()}),used=[],res=null,n=S.n;
  function go(i,k,path){if(res)return;if(L[i]!==w[k])return;path.push(i);used[i]=1;
    if(k===w.length-1){res=path.slice()}else nb(i,n).forEach(function(j){if(!used[j])go(j,k+1,path)});
    used[i]=0;path.pop()}
  for(var i=0;i<L.length&&!res;i++)go(i,0,[]);return res}
function preview(v){if(!S)return;if(!v){S.path=[];draw();return}var p=findPath(v);S.path=p||[];draw();if(!p){$('current').textContent=v;$('current').className='gb-current no'}}
function submitWord(w,fromPath){
  if(S.over)return;var cw=$('current');
  var p=fromPath?S.path.slice():findPath(w);
  var bad=null;
  if(w.length<3)bad='Too short';else if(!p)bad='Not on the grid';else if(S.found.indexOf(w)>=0)bad='Already found';else if(!words.has(w))bad='Not a word';
  if(bad){AWG.sfx('bad');S.path=p||S.path;draw();cw.className='gb-current no';cw.textContent=w;AWG.toast(bad,900);setTimeout(function(){clearPath()},350);return}
  var base=PTS[Math.min(w.length,8)],gold=p.indexOf(S.gold)>=0,pts=base*(gold?2:1);
  S.found.push(w);S.score+=pts;if(w.length>S.longest.length)S.longest=w;
  var add=w.length>=6?5:w.length>=4?2:0;S.time=Math.min(S.max+30,S.time+add);
  AWG.sfx(w.length>=6?'great':'good');S.path=p;draw();cw.className='gb-current ok';
  pop('+'+pts+(gold?' gold':'')+(add?'  +'+add+'s':''));
  var sp=document.createElement('span');sp.textContent=w;if(w.length>=6)sp.className='big';$('found').insertBefore(sp,$('found').firstChild);
  setTimeout(function(){if(S.path===p)clearPath()},400);updateHud()}
function pop(t){var d=document.createElement('div');d.className='gb-pop';d.textContent=t;$('pops').appendChild(d);setTimeout(function(){d.remove()},1000)}
function updateHud(){$('score').textContent=S.score;$('time').textContent=Math.ceil(S.time);$('count').textContent=S.found.length;
  $('bar').style.transform='scaleX('+Math.max(0,Math.min(1,S.time/S.max))+')'}
function rotate(){if(S.over)return;var n=S.n,c=S.cells,o=[];for(var r=0;r<n;r++)for(var k=0;k<n;k++)o[k*n+(n-1-r)]=c[r*n+k];
  var g=S.gold,gr=Math.floor(g/n),gc=g%n;S.gold=gc*n+(n-1-gr);S.cells=o;S.sol=solve(o,n);S.path=[];build();
  var tl=$('board').children;for(var i=0;i<tl.length;i++)tl[i].classList.remove('drop');AWG.sfx('whoosh')}
function finish(){
  if(!S||S.over)return;S.over=true;clearInterval(timer);S.path=[];draw();
  var key=S.daily?'daily':'free'+S.n,r=AWG.best('grid-blitz',key,S.score);
  var dd=null;if(S.daily){var d=AWG.daily('grid-blitz');if(!d.done())dd=d.record(S.score,{words:S.found.length})}
  var total=S.sol.size,missed=Array.from(S.sol.keys()).filter(function(w){return S.found.indexOf(w)<0}).sort(function(a,b){return b.length-a.length||a<b?-1:1}).slice(0,10);
  var good=S.score>=(S.n===4?40:70);
  AWG.sting(good?'victory':'defeat');if(good)AWG.confetti(100);
  var label='Grid Blitz '+(S.daily?'Daily '+S.key:S.n+'x'+S.n)+'\n'+S.score+' pts, '+S.found.length+'/'+total+' words'+(S.longest?(S.daily?', longest '+S.longest.length+' letters':', longest '+S.longest.toUpperCase()):'');
  var d=AWG.dialog('<h2>Time is up</h2><div class="gb-big">'+S.score+' pts</div><p>'+S.found.length+' of '+total+' possible words.'+(r.isNew?' <b>New best!</b>':' Best: '+r.best+'.')+(dd?' Daily streak: '+dd.streak+'.':'')+'</p>'
    +'<p>You found:</p><div class="gb-res-list">'+S.found.map(function(w){return'<span>'+w+'</span>'}).join('')+'</div>'
    +'<p>Words you missed:</p><div class="gb-res-list">'+missed.map(function(w){return'<span class="miss">'+w+'</span>'}).join('')+'</div>'
    +'<div class="kit-row"><button class="kit-btn primary" id="again" type="button">Play again</button><button class="kit-btn" id="sh" type="button">Share result</button></div>',
    {onclose:function(){backMenu()}});
  d.querySelector('#again').onclick=function(){d.close();start(false)};
  d.querySelector('#sh').onclick=function(){AWG.share(label)};
}
function backMenu(){if(!S||!S.over)return;$('game').hidden=true;$('menu').hidden=false;AWG.setMood('upbeat');note()}
function stats(){var d=AWG.daily('grid-blitz');AWG.dialog('<h2>Grid Blitz stats</h2><p>Daily streak: <b>'+d.state.streak+'</b><br>Daily best: <b>'+d.state.best+'</b><br>Dailies played: <b>'+d.state.played+'</b><br>Free best 4x4: <b>'+AWG.get('grid-blitz:best:free4',0)+'</b><br>Free best 5x5: <b>'+AWG.get('grid-blitz:best:free5',0)+'</b></p>')}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
