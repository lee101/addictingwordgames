(function(){
var s=document.currentScript,t=(s.getAttribute('data-tracks')||'calm,upbeat').split(',');
AWG.init({tracks:t,mood:s.getAttribute('data-mood')||t[0],legacyHide:'.music-controls'});
})();
