
/* Wave 0 UI U0 */

























(function () {
  'use strict';


  function nrU0MergeHudPrefs(existingStr, newStr) {
    var nrU0Existing, nrU0Next;
    try { nrU0Existing = JSON.parse(existingStr); } catch (e) { return null; }
    try { nrU0Next = JSON.parse(newStr); } catch (e) { return null; }
    if (!nrU0Existing || typeof nrU0Existing !== 'object' || Array.isArray(nrU0Existing)) return null;
    if (!nrU0Next || typeof nrU0Next !== 'object' || Array.isArray(nrU0Next)) return null;
    var nrU0Merged = {}, nrU0Key;
    for (nrU0Key in nrU0Existing) {
      if (Object.prototype.hasOwnProperty.call(nrU0Existing, nrU0Key)) nrU0Merged[nrU0Key] = nrU0Existing[nrU0Key];
    }
    for (nrU0Key in nrU0Next) {
      if (Object.prototype.hasOwnProperty.call(nrU0Next, nrU0Key)) nrU0Merged[nrU0Key] = nrU0Next[nrU0Key];
    }
    return JSON.stringify(nrU0Merged);
  }



  function nrU0PanelOpen(barDisplay, chipDisplays) {
    if (barDisplay !== 'flex') return false;
    for (var nrU0I = 0; nrU0I < chipDisplays.length; nrU0I++) {
      if (chipDisplays[nrU0I] !== 'none') return true;
    }
    return false;
  }



  function nrU0Ev91Resolve(storedLocal, savedUiValue) {
    var nrU0Enabled = false;
    if (storedLocal != null) nrU0Enabled = storedLocal === '1';
    if (savedUiValue != null) nrU0Enabled = !!savedUiValue;
    return nrU0Enabled;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      mergeHudPrefs: nrU0MergeHudPrefs,
      panelOpen: nrU0PanelOpen,
      ev91Resolve: nrU0Ev91Resolve
    };
  }
  if (typeof document === 'undefined') return;


  var nrU0Off = false;
  try {
    nrU0Off = /[?&]nou0=1(?:&|$)/.test(location.search || '') ||
      localStorage.getItem('dale.u0.off') === '1';
  } catch (e) {}
  if (nrU0Off) { window.__NR_U0 = { disabled: true }; return; }
  if (window.__NR_U0 && window.__NR_U0.installed) return;

  var NR_U0_SOCIAL = ['chip_chat', 'chip_bigup', 'chip_swear', 'chip_threaten', 'chip_ctx'];
  var nrU0State = { panelOpen: false, prefsGuarded: 0, copyFixed: 0, off: false };


  var nrU0Style = document.createElement('style');
  nrU0Style.id = 'nr-u0-css';



  nrU0Style.textContent =
    'html body #root:has(#interactBar[style*="display: flex"]) #tasksPanel,' +
    'html body #root:has(#interactBar[style*="display:flex"]) #tasksPanel{visibility:visible!important}' +
    'html body.nrU0PanelOpen #root#root #tasksPanel#tasksPanel{visibility:hidden!important}';
  document.head.appendChild(nrU0Style);

  function nrU0SyncTasks() {
    try {
      var nrU0Bar = document.getElementById('interactBar');
      if (!nrU0Bar) return;
      var nrU0Displays = NR_U0_SOCIAL.map(function (nrU0Id) {
        var nrU0Chip = document.getElementById(nrU0Id);
        return nrU0Chip ? nrU0Chip.style.display : 'none';
      });
      var nrU0Open = nrU0PanelOpen(nrU0Bar.style.display, nrU0Displays);
      if (nrU0Open !== nrU0State.panelOpen) {
        nrU0State.panelOpen = nrU0Open;
        document.body.classList.toggle('nrU0PanelOpen', nrU0Open);
      }
    } catch (e) {}
  }
  nrU0SyncTasks();
  var nrU0Timer = setInterval(nrU0SyncTasks, 200);
  var nrU0Observer = null;
  try {
    var nrU0BarEl = document.getElementById('interactBar');
    if (nrU0BarEl && typeof MutationObserver !== 'undefined') {
      nrU0Observer = new MutationObserver(nrU0SyncTasks);
      nrU0Observer.observe(nrU0BarEl, { attributes: true, attributeFilter: ['style'] });
      NR_U0_SOCIAL.forEach(function (nrU0Id) {
        var nrU0Chip = document.getElementById(nrU0Id);
        if (nrU0Chip) nrU0Observer.observe(nrU0Chip, { attributes: true, attributeFilter: ['style'] });
      });
    }
  } catch (e) {}


  /* wave11-saves F1: install as the OUTERMOST instance wrap. The NM39,
     home and NRSV layers each captured localStorage.setItem into an
     instance property, which shadows Storage.prototype — the previous
     prototype wrap therefore never ran on localStorage.setItem calls.
     Capturing the current instance function keeps the existing chain
     order below U0 exactly (NRSV -> home -> NM39 -> NR65 prototype
     scoping -> raw); U0 only pre-merges dale.hudPrefs.v1 writes and
     passes everything else through untouched. */
  var nrU0OrigSetItem = null;
  try {
    var nrU0PrevSetItem = localStorage.setItem;
    if (typeof nrU0PrevSetItem === 'function' && !nrU0PrevSetItem.__nrU0Wrapped) {
      nrU0OrigSetItem = nrU0PrevSetItem;
      var nrU0Wrapped = function (nrU0Key, nrU0Value) {
        if (!nrU0State.off && nrU0Key === 'dale.hudPrefs.v1') {
          try {
            var nrU0Merged = nrU0MergeHudPrefs(localStorage.getItem(nrU0Key), String(nrU0Value));
            if (nrU0Merged != null && nrU0Merged !== String(nrU0Value)) {
              nrU0State.prefsGuarded++;
              return nrU0OrigSetItem.call(this, nrU0Key, nrU0Merged);
            }
          } catch (e) {}
        }
        return nrU0OrigSetItem.call(this, nrU0Key, nrU0Value);
      };
      nrU0Wrapped.__nrU0Wrapped = true;
      localStorage.setItem = nrU0Wrapped;
    }
  } catch (e) {}


  try {
    var nrU0Paras = document.querySelectorAll('#settingsPanel p.small');
    nrU0Paras.forEach(function (nrU0P) {
      if (nrU0P.textContent.indexOf('UI choices apply straight away and are kept with your run.') !== -1) {
        nrU0P.textContent = nrU0P.textContent.replace(
          'UI choices apply straight away and are kept with your run.',
          'UI choices apply straight away. HUD layout choices are kept on this device; other options are kept with your run where the game saves them.');
        nrU0State.copyFixed++;
      }
      if (nrU0P.textContent.indexOf("Like the game's other options, settings last for this session.") !== -1) {
        nrU0P.textContent = nrU0P.textContent.replace(
          "Like the game's other options, settings last for this session.",
          'The music volume and mute here last for this session only.');
        nrU0State.copyFixed++;
      }
    });
  } catch (e) {}

  window.__NR_U0 = {
    installed: true,
    state: function () {
      return {
        panelOpen: nrU0State.panelOpen,
        tasksHiddenByPanel: document.body.classList.contains('nrU0PanelOpen'),
        prefsGuardedWrites: nrU0State.prefsGuarded,
        guardInstalled: !!(localStorage.setItem && localStorage.setItem.__nrU0Wrapped),
        copyFixed: nrU0State.copyFixed,
        ev91On: (window.__EV91 && typeof window.__EV91.on === 'boolean') ? window.__EV91.on : null
      };
    },
    disable: function () {
      clearInterval(nrU0Timer);
      if (nrU0Observer) nrU0Observer.disconnect();
      if (nrU0Style.parentNode) nrU0Style.parentNode.removeChild(nrU0Style);
      document.body.classList.remove('nrU0PanelOpen');
      nrU0State.off = true;
      /* restore the captured previous instance function (never delete
         the instance property: that would also drop the NRSV/home/NM39
         wraps beneath U0). If a later wrap sits on top, leave the chain
         intact — nrU0State.off already neuters the guard. */
      try { if (nrU0OrigSetItem && localStorage.setItem && localStorage.setItem.__nrU0Wrapped) localStorage.setItem = nrU0OrigSetItem; } catch (e) {}
      window.__NR_U0 = { disabled: true };
    }
  };
})();
