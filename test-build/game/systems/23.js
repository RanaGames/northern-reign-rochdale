
/* ================= NR-CHARGER-1 — CHIKO'S CHARGER (TRIPO CONVERSION) =================
   Chiko's whip (the CT59 stealable spare, userData.nr48Whip) wears the
   shipped NR48 textured Tripo model. This layer replaces that visual with
   a flat-material conversion of the same Tripo source (CHIKO-CHARGER-
   TRIPO-2026-11-23.glb): the patchy baked photo texture is dropped and
   the fused mesh is segmented geometrically into body (gunmetal), glass,
   trim, the racetrack tail strip (red, emissive), headlights, a UK rear
   plate (canvas-drawn texture baked into the GLB), tyres and black rims.
   9,751 tris — the source tri count, unchanged.

   WIRING (additive; no shipped code edited): the game state is closure-
   private, so the layer hooks THREE.Object3D.prototype.add — the whip
   mesh is captured the moment whipSpawn adds it to the scene (its
   userData.nr48Whip tag is set before the add). Dressing mirrors
   nr48DressCar exactly: the stock children from index 1 are hidden (the
   contact shadow at index 0 stays), a fitted clone is added under the
   SAME child name 'NR48_CHARGER', and userData.nr48Charger is set so the
   shipped NR48 dresser and the MC65 scan stand down. The car OBJECT is
   never touched — same mesh, same spare record, same seats/entry/physics
   — so the steal flow (player.mesh === whip mesh) shows the Charger too.
   If NR48 ever dresses first, its holder is swapped out for this one.
   Fit replicates nr49Fit's charger math (rotY +PI/2 maps GLB nose +X to
   game -Z; uniform scale to the saloon footprint 36 x 16, grounded at
   y=0). On ANY failure the layer stands down and the shipped NR48 visual
   runs untouched. Debug surface: window.__NRCharger. */
