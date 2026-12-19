
/* ================= NR-ILY-1 — ILY'S M5: FAREED'S SIDE WALL + BABY BLUE =================
   The user's directions (2026-11-24): "move ily m5 next to him by
   fareeds" -> refined: park it "on the side of the building" (alongside
   Fareed's flank wall, not the shop frontage) -> refined: repaint the
   body BABY BLUE.

   WHY THIS LAYER EXISTS: __CT59 spawns the M5 at FENCE-(58,2) =
   (684,1609), the current Fareed's kerb — but __IL68's baked IL_PARK is
   still the PRE-RE-LAY Fareed's spot (972,1825), and its 900ms parked
   invariant snaps the car there (measured live on the base build:
   __CT59 ilyPos (684,1609) vs __IL68 markerPos (972,1825)). Ily himself
   stands at (716,1645), beside the real Fareed's — his car was ~340u
   away from him. IL_PARK / IL68's closure cannot be edited from a
   layer, so this layer parks the car where it belongs and makes the
   shipped systems leave it there, using only public surfaces:

   1. RE-PARENT: the M5 group is moved under a holder Group placed at
      the target. IL68's ilFind only scans DIRECT scene children near
      CT.ilyPos, and the holder carries a dummy second child (ilFind /
      __SC61 also require exactly-one-child), so no shipped layer can
      identify or snap the car again. Tours simply never find their
      marker (ilStartTour fails quietly, exactly as when __CT59 is
      off); Ily's figure, his spot and every other system are untouched.
   2. ANCHOR: CT.ilyPos (read by reference through __CT59.state()) is
      mutated to the target BEFORE a __CT59 off->on flag sync, so the
      shipped ilySetHidden(false) re-adds the parked solid AT THE NEW
      SPOT (and the old spawn solid is removed by the off sync). The
      sync is one synchronous block at menu time — Kat's car and the
      whip respawn at their own spawns in the same call, as shipped.
   3. PAINT: ilySpawn paints GLB materials [0,1,2,7] with 0xf2f3f5 /
      roughness .38 / metalness .30 — exactly those materials are
      recoloured to baby blue 0x89CFF0. Glass, trim, wheels and lights
      keep their shipped colours.

   THE SPOT (measured from the base build's own geometry): Fareed's
   plot is P5 (748.34,1640.20), 34 x 46, rot 3.0671; its visual west
   wall runs x ~= 731-733, z 1616-1664, facing Boundary Street
   (carriageway x 680-708, kerb ~710, side pavement ~711-718 — Ily
   stands on it at (716,1645)). The car is parked parallel to that
   wall (rotation.y = 3.0671, the building's own rot): centre
   (720.5,1622), footprint z 1604-1640, east flank ~3-4.5u clear of
   the wall face, west flank just clear of the kerb, rear bumper 5u
   north of Ily's spot, shop doorway (Tweedale frontage, x~742)
   completely clear. Chiko's whip at (838,1583) is ~124u away — still
   his nearest parked car.

   KNOWN RESIDUE (shipped, not fixable from a layer): __IL68 keeps one
   parked solid at its stale IL_PARK (972,1825) — today the car sits
   on it; after this move that one solid remains behind, invisible,
   where the car used to be parked by the shipped invariant.

   Debug: window.__NRIlyPark. No shipped lines are edited. */
