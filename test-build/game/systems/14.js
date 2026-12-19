
/* v30.41 FIX 4 — relocate #chip_steal into the action cluster (same node,
   same handler, same show/hide conditions — presentation only) */
(function(){try{
 var chip=document.getElementById('chip_steal');
 var fb=document.getElementById('fightBtns');
 if(!chip||!fb)return;
 var gb=document.getElementById('h24GetInBtn');
 if(gb&&gb.parentNode===fb)fb.insertBefore(chip,gb.nextSibling);
 else fb.appendChild(chip);
 window.__FIX41_STEAL={chip:chip,parent:function(){return chip.parentNode&&chip.parentNode.id;}};
}catch(e){}})();
