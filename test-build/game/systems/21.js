
/* NR MENU ART - injects the cover-art backdrop element into the main menu.
   Runs once; the art and styling live in the nr-menuart-css block above. */
(function(){
 var st={version:'NR-MENUART-1',applied:false,err:null};
 window.__NRMenuArt=st;
 try{
  var ms=document.getElementById('menuScreen');
  if(!ms){st.err='menuScreen not found';return;}
  var bg=document.getElementById('nrMenuArtBg');
  if(!bg){
   bg=document.createElement('div');
   bg.id='nrMenuArtBg';
   bg.setAttribute('aria-hidden','true');
   ms.insertBefore(bg,ms.firstChild);
  }
  st.applied=true;
  st.el='nrMenuArtBg';
 }catch(e){st.err=String(e&&e.message||e);}
})();