(function(){
'use strict';
var VERSION='NR-ILY-1';
var TARGET={x:720.5,z:1622,h:3.0671};
var BLUE=0x89CFF0, BODY_HEX=0xf2f3f5;
var ST={ok:false,err:null,phase:'boot',scene:null,car:null,holder:null,
 bodyMats:[],bodyCount:0,whip:null,whipPos:null,dist:null,tries:0,anchorWas:null};

function ctState(){try{return window.__CT59?__CT59.state():null;}catch(e){return null;}}
function ilState(){try{return window.__IL68?__IL68.state():null;}catch(e){return null;}}

function installHook(){
 var proto=THREE.Object3D.prototype;
 if(proto.add.__nrIlyWrapped)return;
 var origAdd=proto.add;
 var wrapped=function(){
  var r=origAdd.apply(this,arguments);
  try{if(this&&this.isScene&&!ST.scene)ST.scene=this;}catch(e){}
  return r;
 };
 wrapped.__nrIlyWrapped=true;
 proto.add=wrapped;
}
function meshCount(o){var n=0;try{o.traverse(function(t){if(t.isMesh)n++;});}catch(e){}return n;}
function findCar(){
 var sc=ST.scene;if(!sc)return null;
 var ct=ctState(),il=ilState();
 var anchors=[];
 if(ct&&ct.ilyPos)anchors.push([ct.ilyPos.x,ct.ilyPos.z]);
 if(il&&il.markerPos)anchors.push([il.markerPos.x,il.markerPos.z]);
 anchors.push([684,1609],[972,1825]);
 for(var i=0;i<sc.children.length;i++){
  var o=sc.children[i];
  if(!o||!o.isGroup||o===ST.holder)continue;
  if(!(o.children.length===1&&o.children[0]&&o.children[0].isGroup))continue;
  for(var a=0;a<anchors.length;a++){
   if(Math.hypot(o.position.x-anchors[a][0],o.position.z-anchors[a][1])<7&&meshCount(o)>5)return o;
  }
 }
 return null;
}
function tint(){
 if(!ST.car)return 0;
 var seen=[],n=0;
 ST.car.traverse(function(t){
  if(!t.isMesh)return;
  var mats=Array.isArray(t.material)?t.material:[t.material];
  for(var i=0;i<mats.length;i++){
   var m=mats[i];if(!m||!m.color)continue;
   if(seen.indexOf(m)>=0)continue;seen.push(m);
   if(m.color.getHex()===BODY_HEX&&Math.abs((m.roughness||0)-0.38)<0.02&&Math.abs((m.metalness||0)-0.30)<0.02){
    m.color.setHex(BLUE);ST.bodyMats.push(m);n++;
   } else if(m.color.getHex()===BLUE&&ST.bodyMats.indexOf(m)>=0){n++;}
  }
 });
 ST.bodyCount=ST.bodyMats.length;
 return n;
}
function findWhip(){
 var sc=ST.scene;if(!sc)return;
 var found=null;
 sc.traverse(function(o){if(o&&o.userData&&o.userData.nr48Whip)found=o;});
 ST.whip=found;
 if(found){
  var p=new THREE.Vector3();found.getWorldPosition(p);
  ST.whipPos={x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10};
  ST.dist=Math.round(Math.hypot(p.x-TARGET.x,p.z-TARGET.z)*10)/10;
 }
}
function setup(){
 var ct=ctState();if(!ct||!ct.ilyPos)return false;
 ST.anchorWas={x:ct.ilyPos.x,z:ct.ilyPos.z};
 /* 1 — paint first (materials are unique to this car) */
 tint();
 /* 2 — move the shipped anchor, then let the shipped flag sync move
    the parked solid: off removes the spawn solid + hides the car,
    on re-adds the solid at the mutated anchor and unhides it. */
 ct.ilyPos.x=TARGET.x;ct.ilyPos.z=TARGET.z;
 try{window.__CT59.setEnabled(false);}catch(e){}
 /* 3 — re-parent under the holder at the target pose */
 var holder=new THREE.Group();holder.name='NR_ILY_HOLDER';
 holder.position.set(TARGET.x,0,TARGET.z);holder.rotation.y=TARGET.h;
 holder.add(new THREE.Object3D()); /* dummy: defeats the one-child scans */
 ST.scene.add(holder);
 holder.add(ST.car);
 ST.car.position.set(0,0,0);ST.car.rotation.set(0,0,0);
 ST.holder=holder;
 try{window.__CT59.setEnabled(true);}catch(e){}
 ST.ok=true;ST.phase='parked';
 return true;
}
function heal(){
 try{
  if(!ST.scene)return;
  if(!ST.ok){
   var il=ilState();
   if(il&&il.phase==='tour')return; /* never fight a running tour */
   if(!ST.car){ST.car=findCar();if(ST.car)ST.carPosSeen={x:ST.car.position.x,z:ST.car.position.z};}
   if(ST.car){
    /* require the car stationary across two sightings (traffic passes
       the spawn kerb; the parked M5 does not move) */
    var p=ST.car.position;
    if(ST.carPosSeen&&Math.hypot(p.x-ST.carPosSeen.x,p.z-ST.carPosSeen.z)<0.5){
     var ct=ctState();
     if(ct&&ct.init&&ct.ily&&ct.whip)setup();
    } else ST.carPosSeen={x:p.x,z:p.z};
   }
   return;
  }
  /* parked: quiet re-asserts */
  if(ST.holder){
   var hp=ST.holder.position;
   if(Math.hypot(hp.x-TARGET.x,hp.z-TARGET.z)>0.5){hp.set(TARGET.x,0,TARGET.z);ST.holder.rotation.y=TARGET.h;}
  }
  if(ST.bodyMats.length&&ST.bodyMats[0].color.getHex()!==BLUE)tint();
  if((ST.tries++%4)===0)findWhip();
 }catch(e){ST.err=String(e&&e.message||e);}
}
function init(){
 try{
  if(typeof THREE==='undefined')throw new Error('THREE missing');
  installHook();
  setInterval(heal,400);
 }catch(e){ST.err=String(e&&e.message||e);}
}
window.__NRIlyPark={version:VERSION,state:function(){
 var carPos=null;
 try{
  if(ST.car){var p=new THREE.Vector3();ST.car.getWorldPosition(p);
   var q=new THREE.Quaternion();ST.car.getWorldQuaternion(q);
   var e=new THREE.Euler().setFromQuaternion(q,'YXZ');
   carPos={x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10,rotY:Math.round(e.y*1000)/1000};}
 }catch(e2){}
 var ct=ctState(),il=ilState();
 return {version:VERSION,ok:ST.ok,err:ST.err,phase:ST.phase,
  target:{x:TARGET.x,z:TARGET.z,h:TARGET.h},
  carPos:carPos,anchorWas:ST.anchorWas,
  ilyPosNow:ct?ct.ilyPos:null,ilyFig:ct&&ct.figs?ct.figs.ily:null,
  whipPos:ST.whipPos,distToWhip:ST.dist,
  bodyColour:'#89CFF0',bodyMats:ST.bodyCount,
  il68Phase:il?il.phase:null,il68Marker:il?il.markerPos:null,
  spot:'west flank of Fareed\u2019s (Tweedale/Boundary corner building), parallel to the side wall, ~3-4.5u clear of the wall face, rear bumper ~5u north of Ily\u2019s spot; shop frontage and doorway clear'};
}};
if(typeof THREE!=='undefined')init();
else{var bt=0,biv=setInterval(function(){if(typeof THREE!=='undefined'){clearInterval(biv);init();}else if(++bt>40){clearInterval(biv);ST.err='THREE never appeared';}},250);}
})();
/* ================= /NR-ILY-1 ================= */
