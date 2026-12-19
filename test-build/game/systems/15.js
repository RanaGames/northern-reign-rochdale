
/* v30.42 — menu-glyph parity: hud24's one-time relabel turns the pause
   button into a second hamburger (☰), duplicating the stash drawer's ≡.
   The button's shipped glyph is the gear (⚙ = Menu). In the rotated
   presentation the button sits off the presented edge (pre-existing,
   user-accepted reference — untouched); in native landscape all three bar
   buttons are on screen, so restore the gear there only: one hamburger
   (the drawer), one gear (the menu), one camera. */
(function(){try{
  var pb=document.getElementById('pauseBtn');if(!pb)return;
  function sync(){pb.textContent=document.documentElement.classList.contains('dale-rot')?'☰':'⚙';}
  sync();
  window.addEventListener('resize',sync);
  window.addEventListener('orientationchange',sync);
}catch(e){}})();
