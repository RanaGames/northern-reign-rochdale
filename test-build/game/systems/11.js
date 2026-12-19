
/* ================= v30.24 — HUD REDESIGN WIRING (all eight stages) =================
   Display + wiring layer only. Reads live game state (S, player, combat,
   police, ROADS, AREAS, the car records) and forwards every action to the
   SHIPPED handlers/elements. The only storage touched is the dedicated
   HUD-prefs key below; the only state written is append-only S.ui keys. */
(function(){
'use strict';
function $(id){return document.getElementById(id);}
function on(el,ev,fn){if(el)el.addEventListener(ev,fn);}
var OPV=[0.6,0.75,0.9,1],OPN=['60%','75%','90%','100%'];
var PREF_KEY='dale.hudPrefs.v1';
var prefs=null;try{var pr=localStorage.getItem(PREF_KEY);if(pr)prefs=JSON.parse(pr);}catch(e){prefs=null;}
var lastS=null,lastSnap='';
function ui(){return (typeof S!=='undefined'&&S&&S.ui&&typeof S.ui==='object')?S.ui:null;}
function uiDefaults(u){
 if(u.h24op===undefined)u.h24op=3;
 if(u.h24lefty===undefined)u.h24lefty=false;
 if(u.h24joy===undefined)u.h24joy=0;
 if(u.h24mode===undefined)u.h24mode=0;
 if(u.h24ring===undefined)u.h24ring=true;
}
function snap(u){return JSON.stringify({hud:u.hud,ctl:u.ctl,mm:u.mm,mmShow:u.mmShow,feed:u.feed,op:u.h24op,lf:u.h24lefty,joy:u.h24joy,mode:u.h24mode,ring:u.h24ring});}
function savePrefs(u){try{var o={};try{o=JSON.parse(localStorage.getItem(PREF_KEY)||'{}')||{};}catch(e2){o={};}o.hud=u.hud;o.ctl=u.ctl;o.mm=u.mm;o.mmShow=u.mmShow;o.feed=u.feed;o.h24op=u.h24op;o.h24lefty=u.h24lefty;o.h24joy=u.h24joy;o.h24mode=u.h24mode;o.h24ring=u.h24ring;localStorage.setItem(PREF_KEY,JSON.stringify(o));}catch(e){}}
function applyPrefs(u){
 if(!prefs)return;
 ['hud','ctl','mm','mmShow','feed','h24op','h24lefty','h24joy','h24mode','h24ring'].forEach(function(k){if(prefs[k]!==undefined)u[k]=prefs[k];});
 if(typeof uiApply==='function')uiApply();
}
function applyLook(u){
 var b=document.body;if(!b||!u)return;
 b.classList.toggle('h24-lefty',!!u.h24lefty);
 b.classList.toggle('h24-joyr',u.h24joy===1&&!u.h24lefty);
 b.classList.toggle('h24-compact',u.h24mode===1);
 b.classList.toggle('h24-noring',u.h24ring===false);
 b.style.setProperty('--h24op',OPV[Math.max(0,Math.min(3,u.h24op|0))]);
}
/* ---- one-time relabels: presentation only; ids, handlers, hold-bindings untouched ---- */
(function relabel(){
 var pb=$('pauseBtn');if(pb){pb.textContent='☰';pb.title='Menu';pb.setAttribute('aria-label','Menu');}
 var sb=$('sprintBtn');if(sb){sb.textContent='🏃';sb.title='Run (hold)';}
 var ab=$('attackBtn');if(ab){ab.textContent='✊';ab.title='Attack';}
 var bb=$('blockBtn');if(bb){bb.textContent='🛡';bb.title='Block (hold)';}
 var db=$('dodgeBtn');if(db){db.textContent='💨';db.title='Dodge';}
 var gb=$('grabBtn');if(gb){gb.textContent='🤚';gb.title='Grab';}
 var wb=$('weaponBtn');if(wb){wb.textContent='🔁';wb.title='Switch Weapon';}
 var lbl=document.querySelectorAll('#hpDock .hpLbl');
 if(lbl.length>1){lbl[0].textContent='♥ HP';lbl[1].textContent='⚡ ST';}
})();
/* ---- STAGE 3: new cluster buttons forward to the shipped elements ---- */
on($('h24PhoneBtn'),'click',function(){var n=$('nokiaMini');if(n)n.click();});
on($('h24InteractBtn'),'click',function(){var c=$('chip_ctx');if(c)c.click();});
 /* v30.28: GET IN tap = the shipped entry paths only: S3 steal for a takeable car, else the exact E-key/proximity own-car entry effects */
 var h24gb=$('h24GetInBtn');
 if(h24gb&&!h24gb.__h24Wired){h24gb.__h24Wired=true;on(h24gb,'click',function(){
  try{
   var gm=window.__h24GetInMode||'';
   if(gm==='steal'){if(window.__S3&&window.__S3.doSteal)window.__S3.doSteal();}
   else if(gm==='own'&&nr1271CanEnterCar()&&carPark&&daleCarAvailable()&&daleInputAllowed()&&dist2(footMode.x,footMode.z,carPark.x,carPark.z)<30&&(footMode.reason!=='roam'||(footMode.leftCar&&footMode.exitT>.8))){if(footMode.reason==='roam'&&window.__NRVehicleBegin)window.__NRVehicleBegin('in',footMode.x,footMode.z);footMode=null;carPark=null;player.fig.visible=false;player.x=player.mesh.position.x;player.z=player.mesh.position.z;toast('Back in the car');}
  }catch(e){}
 });}
on($('h24MmWrap'),'click',function(){var w=$('mmWrap');if(w&&window.__daleMenu&&window.__daleMenu.isPlaying())w.click();});
/* ---- STAGE 7: settings rows in the shipped Settings panel + pause menu ---- */
function mkRow(label,stateId){
 var r=document.createElement('div');r.className='rowline';r.style.marginTop='14px';
 r.innerHTML='<span></span><b></b>';r.children[0].textContent=label;r.children[1].id=stateId;return r;
}
function mkBtn(id,label){var b=document.createElement('button');b.className='btn ghost';b.id=id;b.textContent=label;return b;}
function buildSettings(){
 var card=document.querySelector('#settingsPanel .card');
 if(card&&!$('h24SetOpBtn')){
  var back=card.querySelector('[data-close]');
  function ins(el){if(back)card.insertBefore(el,back);else card.appendChild(el);}
  var h=document.createElement('p');h.className='small';h.style.marginTop='14px';h.textContent='HUD layout (v30.24) — saved on this device only; your run is never touched by these.';ins(h);
  ins(mkRow('Button opacity','h24SetOpState'));ins(mkBtn('h24SetOpBtn','Change Button Opacity'));
  ins(mkRow('Left-handed controls','h24SetLfState'));ins(mkBtn('h24SetLfBtn','Toggle Left-Handed'));
  ins(mkRow('Joystick side','h24SetJoyState'));ins(mkBtn('h24SetJoyBtn','Change Joystick Side'));
  ins(mkRow('HUD mode','h24SetModeState'));ins(mkBtn('h24SetModeBtn','Toggle Compact HUD'));
  ins(mkRow('Circular minimap','h24SetRingState'));ins(mkBtn('h24SetRingBtn','Toggle Minimap'));
 }
 var panel=document.querySelector('#pauseScreen .panel');
 if(panel&&!$('h24PauseOpBtn')){
  var rb=$('restartBtn');
  function insp(b){if(rb)panel.insertBefore(b,rb);else panel.appendChild(b);}
  insp(mkBtn('h24PauseOpBtn','Button Opacity: 100%'));insp(mkBtn('h24PauseLfBtn','Left-Handed: Off'));
  insp(mkBtn('h24PauseJoyBtn','Joystick: Left'));insp(mkBtn('h24PauseModeBtn','HUD: Full'));insp(mkBtn('h24PauseRingBtn','Minimap Ring: Shown'));
  ['h24PauseOpBtn','h24PauseLfBtn','h24PauseJoyBtn','h24PauseModeBtn','h24PauseRingBtn'].forEach(function(id){var b=$(id);if(b)b.style.cssText='width:100%;margin:6px 0;';});
 }
 function wire(id,fn){on($(id),'click',fn);}
 function cyc(key,mod){var u=ui();if(!u)return;uiDefaults(u);u[key]=((u[key]|0)+1)%mod;applyLook(u);syncSet();}
 wire('h24SetOpBtn',function(){cyc('h24op',4);});wire('h24PauseOpBtn',function(){cyc('h24op',4);});
 wire('h24SetJoyBtn',function(){cyc('h24joy',2);});wire('h24PauseJoyBtn',function(){cyc('h24joy',2);});
 function tog(key){var u=ui();if(!u)return;uiDefaults(u);u[key]=!u[key];applyLook(u);syncSet();}
 wire('h24SetLfBtn',function(){tog('h24lefty');});wire('h24PauseLfBtn',function(){tog('h24lefty');});
 wire('h24SetRingBtn',function(){tog('h24ring');});wire('h24PauseRingBtn',function(){tog('h24ring');});
 function togMode(){var u=ui();if(!u)return;uiDefaults(u);u.h24mode=u.h24mode===1?0:1;applyLook(u);syncSet();}
 wire('h24SetModeBtn',togMode);wire('h24PauseModeBtn',togMode);
}
function syncSet(){
 var u=ui();if(!u)return;uiDefaults(u);
 function st(id,txt){var e=$(id);if(e&&e.textContent!==txt)e.textContent=txt;}
 st('h24SetOpState',OPN[Math.max(0,Math.min(3,u.h24op|0))]);
 st('h24SetLfState',u.h24lefty?'On':'Off');
 st('h24SetJoyState',u.h24joy===1?'Right':'Left');
 st('h24SetModeState',u.h24mode===1?'Compact':'Full');
 st('h24SetRingState',u.h24ring===false?'Hidden':'Shown');
 st('h24PauseOpBtn','Button Opacity: '+OPN[Math.max(0,Math.min(3,u.h24op|0))]);
 st('h24PauseLfBtn','Left-Handed: '+(u.h24lefty?'On':'Off'));
 st('h24PauseJoyBtn','Joystick: '+(u.h24joy===1?'Right':'Left'));
 st('h24PauseModeBtn','HUD: '+(u.h24mode===1?'Compact':'Full'));
 st('h24PauseRingBtn','Minimap Ring: '+(u.h24ring===false?'Hidden':'Shown'));
}
/* ---- STAGE 1: circular minimap — throttled draw from the shipped world data ---- */
function drawRing(){
 /* v30.25: the ring is a circular live view of the SHIPPED drawer minimap
    canvas (#minimap, drawn by the shipped drawMinimap from the real
    ROADS/AREAS state at 4 Hz). The v30.24 version read page-scope globals
    (S / player / ROADS) that do not exist outside the game script's IIFE,
    so it never drew a pixel; the centre crop below is the shipped
    follow-window centred on the player marker, minus its street strip. */
 var cv=$('h24mm');if(!cv||cv.offsetParent===null)return;
 var src=$('minimap');if(!src||!src.width)return;
  // NR20: avoid synchronous pixel readback on each HUD refresh.
 var g=cv.getContext('2d');var C=224,R=112;
 g.save();g.beginPath();g.arc(R,R,R-1,0,7);g.clip();
 g.fillStyle='#0d1218';g.fillRect(0,0,C,C);
 g.drawImage(src,26.5*src.width/172,6.5*src.height/132,119*src.width/172,119*src.height/132,0,0,C,C);
 g.restore();
}
/* ---- STAGE 5: notification manager over the shipped side feed ---- */
var hist=[];
function isPoliceItem(txt,cls){return cls.indexOf('anpr')>=0||cls.indexOf('bad')>=0||/police|witness|plate|anpr|marker|arrest|chase|pursuit|scan/i.test(txt);}
function isMissionItem(txt){return /the line|drop:|side job|objective|job:/i.test(txt);}
function detailText(){
 try{
  var rec=(typeof ensureRecord==='function'&&typeof S!=='undefined'&&S)?ensureRecord(S.car):null;
  var lines=[];
  if(rec){lines.push('Vehicle: '+((typeof CARS!=='undefined'&&CARS[S.car])?CARS[S.car].name:S.car)+' · Plate: '+rec.plate);
   var mk=(rec.markers||[]);lines.push(mk.length?('Markers on this car: '+mk.map(function(m){return m.text+' (Day '+m.day+')';}).join('; ')):'Markers on this car: none');}
  var st=(typeof streetAt==='function'&&typeof player!=='undefined')?streetAt(player.x,player.z):null;
  lines.push('Where: '+(st?st:'Off road')+(typeof curArea!=='undefined'&&curArea?(' · '+curArea.name):''));
  if(typeof S!=='undefined'&&S)lines.push('Heat now: '+Math.round(S.heat)+'%');
  return lines.join('\n');
 }catch(e){return 'Details unavailable.';}
}
function renderHist(){
 var el=$('h24HistList');if(!el)return;
 if(!hist.length){el.innerHTML='<div class="hh-none">No alerts yet.</div>';return;}
 el.innerHTML=hist.slice().reverse().map(function(h){
  return '<div class="hh-item"><b>'+h.when+'</b> · '+h.txt.replace(/</g,'&lt;')+'</div>';
 }).join('');
}
function manageFeed(){
 var f=$('sideFeed');if(!f)return;
 var items=[];for(var i=0;i<f.children.length;i++){var c=f.children[i];if(c.classList&&c.classList.contains('feedItem')&&!c.classList.contains('pin'))items.push(c);}
 if(!items.length)return;
 var prim=null;
 for(var j=items.length-1;j>=0;j--){if(items[j].dataset.h24pol||items[j].dataset.h24mis){prim=items[j];break;}}
 if(!prim)prim=items[items.length-1];
 items.forEach(function(it){var isP=it===prim;it.classList.toggle('h24-prim',isP);it.classList.toggle('h24-min',!isP&&!it.classList.contains('h24-open'));});
}
function onFeedAdd(node){
 if(!node||!node.classList||!node.classList.contains('feedItem')||node.classList.contains('pin'))return;
 var txt=node.textContent||'',cls=node.className||'';
 var pol=isPoliceItem(txt,cls),mis=isMissionItem(txt);
 if(pol){node.classList.add('h24-pol');node.dataset.h24pol='1';
  if(!node.querySelector('.h24-tag')){var t=document.createElement('span');t.className='h24-tag';t.textContent='POLICE / WITNESS';node.insertBefore(t,node.firstChild);}}
 if(mis)node.dataset.h24mis='1';
 if(pol||mis){
  hist.push({txt:txt,when:(typeof S!=='undefined'&&S)?('Day '+S.day+' '+(typeof fmtClock==='function'?fmtClock():'')):'—'});
  if(hist.length>24)hist.shift();renderHist();
 }
 if(pol||/plate|witness|marker|anpr/i.test(txt)){
  node.style.pointerEvents='auto';node.style.cursor='pointer';node.title='Tap for details';
  node.addEventListener('click',function(){
   var d=node.querySelector('.h24-det');
   if(!d){d=document.createElement('div');d.className='h24-det';node.appendChild(d);}
   if(node.classList.toggle('h24-open'))d.textContent=detailText();
   manageFeed();
  });
 }
 manageFeed();
}
function initFeed(){
 var f=$('sideFeed');if(!f)return;
 if(!$('h24HistBtn')){
  var b=document.createElement('button');b.id='h24HistBtn';b.textContent='🔔 Alerts';
  b.addEventListener('click',function(){$('h24HistPanel').classList.toggle('on');renderHist();});
  f.insertBefore(b,f.firstChild);
 }
 var mo=new MutationObserver(function(muts){
  muts.forEach(function(m){
   for(var i=0;i<m.addedNodes.length;i++)onFeedAdd(m.addedNodes[i]);
   if(m.removedNodes.length)manageFeed();
  });
 });
 mo.observe(f,{childList:true});
 for(var i=0;i<f.children.length;i++)onFeedAdd(f.children[i]);
}
/* ---- throttled HUD tick (4 Hz): text/DOM writes only when values change ---- */
var cache={loc:'',sub:'',obj:'',heat:-1,heatState:'',getIn:'',inter:null,lowhp:null};
function tick(){
 if(document.hidden)return;
 var u=ui();
 if(u){
  uiDefaults(u);
  if(typeof S!=='undefined'&&S!==lastS){lastS=S;applyPrefs(u);applyLook(u);lastSnap=snap(u);syncSet();}
  else{var sn=snap(u);if(sn!==lastSnap){lastSnap=sn;applyLook(u);savePrefs(u);syncSet();}}
 }
 var playing=(typeof S!=='undefined'&&S&&S.playing)||(window.__daleMenu&&window.__daleMenu.isPlaying());
 if(!playing)return;
 /* location pill */
 var nm=(typeof curArea!=='undefined'&&curArea)?curArea.name:null;
 if(!nm){var apn=$('apName');nm=apn?((apn.textContent||'').replace(/\s+— YOUR ENDS.*$/,'').trim()):'';if(!nm)nm='Between areas';}
 if(nm!==cache.loc){cache.loc=nm;var e=$('h24LocName');if(e)e.textContent=nm;}
 var aps=$('apStreet');var sub=(aps&&aps.textContent)?aps.textContent:null;
 if(!sub){var st2=(typeof streetAt==='function')?streetAt(player.x,player.z):null;sub=st2?('📍 '+st2):((typeof curArea!=='undefined'&&curArea)?curArea.gang+' turf':'Off road');}
 if(sub!==cache.sub){cache.sub=sub;var e2=$('h24LocSub');if(e2)e2.textContent=sub;}
 /* heat strip */
 var heat=0;
 if(typeof S!=='undefined'&&S)heat=Math.round(S.heat||0);
 else{var hbe=$('heatBar');var hbw=hbe?parseFloat(hbe.style.width):NaN;heat=isNaN(hbw)?0:Math.round(hbw);}
 var pst='',hot=false;
 try{
  if(typeof police!=='undefined'&&police&&police.ai){pst=police.ai.state||'';}
  if(typeof police!=='undefined'&&police&&police.mode==='chase')hot=true;
 }catch(e){}
 var label=hot||pst==='PURSUE'?'PURSUIT':(pst==='SEARCH'?'SEARCHING':(pst==='ARREST'?'ARREST IN PROGRESS':(pst==='INVESTIGATE'||pst==='SUSPICIOUS'?'POLICE INTEREST':(heat>=75?'HOT — LAY LOW':(heat>=45?'WARM':(heat>=15?'COOL':'QUIET'))))));
 if(pst==='PURSUE'||pst==='SEARCH'||pst==='ARREST')hot=true;
 if(heat!==cache.heat){cache.heat=heat;var hb=$('h24HeatBar');if(hb)hb.style.width=Math.max(0,Math.min(100,heat))+'%';}
 if(label!==cache.heatState){cache.heatState=label;var hs=$('h24HeatState');if(hs)hs.textContent=label;var hw=$('h24Heat');if(hw)hw.classList.toggle('hot',hot);}
 /* TASKS current objective — mirrored from the shipped objective line */
 var ol=$('objLine'),ov=$('h24ObjLine');
 if(ol&&ov){var t=ol.textContent||'';if(t!==cache.obj){cache.obj=t;ov.textContent=t.replace(/^[^\w]+/,'');}}
 /* contextual cluster visibility */
 var ib=$('interactBar'),nb=$('h24InteractBtn');
 if(nb){var showI=!!(ib&&ib.style.display==='flex');if(cache.inter!==showI){cache.inter=showI;nb.style.display=showI?'block':'none';}}
 /* v30.28: GET IN button — visible when the E-key/proximity own-car entry conditions hold, or when S3 offers a nearer takeable car */
 var gb=$('h24GetInBtn');
 if(gb){var gmode='';
  try{
   var ownD=-1,ownOk=false;
   if(typeof footMode!=='undefined'&&footMode&&typeof S!=='undefined'&&S&&S.playing&&typeof carPark!=='undefined'&&carPark&&daleCarAvailable()&&typeof dist2==='function'){
    ownD=dist2(footMode.x,footMode.z,carPark.x,carPark.z);
    ownOk=ownD<30&&(footMode.reason!=='roam'||(footMode.leftCar&&footMode.exitT>.8));
   }
   var tgt=null;try{tgt=(window.__S3&&window.__S3.target)?window.__S3.target():null;}catch(e2){tgt=null;}
   if(tgt&&(!ownOk||(typeof tgt.d==='number'&&ownD>=0&&tgt.d<ownD)))gmode='steal';
   else if(ownOk)gmode='own';
  }catch(e){gmode='';}
  window.__h24GetInMode=gmode;
  if(cache.getIn!==gmode){cache.getIn=gmode;gb.style.display=gmode?'block':'none';}}
 var dock=$('hpDock');
 if(dock){var low;
  if(typeof S!=='undefined'&&S)low=S.hp<=30;
  else{var hpf2=$('hpFill');var hpw=hpf2?parseFloat(hpf2.style.width):NaN;low=!isNaN(hpw)&&hpw<=30;}
  if(cache.lowhp!==low){cache.lowhp=low;dock.classList.toggle('lowhp',low);}}
 drawRing();
}
buildSettings();initFeed();syncSet();
setInterval(tick,250);
})();
