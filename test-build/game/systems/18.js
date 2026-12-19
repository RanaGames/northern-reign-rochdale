
(function(){
 try{
  window.__NORTHERN_REIGN={version:"4.9",base:"Northern Reign v1.8 - Visual Upgrade",stage:"World Art"};
  document.documentElement.classList.add('nr18-vfx');
  var game=document.getElementById('game')||document.getElementById('root')||document.body;
  function addLayer(id){var el=document.getElementById(id);if(el)return el;el=document.createElement('div');el.id=id;game.appendChild(el);return el;}
  addLayer('nr18-grade');addLayer('nr18-glow');addLayer('nr18-vignette');
  function gradeStop(op,rgb){return 'rgba('+rgb+','+op.toFixed(3)+')';}
  var nr19LastGrade=-Infinity;
  function sync(ms){
    requestAnimationFrame(sync);if(document.hidden||ms-nr19LastGrade<200)return;nr19LastGrade=ms;
    try{
      var balanced=typeof GFX16!=='undefined'&&GFX16.tier===0;document.documentElement.classList.toggle('nr19-balanced',balanced);
      var g0=document.getElementById('nr18-grade'),g1=document.getElementById('nr18-glow'),g2=document.getElementById('nr18-vignette');if(g0&&g1&&g2&&g0.style.display==='none'&&g1.style.display==='none'&&g2.style.display==='none')return;
      var night=(window.P5&&typeof P5.night==='number')?P5.night:0;
      var wet=(window.P5&&typeof P5.wet==='number')?P5.wet:0;
      var hour=(window.P5&&typeof P5.hour==='number')?P5.hour:13;
      var info=(window.__daleP5&&window.__daleP5.info)?window.__daleP5.info():null;
      var weather=info&&info.weather?info.weather:'';
      var rain=(info&&typeof info.rain==='number')?info.rain:0;
      var dusk=Math.max(0,1-Math.min(Math.abs(hour-7.0),Math.abs(hour-18.8))/2.8);
      var dawn=Math.max(0,1-Math.abs(hour-7.0)/2.6);
      var fog=(weather==='fog')?1:0;
      var topRGB=night>.55?'30,45,67':(dusk>.2?'118,93,72':'84,96,109');
      var lowRGB=night>.55?'10,14,20':'24,30,36';
      var grade=document.getElementById('nr18-grade'),glow=document.getElementById('nr18-glow'),vig=document.getElementById('nr18-vignette');
      if(grade){
        grade.style.opacity=(0.10+0.10*night+0.05*wet).toFixed(3);
        grade.style.background='linear-gradient(180deg,'+gradeStop(0.18+0.14*dusk,topRGB)+' 0%,'+gradeStop(0.05+0.08*night,'40,50,62')+' 43%,'+gradeStop(0.12+0.10*night+0.08*wet,lowRGB)+' 100%)';
      }
      if(glow){
        glow.style.opacity=(0.14+0.18*dusk+0.09*wet+0.06*fog).toFixed(3);
        glow.style.background='radial-gradient(120% 74% at 50% 0%,'+gradeStop(0.15+0.22*dusk+0.08*dawn,'255,168,103')+' 0%,'+gradeStop(0.04+0.05*dusk,'255,197,130')+' 30%, rgba(0,0,0,0) 72%), radial-gradient(95% 80% at 50% 100%,'+gradeStop(0.08+0.18*Math.max(night,fog*.8)+0.05*rain,'120,165,220')+' 0%, rgba(0,0,0,0) 74%)';
      }
      if(vig){vig.style.opacity=(0.22+0.16*night+0.08*wet+0.06*rain).toFixed(3);}
    }catch(e){}
  }
  requestAnimationFrame(sync);
 }catch(e){console.warn('NR18 visuals disabled',e);}
})();
