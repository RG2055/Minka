/* ================================================================
   MONTH CALENDAR — full-screen month grid with per-day rosters.
   Opened from the parent dock (postMessage 'mk_open_month_calendar').
   Self-contained: reads window.__grafiksStore / __grafiksStoreRad /
   __fatigue. Injects its own scoped styles.

   Layout: tonal day cells (date and holiday/birthday text on top, then
   radiographers and radiologists, each group marked by a thin role
   rule). Header has a Mēnesis / Nedēļa / Prombūtnes view toggle and two
   action buttons (Dzimšanas dienas, Svētku dienas) that open list dialogs.
   Prombūtnes is a month timeline of absences (DNL, ATV, A…) from
   /api/absences, one row per person.
   ================================================================ */
(function MinkaMonthCal(){
  'use strict';

  var MONTH_IDX = {
    'JANVĀRIS':0,'JANVARIS':0,'FEBRUĀRIS':1,'FEBRUARIS':1,'MARTS':2,'APRĪLIS':3,'APRILIS':3,
    'MAIJS':4,'JŪNIJS':5,'JUNIJS':5,'JŪLIJS':6,'JULIJS':6,'AUGUSTS':7,'SEPTEMBRIS':8,
    'OKTOBRIS':9,'NOVEMBRIS':10,'DECEMBRIS':11
  };
  var WEEK = ['P','O','T','C','Pk','S','Sv']; // Mon-first (Latvian)
  var _overlay = null, _curMonth = null, _fitRaf = 0;
  var _viewMode = 'month';   // 'month' | 'week' | 'abs' | 'rgv' (/rad: radiographers)
  var _weekIdx = 0;          // which week row (0-based) in week view
  var _viewFrom = null;      // view being left, for the tab switch motion

  // /rad: the left column holds residents and the radiographers' birthdays
  // are not shown anywhere.
  var IS_RAD = window.MINKA_APP === 'rad';
  var LEFT = IS_RAD ? 'Rezidenti' : 'Radiogrāferi';
  function rgStore(){ return window.__grafiksStore || {}; }
  function rdStore(){ return window.__grafiksStoreRad || {}; }

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function firstName(n){ return String(n || '').trim().split(/\s+/)[0] || ''; }

  function monthParts(name){
    var up = String(name || '').toUpperCase();
    var ym = up.match(/(20\d{2})/);
    var idx = null;
    for (var k in MONTH_IDX){ if (up.indexOf(k) >= 0){ idx = MONTH_IDX[k]; break; } }
    return { idx: idx, year: ym ? parseInt(ym[1], 10) : null };
  }
  function monthSortKey(name){ var p = monthParts(name); return (p.year || 0) * 12 + (p.idx == null ? 0 : p.idx); }

  function dutyMonthIndex(){
    var value = String(window.__g_todayStr || window.__todayDateStr || '').trim();
    var match = value.match(/^\d{2}\.(\d{2})\.(\d{4})$/);
    if (match) return parseInt(match[2], 10) * 12 + parseInt(match[1], 10) - 1;
    var now = new Date();
    return now.getFullYear() * 12 + now.getMonth();
  }

  function allMonths(){
    var set = {};
    Object.keys(rgStore()).forEach(function(m){ set[m] = 1; });
    Object.keys(rdStore()).forEach(function(m){ set[m] = 1; });
    var minMonth = dutyMonthIndex() - 1;
    return Object.keys(set)
      .filter(function(name){
        var p = monthParts(name);
        return p.year != null && p.idx != null && (p.year * 12 + p.idx) >= minMonth;
      })
      .sort(function(a, b){ return monthSortKey(a) - monthSortKey(b); });
  }

  function hoursOf(w){
    var m = String((w && w.shift) || '').match(/(\d+(?:[.,]\d+)?)/);
    return m ? (parseFloat(m[1].replace(',', '.')) || 0) : 0;
  }
  function dayWorkers(month, dateStr, store){
    var arr = store[month] || [];
    for (var i = 0; i < arr.length; i++){ if (arr[i] && arr[i].date === dateStr) return arr[i].workers || []; }
    return [];
  }

  // ---- Latvian holidays -------------------------------------------------
  // Svētku dienas (free:true) and atzīmējamās dienas (free:false) come from
  // MinkaLvHolidays (js/lv-holidays.js), shared with the pill strip and levels.


  // ---- Colleague birthdays (date without year, DD.MM) -------------------
  // Private data is loaded from minka-api; do not commit names/dates here.
  var BIRTHDAYS = [];
  var _bdayMap = null, _bdayLoadPromise = null, _bdayLoaded = false;
  function normalizeBirthdays(list){
    if (!Array.isArray(list)) return [];
    return list.map(function(b){
      var d = String((b && (b.d || b.date || b.day)) || '').trim();
      var dm = d.match(/^(\d{1,2})\.(\d{1,2})(?:\.\d{4})?$/);
      var name = String((b && b.name) || '').trim();
      if (!dm || !name) return null;
      return { d: ('0' + dm[1]).slice(-2) + '.' + ('0' + dm[2]).slice(-2), name: name };
    }).filter(Boolean);
  }
  function setBirthdays(list){
    BIRTHDAYS = normalizeBirthdays(list);
    _bdayMap = null;
    _bdayLoaded = true;
    // The header search shows a colleague's birthday next to their shifts.
    window.__mkBirthdays = BIRTHDAYS.slice();
    try { window.dispatchEvent(new CustomEvent('minka:birthdays')); } catch(_e){}
  }
  function refreshBirthdaysUi(){
    try { if (isOpen()) render(_curMonth); } catch(_e){}
    try { renderBdayBadge(); } catch(_e2){}
    try { if (_bdayPopEl) { closeBdayPop(true); toggleBdayPop(); } } catch(_e3){}
  }
  function loadBirthdays(){
    if (window.MINKA_APP === 'rad') { _bdayLoaded = true; return Promise.resolve([]); }
    if (_bdayLoadPromise) return _bdayLoadPromise;
    if (_bdayLoaded) return Promise.resolve(BIRTHDAYS);
    var api = window.MinkaApi;
    if (!api || typeof api.apiFetch !== 'function'){
      return Promise.resolve([]);
    }
    var controller = new AbortController(), timer;
    var deadline = new Promise(function(_resolve, reject){
      timer = setTimeout(function(){ controller.abort(); reject(new Error('Birthdays timed out')); }, 20000);
    });
    var request = Promise.resolve().then(function(){ return api.apiFetch('/api/birthdays', { signal: controller.signal }); })
      .then(function(r){
        if (!r || !r.ok) throw new Error('Birthdays unavailable');
        return r.json();
      });
    _bdayLoadPromise = Promise.race([request, deadline])
      .then(function(data){
        var list = Array.isArray(data) ? data : (data && (data.birthdays || data.items || data.data));
        if (!Array.isArray(list)) throw new Error("Invalid birthday response");
        setBirthdays(list);
        refreshBirthdaysUi();
        return BIRTHDAYS;
      })
      .catch(function(){
        return [];
      })
      .finally(function(){
        clearTimeout(timer);
        _bdayLoadPromise = null;
      });
    return _bdayLoadPromise;
  }
  function birthdayMap(){
    if (window.MINKA_APP === 'rad') return {};
    if (!_bdayLoaded) loadBirthdays();
    if (_bdayMap) return _bdayMap;
    var m = {};
    BIRTHDAYS.forEach(function(b){ (m[b.d] = m[b.d] || []).push(b.name); });
    return (_bdayMap = m);
  }
  function bdkey(dd){ var p = String(dd).split('.'); return (+p[1]) * 100 + (+p[0]); } // sort by MM then DD

  function injectStyles(){
    if (document.getElementById('mcal-style')) return;
    var s = document.createElement('style');
    s.id = 'mcal-style';
    // Same tonal system as the card window (mk-worker-modal-m3.css): flat
    // surface steps, Google Sans, sentence case, role colour as a thin rule.
    s.textContent = [
      '#mcal-overlay{--c0:#0E2A23;--c1:#143A30;--c2:#1A463A;--c3:#235346;--c4:#2C6655;--on:#FFF6E4;--on-var:#C5DDD1;--pri:#A9D4F5;--on-pri:#102A44;--pri-c:#BCD9FF;--on-pri-c:#0B1D36;--rg:#EFE6B8;--rd:#9DDDF5;--holi:#FFCC5C;--bday:#FFB59E;--k24:#FFCC5C;--kn:#8FD3FF;',
      'position:fixed;inset:0;z-index:240000;display:none;flex-direction:column;background:url(\'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1000 200%22 preserveAspectRatio=%22none%22%3E%3Cpath fill=%22%23154034%22 d=%22M0 0L250 0C262 34 246 62 214 70C176 80 168 110 132 120C92 131 60 112 30 128C16 136 6 150 0 160Z%22/%3E%3Cpath fill=%22%231B4A3D%22 d=%22M420 0L530 0C524 16 500 26 474 24C450 22 428 14 420 0Z%22/%3E%3C/svg%3E\') 0 0/100% 190px no-repeat,var(--c0);color:var(--on);font-family:"Google Sans","Google Sans Text",Inter,system-ui,sans-serif;}',
      '#mcal-overlay.is-open{display:flex;}',
      '#mcal-overlay.is-closing{display:flex;pointer-events:none;}',
      '#mcal-overlay button{font-family:inherit;}',
      '.mcal-inner{display:flex;flex-direction:column;width:100%;height:100%;padding:16px 20px 18px;box-sizing:border-box;}',
      // header
      '.mcal-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px clamp(6px,.8vw,14px);margin-bottom:10px;flex:0 0 auto;}',
      '.mcal-headicon{flex:0 0 auto;display:grid;place-items:center;box-sizing:border-box;width:clamp(46px,3.8vw,60px);height:clamp(44px,3.6vw,56px);padding:clamp(11px,1vw,15px);border-radius:46% 54% 50% 50%/54% 48% 52% 46%;background:#A4EAC9;color:#10231C;image-rendering:pixelated;}.mcal-headicon svg rect{fill:#10231C;}.mcal-headicon>i{background-color:#10231C !important;}',
      '.mcal-titles{display:flex;align-items:baseline;gap:12px;min-width:0;}',
      '.mcal-title{font:900 clamp(24px,2.5vw,42px)/1.05 "Nunito","Google Sans",system-ui,sans-serif;letter-spacing:-.01em;white-space:nowrap;}',
      '.mcal-sub{font-size:15px;color:var(--on-var);white-space:nowrap;font-variant-numeric:tabular-nums;}',
      '.mcal-nav{display:flex;align-items:center;gap:4px;background:url(\'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 50%22 preserveAspectRatio=%22none%22%3E%3Cpath fill=%22%23A4EAC9%22 d=%22M25 1C34 1 41 5 46 10C48 12 52 12 54 10C59 5 66 1 75 1A24 24 0 0 1 75 49C66 49 59 45 54 40C52 38 48 38 46 40C41 45 34 49 25 49A24 24 0 0 1 25 1Z%22/%3E%3C/svg%3E\') 0 0/100% 100% no-repeat;}.mcal-nav .mcal-icbtn{width:46px;height:46px;border-radius:50%;background:transparent;color:#10231C;}.mcal-nav .mcal-icbtn:hover:not([disabled]){background:rgba(16,35,28,.12);}.mcal-nav .mcal-icbtn:active:not([disabled]){border-radius:34%;}.mcal-nav .mcal-icbtn svg{width:26px;height:26px;}',
      '.mcal-icbtn{cursor:pointer;width:40px;height:40px;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:20px;background:var(--c2);color:var(--on);padding:0;transition:border-radius 350ms var(--mk-ease-expressive-fast,ease),background-color 150ms ease;}',
      '.mcal-icbtn:hover:not([disabled]){background:var(--c3);}',
      '.mcal-icbtn:active:not([disabled]){border-radius:12px;}',
      '.mcal-icbtn[disabled]{opacity:.38;cursor:default;}',
      '.mcal-icbtn svg{width:20px;height:20px;}',
      '.mcal-seg{position:relative;display:inline-flex;align-items:center;gap:2px;padding:4px;border-radius:26px;background:var(--c2);}',
      '.mcal-segpill{position:absolute;z-index:0;border-radius:19px;background:var(--pri-c);pointer-events:none;}',
      '.mcal-seg button{position:relative;z-index:1;}',
      '.mcal-seg.has-pill button.is-on{background:transparent;}',
      // Label colours change over the pill's travel, not before it arrives.
      '.mcal-seg button{transition:border-radius 350ms var(--mk-ease-expressive-fast,ease),background-color 150ms ease,color 280ms var(--mk-ease-effects,ease) !important;}',
      '.mcal-seg button{cursor:pointer;height:38px;padding:0 clamp(9px,.9vw,16px);border:0;border-radius:19px;background:transparent;color:var(--on);font-size:clamp(14px,1.05vw,16px);font-weight:600;transition:border-radius 350ms var(--mk-ease-expressive-fast,ease),background-color 150ms ease,color 150ms ease;}',
      '.mcal-seg button:hover{color:var(--on);}',
      '.mcal-seg button.is-on{background:var(--pri-c);color:var(--on-pri-c);}',
      '.mcal-actions{margin-left:auto;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px;}',
      '.mcal-actions>.mcal-legend{margin-right:2px;}',
      '.mcal-actbtn{cursor:pointer;height:44px;padding:0 clamp(10px,1vw,18px);border:0;border-radius:22px;background:var(--c2);color:var(--on);font-size:15px;font-weight:600;white-space:nowrap;transition:border-radius 350ms var(--mk-ease-expressive-fast,ease),background-color 150ms ease;}',
      '.mcal-actbtn:hover{background:var(--c3);}',
      // one header row down to ~1280 px: shorter words on the two list buttons, tighter tabs
      '.mcal-actbtn .is-short{display:none;}',
      '@media (max-width:1700px){.mcal-actbtn .is-long{display:none;}.mcal-actbtn .is-short{display:inline;}.mcal-seg button{padding:0 10px;}.mcal-head{column-gap:8px;}.mcal-actions{gap:6px;}.mcal-legend{gap:4px;}}',
      '.mcal-actbtn:active,.mcal-seg button:active,.mcal-abf:active{border-radius:10px;}',
      // the same big tinted "Aizvērt" pill as every window (colleagues who do not see well must find it)
      '.mcal-icbtn:is(.mcal-close,.mcal-panel-x){width:auto;height:52px;gap:8px;padding:0 clamp(14px,1.5vw,26px) 0 clamp(10px,1vw,18px);border-radius:28px;background:#A4EAC9;color:#0f2b20;font:700 clamp(17px,1.3vw,20px)/1 "Google Sans",system-ui,sans-serif;}',
      '.mcal-icbtn:is(.mcal-close,.mcal-panel-x):hover{background:#bfe8d2;}',
      '.mcal-icbtn:is(.mcal-close,.mcal-panel-x):active{border-radius:18px;}',
      '.mcal-icbtn:is(.mcal-close,.mcal-panel-x) svg{width:30px;height:30px;}',
      '.mcal-close{margin-left:4px;}',
      '#mcal-overlay button:focus-visible{outline:2px solid var(--pri);outline-offset:2px;}',
      // grid
      '.mcal-weekhead{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-bottom:6px;flex:0 0 auto;}',
      '.mcal-weekhead>div{padding-left:14px;font-size:clamp(15px,1.5vw,22px);font-weight:800;color:var(--on);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.mcal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(min-content,1fr);gap:4px;flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;font-size:var(--mcal-fs,14.5px);}',
      '.mcal-cell{position:relative;display:grid;grid-template-columns:2.6em minmax(0,1fr);column-gap:.5em;min-width:0;padding:.6em .7em .7em .6em;border-radius:1.8em 1.5em 1.9em 1.6em/1.6em 1.9em 1.5em 1.8em;background:var(--c1);}',
      '.mcal-main{display:flex;flex-direction:column;gap:4px;min-width:0;}',
      '.mcal-cell.is-weekend{background:#123429;}',
      '.mcal-grid:not(.is-week) .mcal-cell:not(.mcal-blank){cursor:pointer;transition:background-color 150ms ease;}',
      '.mcal-grid:not(.is-week) .mcal-cell:not(.mcal-blank):hover{background:var(--c2);}',
      '.mcal-cell.is-today{box-shadow:inset 0 0 0 3px var(--pri);}',
      '.mcal-blank{background:transparent !important;}.mcal-out{grid-column:1/-1;padding:.2em .4em;font-size:1.05em;font-weight:600;color:#6F8F84;white-space:nowrap;}',
      '.mcal-daynum{display:grid;place-items:center;min-width:1.25em;height:1.25em;font:900 2.1em/1 "Nunito","Google Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;color:var(--on);}',
      '.mcal-cell.is-weekend .mcal-daynum{color:var(--on);}',
      '.mcal-cell.is-holi-free .mcal-daynum{color:var(--holi);}',
      '.mcal-cell.is-today .mcal-daynum{border-radius:46% 54% 50% 50%/54% 48% 52% 46%;background:var(--pri);color:var(--on-pri);}',
      '.mcal-tags{display:flex;flex-wrap:wrap;gap:.25em;min-width:0;padding-top:.2em;font-size:.9em;line-height:1.15;}',
      '.mcal-tag{display:inline-flex;align-items:center;gap:.4em;max-width:100%;padding:.32em .8em .32em .6em;border-radius:1.2em .9em 1.3em 1em/1em 1.3em .9em 1.2em;background:var(--holi);color:#2A1D00;font-weight:800;}.mcal-tag i{flex:none;font-size:1.25em;line-height:1;}.mcal-tag span{min-width:0;}',
      '.mcal-tag.is-bday{background:var(--bday);color:#3A1806;}',
      '.mcal-body{position:relative;display:flex;flex-direction:column;gap:.45em;min-width:0;padding-top:.35em;line-height:1.22;}',
      '.mcal-tags+.mcal-body{padding-top:0;}',
      '.mcal-grid.is-week .mcal-body{gap:12px;}',
      '.mcal-grp{display:flex;flex-direction:column;gap:.18em;}',
      '.mcal-grp-h{display:none;font-size:11.5px;font-weight:500;margin-bottom:3px;}',
      '.mcal-grid.is-week .mcal-grp-h{display:block;}',
      '.mcal-rg .mcal-grp-h{color:var(--rg);}',
      '.mcal-rd .mcal-grp-h{color:var(--rd);}',
      // /rad: residents teal, radiologists coral (as everywhere in /rad).
      'html.minka-rad #mcal-overlay{--rg:#4dd0c8;--rd:#ff8f80;--rgx:#b8c2cf;}',
      // /rad Radiogrāferi tab: the radiographers in a quiet grey
      '.mcal-rgx .mcal-grp-h{color:var(--rgx);}',
      // The group name in every day (month and week), so it is plain who is
      // a radiographer and who a radiologist (/rad: resident / radiologist).
      '#mcal-overlay .mcal-grp-h{display:block;font-size:.84em;font-weight:800;letter-spacing:.05em;text-transform:uppercase;margin-bottom:.15em;}',
      '.mcal-w{display:flex;align-items:baseline;gap:6px;min-width:0;white-space:nowrap;}',
      '.mcal-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--on);}',
      '.mcal-nf{font-weight:500;}',
      '.mcal-ns{color:var(--on-var);margin-left:4px;}',
      '.mcal-grid:not(.is-week) .mcal-ns{display:none;}',
      '.mcal-wt{flex:0 0 auto;display:none;color:var(--on-var);font-size:.9em;font-variant-numeric:tabular-nums;}',
      '.mcal-grid.is-week .mcal-w{flex-wrap:wrap;row-gap:0;}',
      '.mcal-grid.is-week .mcal-wt{display:block;flex-basis:100%;order:3;}',
      '.mcal-wh{flex:0 0 auto;margin-left:auto;color:var(--on-var);font-size:.92em;font-variant-numeric:tabular-nums;}',
      '.mcal-hg{display:grid;grid-template-columns:3.1em minmax(0,1fr);column-gap:.6em;align-items:start;}',
      '.mcal-hk{justify-self:start;min-width:2.5em;box-sizing:border-box;text-align:center;padding:0 .45em;border-radius:999px;font-size:.9em;font-weight:800;line-height:1.4;font-variant-numeric:tabular-nums;background:rgba(255,255,255,.16);color:var(--on);}',
      '.mcal-hk.is-allday{background:var(--k24);color:#2A1D00;}',
      '.mcal-hk.is-night{background:var(--kn);color:#06283A;}',
      '.mcal-legend{display:flex;align-items:center;gap:6px;font-size:13px;}',
      '.mcal-legend .mcal-hk{font-size:clamp(12px,.95vw,14px);padding:5px clamp(7px,.7vw,12px);}',
      '.mcal-hl{color:var(--on);font-weight:500;}',
      '.mcal-off{color:var(--on-var);opacity:.6;font-size:13px;}',
      '.mcal-empty{margin:auto;color:var(--on-var);font-size:15px;}',
      // holidays / birthdays dialog
      '.mcal-panelwrap{position:absolute;inset:0;z-index:5;display:none;align-items:center;justify-content:center;}',
      '.mcal-scrim{position:absolute;inset:0;background:rgba(0,0,0,.5);}',
      '.mcal-panelwrap.is-open{display:flex;}',
      '.mcal-panel{position:relative;width:min(520px,92%);max-height:80%;display:flex;flex-direction:column;overflow:hidden;border-radius:28px;background:var(--c1);box-shadow:0 16px 40px rgba(0,0,0,.55);}',
      '.mcal-panel-h{display:flex;align-items:center;gap:12px;padding:20px 20px 12px 24px;flex:0 0 auto;}',
      '.mcal-panel-t{font-size:22px;font-weight:400;color:var(--on);}',
      '.mcal-panel-x{margin-left:auto;}',
      '.mcal-panel-b{padding:0 12px 16px;overflow:auto;flex:1 1 auto;}',
      '.mcal-hrow{display:flex;align-items:center;gap:14px;min-height:44px;padding:0 12px;border-radius:14px;}',
      '.mcal-hrow:hover{background:var(--c2);}',
      '.mcal-hdate{flex:0 0 auto;min-width:48px;font-size:14px;color:var(--on-var);font-variant-numeric:tabular-nums;}',
      '.mcal-hnm{flex:1 1 auto;min-width:0;font-size:14px;color:var(--on);}',
      '.mcal-hbadge{flex:0 0 auto;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:500;background:rgba(245,183,63,.16);color:var(--holi);}',
      '.mcal-hrow.is-free .mcal-hdate{color:var(--holi);}',
      '.mcal-bbadge{background:rgba(255,143,200,.16);color:var(--bday);}',
      '.mcal-hrow.is-bdaytoday .mcal-hdate{color:var(--bday);}',
      '.mcal-soon{padding:32px 24px;text-align:center;color:var(--on-var);font-size:14px;line-height:1.5;}',
      // absences timeline
      '#mcal-overlay{--ab-leave:#f2b84b;--ab-sick:#ff8a80;--ab-away:#4dd0c8;--ab-unavailable:#9aa4b2;--ab-other:#c9ced6;}',
      '.mcal-head .mcal-legend{flex-wrap:wrap;}',
      '.mcal-head .mcal-abfilters{flex:1 0 100%;margin:-4px 0 0 -12px;}',
      '.mcal-abf{cursor:pointer;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:0;border-radius:16px;background:transparent;color:var(--on-var);font-size:13px;font-weight:500;transition:border-radius 350ms var(--mk-ease-expressive-fast,ease),background-color 150ms ease,color 150ms ease,opacity 150ms ease;}',
      '.mcal-abf i{transition:background-color 150ms ease,box-shadow 150ms ease;}',
      '.mcal-abf:hover{background:var(--c2);color:var(--on);}',
      '.mcal-abf i{width:10px;height:10px;border-radius:3px;background:var(--abc);}',
      '.mcal-abf[aria-pressed="false"]{opacity:.45;}',
      '.mcal-abf[aria-pressed="false"] i{background:transparent;box-shadow:inset 0 0 0 1.5px var(--abc);}',
      '.mcal-absw{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;}',
      '.mcal-abs{position:relative;--abn:176px;min-height:100%;padding-bottom:8px;}',
      '.mcal-abs-bg{position:absolute;top:0;bottom:0;left:calc(var(--abn) + 8px);right:0;display:grid;grid-template-columns:repeat(var(--abd),minmax(0,1fr));pointer-events:none;}',
      '.mcal-abs-bg>i{border-left:1px solid rgba(255,255,255,.035);}',
      '.mcal-abs-bg>i.is-weekend{background:rgba(255,255,255,.028);}',
      '.mcal-abs-bg>i.is-free{background:rgba(245,183,63,.06);}',
      '.mcal-abs-bg>i.is-today{background:rgba(168,199,250,.10);box-shadow:inset 1px 0 0 rgba(168,199,250,.45),inset -1px 0 0 rgba(168,199,250,.45);}',
      '.mcal-abhead,.mcal-abrow{position:relative;display:grid;grid-template-columns:var(--abn) minmax(0,1fr);column-gap:8px;align-items:center;}',
      '.mcal-abhead{position:sticky;top:0;z-index:2;height:30px;background:var(--c0);}',
      '.mcal-abdays,.mcal-abtrack{display:grid;grid-template-columns:repeat(var(--abd),minmax(0,1fr));align-items:center;}',
      '.mcal-abdays>span{text-align:center;font-size:12px;color:var(--on-var);font-variant-numeric:tabular-nums;}',
      '.mcal-abdays>span.is-weekend{opacity:.55;}',
      '.mcal-abdays>span.is-free{color:var(--holi);opacity:1;}',
      '.mcal-abdays>span.is-today{color:var(--on-pri);background:var(--pri);border-radius:10px;opacity:1;font-weight:500;}',
      '.mcal-absec{position:relative;margin:14px 0 4px;padding-left:10px;border-left:2px solid var(--rg);font-size:13px;font-weight:500;color:var(--rg);}',
      '.mcal-absec.mcal-rd{border-left-color:var(--rd);color:var(--rd);}',
      '.mcal-absec.mcal-san{border-left-color:var(--on-var);color:var(--on-var);}',
      '.mcal-absec small{margin-left:8px;font-size:12px;font-weight:400;color:var(--on-var);}',
      '.mcal-abrow{min-height:30px;border-radius:10px;}',
      '.mcal-abrow:hover{background:rgba(255,255,255,.035);}',
      '.mcal-abname{min-width:0;padding-left:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--on);}',
      '.mcal-abname .mcal-ns{display:inline;}',
      '.mcal-ni{display:none;color:var(--on-var);}',
      '.mcal-abtrack{height:30px;}',
      '.mcal-ab{grid-row:1;height:22px;min-width:0;margin:0 1px;padding:0 6px;box-sizing:border-box;display:flex;align-items:center;overflow:hidden;white-space:nowrap;border-radius:7px;font-size:11.5px;font-weight:500;line-height:1;color:var(--abc);background:rgba(255,255,255,.07);background:color-mix(in srgb,var(--abc) 20%,transparent);}',
      '.mcal-abwhen{margin-left:8px;font-weight:400;opacity:.75;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;}',
      '.mcal-ab.is-cl{border-top-left-radius:0;border-bottom-left-radius:0;margin-left:0;}',
      '.mcal-ab.is-cr{border-top-right-radius:0;border-bottom-right-radius:0;margin-right:0;}',
      '.mcal-ab.is-unavailable{background:transparent;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--abc) 55%,transparent);}',
      '.is-leave{--abc:var(--ab-leave);}.is-sick{--abc:var(--ab-sick);}.is-away{--abc:var(--ab-away);}.is-unavailable{--abc:var(--ab-unavailable);}.is-other{--abc:var(--ab-other);}',
      // Klasiskais: the sheet people know (white, serif, green name column, yellow days off); it scrolls inside its card
      '.mcal-clw{flex:1 1 auto;min-height:0;display:flex;}',
      '.mcal-cl{flex:1 1 auto;min-width:0;overflow:auto;overscroll-behavior:contain;padding:10px 12px 12px;border-radius:26px;background:#fff;color:#111;font-family:"Times New Roman",Times,serif;}',
      '.mcal-cl-t{position:sticky;left:0;margin:2px 0 8px;text-align:center;font-size:22px;font-weight:700;letter-spacing:.08em;}',
      '.mcal-cl table{width:100%;border-collapse:separate;border-spacing:0;font-size:15px;font-variant-numeric:tabular-nums;}',
      '.mcal-cl :is(th,td){height:28px;padding:0 3px;border-right:1px solid #cfcfcf;border-bottom:1px solid #cfcfcf;text-align:center;white-space:nowrap;font-weight:700;background:#fff;}',
      '.mcal-cl tr>:first-child{position:sticky;left:0;z-index:1;min-width:200px;padding:0 8px;border-left:1px solid #cfcfcf;text-align:left;font-weight:400;}',
      '.mcal-cl thead th{position:sticky;top:0;z-index:2;border-top:1px solid #cfcfcf;font-family:"Google Sans",system-ui,sans-serif;font-size:14px;}',
      '.mcal-cl thead th:first-child{z-index:3;font-size:11px;}',
      '.mcal-cl thead th:nth-child(2){font-size:11px;}',
      '.mcal-cl tbody tr.is-rg>:first-child{background:#b6d7a8;}',
      '.mcal-cl tbody tr.is-rd>:first-child{background:#a4c2f4;}',
      '.mcal-cl tbody tr>th:nth-child(2){font-family:"Google Sans",system-ui,sans-serif;font-size:14px;}',
      '.mcal-cl :is(td,thead th).is-we{background:#ffe599;}',
      '.mcal-cl :is(td,thead th).is-free{background:#f6b26b;}',
      '.mcal-cl thead th.is-we{background:#f9cb9c;}',
      '.mcal-cl :is(td,thead th).is-today{box-shadow:inset 2px 0 0 #1155cc,inset -2px 0 0 #1155cc;}',
      '.mcal-cl thead th.is-today{box-shadow:inset 2px 0 0 #1155cc,inset -2px 0 0 #1155cc,inset 0 2px 0 #1155cc;}',
      '.mcal-cl td.is-12.is-day,.mcal-cl-key .is-d{color:#cc0000;}',
      '.mcal-cl td.is-12.is-night,.mcal-cl-key .is-n{color:#1155cc;}',
      '.mcal-cl td.is-ab{font-weight:400;color:#444;}',
      '.mcal-cl tr.mcal-cl-sec :is(th,td){height:24px;font-family:"Google Sans",system-ui,sans-serif;font-size:11px;font-weight:700;color:#444;}',
      '.mcal-cl tr.mcal-cl-sec>:first-child{font-weight:800;font-size:12px;letter-spacing:.06em;color:#111;}',
      '.mcal-cl tbody tr:not(.mcal-cl-sec):hover :is(th,td){filter:brightness(.95);}',
      '.mcal-cl-key{position:sticky;left:0;margin:10px 0 0;font:500 13px/1.4 "Google Sans",system-ui,sans-serif;color:#444;}',
      '.mcal-cl-key b{margin:0 4px 0 14px;font-family:"Times New Roman",Times,serif;font-size:15px;color:#111;}',
      '.mcal-cl-key b:first-child{margin-left:0;}',
      '@media (max-width:760px){.mcal-abs{--abn:92px;padding-right:6px;}.mcal-abname .mcal-ns,.mcal-abwhen{display:none;}.mcal-ni{display:inline;}.mcal-abdays>span:not(.is-tick):not(.is-today){visibility:hidden;}.mcal-abdays>span.is-today{border-radius:6px;}.mcal-ab{padding:0 2px;font-size:10px;}.mcal-abdays>span{font-size:10px;}}'
    ].join('');
    document.head.appendChild(s);
  }

  var ICON = {
    prev: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M12.27 4.23a.75.75 0 0 1 0 1.06L7.56 10l4.71 4.71a.75.75 0 1 1-1.06 1.06l-5.24-5.24a.75.75 0 0 1 0-1.06l5.24-5.24a.75.75 0 0 1 1.06 0Z"/></svg>',
    next: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M7.73 4.23a.75.75 0 0 0 0 1.06L12.44 10l-4.71 4.71a.75.75 0 1 0 1.06 1.06l5.24-5.24a.75.75 0 0 0 0-1.06L8.79 4.23a.75.75 0 0 0-1.06 0Z"/></svg>',
    close: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M4.47 4.47a.75.75 0 0 1 1.06 0L10 8.94l4.47-4.47a.75.75 0 1 1 1.06 1.06L11.06 10l4.47 4.47a.75.75 0 1 1-1.06 1.06L10 11.06l-4.47 4.47a.75.75 0 0 1-1.06-1.06L8.94 10 4.47 5.53a.75.75 0 0 1 0-1.06Z"/></svg>'
  };
  var WEEK_LONG = ['Pirmdiena','Otrdiena','Trešdiena','Ceturtdiena','Piektdiena','Sestdiena','Svētdiena'];
  var MONTH_SHORT = ['janv.','febr.','marts','apr.','maijs','jūn.','jūl.','aug.','sept.','okt.','nov.','dec.'];
  var MONTH_LOWER = ['janvāris','februāris','marts','aprīlis','maijs','jūnijs','jūlijs','augusts','septembris','oktobris','novembris','decembris'];

  // Store names arrive upper case ("VĀRDS UZVĀRDS"); show them as names.
  function titleCase(n){
    return String(n || '').trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s-])(\S)/g, function(m, sep, ch){ return sep + ch.toUpperCase(); });
  }

  function workerRows(list){
    return list.map(function(w){
      var h = hoursOf(w);
      var parts = titleCase(w.name).split(' ');
      var fn = parts.shift() || '';
      var sn = parts.join(' ');
      var time = w.startTime && w.endTime ? w.startTime + '–' + w.endTime : '';
      return '<div class="mcal-w is-' + kindOf(w) + '" title="' + esc(titleCase(w.name)) + '">'
        + '<span class="mcal-name"><span class="mcal-nf">' + esc(fn) + '</span>' + (sn ? '<span class="mcal-ns">' + esc(sn) + '</span>' : '') + '</span>'
        + '<span class="mcal-wh">' + hourChip(w) + '</span>'
        + (time ? '<span class="mcal-wt">' + esc(time) + '</span>' : '')
        + '</div>';
    }).join('');
  }

  // Month overview: one line per shift length, first names flowing after
  // it ("24h Anna, Jānis, Pēteris"). Half the lines of a name list, so a
  // whole month fits without clipping; the week view keeps the full list.
  // Shift kind from the roster row: 24h, day or night (12h day and 12h night
  // are different shifts, so they get their own line and colour).
  var KIND_ORDER = { allday: 0, day: 1, night: 2 };
  var KIND_NAME = { allday: 'Diennakts', day: 'Diena', night: 'Nakts' };
  function kindOf(w){
    var t = String(w && w.type || '').toUpperCase(), h = hoursOf(w);
    if (t === 'DIENNAKTS' || h >= 24) return 'allday';
    if (t === 'NAKTS') return 'night';
    if (t === 'DIENA') return 'day';
    var hr = parseInt(String(w && w.startTime || '').split(':')[0], 10);
    return !isNaN(hr) && (hr >= 18 || hr <= 7) ? 'night' : 'day';
  }
  function hourChip(w){
    var h = hoursOf(w), k = kindOf(w);
    return '<span class="mcal-hk is-' + k + '" title="' + KIND_NAME[k] + '">' + (h ? h + 'h' : '') + '</span>';
  }
  function monthRows(list){
    var byH = {}, order = [];
    list.forEach(function(w){
      var key = kindOf(w) + '|' + hoursOf(w);
      if (!byH[key]){ byH[key] = []; order.push(key); }
      byH[key].push(w);
    });
    order.sort(function(a, b){
      var pa = a.split('|'), pb = b.split('|');
      return (KIND_ORDER[pa[0]] - KIND_ORDER[pb[0]]) || (pb[1] - pa[1]);
    });
    return order.map(function(key){
      var names = byH[key].map(function(w){
        return '<span class="mcal-hn" title="' + esc(titleCase(w.name)) + '">' + esc(titleCase(firstName(w.name))) + '</span>';
      }).join(', ');
      return '<div class="mcal-hg is-' + kindOf(byH[key][0]) + '">' + hourChip(byH[key][0]) + '<span class="mcal-hl">' + names + '</span></div>';
    }).join('');
  }

  function weeksInMonth(p){
    var startW = (new Date(p.year, p.idx, 1).getDay() + 6) % 7;
    var daysIn = new Date(p.year, p.idx + 1, 0).getDate();
    return Math.ceil((startW + daysIn) / 7);
  }
  function weekOfDay(p, day){
    var startW = (new Date(p.year, p.idx, 1).getDay() + 6) % 7;
    return Math.floor((startW + day - 1) / 7);
  }
  // "21.–27. septembris": the days of the shown week that belong to the month.
  function weekRange(p, week){
    var startW = (new Date(p.year, p.idx, 1).getDay() + 6) % 7;
    var daysIn = new Date(p.year, p.idx + 1, 0).getDate();
    var a = Math.max(1, week * 7 - startW + 1), b = Math.min(daysIn, week * 7 - startW + 7);
    return (a === b ? a + '.' : a + '.–' + b + '.') + ' ' + MONTH_LOWER[p.idx];
  }

  function todayKey(){
    var t = String(window.__g_todayStr || window.__todayDateStr || '').trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    return t ? (+t[3]) * 10000 + (+t[2]) * 100 + (+t[1]) : 0;
  }

  // ---- Absences (Prombūtnes view) ----------------------------------------
  // /api/absences: absences from the monthly sheets (radiographers "tech",
  // radiologists "doc") and the radiographers' yearly leave plan, which is
  // used for months the radiographer sheet does not have yet.
  var AB_GROUPS = [
    { k: 'leave', name: 'Atvaļinājums' },
    { k: 'sick', name: 'Slimība' },
    { k: 'away', name: 'Strādā citur' },
    { k: 'unavailable', name: 'Nevar strādāt' },
    { k: 'other', name: 'Cits' }
  ];
  var AB_NAME = {}; AB_GROUPS.forEach(function(g){ AB_NAME[g.k] = g.name; });
  var AB_TTL = 10 * 60 * 1000; // the sheets are re-read every 10 min
  var _abs = null, _absAt = 0, _absPromise = null, _absFailed = false;
  var _absOff = (function(){ try { return JSON.parse(localStorage.getItem('mcal_abs_off_v1') || '{}') || {}; } catch(_e){ return {}; } })();
  function saveAbsOff(){ try { localStorage.setItem('mcal_abs_off_v1', JSON.stringify(_absOff)); } catch(_e){} }

  function loadAbsences(){
    if (_absPromise) return _absPromise;
    if (_abs && Date.now() - _absAt < AB_TTL) return Promise.resolve(_abs);
    var api = window.MinkaApi;
    if (!api || typeof api.apiFetch !== 'function') return Promise.resolve(_abs);
    _absPromise = Promise.resolve().then(function(){ return api.apiFetch('/api/absences'); })
      .then(function(r){ if (!r || !r.ok) throw new Error('Absences unavailable'); return r.json(); })
      .then(function(data){
        if (!data || !Array.isArray(data.absences)) throw new Error('Invalid absences');
        _abs = data; _absAt = Date.now(); _absFailed = false;
        return _abs;
      })
      .catch(function(){ _absFailed = !_abs; return _abs; })
      .finally(function(){
        _absPromise = null;
        if (isOpen() && (_viewMode === 'abs' || _viewMode === 'classic')) render(_curMonth);
      });
    return _absPromise;
  }

  function normName(n){ return String(n || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function dnum(s){ var p = String(s).split('.'); return Date.UTC(+p[2], +p[1] - 1, +p[0]) / 864e5; }
  var MONTH_UPPER = MONTH_LOWER.map(function(m){ return m.toUpperCase(); });

  // Months the absences view can show: the schedule's months and on to the
  // end of what the leave plan covers.
  function absMonths(){
    var names = allMonths();
    var start = names.length ? monthSortKey(names[0]) : dutyMonthIndex() - 1;
    var end = names.length ? monthSortKey(names[names.length - 1]) : start;
    if (_abs) (IS_RAD ? (_abs.absences || []).filter(function(a){ return a.src === 'doc'; }) : (_abs.leavePlan || []).concat(_abs.absences || [])).forEach(function(a){
      var p = String(a.to).split('.'); var k = (+p[2]) * 12 + (+p[1]) - 1;
      if (k > end) end = k;
    });
    end = Math.min(end, start + 17);
    var out = [];
    for (var k = start; k <= end; k++) out.push(MONTH_UPPER[k % 12] + ' ' + Math.floor(k / 12));
    return out;
  }

  function storeNames(st){
    var set = {};
    Object.keys(st).forEach(function(m){ (st[m] || []).forEach(function(d){ (d.workers || []).forEach(function(w){ set[normName(w.name)] = 1; }); }); });
    return set;
  }
  function radiologistNames(){
    var set = {};
    var st = rdStore();
    Object.keys(st).forEach(function(m){ (st[m] || []).forEach(function(d){ (d.workers || []).forEach(function(w){ set[normName(w.name)] = 1; }); }); });
    return set;
  }

  function monthAbsences(p){
    var first = Date.UTC(p.year, p.idx, 1) / 864e5, daysIn = new Date(p.year, p.idx + 1, 0).getDate(), last = first + daysIn - 1;
    var hasSheet = (_abs.techMonths || []).some(function(m){ return m.month === p.idx + 1 && m.year === p.year; });
    var rdNames = radiologistNames();
    // /rad: only the radiologist sheet — its residents (left column) and
    // radiologists; nothing from the radiographers' sheet.
    var leftNames = IS_RAD ? storeNames(rgStore()) : null;
    var list = (_abs.absences || []).filter(function(a){
      if (a.src === 'doc') return !!rdNames[normName(a.name)] || !!(leftNames && leftNames[normName(a.name)]);
      return !IS_RAD && a.src === 'tech' && hasSheet;
    });
    if (!hasSheet && !IS_RAD) list = list.concat(_abs.leavePlan || []);
    var rows = {};
    list.forEach(function(a){
      if (a.group === 'assignment') return;
      var f = dnum(a.from), t = dnum(a.to);
      if (t < first || f > last) return;
      var sec = a.src === 'doc' ? (leftNames && leftNames[normName(a.name)] && !rdNames[normName(a.name)] ? 'rg' : 'rd') : (a.role ? 'san' : 'rg');
      var key = sec + '|' + normName(a.name);
      var row = rows[key] || (rows[key] = { sec: sec, name: a.name, items: [], start: Infinity });
      row.items.push({ a: a, s: Math.max(f, first) - first + 1, e: Math.min(t, last) - first + 1, cl: f < first, cr: t > last });
      row.start = Math.min(row.start, Math.max(f, first));
    });
    return { rows: Object.keys(rows).map(function(k){ return rows[k]; }), daysIn: daysIn, plan: !hasSheet };
  }

  function buildAbsences(month){
    var p = monthParts(month);
    if (p.idx == null || !p.year) return '<div class="mcal-empty">Nav datu šim mēnesim.</div>';
    if (!_abs){
      if (!_absPromise) loadAbsences();
      return '<div class="mcal-empty">' + (_absFailed ? 'Prombūtnes nav pieejamas.' : 'Ielādē prombūtnes...') + '</div>';
    }
    if (Date.now() - _absAt >= AB_TTL) loadAbsences();
    var data = monthAbsences(p), n = data.daysIn;
    var today = todayKey();
    var startW = (new Date(p.year, p.idx, 1).getDay() + 6) % 7;
    var bg = '', days = '';
    for (var d = 1; d <= n; d++){
      var dateStr = ('0' + d).slice(-2) + '.' + ('0' + (p.idx + 1)).slice(-2) + '.' + p.year;
      var hd = MinkaLvHolidays.get(dateStr);
      var cls = ((startW + d - 1) % 7 >= 5 ? ' is-weekend' : '') + (hd && hd.free ? ' is-free' : '')
        + (p.year * 10000 + (p.idx + 1) * 100 + d === today ? ' is-today' : '');
      bg += '<i class="' + cls.trim() + '"></i>';
      // Phones show every fifth day; not right next to today's number.
      var todayDay = today - (p.year * 10000 + (p.idx + 1) * 100);
      if ((d === 1 || d % 5 === 0) && !(todayDay >= 1 && todayDay <= n && Math.abs(d - todayDay) <= 2 && d !== todayDay)) cls += ' is-tick';
      days += '<span class="' + cls.trim() + '">' + d + '</span>';
    }
    var SECS = [
      { k: 'rg', name: LEFT },
      { k: 'rd', name: 'Radiologi' },
      { k: 'san', name: 'Sanitāri' }
    ];
    var body = '', shown = 0;
    SECS.forEach(function(sec){
      var rows = data.rows.filter(function(r){ return r.sec === sec.k; }).map(function(r){
        return { r: r, items: r.items.filter(function(it){ return !_absOff[it.a.group]; }) };
      }).filter(function(x){ return x.items.length; })
        .sort(function(a, b){ return a.r.start - b.r.start || titleCase(a.r.name).localeCompare(titleCase(b.r.name), 'lv'); });
      if (!rows.length) return;
      shown += rows.length;
      body += '<div class="mcal-absec mcal-' + sec.k + '">' + sec.name + (sec.k !== 'rd' && data.plan && !IS_RAD ? '<small>pēc atvaļinājumu plāna</small>' : '') + '</div>';
      rows.forEach(function(x){
        var parts = titleCase(x.r.name).split(' '), fn = parts.shift() || '', sn = parts.join(' ');
        var bars = x.items.map(function(it){
          var a = it.a, g = AB_NAME[a.group] || 'Cits';
          var when = a.from === a.to ? a.from : a.from.slice(0, 5) + '.–' + a.to;
          return '<span class="mcal-ab is-' + esc(a.group || 'other') + (it.cl ? ' is-cl' : '') + (it.cr ? ' is-cr' : '')
            + '" style="grid-column:' + it.s + ' / ' + (it.e + 1) + '" title="' + esc(g + ' (' + a.code + ') ' + when) + '">' + esc(a.code)
            + (it.e - it.s >= 4 && a.from !== a.to ? '<span class="mcal-abwhen">' + esc(a.from.slice(0, 5) + '.–' + a.to.slice(0, 5) + '.') + '</span>' : '') + '</span>';
        }).join('');
        body += '<div class="mcal-abrow"><div class="mcal-abname" title="' + esc(titleCase(x.r.name)) + '"><span class="mcal-nf">' + esc(fn) + '</span>'
          + (sn ? '<span class="mcal-ns">' + esc(sn) + '</span><span class="mcal-ni"> ' + esc(sn.charAt(0)) + '.</span>' : '') + '</div><div class="mcal-abtrack">' + bars + '</div></div>';
      });
    });
    if (!shown) body = '<div class="mcal-soon">Šajā mēnesī prombūtņu nav.</div>';
    return '<div class="mcal-absw"><div class="mcal-abs" style="--abd:' + n + '">'
      + '<div class="mcal-abs-bg" aria-hidden="true">' + bg + '</div>'
      + '<div class="mcal-abhead"><span></span><div class="mcal-abdays">' + days + '</div></div>'
      + body + '</div></div>';
  }

  // ---- /rad: Radiogrāferi view (read only) ------------------------------
  // The radiographers' month from /api/schedule, shown like the month grid.
  // Fetched when the tab is opened and kept in memory only: nothing of the
  // radiographers' data is written anywhere from /rad.
  var _rgx = null, _rgxAt = 0, _rgxPromise = null, _rgxFailed = false;
  function loadRgx(){
    if (!IS_RAD || _rgxPromise || (_rgx && Date.now() - _rgxAt < AB_TTL)) return;
    var api = window.MinkaApi;
    if (!api || typeof api.apiFetch !== 'function'){ _rgxFailed = !_rgx; return; }
    _rgxPromise = Promise.resolve().then(function(){ return api.apiFetch('/api/schedule'); })
      .then(function(r){ if (!r || !r.ok) throw new Error('Schedule unavailable'); return r.json(); })
      .then(function(d){
        if (!d || !d.radiographers || typeof d.radiographers !== 'object') throw new Error('Invalid schedule');
        _rgx = d.radiographers; _rgxAt = Date.now(); _rgxFailed = false;
      })
      .catch(function(){ _rgxFailed = !_rgx; })
      .finally(function(){
        _rgxPromise = null;
        if (isOpen() && _viewMode === 'rgv') render(_curMonth);
      });
  }

  function absFilters(){
    return '<div class="mcal-legend mcal-abfilters" role="group" aria-label="Prombūtņu veidi">' + AB_GROUPS.map(function(g){
      return '<button class="mcal-abf is-' + g.k + '" data-abg="' + g.k + '" aria-pressed="' + !_absOff[g.k] + '"><i></i>' + g.name + '</button>';
    }).join('') + '</div>';
  }

  // ---- Klasiskais: the published roster as the table people know (names down, days across) ----
  // Read only, from the same stores as the month view; absences from the sheet when they are in.
  var AB_CODE = { leave: 'A', sick: 'S', away: 'C', unavailable: 'x', other: '·' };
  function buildClassic(month){
    var p = monthParts(month);
    if (p.idx == null || !p.year) return '<div class="mcal-empty">Nav datu šim mēnesim.</div>';
    var daysIn = new Date(p.year, p.idx + 1, 0).getDate(), today = todayKey();
    if (!_abs && !_absFailed) loadAbsences();
    var away = {};
    if (_abs) monthAbsences(p).rows.forEach(function(r){
      var m = away[r.sec + '|' + normName(r.name)] = {};
      r.items.forEach(function(it){ for (var d = it.s; d <= it.e; d++) m[d] = it.a; });
    });
    var cols = [];
    for (var d = 1; d <= daysIn; d++){
      var ds = ('0' + d).slice(-2) + '.' + ('0' + (p.idx + 1)).slice(-2) + '.' + p.year;
      var wd = (new Date(p.year, p.idx, d).getDay() + 6) % 7, hd = MinkaLvHolidays.get(ds);
      cols.push({ d: d, ds: ds, cls: (hd && hd.free ? ' is-free' : wd >= 5 ? ' is-we' : '') + (p.year * 10000 + (p.idx + 1) * 100 + d === today ? ' is-today' : ''), title: hd ? hd.name : '' });
    }
    function section(sec, store, label){
      var people = {}, count = cols.map(function(){ return 0; });
      cols.forEach(function(c, i){
        dayWorkers(month, c.ds, store).forEach(function(w){
          var k = normName(w.name);
          (people[k] || (people[k] = { name: w.name, days: {}, hours: 0 })).days[c.d] = w;
          people[k].hours += hoursOf(w);
          count[i]++;
        });
      });
      Object.keys(away).forEach(function(k){   // someone away the whole month still has a row
        var q = k.split('|'); if (q[0] === sec && !people[q[1]]) people[q[1]] = { name: q[1], days: {}, hours: 0 };
      });
      var keys = Object.keys(people).sort(function(x, y){ return people[x].name.localeCompare(people[y].name, 'lv'); });
      if (!keys.length) return '';
      var out = '<tr class="mcal-cl-sec is-' + sec + '"><th>' + label + '</th><th>' + keys.length + '</th>'
        + cols.map(function(c, i){ return '<td class="' + c.cls.trim() + '" title="Strādā">' + (count[i] || '') + '</td>'; }).join('') + '</tr>';
      keys.forEach(function(k){
        var pr = people[k], aw = away[sec + '|' + k] || {};
        out += '<tr class="is-' + sec + '"><th>' + esc(titleCase(pr.name).toUpperCase()) + '</th><th>' + (pr.hours || '') + '</th>'
          + cols.map(function(c){
            var w = pr.days[c.d], a = aw[c.d], txt = '', cls = c.cls, tip = '';
            if (w){
              var h = hoursOf(w), k2 = kindOf(w);
              txt = String(h || '') + (sec === 'rg' && h === 12 ? (k2 === 'night' ? 'N' : 'D') : '');
              cls += ' is-' + k2 + (h === 12 && sec === 'rg' ? ' is-12' : '');
              tip = (w.startTime && w.endTime ? w.startTime + '–' + w.endTime : KIND_NAME[k2]);
            } else if (a){ txt = AB_CODE[a.group] || '·'; cls += ' is-ab'; tip = AB_NAME[a.group] || 'Cits'; }
            return '<td class="' + cls.trim() + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + txt + '</td>';
          }).join('') + '</tr>';
      });
      return out;
    }
    var body = IS_RAD ? section('rd', rdStore(), 'RADIOLOGI') + section('rg', rgStore(), LEFT.toUpperCase())
      : section('rg', rgStore(), LEFT.toUpperCase()) + section('rd', rdStore(), 'RADIOLOGI');
    if (!body) return '<div class="mcal-empty">Šim mēnesim grafiks vēl nav publicēts.</div>';
    var norm = 0; try { norm = MinkaLvHolidays.workHours(p.year, p.idx) || 0; } catch (_e) {}
    return '<div class="mcal-clw"><div class="mcal-cl"><div class="mcal-cl-t">' + esc(month.toUpperCase()) + ' GADS</div>'
      + '<table><thead><tr><th>' + (norm ? '1 sl. ' + norm + ' st.' : '') + '</th><th>STUNDAS</th>'
      + cols.map(function(c){ return '<th class="' + c.cls.trim() + '"' + (c.title ? ' title="' + esc(c.title) + '"' : '') + '>' + c.d + '</th>'; }).join('')
      + '</tr></thead><tbody>' + body + '</tbody></table>'
      + '<p class="mcal-cl-key"><b>24</b> diennakts <b class="is-d">12D</b> diena <b class="is-n">12N</b> nakts <b>A</b> atvaļinājums <b>S</b> slimība <b>x</b> nevar strādāt <b>C</b> strādā citur</p></div></div>';
  }

  function buildGrid(month){
    var p = monthParts(month);
    if (p.idx == null || !p.year) return '<div class="mcal-empty">Nav datu šim mēnesim.</div>';
    var startW = (new Date(p.year, p.idx, 1).getDay() + 6) % 7; // Mon = 0
    var daysIn = new Date(p.year, p.idx + 1, 0).getDate();
    var total = startW + daysIn;
    var today = todayKey();
    var bday = birthdayMap();
    var rgv = _viewMode === 'rgv';
    if (rgv){
      if (!_rgx || Date.now() - _rgxAt >= AB_TTL) loadRgx();
      if (!_rgx) return '<div class="mcal-empty">' + (_rgxFailed ? 'Radiogrāferu grafiks nav pieejams.' : 'Ielādē radiogrāferus...') + '</div>';
    }

    function cellFor(slot){
      var d = slot - startW + 1;
      if (d < 1 || d > daysIn){ var od = new Date(p.year, p.idx, d); return '<div class="mcal-cell mcal-blank"><span class="mcal-out">' + od.getDate() + '. ' + MONTH_SHORT[od.getMonth()] + '</span></div>'; }
      var dateStr = ('0' + d).slice(-2) + '.' + ('0' + (p.idx + 1)).slice(-2) + '.' + p.year;
      var key = p.year * 10000 + (p.idx + 1) * 100 + d;
      var rg = rgv ? dayWorkers(month, dateStr, _rgx) : dayWorkers(month, dateStr, rgStore());
      var rd = rgv ? [] : dayWorkers(month, dateStr, rdStore());
      var hd = MinkaLvHolidays.get(dateStr);
      var bdNames = bday[dateStr.slice(0, 5)];
      var body = '';
      var rows = _viewMode === 'week' ? workerRows : monthRows;
      var rgHtml = rg.length ? '<div class="mcal-grp ' + (rgv ? 'mcal-rgx' : 'mcal-rg') + '"><div class="mcal-grp-h">' + (rgv ? 'Radiogrāferi' : LEFT) + '</div>' + rows(rg) + '</div>' : '';
      var rdHtml = rd.length ? '<div class="mcal-grp mcal-rd"><div class="mcal-grp-h">Radiologi</div>' + rows(rd) + '</div>' : '';
      body += IS_RAD ? rdHtml + rgHtml : rgHtml + rdHtml;      // /rad: radiologists first
      if (!body) body = '<div class="mcal-off">Nav maiņu</div>';
      var cls = 'mcal-cell' + (slot % 7 >= 5 ? ' is-weekend' : '')
        + (key === today ? ' is-today' : (today && key < today ? ' is-past' : ''));
      if (hd && hd.free) cls += ' is-holi-free';
      var tags = (hd ? '<span class="mcal-tag' + (hd.free ? ' is-free' : '') + '"><i class="material-icons-round" aria-hidden="true">flag</i><span>' + esc(hd.name) + '</span></span>' : '')
        + (bdNames ? '<span class="mcal-tag is-bday"><i class="material-icons-round" aria-hidden="true">cake</i><span>Dz. d. ' + esc(bdNames.map(function(n){ return titleCase(firstName(n)); }).join(', ')) + '</span></span>' : '');
      var rail = '<div class="mcal-rail"><span class="mcal-daynum">' + d + '</span></div>';
      var title = _viewMode === 'month' ? ' title="Atvērt nedēļu"' : '';
      return '<div class="' + cls + '" data-day="' + d + '"' + title + '>' + rail + '<div class="mcal-main">' + (tags ? '<div class="mcal-tags">' + tags + '</div>' : '') + '<div class="mcal-body">' + body + '</div></div></div>';
    }

    var cells = '';
    if (_viewMode === 'week'){
      var weeksN = Math.ceil(total / 7);
      _weekIdx = Math.max(0, Math.min(weeksN - 1, _weekIdx));
      for (var s = _weekIdx * 7; s < _weekIdx * 7 + 7; s++) cells += cellFor(s);
    } else {
      for (var s2 = 0; s2 < total; s2++) cells += cellFor(s2);
    }
    return '<div class="mcal-weekhead">' + WEEK_LONG.map(function(w){ return '<div>' + w + '</div>'; }).join('') + '</div>'
      + '<div class="mcal-grid' + (_viewMode === 'week' ? ' is-week' : '') + '">' + cells + '</div>';
  }

  // Nothing is ever clipped: rows grow to their busiest day. When the month
  // is taller than the screen the whole grid gets one smaller size (never
  // below 11px, so it stays readable); beyond that the grid scrolls.
  function fitAll(){
    var grid = _overlay && _overlay.querySelector('.mcal-grid');
    if (!grid) return;
    if (grid.style.getPropertyValue('--mcal-fs')) grid.style.removeProperty('--mcal-fs');
    if (_viewMode === 'week') return;
    // Paddings and gaps do not scale with the text, so a second pass settles it.
    var fs = 14.5;
    for (var pass = 0; pass < 2; pass++){
      var sh = grid.scrollHeight, ch = grid.clientHeight;
      if (!(sh > ch + 1 && ch > 0) || fs <= 11) break;
      fs = Math.max(11, fs * (ch / sh) * 0.98);
      grid.style.setProperty('--mcal-fs', fs.toFixed(2) + 'px');
    }
  }
  function scheduleFit(){
    cancelAnimationFrame(_fitRaf);
    _fitRaf = requestAnimationFrame(function(){
      _fitRaf = requestAnimationFrame(function(){ _fitRaf = 0; if (isOpen()) fitAll(); });
    });
  }

  // Width of the longest "Mēnesis YYYY" in the title font.
  var _titleW = {};
  function titleWidth(year){
    if (_titleW[year]) return _titleW[year];
    try {
      // Mount all 12 titles at once so Chrome does 1 layout pass instead of 12 forced layouts in a loop.
      var host = document.createElement('div');
      host.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0;pointer-events:none;';
      var probes = MONTH_LOWER.map(function(m){
        var d = document.createElement('div');
        d.className = 'mcal-title';
        d.style.cssText = 'display:inline-block;white-space:nowrap;';
        d.textContent = titleCase(m) + ' ' + year;
        host.appendChild(d);
        return d;
      });
      _overlay.appendChild(host);
      var w = 0;
      for (var i = 0; i < probes.length; i++) w = Math.max(w, probes[i].offsetWidth + 1);
      host.remove();
      // Measured before the web font arrived: do not keep that number.
      if (w && (!document.fonts || document.fonts.status === 'loaded')) _titleW[year] = Math.ceil(w);
      return Math.ceil(w);
    } catch (_e) { return 0; }
  }

  function render(month){
    var months = _viewMode === 'abs' ? absMonths() : allMonths();
    if (!months.length){ _overlay.querySelector('.mcal-inner').innerHTML = '<div class="mcal-empty">Nav grafika datu.</div>'; return; }
    if (months.indexOf(month) < 0) {
      var active = window.__activeMonth;
      month = months.indexOf(active) >= 0 ? active : months[months.length - 1];
    }
    _curMonth = month;
    var idx = months.indexOf(month);
    var p = monthParts(month);

    var prevDis, nextDis;
    if (_viewMode === 'week'){
      var wN = weeksInMonth(p);
      _weekIdx = Math.max(0, Math.min(wN - 1, _weekIdx));
      prevDis = (idx <= 0 && _weekIdx <= 0);
      nextDis = (idx >= months.length - 1 && _weekIdx >= wN - 1);
    } else {
      prevDis = idx <= 0;
      nextDis = idx >= months.length - 1;
    }

    // Same icon as the dock's Kalendārs button, in the chosen icon set.
    function headIcon() {
      var icon = '';
      try { if (window.parent !== window && window.parent.__mkDockIcon) icon = window.parent.__mkDockIcon('monthCalDocBtn'); } catch (_e) {}
      return icon ? '<span class="mcal-headicon" aria-hidden="true">' + icon + '</span>' : '';
    }
    var stepName = _viewMode === 'week' ? 'nedēļa' : 'mēnesis';
    // Title, arrows, view tabs, then the week range; the rest on the right.
    // The title keeps the width of the longest month name (titleWidth), so
    // the arrows stay under the pointer while paging through months.
    var head = '<div class="mcal-head">'
      + headIcon()
      + '<div class="mcal-titles"><div class="mcal-title" style="min-width:' + titleWidth(p.year) + 'px">' + esc(titleCase(month)) + '</div></div>'
      + '<div class="mcal-nav">'
      + '<button class="mcal-icbtn mcal-navbtn" data-go="-1" aria-label="Iepriekšējā ' + stepName + '"' + (prevDis ? ' disabled' : '') + '>' + ICON.prev + '</button>'
      + '<button class="mcal-icbtn mcal-navbtn" data-go="1" aria-label="Nākamā ' + stepName + '"' + (nextDis ? ' disabled' : '') + '>' + ICON.next + '</button>'
      + '</div>'
      + '<div class="mcal-seg" role="group" aria-label="Skats">'
      + '<button data-view="month" class="' + (_viewMode === 'month' ? 'is-on' : '') + '" aria-pressed="' + (_viewMode === 'month') + '">Mēnesis</button>'
      + '<button data-view="week" class="' + (_viewMode === 'week' ? 'is-on' : '') + '" aria-pressed="' + (_viewMode === 'week') + '">Nedēļa</button>'
      + '<button data-view="abs" class="' + (_viewMode === 'abs' ? 'is-on' : '') + '" aria-pressed="' + (_viewMode === 'abs') + '">Prombūtnes</button>'
      + '<button data-view="classic" class="' + (_viewMode === 'classic' ? 'is-on' : '') + '" aria-pressed="' + (_viewMode === 'classic') + '" title="Publicētais grafiks tabulā">Klasiskais</button>'
      + (IS_RAD ? '<button data-view="rgv" class="' + (_viewMode === 'rgv' ? 'is-on' : '') + '" aria-pressed="' + (_viewMode === 'rgv') + '">Radiogrāferi</button>' : '')
      + '</div>'
      + (_viewMode === 'week' && p.idx != null ? '<div class="mcal-sub">' + esc(weekRange(p, _weekIdx)) + '</div>' : '')
      + '<div class="mcal-actions">'
      + (_viewMode === 'abs' || _viewMode === 'classic' ? ''
        : '<div class="mcal-legend" aria-label="Maiņu veidi"><span class="mcal-hk is-allday">Diennakts</span><span class="mcal-hk is-day">Diena</span><span class="mcal-hk is-night">Nakts</span></div>')
      + (IS_RAD ? '' : '<button class="mcal-actbtn" data-panel="bday" title="Dzimšanas dienas"><span class="is-long">Dzimšanas dienas</span><span class="is-short">Dz. dienas</span></button>')
      + '<button class="mcal-actbtn" data-panel="holi" title="Svētku dienas"><span class="is-long">Svētku dienas</span><span class="is-short">Svētki</span></button>'
      + '<button class="mcal-icbtn mcal-close" aria-label="Aizvērt" title="Aizvērt (Esc)">' + ICON.close + '<span>Aizvērt</span></button>'
      + '</div>'
      // Absence filters get their own line, so the top line stays as in
      // the other views with the close button in the corner.
      + (_viewMode === 'abs' ? absFilters() : '')
      + '</div>';
    // The view tabs stay the same element across renders: a new element would
    // show the new tab's colours for a frame before the pill arrives.
    // The header is updated in place: unchanged parts are kept and the view
    // tabs never leave the page. (A node taken out and put back loses its
    // previous style, so its colours would snap instead of easing.)
    var inner = _overlay.querySelector('.mcal-inner');
    var body = _viewMode === 'abs' ? buildAbsences(month) : _viewMode === 'classic' ? buildClassic(month) : buildGrid(month);
    var oldHead = inner.querySelector(':scope > .mcal-head');
    var oldSeg = oldHead && oldHead.querySelector(':scope > .mcal-seg');
    if (!oldHead || !oldSeg){
      inner.innerHTML = head + body;
    } else {
      var tmp = document.createElement('div');
      tmp.innerHTML = head;
      var fresh = Array.prototype.slice.call(tmp.firstChild.children);
      var keep = {};
      Array.prototype.forEach.call(oldHead.children, function(c){ if (c !== oldSeg) keep[c.outerHTML] = c; });
      var nodes = fresh.map(function(c){
        if (c.classList.contains('mcal-seg')) return oldSeg;
        var same = keep[c.outerHTML];
        if (same){ delete keep[c.outerHTML]; return same; }
        return c;
      });
      Object.keys(keep).forEach(function(k){ keep[k].remove(); });
      // Everything is placed around the tabs, which stay where they are.
      var at = nodes.indexOf(oldSeg);
      nodes.forEach(function(n, i){
        if (i < at) oldHead.insertBefore(n, oldSeg);
        else if (i > at) oldHead.appendChild(n);
      });
      Array.prototype.forEach.call(oldSeg.querySelectorAll('button[data-view]'), function(b){
        var on = b.getAttribute('data-view') === _viewMode;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      while (oldHead.nextSibling) oldHead.nextSibling.remove();
      oldHead.insertAdjacentHTML('afterend', body);
    }
    if (_viewFrom){ var from = _viewFrom; _viewFrom = null; viewMotion(from); }
    scheduleFit();
  }

  // Tab switch (js/mk-motion.js, same pill as the card window): only the
  // selected pill slides to the new tab on springs; the view itself swaps
  // at once (a fade from nothing reads as a flash). Plain when motion is off.
  function viewMotion(from){
    var MM = window.MinkaMotion;
    var seg = _overlay.querySelector('.mcal-seg');
    if (!MM || !MM.liquid || !seg || from === _viewMode) return;
    var prevBtn = seg.querySelector('[data-view="' + from + '"]'), nextBtn = seg.querySelector('[data-view="' + _viewMode + '"]');
    var pill = seg.querySelector('.mcal-segpill');
    if (!pill){
      pill = document.createElement('span');
      pill.className = 'mcal-segpill';
      pill.setAttribute('aria-hidden', 'true');
      seg.prepend(pill);
    }
    if (MM.liquid(pill, seg, nextBtn, { from: prevBtn, animate: true })) seg.classList.add('has-pill');
    else { pill.remove(); seg.classList.remove('has-pill'); }
  }

  // ---- panels -----------------------------------------------------------
  // The dialogs grow out of the button that opens them and return into it
  // (MinkaMotion container transform, like every other window).
  var _panelType = null;
  function panelButton(type){ return _overlay && _overlay.querySelector('.mcal-actbtn[data-panel="' + type + '"]'); }
  function openPanel(type){
    var wrap = _overlay && _overlay.querySelector('.mcal-panelwrap');
    if (!wrap) return;
    var reopen = wrap.classList.contains('is-open');
    var year = (monthParts(_curMonth).year) || new Date().getFullYear();
    var html;
    var closeBtn = '<button class="mcal-icbtn mcal-panel-x" aria-label="Aizvērt">' + ICON.close + '<span>Aizvērt</span></button>';
    if (type === 'holi'){
      var items = MinkaLvHolidays.list(year);
      html = '<div class="mcal-panel" role="dialog" aria-label="Svētku dienas ' + year + '"><div class="mcal-panel-h"><span class="mcal-panel-t">Svētku dienas ' + year + '</span>' + closeBtn + '</div>'
        + '<div class="mcal-panel-b">'
        + items.map(function(h){
            return '<div class="mcal-hrow' + (h.free ? ' is-free' : '') + '">'
              + '<span class="mcal-hdate">' + esc(h.date.slice(0, 5)) + '</span>'
              + '<span class="mcal-hnm">' + esc(h.name) + '</span>'
              + (h.free ? '<span class="mcal-hbadge">Brīvdiena</span>' : '')
              + '</div>';
          }).join('')
        + '</div></div>';
    } else {
      var todayDM = (function(){ var t = String(window.__g_todayStr || window.__todayDateStr || '').trim().match(/^(\d{2})\.(\d{2})/); return t ? (t[1] + '.' + t[2]) : ''; })();
      if (!_bdayLoaded) loadBirthdays();
      var bdays = BIRTHDAYS.slice().sort(function(a, b){ return bdkey(a.d) - bdkey(b.d); });
      html = '<div class="mcal-panel" role="dialog" aria-label="Dzimšanas dienas"><div class="mcal-panel-h"><span class="mcal-panel-t">Dzimšanas dienas</span>' + closeBtn + '</div>'
        + '<div class="mcal-panel-b">'
        + (!_bdayLoaded
          ? '<div class="mcal-soon">Ielādē dzimšanas dienas...</div>'
          : (bdays.length ? bdays.map(function(b){
            var isToday = b.d === todayDM;
            return '<div class="mcal-hrow' + (isToday ? ' is-bdaytoday' : '') + '">'
              + '<span class="mcal-hdate">' + esc(b.d) + '</span>'
              + '<span class="mcal-hnm">' + esc(titleCase(b.name)) + '</span>'
              + (isToday ? '<span class="mcal-hbadge mcal-bbadge">Šodien</span>' : '')
              + '</div>';
          }).join('') : '<div class="mcal-soon">Dzimšanas dienas nav ielādētas.</div>'))
        + '</div></div>';
    }
    wrap.innerHTML = '<div class="mcal-scrim"></div>' + html;
    wrap.classList.add('is-open');
    _panelType = type;
    var MM = window.MinkaMotion;
    if (MM && MM.openSurface && !reopen) MM.openSurface(wrap.querySelector('.mcal-panel'), { key: 'mcal-panel', origin: panelButton(type), scrim: wrap.querySelector('.mcal-scrim') });
  }
  function closePanel(instant){
    var w = _overlay && _overlay.querySelector('.mcal-panelwrap');
    if (!w || !w.classList.contains('is-open')) return;
    var panel = w.querySelector('.mcal-panel'), MM = window.MinkaMotion, type = _panelType;
    _panelType = null;
    var hide = function(){ if (!_panelType){ w.classList.remove('is-open'); w.innerHTML = ''; } };
    if (instant || !MM || !MM.closeSurface || !panel){ hide(); return; }
    w.style.pointerEvents = 'none';
    MM.closeSurface(panel, { key: 'mcal-panel', origin: panelButton(type), scrim: w.querySelector('.mcal-scrim') }, function(){ w.style.pointerEvents = ''; hide(); });
  }
  function panelOpen(){
    var w = _overlay && _overlay.querySelector('.mcal-panelwrap');
    return !!(w && w.classList.contains('is-open'));
  }

  function ensureOverlay(){
    if (_overlay) return;
    injectStyles();
    // A modal <dialog>: top layer instead of a z-index (the inline 240000 only
    // still matters while it shrinks away after close()).
    _overlay = document.createElement('dialog');
    _overlay.id = 'mcal-overlay';
    _overlay.setAttribute('aria-label', 'Mēneša kalendārs');
    _overlay.innerHTML = '<div class="mcal-inner"></div><div class="mcal-panelwrap"></div>';
    document.body.appendChild(_overlay);
    // A close request the Escape handler below did not take (the phone's back).
    _overlay.addEventListener('close', function(){ if (isOpen()) close(); });

    _overlay.addEventListener('click', function(e){
      var t = e.target;
      // panel interactions first
      if (t.closest && t.closest('.mcal-panel-x')){ closePanel(); return; }
      if (t.classList && (t.classList.contains('mcal-panelwrap') || t.classList.contains('mcal-scrim'))){ closePanel(); return; }
      if (t.closest && t.closest('.mcal-panel')){ return; } // clicks inside panel: ignore

      if (t.closest && t.closest('.mcal-close')){ close(); return; }

      var abf = t.closest && t.closest('.mcal-abf');
      if (abf){
        var g = abf.getAttribute('data-abg');
        if (_absOff[g]) delete _absOff[g]; else _absOff[g] = 1;
        saveAbsOff();
        // Chip and rows change in place: the chip eases to its new state.
        abf.setAttribute('aria-pressed', String(!_absOff[g]));
        var sw = _overlay.querySelector('.mcal-absw'), top = sw ? sw.scrollTop : 0;
        if (sw){ var tmp = document.createElement('div'); tmp.innerHTML = buildAbsences(_curMonth); sw.replaceWith(tmp.firstChild); var nsw = _overlay.querySelector('.mcal-absw'); if (nsw) nsw.scrollTop = top; }
        return;
      }

      var act = t.closest && t.closest('.mcal-actbtn');
      if (act){ openPanel(act.getAttribute('data-panel')); return; }

      var dayCell = t.closest && t.closest('.mcal-cell[data-day]');
      if (dayCell && _viewMode === 'month'){
        var day = parseInt(dayCell.getAttribute('data-day'), 10);
        var dayMonth = monthParts(_curMonth);
        if (day > 0 && dayMonth.idx != null){
          _weekIdx = weekOfDay(dayMonth, day);
          _viewFrom = _viewMode;
          _viewMode = 'week';
          render(_curMonth);
        }
        return;
      }

      var seg = t.closest && t.closest('.mcal-seg button');
      if (seg){
        var v = seg.getAttribute('data-view');
        if (v && v !== _viewMode){
          _viewFrom = _viewMode;
          _viewMode = v;
          if (v === 'week'){
            var p = monthParts(_curMonth);
            var today = String(window.__g_todayStr || window.__todayDateStr || '').trim();
            var tm = today.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
            if (tm && p.idx != null && (+tm[2] - 1) === p.idx && (+tm[3]) === p.year) _weekIdx = weekOfDay(p, +tm[1]);
            else _weekIdx = 0;
          }
          render(_curMonth);
        }
        return;
      }

      var go = t.closest && t.closest('.mcal-navbtn');
      if (go && !go.disabled){
        var months = _viewMode === 'abs' ? absMonths() : allMonths(), i = months.indexOf(_curMonth), step = parseInt(go.getAttribute('data-go'), 10);
        if (_viewMode === 'week'){
          var pp = monthParts(_curMonth), wN = weeksInMonth(pp), nw = _weekIdx + step;
          if (nw < 0){ if (i > 0){ var prevM = months[i - 1]; _weekIdx = weeksInMonth(monthParts(prevM)) - 1; render(prevM); } }
          else if (nw >= wN){ if (i < months.length - 1){ _weekIdx = 0; render(months[i + 1]); } }
          else { _weekIdx = nw; render(_curMonth); }
        } else {
          var j = i + step;
          if (j >= 0 && j < months.length){ _weekIdx = 0; render(months[j]); }
        }
      }
    });
  }

  function notifyParent(isOpenNow){
    try { if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'mk_monthcal_state', open: !!isOpenNow }, '*'); } catch(e){}
  }
  // M3 container transform (js/mk-motion.js): the full-screen month grows
  // out of the button that opened it (dock "Kalendārs") and returns into it.
  var _origin = null;
  function open(month, opts){
    ensureOverlay();
    var MM = window.MinkaMotion;
    var wasOpen = _overlay.classList.contains('is-open');
    if (!wasOpen) _origin = (opts && opts.origin) || (MM && MM.recentLauncher()) || null;
    _overlay.classList.remove('is-closing');
    _overlay.classList.add('is-open');
    // The month first: showModal() restyles the whole page, and before it did so with the old month, only to drop it.
    render(month || window.__activeMonth || _curMonth);
    if (!_overlay.open) {
      _overlay.showModal();
      // It would now focus the first arrow with a ring; before, the render dropped that focus, as here.
      var fa = document.activeElement;
      if (fa && fa !== _overlay && _overlay.contains(fa)) fa.blur();
    }
    if (!wasOpen) loadAbsences();
    if (MM && !wasOpen) MM.openSurface(_overlay, { key: 'monthcal', origin: _origin });
    notifyParent(true);
  }
  function close(){
    if (_overlay){
      var wasOpen = _overlay.classList.contains('is-open');
      closePanel(true);
      _overlay.classList.remove('is-open');
      if (_overlay.open) _overlay.close();
      var MM = window.MinkaMotion;
      if (MM && wasOpen) {
        _overlay.classList.add('is-closing');
        MM.closeSurface(_overlay, { key: 'monthcal', origin: _origin }, function(){ _overlay.classList.remove('is-closing'); });
      }
    }
    notifyParent(false);
  }
  function isOpen(){ return !!(_overlay && _overlay.classList.contains('is-open')); }

  // ── Header "upcoming birthdays" badge ──────────────────────────────────
  // Subtle count badge in the top bar; pink accent only when a birthday is
  // imminent (≤3 days) or today. Click opens a popover of birthdays ordered by
  // how soon they are.
  function upcomingBirthdays(){
    var now = new Date(); now.setHours(0,0,0,0);
    var Y = now.getFullYear();
    return BIRTHDAYS.map(function(b){
      var p = b.d.split('.'), dd = +p[0], mm = +p[1] - 1;
      var next = new Date(Y, mm, dd); next.setHours(0,0,0,0);
      if (next < now) next = new Date(Y + 1, mm, dd);
      return { name: b.name, d: b.d, days: Math.round((next - now) / 86400000) };
    }).sort(function(a, b){ return a.days - b.days || bdkey(a.d) - bdkey(b.d); });
  }
  function bdayRelLabel(days, dd){
    if (days === 0) return 'Šodien';
    if (days === 1) return 'Rīt';
    return 'Pēc ' + days + ' d.';
  }
  function bdayRelLong(days){
    if (days === 0) return 'Šodien';
    if (days === 1) return 'Rīt';
    return 'pēc ' + days + ' dienām';
  }
  var BDAY_NEAR_DAYS = 14; // only surface the countdown pill when this close
  function injectBdayBadgeStyles(){
    if (document.getElementById('mcal-bday-style')) return;
    var s = document.createElement('style');
    s.id = 'mcal-bday-style';
    s.textContent = [
      '.mk-bday-badge{display:inline-flex;align-items:center;gap:6px;height:23px;padding:0 5px;border-radius:8px;border:1px solid transparent;background:transparent;color:rgba(255,255,255,.5);cursor:pointer;transition:background .15s;flex:0 0 auto;}',
      '#mkSearchDate .mk-search-date-main .mk-bday-badge{margin-left:auto;}',
      '.mk-bday-badge:hover{background:rgba(125,211,252,.10);}',
      '.mk-bday-badge .mk-bday-ic{font-size:15px;line-height:1;filter:grayscale(.5);opacity:.68;transition:filter .15s,opacity .15s;}',
      '.mk-bday-badge.has-up .mk-bday-ic{filter:none;opacity:1;}',
      '.mk-bday-pill{padding:2px 9px;border-radius:999px;background:rgba(236,224,245,.92);color:#2a2140;font:800 11px Inter,system-ui,sans-serif;white-space:nowrap;letter-spacing:.01em;}',
      '.mk-bday-badge.is-today .mk-bday-pill{background:rgba(255,150,205,.96);color:#3a1024;}',
      '.mk-bday-pop{position:fixed;z-index:240500;width:420px;max-height:60vh;display:flex;flex-direction:column;background:#0c1421;border:1px solid rgba(125,211,252,.22);border-radius:14px;box-shadow:0 22px 56px rgba(0,0,0,.6);overflow:hidden;font-family:Inter,system-ui,sans-serif;}',
      '.mk-bday-pop-h{padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.07);font:800 12px Inter,system-ui,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#7dd3fc;}',
      '.mk-bday-pop-b{overflow:auto;padding:6px;}',
      '.mk-bday-row{display:flex;align-items:center;gap:10px;padding:7px 9px;border-radius:9px;}',
      '.mk-bday-row:hover{background:rgba(125,211,252,.05);}',
      '.mk-bday-row.is-today{background:rgba(255,121,198,.08);}',
      '.mk-bday-when{flex:0 0 auto;min-width:48px;font:800 12px "Space Mono",monospace;color:rgba(160,180,205,.82);}',
      '.mk-bday-nm{flex:1 1 auto;min-width:0;color:#e6eef7;font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.mk-bday-row .mk-bday-pill{flex:0 0 auto;margin-left:auto;}',
      '.mk-bday-row.is-today .mk-bday-pill{background:rgba(255,150,205,.96);color:#3a1024;}'
    ].join('');
    document.head.appendChild(s);
  }
  var _bdayPopEl = null;
  function notifyBuddyBirthday(hidden){
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage({
        type: 'mk-buddy-birthday-visibility',
        hidden: !!hidden
      }, window.location.origin);
    } catch(e) {}
  }
  function closeBdayPop(instant){
    if (_bdayPopEl){
      var pop = _bdayPopEl, MM = window.MinkaMotion;
      _bdayPopEl = null;
      document.removeEventListener('pointerdown', bdayPopOutside, true);
      if (!instant && MM && MM.closeSurface){
        pop.style.pointerEvents = 'none';
        MM.closeSurface(pop, { key: 'mk-bday-pop', origin: document.getElementById('mkBdayBadge') }, function(){ pop.remove(); });
      } else pop.remove();
    }
    notifyBuddyBirthday(false);
  }
  function bdayPopOutside(e){
    if (_bdayPopEl && !_bdayPopEl.contains(e.target) && !(e.target.closest && e.target.closest('#mkBdayBadge'))) closeBdayPop();
  }
  function toggleBdayPop(){
    if (_bdayPopEl){ closeBdayPop(); return; }
    var btn = document.getElementById('mkBdayBadge'); if (!btn) return;
    var list = upcomingBirthdays();
    var pop = document.createElement('div');
    pop.className = 'mk-bday-pop';
    pop.innerHTML = '<div class="mk-bday-pop-h">🎂 Tuvākās dzimšanas dienas</div><div class="mk-bday-pop-b">'
      + list.map(function(x){
          var soon = x.days <= 3;
          // Left: the date (DD.MM). Right (after the name): a day-count pill in
          // the same style as the header birthday badge.
          return '<div class="mk-bday-row' + (x.days === 0 ? ' is-today' : '') + (soon ? ' is-soon' : '') + '">'
            + '<span class="mk-bday-when">' + esc(x.d) + '</span>'
            + '<span class="mk-bday-nm">' + esc(x.name) + '</span>'
            + '<span class="mk-bday-pill">' + esc(bdayRelLong(x.days)) + '</span></div>';
        }).join('')
      + '</div>';
    document.body.appendChild(pop);
    var r = btn.getBoundingClientRect(), w = 420;
    pop.style.top = (r.bottom + 8) + 'px';
    pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + 'px';
    _bdayPopEl = pop;
    if (window.MinkaMotion && window.MinkaMotion.openSurface) window.MinkaMotion.openSurface(pop, { key: 'mk-bday-pop', origin: btn });
    notifyBuddyBirthday(true);
    setTimeout(function(){ document.addEventListener('pointerdown', bdayPopOutside, true); }, 0);
  }
  function birthdayNames(items){
    var names = (items || []).map(function(x){
      return String(x && x.name || '').trim().split(/\s+/)[0];
    }).filter(Boolean);
    if (!names.length) return '';
    return names.length > 1
      ? names.slice(0, -1).join(', ') + ' un ' + names[names.length - 1]
      : names[0];
  }
  function renderBdayBadge(){
    var btn = document.getElementById('mkBdayBadge'); if (!btn) return;
    if (!_bdayLoaded) loadBirthdays();
    var list = upcomingBirthdays();
    var nearest = list[0];
    var today = list.filter(function(x){ return x.days === 0; });
    var isToday = today.length > 0;
    btn.style.display = nearest ? '' : 'none';
    // Galvene X names the person ("Nika, pēc 7 dienām"); a birthday further
    // than two weeks away stays a quiet icon (the list opens on click).
    var hx = document.documentElement.classList.contains('mk-hx');
    // Everyone whose birthday falls on that same nearest day ("Anna un Berta").
    var nearestAll = nearest ? list.filter(function(x){ return x.days === nearest.days; }) : [];
    var soonText = nearest && hx ? birthdayNames(nearestAll) + ', ' + bdayRelLong(nearest.days).toLowerCase() : (nearest ? bdayRelLong(nearest.days) : '');
    // On the birthday replace the countdown with a compact congratulations.
    btn.innerHTML = '<span class="mk-bday-ic" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16v9H4zM4 16c2 2 3-2 5 0s3-2 5 0 4-2 6 0M8 12V8m8 4V8M8 5V3m8 2V3"/></svg></span>'
      + (nearest ? '<span class="mk-bday-pill">' + esc(isToday ? birthdayNames(today) : soonText) + '</span>' : '');
    btn.classList.toggle('has-up', !!nearest);
    btn.classList.toggle('is-today', isToday);
    btn.classList.toggle('is-far', !!nearest && !isToday && nearest.days > BDAY_NEAR_DAYS);
    btn.title = nearest
      ? (isToday ? ('Šodien: ' + today.map(function(x){ return x.name; }).join(', '))
        : ('Tuvākā: ' + nearestAll.map(function(x){ return x.name; }).join(', ') + ' ' + bdayRelLong(nearest.days)))
      : 'Dzimšanas dienas';
  }
  function initBdayBadge(){
    notifyBuddyBirthday(false);
    if (IS_RAD) return;                     // no birthday badge in /rad
    injectBdayBadgeStyles();
    // Put it on the weekday (top) row, pushed to the right — weekday left,
    // birthday top-right, namedays below.
    var host = document.querySelector('#mkSearchDate .mk-search-date-main') || document.getElementById('minkaBarInner');
    if (!host) return;
    if (!document.getElementById('mkBdayBadge')){
      var btn = document.createElement('button');
      btn.id = 'mkBdayBadge';
      btn.className = 'mk-bday-badge';
      btn.type = 'button';
      host.appendChild(btn);
      btn.addEventListener('click', function(e){ e.stopPropagation(); toggleBdayPop(); });
    }
    renderBdayBadge();
    loadBirthdays();
    setInterval(renderBdayBadge, 60 * 60 * 1000); // refresh hourly (day rollover)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBdayBadge, { once: true });
  else initBdayBadge();

  window.addEventListener('message', function(e){
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    if (!e.data || e.data.type !== 'mk_open_month_calendar') return;
    if (isOpen()) close(); else open(e.data.month);
  });
  window.addEventListener('keydown', function(e){
    // preventDefault: the dialog must not also take this Escape as its own close
    if (e.key === 'Escape'){ if (_bdayPopEl){ e.preventDefault(); closeBdayPop(); } else if (panelOpen()){ e.preventDefault(); closePanel(); } else if (isOpen()){ e.preventDefault(); close(); } }
  });
  window.addEventListener('resize', function(){ if (isOpen()) scheduleFit(); });
  document.addEventListener('minka:auth-ok', loadBirthdays);

  // One person's absences (leave, sick, ...) for the worker window: the sheets' own, and the yearly leave plan for
  // the months the radiographer sheet does not have yet (as the absences view does). Oldest first.
  function personAbsences(name){
    var n = normName(name);
    return loadAbsences().then(function(d){
      if (!d) return [];
      var sheet = {}; (d.techMonths || []).forEach(function(m){ sheet[m.year * 12 + m.month - 1] = 1; });
      var mk = function(s){ var p = String(s).split('.'); return (+p[2]) * 12 + (+p[1]) - 1; };
      var own = (d.absences || []).filter(function(a){ return normName(a.name) === n && a.group !== 'assignment'; });
      var plan = (d.leavePlan || []).filter(function(a){ return normName(a.name) === n && !sheet[mk(a.from)]; });
      return own.map(function(a){ return { a: a, plan: false }; }).concat(plan.map(function(a){ return { a: a, plan: true }; }))
        .map(function(x){ return { from: x.a.from, to: x.a.to, group: AB_NAME[x.a.group] ? x.a.group : 'other', label: AB_NAME[x.a.group] || 'Cits', plan: x.plan }; })
        .sort(function(x, y){ return dnum(x.from) - dnum(y.from); });
    });
  }
  window.MinkaMonthCal = { open: open, close: close, isOpen: isOpen, personAbsences: personAbsences };
})();
