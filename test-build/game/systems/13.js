
/* v30.41 FIX 3 — feed collapse tab + idle auto-fade (presentation only;
   the shipped feed, its timers and the h24 alert capture are untouched) */
(function(){try{
 var f=document.getElementById('sideFeed');if(!f)return;
 var KEY='dale.hudPrefs.v1';
 var shut=false,lastAct=Date.now();
 function readStored(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){return{};}}
 function writePref(){try{var p=readStored();p.h41feed=shut;localStorage.setItem(KEY,JSON.stringify(p));}catch(e){}}
 try{var _sv=window.savePrefs;
  if(typeof _sv==='function'&&!_sv.__f41){var w=function(u){_sv(u);writePref();};w.__f41=true;window.savePrefs=w;}
 }catch(e){}
 shut=readStored().h41feed===true;
 var btn=document.createElement('button');
 btn.id='feed41Btn';btn.type='button';btn.setAttribute('aria-label','Feed — collapse or expand');
 function paint(){document.body.classList.toggle('feed41-shut',shut);btn.textContent=shut?'💬 Feed ▸':'💬 Feed ▾';if(!shut)btn.classList.remove('feed41-alert');}
 btn.addEventListener('click',function(){shut=!shut;lastAct=Date.now();document.body.classList.remove('feed41-dim');paint();writePref();});
 f.insertBefore(btn,f.firstChild);
 paint();
 var hb=document.getElementById('h24HistBtn');
 if(hb)hb.addEventListener('click',function(){btn.classList.remove('feed41-alert');});
 var mo=new MutationObserver(function(muts){
  var fresh=false,alert=false;
  for(var i=0;i<muts.length;i++){var adds=muts[i].addedNodes;
   for(var j=0;j<adds.length;j++){var n=adds[j];
    if(n.classList&&n.classList.contains('feedItem')&&!n.classList.contains('pin')){fresh=true;
     if((n.dataset&&(n.dataset.h24pol||n.dataset.h24mis))||n.classList.contains('h24-pol')||n.classList.contains('anpr'))alert=true;}}}
  if(fresh){lastAct=Date.now();document.body.classList.remove('feed41-dim');
   if(shut&&alert)btn.classList.add('feed41-alert');}
 });
 mo.observe(f,{childList:true});
 setInterval(function(){if(!shut&&Date.now()-lastAct>12000)document.body.classList.add('feed41-dim');},2000);
 window.__FEED41={shut:function(){return shut;},toggle:function(){btn.click();},btn:btn};
}catch(e){}})();
