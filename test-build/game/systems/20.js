
(function(){
 'use strict';
 var root=document.getElementById('root'),body=document.body,modeBtn=document.getElementById('nr30ModeBtn');
 if(!root||!modeBtn)return;
 var manual=false,until=0,wasFoot=false,mode='walk',lastS=null;
 var by=function(id){return document.getElementById(id);};
 function enabled(id,yes){var b=by(id);if(!b)return;var v=yes?'0':'1';if(b.dataset.nr30Off!==v){b.dataset.nr30Off=v;b.setAttribute('aria-disabled',yes?'false':'true');}}
 function icon(id,glyph,label){var b=by(id);if(b&&(b.dataset.nr30Icon!==glyph||b.dataset.nr30Label!==label)){b.dataset.nr30Icon=glyph;b.dataset.nr30Label=label;b.setAttribute('aria-label',label);}}
 function chooseMode(foot,hostile,manual,until,now){return !foot?'drive':(hostile||manual||now<until?'fight':'walk');}
 function active(){return !body.classList.contains('lay-edit')&&(!window.__DALE_RACE||!window.__DALE_RACE.active())&&(typeof daleInputAllowed!=='function'||daleInputAllowed());}
 function render(){
  var foot=body.classList.contains('onfoot')&&!body.classList.contains('driving');
  if(typeof S!=='undefined'&&S!==lastS){lastS=S;manual=false;until=0;}
  if(!foot||!wasFoot){manual=false;until=0;}
  wasFoot=foot;
  var now=performance.now(),hostile=foot&&(body.classList.contains('f3fight')||body.classList.contains('v2-hold'));
  if(hostile)until=now+2500;
  mode=chooseMode(foot,hostile,manual,until,now);
  body.classList.toggle('nr30-fight',mode==='fight');
  body.dataset.nr30Mode=mode;
  var label=mode==='fight'?'Fight':'Walk';
  if(modeBtn.textContent!==label){modeBtn.textContent=label;modeBtn.title=mode==='fight'?'Fighting controls — tap to return to walking when safe':'Walking controls — tap for fighting controls';modeBtn.setAttribute('aria-label',modeBtn.title);}
  modeBtn.setAttribute('aria-pressed',mode==='fight'?'true':'false');
  var sc=by('chip_steal'),steal=foot&&!!sc&&sc.style.display!=='none';
  body.classList.toggle('nr30-steal',steal);
  var ib=by('interactBar'),gb=by('h24GetInBtn'),phone=by('nokiaMini');
  var phoneOk=!body.classList.contains('phone-off')&&!!phone&&!phone.classList.contains('off');
  enabled('h24PhoneBtn',phoneOk);enabled('nr30DrivePhone',phoneOk);
  enabled('h24InteractBtn',foot&&!steal&&!!ib&&ib.style.display==='flex');
  enabled('h24GetInBtn',foot&&!steal&&!!window.__h24GetInMode&&!!gb&&gb.style.display!=='none');
  var climbReady=foot&&mode==='walk'&&!!window.__NR43&&window.__NR43.canClimb();enabled('nr43ClimbBtn',foot&&mode==='walk'&&(climbReady||nr127JumpAllowed()));icon('nr43ClimbBtn','↗',climbReady?'Climb':'Jump');
  enabled('grabBtn',foot&&body.classList.contains('f5grab'));
  var target=by('lockBtn85');enabled('lockBtn85',foot&&!!target&&target.style.display!=='none');
  var radio=by('rd69Btn');enabled('rd69Btn',!foot&&!!radio&&radio.style.display!=='none');
  icon('h24PhoneBtn','▦','Phone');icon('h24InteractBtn','✋','Interact');icon('h24GetInBtn','🚗',window.__h24GetInMode==='steal'?'Take car':'Get in');
  icon('weaponBtn','↻','Weapon');icon('lockBtn85','◎','Target');icon('grabBtn','✊','Grab');icon('dodgeBtn','↶','Dodge');
  icon('sprintBtn','➤','Run');icon('blockBtn','🛡','Block');icon('fk95KickBtn','🦵','Kick');icon('attackBtn','✊','Attack');
  // Respect held-input highlights and user action handlers; never reparent live controls.
 }
 by('nr43ClimbBtn').addEventListener('click',function(){if(active()&&window.__NR43&&!window.__NR43.climb())nr127JumpStart();});
 window.addEventListener('keydown',function(e){if(!e.repeat&&e.key.toLowerCase()==='v'&&active()&&window.__NR43&&window.__NR43.climb())e.preventDefault();});
 modeBtn.addEventListener('click',function(){if(!active()||!wasFoot)return;if(mode==='fight'){if(body.classList.contains('f3fight'))return;manual=false;until=0;if(typeof combatClearInputs==='function')combatClearInputs();}else manual=true;render();});
 by('attackBtn').addEventListener('pointerdown',function(){if(active()&&wasFoot){until=performance.now()+4000;render();}},true);
 by('nr30DrivePhone').addEventListener('click',function(){var p=by('nokiaMini');if(active()&&p&&this.dataset.nr30Off!=='1')p.click();});
 // Block keyboard/programmatic activation of unavailable slots without changing the game-side visibility flags.
 ['h24PhoneBtn','h24InteractBtn','h24GetInBtn','grabBtn','nr30DrivePhone','lockBtn85','rd69Btn'].forEach(function(id){var el=by(id);if(!el)return;['click','pointerdown'].forEach(function(type){el.addEventListener(type,function(e){if(el.dataset.nr30Off==='1'){e.preventDefault();e.stopImmediatePropagation();}},true);});});
 function size(){var h=root.clientHeight||390;root.style.setProperty('--nr30-base',Math.max(42,Math.min(56,Math.round(h*.122)))+'px');}
 var lastFeedTop='',lastFeedHeight='';
 function fitFeed(){var tl=by('h24TL');if(!tl)return;var y=tl.offsetTop+tl.offsetHeight+8;var top=Math.max(92,y)+'px',height=Math.max(44,Math.min(150,root.clientHeight-y-125))+'px';if(top!==lastFeedTop){root.style.setProperty('--nr30-feed-top',top);lastFeedTop=top;}if(height!==lastFeedHeight){root.style.setProperty('--nr30-feed-height',height);lastFeedHeight=height;}}
 size();render();fitFeed();window.addEventListener('resize',function(){size();fitFeed();});
 // Director 33: observe HUD dimensions; periodically catch position-only shifts.
 var feedWatch=null,feedTicks=0;
 try{var panel=by('h24TL');if(panel&&window.ResizeObserver){
 var watcher=new ResizeObserver(function(){if(!document.hidden)fitFeed();});
 watcher.observe(root);watcher.observe(panel);feedWatch=watcher;
 }}catch(e){if(watcher)watcher.disconnect();}
 document.addEventListener('visibilitychange',function(){if(!document.hidden)fitFeed();});
 setInterval(function(){if(!document.hidden){render();if(!feedWatch||++feedTicks>=5){feedTicks=0;fitFeed();}}},120);
 window.__NR30HUD={mode:function(){return mode;},chooseMode:chooseMode};
})();