(function(){
'use strict';
var VERSION='NR-CHARGER-1';
var ST={ok:false,err:null,tris:0,parts:0,fit:null,texLoaded:0,whipSeen:false,dresses:0,whip:null,scene:null,bootTries:0};
var TEMPLATE=null;

function parseGLB(b64){
 var bin=atob(b64),bytes=new Uint8Array(bin.length);
 for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 var dv=new DataView(bytes.buffer);
 if(dv.getUint32(0,true)!==0x46546C67)throw new Error('bad glTF magic');
 if(dv.getUint32(4,true)!==2)throw new Error('glTF version is not 2');
 var jLen=dv.getUint32(12,true);
 if(dv.getUint32(16,true)!==0x4E4F534A)throw new Error('first chunk is not JSON');
 var jText='',jb=bytes.subarray(20,20+jLen);
 for(var c=0;c<jb.length;c+=8192)jText+=String.fromCharCode.apply(null,Array.prototype.slice.call(jb.subarray(c,Math.min(jb.length,c+8192))));
 var g=JSON.parse(jText);
 var bOff=20+jLen;
 if(bOff+8>bytes.length||dv.getUint32(bOff+4,true)!==0x004E4942)throw new Error('no BIN chunk');
 var bdv=new DataView(bytes.buffer,bOff+8,dv.getUint32(bOff,true));
 function accArr(ai){
  var a=g.accessors[ai],bv=g.bufferViews[a.bufferView];
  var off=(bv.byteOffset||0)+(a.byteOffset||0),sz={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
  var csz=a.componentType===5123?2:(a.componentType===5125?4:4),stride=bv.byteStride||sz*csz,out=new Float32Array(a.count*sz);
  for(var n=0;n<a.count;n++){var src=off+n*stride;
   for(var k=0;k<sz;k++){
    if(a.componentType===5126)out[n*sz+k]=bdv.getFloat32(src+k*4,true);
    else if(a.componentType===5123)out[n*sz+k]=bdv.getUint16(src+k*2,true);
    else if(a.componentType===5125)out[n*sz+k]=bdv.getUint32(src+k*4,true);
    else throw new Error('unsupported componentType '+a.componentType);}}
  return out;
 }
 function accIdx(ai){
  var a=g.accessors[ai],bv=g.bufferViews[a.bufferView];
  var off=(bv.byteOffset||0)+(a.byteOffset||0),out=new Array(a.count);
  for(var n=0;n<a.count;n++){
   if(a.componentType===5123)out[n]=bdv.getUint16(off+n*2,true);
   else if(a.componentType===5125)out[n]=bdv.getUint32(off+n*4,true);
   else if(a.componentType===5121)out[n]=bdv.getUint8(off+n,true);
   else throw new Error('unsupported index componentType '+a.componentType);}
  return out;
 }
 /* embedded images -> textures (plate) */
 var texByIndex=[],decoded=new Map();
 (g.textures||[]).forEach(function(t,ti){
  try{
   var img=g.images[t.source],bv=g.bufferViews[img.bufferView],off=(bv.byteOffset||0);
   var slice=bytes.subarray(bOff+8+off,bOff+8+off+bv.byteLength);
   var tex=new THREE.Texture();tex.flipY=false;
   if(THREE.SRGBColorSpace!==undefined&&'colorSpace' in tex)tex.colorSpace=THREE.SRGBColorSpace;
   else if(THREE.sRGBEncoding!==undefined)tex.encoding=THREE.sRGBEncoding;
   var entry=decoded.get(t.source);
   if(!entry){
    var im=new Image(),url=URL.createObjectURL(new Blob([slice],{type:img.mimeType||"image/png"}));
    entry={image:im,waiting:[]};decoded.set(t.source,entry);
    function finish(ok){im.onload=im.onerror=null;URL.revokeObjectURL(url);if(ok)entry.waiting.forEach(function(x){x.image=im;x.needsUpdate=true;ST.texLoaded++;});else ST.err="plate texture failed to load";entry.waiting.length=0;}
    im.onload=function(){finish(true);};im.onerror=function(){finish(false);};im.src=url;
   }
   entry.waiting.push(tex);texByIndex[ti]=tex;
  }catch(e){texByIndex[ti]=null;}
 });
 function matOf(mdef){
  var pbr=(mdef&&mdef.pbrMetallicRoughness)||{};
  var bc=pbr.baseColorFactor||[1,1,1,1];
  var mat=new THREE.MeshStandardMaterial({color:new THREE.Color(bc[0],bc[1],bc[2]),
   roughness:(pbr.roughnessFactor!==undefined?pbr.roughnessFactor:1),
   metalness:(pbr.metallicFactor!==undefined?pbr.metallicFactor:0)});
  if(mdef&&mdef.emissiveFactor)mat.emissive=new THREE.Color(mdef.emissiveFactor[0],mdef.emissiveFactor[1],mdef.emissiveFactor[2]);
  if(pbr.baseColorTexture!==undefined&&texByIndex[pbr.baseColorTexture.index])mat.map=texByIndex[pbr.baseColorTexture.index];
  if(mdef&&mdef.doubleSided)mat.side=THREE.DoubleSide;
  return mat;
 }
 var mats=(g.materials||[]).map(matOf);
 var parts=[],tris=0,min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
 (g.meshes||[]).forEach(function(m,mi){
  var pr=m.primitives[0];
  if(!pr||!pr.attributes||pr.attributes.POSITION===undefined||pr.indices===undefined)throw new Error('mesh '+mi+': missing POSITION/indices');
  var geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(accArr(pr.attributes.POSITION),3));
  if(pr.attributes.NORMAL!==undefined)geo.setAttribute('normal',new THREE.BufferAttribute(accArr(pr.attributes.NORMAL),3));
  if(pr.attributes.TEXCOORD_0!==undefined)geo.setAttribute('uv',new THREE.BufferAttribute(accArr(pr.attributes.TEXCOORD_0),2));
  var idx=accIdx(pr.indices),mx=0;
  for(var q=0;q<idx.length;q++)if(idx[q]>mx)mx=idx[q];
  geo.setIndex(new THREE.BufferAttribute(mx>65535?new Uint32Array(idx):new Uint16Array(idx),1));
  if(pr.attributes.NORMAL===undefined)geo.computeVertexNormals();
  var pa=g.accessors[pr.attributes.POSITION];
  if(pa.min&&pa.max)for(var a2=0;a2<3;a2++){if(pa.min[a2]<min[a2])min[a2]=pa.min[a2];if(pa.max[a2]>max[a2])max[a2]=pa.max[a2];}
  tris+=idx.length/3;
  parts.push({geo:geo,mat:(pr.material!==undefined?pr.material:0),name:m.name||''});
 });
 return {g:g,parts:parts,mats:mats,tris:tris,min:min,max:max};
}

function dress(m){
 if(!TEMPLATE||!m)return false;
 if(m.userData.nrChargerOn)return true;
 var old=m.getObjectByName?m.getObjectByName('NR48_CHARGER'):null;
 if(old)m.remove(old); /* a shipped NR48 holder got there first — replace it */
 var holder=TEMPLATE.clone(true);holder.name='NR48_CHARGER';
 for(var i=1;i<m.children.length;i++)m.children[i].visible=false;
 m.userData.nr48Charger=true; /* shipped NR48 flag: nr48DressCar stands down */
 m.userData.nrChargerOn=true;
 m.add(holder);
 ST.dresses++;ST.whip=m;ST.whipSeen=true;
 return true;
}
function scheduleSwap(parent,theirs){
 setTimeout(function(){
  try{
   if(parent.userData.nrChargerOn)return;
   parent.remove(theirs);
   parent.userData.nr48Charger=false;
   dress(parent);
  }catch(e){}
 },0);
}
function installHook(){
 var proto=THREE.Object3D.prototype;
 if(proto.add.__nrChargerWrapped)return;
 var origAdd=proto.add;
 var wrapped=function(){
  var r=origAdd.apply(this,arguments);
  try{
   if(this&&this.isScene&&!ST.scene)ST.scene=this;
   for(var i=0;i<arguments.length;i++){
    var o=arguments[i];if(!o)continue;
    if(o.userData&&o.userData.nr48Whip){ST.whip=o;ST.whipSeen=true;dress(o);}
    else if(o.name==='NR48_CHARGER'&&this&&this.userData&&this.userData.nr48Whip&&!this.userData.nrChargerOn)scheduleSwap(this,o);
   }
  }catch(e){}
  return r;
 };
 wrapped.__nrChargerWrapped=true;
 proto.add=wrapped;
}
function heal(){
 try{
  /* discovery: a whip spawned before this layer installed (slow parse on a
     starved device) is found by scanning the captured scene's top level —
     the same iteration the shipped MC65 scan performs. */
  if(ST.scene&&(!ST.whip||!ST.whip.parent)){
   var ch=ST.scene.children;
   for(var i=0;i<ch.length;i++){var m=ch[i];
    if(m&&m.userData&&m.userData.nr48Whip){ST.whip=m;ST.whipSeen=true;dress(m);break;}}
  }
  var w=ST.whip;if(!w)return;
  if(!w.parent){ST.whip=null;return;} /* removed from the world; discovery above re-finds a respawn */
  var h=w.getObjectByName? w.getObjectByName('NR48_CHARGER'):null;
  if(!h){w.userData.nr48Charger=false;w.userData.nrChargerOn=false;dress(w);}
  else if(!h.visible)h.visible=true;
 }catch(e){}
}
function init(){
 try{
  if(typeof THREE==='undefined')throw new Error('THREE missing');
  if(typeof NR_CHARGER_GLB_B64==='undefined')throw new Error('embedded payload missing');
  var r=parseGLB(NR_CHARGER_GLB_B64);NR_CHARGER_GLB_B64=null;
  if(r.tris!==9751)throw new Error('expected 9751 triangles, got '+r.tris);
  if(r.parts.length!==8)throw new Error('expected 8 parts, got '+r.parts.length);
  ST.tris=r.tris;ST.parts=r.parts.length;
  var root=new THREE.Group();root.name='NR_CHARGER_MODEL';
  r.parts.forEach(function(p){var mesh=new THREE.Mesh(p.geo,r.mats[p.mat]||r.mats[0]);mesh.name=p.name;root.add(mesh);});
  /* fit: nr49Fit's charger math — rotY +PI/2 (GLB nose +X -> game -Z),
     uniform scale onto the saloon footprint (36 x 16, per CARS.saloon as
     documented by the shipped RC40 layer), grounded and centred. */
  var rot=new THREE.Group();rot.add(root);rot.rotation.y=Math.PI/2;rot.updateMatrixWorld(true);
  var bb=new THREE.Box3().setFromObject(rot),sv=new THREE.Vector3();bb.getSize(sv);
  if(!isFinite(sv.x+sv.y+sv.z)||Math.min(sv.x,sv.y,sv.z)<0.001)throw new Error('invalid model bounds');
  var scale=Math.min(36/sv.z,16/sv.x);
  rot.scale.setScalar(scale);
  rot.position.set(-(bb.min.x+bb.max.x)*scale/2,-bb.min.y*scale,-(bb.min.z+bb.max.z)*scale/2);
  TEMPLATE=new THREE.Group();TEMPLATE.add(rot);
  ST.fit={scale:+scale.toFixed(3),result:{l:+(sv.z*scale).toFixed(2),w:+(sv.x*scale).toFixed(2),h:+(sv.y*scale).toFixed(2)}};
  ST.ok=true;
  installHook();
  setInterval(heal,1000);
  console.log('[NR] NR-CHARGER-1 OK — Chiko\u2019s Charger, '+ST.tris+' tris, footprint '+ST.fit.result.l+' x '+ST.fit.result.w);
 }catch(e){
  ST.ok=false;ST.err=String((e&&e.message)||e);TEMPLATE=null;
  console.warn('[NR] NR-CHARGER-1 FAILED ('+ST.err+') — shipped NR48 whip visual stays on.');
 }
}
window.__NRCharger={version:VERSION,raceClone:function(){return TEMPLATE?TEMPLATE.clone(true):null;},state:function(){
 var w=ST.whip,holder=null;
 try{if(w&&w.getObjectByName)holder=w.getObjectByName('NR48_CHARGER');}catch(e){}
 var rc=null;try{rc=(window.__RC40&&window.__RC40.pos)?window.__RC40.pos():null;}catch(e){}
 return {version:VERSION,ok:ST.ok,err:ST.err,tris:ST.tris,parts:ST.parts,
  embeddedChars:(typeof NR_CHARGER_GLB_B64==='string'?NR_CHARGER_GLB_B64.length:0),
  fit:ST.fit,texLoaded:ST.texLoaded,whipSeen:ST.whipSeen,dresses:ST.dresses,holderLive:!!holder,
  whipPos:w?[Math.round(w.position.x),Math.round(w.position.z)]:null,
  playerPos:rc?[rc.x,rc.z]:null,playerCar:rc?rc.car:null,playing:rc?rc.playing:null};
}};
if(typeof THREE!=='undefined')init();
else{var bt=setInterval(function(){ST.bootTries++;if(typeof THREE!=='undefined'){clearInterval(bt);init();}else if(ST.bootTries>40){clearInterval(bt);ST.err='THREE never appeared';}},250);}
})();
/* ================= /NR-CHARGER-1 ================= */
