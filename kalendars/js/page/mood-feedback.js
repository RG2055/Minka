(function () {
  var list = document.getElementById('grafiks-list');
  if (!list) return;
  // Noskaņa X (kalendars/index.html <head>): the redesigned card on the RG
  // desktop. Its styles are css/page/mk-mood-x.css, its curve mood-trend.js.
  var MX = document.documentElement.classList.contains('mk-mx');
  // Noskaņa B (kalendars/index.html): the same card simpler and lighter, see mbEnhance, mbColumns, mk-mood-b.css.
  var MB = MX && document.documentElement.classList.contains('mk-mb');
  var M3 = MB && document.documentElement.classList.contains('mk-m3');   // B as Material 3 Expressive (css/page/mk-mood-m3.css)
  // /rad keeps its own mood and comments in the browser too (same origin).
  var mkKey = (window.__mkKey || function (k) { return k; });
  var PULSE_KEY = mkKey('minkaShiftPulseV2');
  var PENDING_PULSE_KEY = mkKey('minkaShiftPulsePendingV2');
  var TEXT_KEY = mkKey('minkaRgFeedbackV2');
  var ENTRY_COUNT_KEY = mkKey('minkaRgFeedbackCountsV2');
  var OWN_MOOD_KEY = mkKey('minkaRgOwnMoodV1');
  var lastWriteButton = null;
  var ratingFlushTimers = {};
  var ratingSyncs = {};
  var ratingsLoadedAt = {};
  // When this device last had the comment/idea feed open, and how fresh the
  // newest entry on the server is. The API already reports lastActivity per
  // day, so "is there anything new" needs no new endpoint — only a local mark.
  var SEEN_KEY = mkKey('minkaRgFeedbackSeenV1');
  var SEEN_COUNT_KEY = mkKey('minkaRgFeedbackSeenCountsV1');
  var newestEntryAt = { comment: 0, suggestion: 0 };
  var globalEntryCounts = { comment: null, suggestion: null };
  var globalEntryCountsLoadedAt = {};
  var globalEntryCountLoads = {};
  var reactions = [
    { key: 'excellent', emoji: '😍', label: 'Lieliski' },
    { key: 'good', emoji: '🙂', label: 'Labi' },
    { key: 'ok', emoji: '😐', label: 'Normāli' },
    { key: 'bad', emoji: '😞', label: 'Slikti' },
    { key: 'terrible', emoji: '😠', label: 'Ļoti slikti' }
  ];
  // Purely visual mapping for the mood blob. Keys are the existing reaction
  // keys — no parallel mood system, no extra storage, no extra requests.
  // Every shape/face path keeps the same command structure so the browser can
  // interpolate `d` between moods instead of snapping.
  var moodVisuals = {
    excellent: {
      path: 'M50 14C69.88 14 86 30.12 86 50C86 69.88 69.88 86 50 86C30.12 86 14 69.88 14 50C14 30.12 30.12 14 50 14Z',
      emoji: '😍', color1: '#a7f3d0', color2: '#34d399', glow: 'rgba(74,222,128,.34)', label: 'Lieliski',
      brows: false, lids: true, openMouth: true,
      face: {
        browL: 'M30 34C33.5 33 38 33 42.5 33', browR: 'M70 34C66.5 33 62 33 57.5 33',
        lidL: 'M27.5 48C31 41 42 41 45.5 48', lidR: 'M54.5 48C58 41 69 41 72.5 48',
        eyeWhiteL: 'M36.5 35.8C41.03 35.8 44.7 39.83 44.7 44.8C44.7 49.77 41.03 53.8 36.5 53.8C31.97 53.8 28.3 49.77 28.3 44.8C28.3 39.83 31.97 35.8 36.5 35.8Z',
        eyeWhiteR: 'M63.5 35.8C68.03 35.8 71.7 39.83 71.7 44.8C71.7 49.77 68.03 53.8 63.5 53.8C58.97 53.8 55.3 49.77 55.3 44.8C55.3 39.83 58.97 35.8 63.5 35.8Z',
        pupilL: 'M36.8 41.1C39.17 41.1 41.1 43.03 41.1 45.4C41.1 47.77 39.17 49.7 36.8 49.7C34.43 49.7 32.5 47.77 32.5 45.4C32.5 43.03 34.43 41.1 36.8 41.1Z',
        pupilR: 'M63.2 41.1C65.57 41.1 67.5 43.03 67.5 45.4C67.5 47.77 65.57 49.7 63.2 49.7C60.83 49.7 58.9 47.77 58.9 45.4C58.9 43.03 60.83 41.1 63.2 41.1Z',
        glintL: 'M34.7 41.4C35.58 41.4 36.3 42.12 36.3 43C36.3 43.88 35.58 44.6 34.7 44.6C33.82 44.6 33.1 43.88 33.1 43C33.1 42.12 33.82 41.4 34.7 41.4Z',
        glintR: 'M61.1 41.4C61.98 41.4 62.7 42.12 62.7 43C62.7 43.88 61.98 44.6 61.1 44.6C60.22 44.6 59.5 43.88 59.5 43C59.5 42.12 60.22 41.4 61.1 41.4Z',
        mouth: 'M39 61C43.5 67 56.5 67 61 61',
        mouthOpen: 'M33 57C33 57 67 57 67 57C67 68.5 59.4 76 50 76C40.6 76 33 68.5 33 57Z',
        teeth: 'M36.5 58.2C36.5 58.2 63.5 58.2 63.5 58.2C63.5 64.6 57.4 68.4 50 68.4C42.6 68.4 36.5 64.6 36.5 58.2Z'
      }
    },
    good: {
      path: 'M50 14C69.88 14 86 30.12 86 50C86 69.88 69.88 86 50 86C30.12 86 14 69.88 14 50C14 30.12 30.12 14 50 14Z',
      emoji: '🙂', color1: '#99f6e4', color2: '#2dd4bf', glow: 'rgba(45,212,191,.32)', label: 'Labi',
      brows: false, lids: false, openMouth: false,
      face: {
        browL: 'M30 34C33.5 33 38 33 42.5 33', browR: 'M70 34C66.5 33 62 33 57.5 33',
        lidL: 'M27.5 48C31 41 42 41 45.5 48', lidR: 'M54.5 48C58 41 69 41 72.5 48',
        eyeWhiteL: 'M36.5 35.8C41.03 35.8 44.7 39.83 44.7 44.8C44.7 49.77 41.03 53.8 36.5 53.8C31.97 53.8 28.3 49.77 28.3 44.8C28.3 39.83 31.97 35.8 36.5 35.8Z',
        eyeWhiteR: 'M63.5 35.8C68.03 35.8 71.7 39.83 71.7 44.8C71.7 49.77 68.03 53.8 63.5 53.8C58.97 53.8 55.3 49.77 55.3 44.8C55.3 39.83 58.97 35.8 63.5 35.8Z',
        pupilL: 'M36.8 41.1C39.17 41.1 41.1 43.03 41.1 45.4C41.1 47.77 39.17 49.7 36.8 49.7C34.43 49.7 32.5 47.77 32.5 45.4C32.5 43.03 34.43 41.1 36.8 41.1Z',
        pupilR: 'M63.2 41.1C65.57 41.1 67.5 43.03 67.5 45.4C67.5 47.77 65.57 49.7 63.2 49.7C60.83 49.7 58.9 47.77 58.9 45.4C58.9 43.03 60.83 41.1 63.2 41.1Z',
        glintL: 'M34.7 41.4C35.58 41.4 36.3 42.12 36.3 43C36.3 43.88 35.58 44.6 34.7 44.6C33.82 44.6 33.1 43.88 33.1 43C33.1 42.12 33.82 41.4 34.7 41.4Z',
        glintR: 'M61.1 41.4C61.98 41.4 62.7 42.12 62.7 43C62.7 43.88 61.98 44.6 61.1 44.6C60.22 44.6 59.5 43.88 59.5 43C59.5 42.12 60.22 41.4 61.1 41.4Z',
        mouth: 'M39 61C43.5 67 56.5 67 61 61',
        mouthOpen: 'M33 57C33 57 67 57 67 57C67 68.5 59.4 76 50 76C40.6 76 33 68.5 33 57Z',
        teeth: 'M36.5 58.2C36.5 58.2 63.5 58.2 63.5 58.2C63.5 64.6 57.4 68.4 50 68.4C42.6 68.4 36.5 64.6 36.5 58.2Z'
      }
    },
    ok: {
      path: 'M50 14C69.88 14 86 30.12 86 50C86 69.88 69.88 86 50 86C30.12 86 14 69.88 14 50C14 30.12 30.12 14 50 14Z',
      emoji: '😐', color1: '#e2e8f0', color2: '#94a3b8', glow: 'rgba(148,163,184,.26)', label: 'Normāli',
      brows: false, lids: false, openMouth: false,
      face: {
        browL: 'M30 34C33.5 33 38 33 42.5 33', browR: 'M70 34C66.5 33 62 33 57.5 33',
        lidL: 'M27.5 48C31 41 42 41 45.5 48', lidR: 'M54.5 48C58 41 69 41 72.5 48',
        eyeWhiteL: 'M36.5 38C40.92 38 44.5 41.22 44.5 45.2C44.5 49.18 40.92 52.4 36.5 52.4C32.08 52.4 28.5 49.18 28.5 45.2C28.5 41.22 32.08 38 36.5 38Z',
        eyeWhiteR: 'M63.5 38C67.92 38 71.5 41.22 71.5 45.2C71.5 49.18 67.92 52.4 63.5 52.4C59.08 52.4 55.5 49.18 55.5 45.2C55.5 41.22 59.08 38 63.5 38Z',
        pupilL: 'M36.5 41.2C38.71 41.2 40.5 42.99 40.5 45.2C40.5 47.41 38.71 49.2 36.5 49.2C34.29 49.2 32.5 47.41 32.5 45.2C32.5 42.99 34.29 41.2 36.5 41.2Z',
        pupilR: 'M63.5 41.2C65.71 41.2 67.5 42.99 67.5 45.2C67.5 47.41 65.71 49.2 63.5 49.2C61.29 49.2 59.5 47.41 59.5 45.2C59.5 42.99 61.29 41.2 63.5 41.2Z',
        glintL: 'M34.5 41.9C35.33 41.9 36 42.57 36 43.4C36 44.23 35.33 44.9 34.5 44.9C33.67 44.9 33 44.23 33 43.4C33 42.57 33.67 41.9 34.5 41.9Z',
        glintR: 'M61.5 41.9C62.33 41.9 63 42.57 63 43.4C63 44.23 62.33 44.9 61.5 44.9C60.67 44.9 60 44.23 60 43.4C60 42.57 60.67 41.9 61.5 41.9Z',
        mouth: 'M41 63C44 63 56 63 59 63',
        mouthOpen: 'M33 57C33 57 67 57 67 57C67 68.5 59.4 76 50 76C40.6 76 33 68.5 33 57Z',
        teeth: 'M36.5 58.2C36.5 58.2 63.5 58.2 63.5 58.2C63.5 64.6 57.4 68.4 50 68.4C42.6 68.4 36.5 64.6 36.5 58.2Z'
      }
    },
    bad: {
      path: 'M50 14C69.88 14 86 30.12 86 50C86 69.88 69.88 86 50 86C30.12 86 14 69.88 14 50C14 30.12 30.12 14 50 14Z',
      emoji: '😞', color1: '#fed7aa', color2: '#f97316', glow: 'rgba(249,115,22,.30)', label: 'Slikti',
      brows: false, lids: true, openMouth: false,
      face: {
        browL: 'M29.5 36.5C33 35 38 32.8 42.5 31.5', browR: 'M70.5 36.5C67 35 62 32.8 57.5 31.5',
        lidL: 'M28 44C31.5 45.2 42 46.8 45.5 47.6', lidR: 'M72 44C68.5 45.2 58 46.8 54.5 47.6',
        eyeWhiteL: 'M36.5 38.6C40.81 38.6 44.3 42 44.3 46.2C44.3 50.4 40.81 53.8 36.5 53.8C32.19 53.8 28.7 50.4 28.7 46.2C28.7 42 32.19 38.6 36.5 38.6Z',
        eyeWhiteR: 'M63.5 38.6C67.81 38.6 71.3 42 71.3 46.2C71.3 50.4 67.81 53.8 63.5 53.8C59.19 53.8 55.7 50.4 55.7 46.2C55.7 42 59.19 38.6 63.5 38.6Z',
        pupilL: 'M36.5 43.5C38.76 43.5 40.6 45.34 40.6 47.6C40.6 49.86 38.76 51.7 36.5 51.7C34.24 51.7 32.4 49.86 32.4 47.6C32.4 45.34 34.24 43.5 36.5 43.5Z',
        pupilR: 'M63.5 43.5C65.76 43.5 67.6 45.34 67.6 47.6C67.6 49.86 65.76 51.7 63.5 51.7C61.24 51.7 59.4 49.86 59.4 47.6C59.4 45.34 61.24 43.5 63.5 43.5Z',
        glintL: 'M34.5 45.2C35.27 45.2 35.9 45.83 35.9 46.6C35.9 47.37 35.27 48 34.5 48C33.73 48 33.1 47.37 33.1 46.6C33.1 45.83 33.73 45.2 34.5 45.2Z',
        glintR: 'M61.5 45.2C62.27 45.2 62.9 45.83 62.9 46.6C62.9 47.37 62.27 48 61.5 48C60.73 48 60.1 47.37 60.1 46.6C60.1 45.83 60.73 45.2 61.5 45.2Z',
        mouth: 'M40 67.5C44 60.5 56 60.5 60 67.5',
        mouthOpen: 'M33 57C33 57 67 57 67 57C67 68.5 59.4 76 50 76C40.6 76 33 68.5 33 57Z',
        teeth: 'M36.5 58.2C36.5 58.2 63.5 58.2 63.5 58.2C63.5 64.6 57.4 68.4 50 68.4C42.6 68.4 36.5 64.6 36.5 58.2Z'
      }
    },
    terrible: {
      path: 'M50 14C69.88 14 86 30.12 86 50C86 69.88 69.88 86 50 86C30.12 86 14 69.88 14 50C14 30.12 30.12 14 50 14Z',
      emoji: '😠', color1: '#fecdd3', color2: '#ef4444', glow: 'rgba(244,63,94,.32)', label: 'Ļoti slikti',
      brows: true, lids: false, openMouth: false,
      face: {
        browL: 'M29.5 31.5C33 33 38 35.4 42.5 37', browR: 'M70.5 31.5C67 33 62 35.4 57.5 37',
        lidL: 'M27.5 48C31 41 42 41 45.5 48', lidR: 'M54.5 48C58 41 69 41 72.5 48',
        eyeWhiteL: 'M36.5 39.2C41.03 39.2 44.7 42.15 44.7 45.8C44.7 49.45 41.03 52.4 36.5 52.4C31.97 52.4 28.3 49.45 28.3 45.8C28.3 42.15 31.97 39.2 36.5 39.2Z',
        eyeWhiteR: 'M63.5 39.2C68.03 39.2 71.7 42.15 71.7 45.8C71.7 49.45 68.03 52.4 63.5 52.4C58.97 52.4 55.3 49.45 55.3 45.8C55.3 42.15 58.97 39.2 63.5 39.2Z',
        pupilL: 'M36.5 42C38.76 42 40.6 43.84 40.6 46.1C40.6 48.36 38.76 50.2 36.5 50.2C34.24 50.2 32.4 48.36 32.4 46.1C32.4 43.84 34.24 42 36.5 42Z',
        pupilR: 'M63.5 42C65.76 42 67.6 43.84 67.6 46.1C67.6 48.36 65.76 50.2 63.5 50.2C61.24 50.2 59.4 48.36 59.4 46.1C59.4 43.84 61.24 42 63.5 42Z',
        glintL: 'M34.5 43.4C35.22 43.4 35.8 43.98 35.8 44.7C35.8 45.42 35.22 46 34.5 46C33.78 46 33.2 45.42 33.2 44.7C33.2 43.98 33.78 43.4 34.5 43.4Z',
        glintR: 'M61.5 43.4C62.22 43.4 62.8 43.98 62.8 44.7C62.8 45.42 62.22 46 61.5 46C60.78 46 60.2 45.42 60.2 44.7C60.2 43.98 60.78 43.4 61.5 43.4Z',
        mouth: 'M38.5 68.5C43 60 57 60 61.5 68.5',
        mouthOpen: 'M33 57C33 57 67 57 67 57C67 68.5 59.4 76 50 76C40.6 76 33 68.5 33 57Z',
        teeth: 'M36.5 58.2C36.5 58.2 63.5 58.2 63.5 58.2C63.5 64.6 57.4 68.4 50 68.4C42.6 68.4 36.5 64.6 36.5 58.2Z'
      }
    },
    _none: {
      path: 'M50 14C69.88 14 86 30.12 86 50C86 69.88 69.88 86 50 86C30.12 86 14 69.88 14 50C14 30.12 30.12 14 50 14Z',
      emoji: '🙂', color1: '#e6ecfb', color2: '#8393c2', glow: 'rgba(139,157,201,.26)', label: '',
      brows: false, lids: false, openMouth: false,
      face: {
        browL: 'M30 34C33.5 33 38 33 42.5 33', browR: 'M70 34C66.5 33 62 33 57.5 33',
        lidL: 'M27.5 48C31 41 42 41 45.5 48', lidR: 'M54.5 48C58 41 69 41 72.5 48',
        eyeWhiteL: 'M36.5 35.8C41.14 35.8 44.9 39.83 44.9 44.8C44.9 49.77 41.14 53.8 36.5 53.8C31.86 53.8 28.1 49.77 28.1 44.8C28.1 39.83 31.86 35.8 36.5 35.8Z',
        eyeWhiteR: 'M63.5 35.8C68.14 35.8 71.9 39.83 71.9 44.8C71.9 49.77 68.14 53.8 63.5 53.8C58.86 53.8 55.1 49.77 55.1 44.8C55.1 39.83 58.86 35.8 63.5 35.8Z',
        pupilL: 'M36.5 40.9C38.93 40.9 40.9 42.87 40.9 45.3C40.9 47.73 38.93 49.7 36.5 49.7C34.07 49.7 32.1 47.73 32.1 45.3C32.1 42.87 34.07 40.9 36.5 40.9Z',
        pupilR: 'M63.5 40.9C65.93 40.9 67.9 42.87 67.9 45.3C67.9 47.73 65.93 49.7 63.5 49.7C61.07 49.7 59.1 47.73 59.1 45.3C59.1 42.87 61.07 40.9 63.5 40.9Z',
        glintL: 'M34.4 41.3C35.28 41.3 36 42.02 36 42.9C36 43.78 35.28 44.5 34.4 44.5C33.52 44.5 32.8 43.78 32.8 42.9C32.8 42.02 33.52 41.3 34.4 41.3Z',
        glintR: 'M61.4 41.3C62.28 41.3 63 42.02 63 42.9C63 43.78 62.28 44.5 61.4 44.5C60.52 44.5 59.8 43.78 59.8 42.9C59.8 42.02 60.52 41.3 61.4 41.3Z',
        mouth: 'M41 62C44.5 66 55.5 66 59 62',
        mouthOpen: 'M33 57C33 57 67 57 67 57C67 68.5 59.4 76 50 76C40.6 76 33 68.5 33 57Z',
        teeth: 'M36.5 58.2C36.5 58.2 63.5 58.2 63.5 58.2C63.5 64.6 57.4 68.4 50 68.4C42.6 68.4 36.5 64.6 36.5 58.2Z'
      }
    }
  };
  var moodFaceParts = ['browL', 'browR', 'lidL', 'lidR', 'eyeWhiteL', 'eyeWhiteR', 'pupilL', 'pupilR', 'glintL', 'glintR', 'mouth', 'mouthOpen', 'teeth'];
  var moodFillParts = ['eyeWhiteL', 'eyeWhiteR', 'pupilL', 'pupilR', 'glintL', 'glintR', 'mouthOpen', 'teeth'];
  var moodBlobKey = null;   // last committed mood, so a preview can be undone
  var moodRenderedKey = null;
  var moodBoredTimer = 0;
  var moodBoredSince = 0;
  var moodBoredDay = '';
  var moodLiquidTimer = 0;
  // How long the card waits before it admits nobody has rated this shift. The
  // old 18 s meant the face went to sleep during a glance at the page, which
  // read as "the app is asleep" rather than "no ratings yet".
  var MOOD_BORED_DELAY = 90000;

  function shiftDayKey() {
    var selected = String(window.__activeDateStr || '').trim();
    var selectedMatch = selected.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (selectedMatch) return selectedMatch[3] + '-' + selectedMatch[2] + '-' + selectedMatch[1];
    var d = new Date();
    if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function liveShiftDayKey() {
    var today = String(window.__g_todayStr || '').trim();
    var match = today.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (match) return match[3] + '-' + match[2] + '-' + match[1];
    var d = new Date();
    if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function displayDay(day) {
    var parts = String(day || '').split('-');
    return parts.length === 3 ? parts[2] + '.' + parts[1] + '.' + parts[0] + '.' : String(day || '');
  }
  function compactDay(day) {
    var parts = String(day || '').split('-');
    return parts.length === 3 ? parts[2] + '.' + parts[1] + '.' + parts[0].slice(-2) : String(day || '');
  }
  function displayEntryTime(item) {
    var date = new Date(Number(item.createdAt) || item.createdAt || Date.now());
    var time = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
    return displayDay(item.date || item.shiftDay) + ' · ' + time;
  }
  function feedbackUrl(path) {
    var base = String(window.MINKA_FEEDBACK_API_BASE || '').replace(/\/$/, '');
    return base ? base + path : '';
  }
  function newClientId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'rg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
  }
  function newEditToken() {
    if (!window.crypto || typeof window.crypto.getRandomValues !== 'function' || typeof window.btoa !== 'function') return '';
    var bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    var binary = '';
    bytes.forEach(function (byte) { binary += String.fromCharCode(byte); });
    return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || '') || fallback; }
    catch (_e) { return fallback; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (_e) {}
  }
  function readSeenAt(kind) {
    var all = readJson(SEEN_KEY, {});
    return Math.max(0, Number(all && all[kind]) || 0);
  }
  function markSeen(kind, at) {
    var all = readJson(SEEN_KEY, {});
    if (!all || typeof all !== 'object') all = {};
    all[kind] = Math.max(Number(all[kind]) || 0, Number(at) || Date.now());
    writeJson(SEEN_KEY, all);
    // Remember how many entries each day held at this moment; the difference
    // against the live count is exactly what arrived afterwards.
    var seenCounts = readJson(SEEN_COUNT_KEY, {});
    if (!seenCounts || typeof seenCounts !== 'object') seenCounts = {};
    var current = readJson(ENTRY_COUNT_KEY, {});
    Object.keys(current || {}).forEach(function (day) {
      var dayCounts = seenCounts[day] || { comment: 0, suggestion: 0 };
      dayCounts[kind] = Math.max(0, Number(current[day] && current[day][kind]) || 0);
      seenCounts[day] = dayCounts;
    });
    writeJson(SEEN_COUNT_KEY, seenCounts);
    paintEntryCounts();
  }
  // How many entries landed on the live shift day since this device last read
  // the feed. Only today is counted — an older day filling up is history, not
  // news, and the card should not shout about it.
  function newTodayCount(kind) {
    var day = liveShiftDayKey();
    var current = readJson(ENTRY_COUNT_KEY, {});
    var seenCounts = readJson(SEEN_COUNT_KEY, {});
    var now = Math.max(0, Number(current && current[day] && current[day][kind]) || 0);
    var before = Math.max(0, Number(seenCounts && seenCounts[day] && seenCounts[day][kind]) || 0);
    // Entries this device wrote itself are not news to it.
    return Math.max(0, now - before);
  }
  function hasUnseen(kind) {
    return newestEntryAt[kind] > 0 && newestEntryAt[kind] > readSeenAt(kind);
  }
  function saveServerEntryCounts(day, counts) {
    var all = readJson(ENTRY_COUNT_KEY, {});
    var current = all[day] || { comment: 0, suggestion: 0 };
    ['comment', 'suggestion'].forEach(function (kind) {
      if (counts && counts[kind] != null) current[kind] = Math.max(0, Number(counts[kind]) || 0);
    });
    all[day] = current;
    writeJson(ENTRY_COUNT_KEY, all);
  }
  function paintEntryCounts() {
    var allServer = readJson(ENTRY_COUNT_KEY, {});
    var local = { comment: 0, suggestion: 0 };
    var localItems = readJson(TEXT_KEY, []);
    if (Array.isArray(localItems)) {
      localItems.forEach(function (item) {
        if (item && item.pending && (item.type === 'comment' || item.type === 'suggestion')) local[item.type] += 1;
      });
    }
    list.querySelectorAll('[data-rg-action-count]').forEach(function (badge) {
      var kind = badge.dataset.rgActionCount;
      var cachedTotal = Object.keys(allServer).reduce(function (sum, day) {
        return sum + Math.max(0, Number(allServer[day] && allServer[day][kind]) || 0);
      }, 0);
      var serverTotal = globalEntryCounts[kind] == null
        ? cachedTotal
        : Math.max(0, Number(globalEntryCounts[kind]) || 0);
      var count = serverTotal + Math.max(0, Number(local[kind]) || 0);
      var fresh = newTodayCount(kind);
      badge.textContent = count ? String(count) : '';
      badge.classList.remove('is-new');
      badge.setAttribute('aria-label', count ? count + ' ieraksti visās dienās' : 'Nav ierakstu');
      var button = badge.closest('.rg-pulse-write');
      if (!button) return;
      button.classList.toggle('has-new', fresh > 0);
      // "+2" beside the total: today's arrivals only, in its own colour. An
      // older day filling up is history and gets no badge.
      var holder = button.querySelector('.rg-feedback-badges');
      if (!holder) {
        holder = document.createElement('span');
        holder.className = 'rg-feedback-badges';
        badge.parentNode.insertBefore(holder, badge);
        holder.appendChild(badge);
      }
      var freshBadge = holder.querySelector('[data-rg-new-count]');
      if (!freshBadge) {
        freshBadge = document.createElement('small');
        freshBadge.className = 'rg-feedback-new-count';
        freshBadge.dataset.rgNewCount = kind;
        holder.insertBefore(freshBadge, badge);
      }
      freshBadge.textContent = fresh > 0 ? (MX ? String(fresh) : '+' + fresh) : '';   // Noskaņa X: a plain number, as on 🎨
      freshBadge.setAttribute('aria-label', fresh > 0 ? fresh + ' jauni šodien' : '');
      // Noskaņa X: the total is written in the white speech icon itself, so
      // the one badge on the glass is today's new ones (M3: one badge an icon)
      var icon = MX && button.querySelector('.rg-comment-icon');
      if (icon) icon.dataset.total = count ? String(count) : '';

    });
  }
  function loadGlobalEntryCount(kind, force) {
    var now = Date.now();
    if (!force && globalEntryCountsLoadedAt[kind] && now - globalEntryCountsLoadedAt[kind] < 15000) {
      return globalEntryCountLoads[kind] || Promise.resolve();
    }
    if (globalEntryCountLoads[kind]) return globalEntryCountLoads[kind];
    globalEntryCountsLoadedAt[kind] = now;
    globalEntryCountLoads[kind] = fetchFeedback('/api/feedback/days?kind=' + encodeURIComponent(kind) + '&limit=180')
      .then(function (data) {
        var days = Array.isArray(data.days) ? data.days : [];
        newestEntryAt[kind] = days.reduce(function (newest, item) {
          return Math.max(newest, Math.max(0, Number(item && item.lastActivity) || 0));
        }, 0);
        globalEntryCounts[kind] = data.total != null
          ? Math.max(0, Number(data.total) || 0)
          : days.reduce(function (sum, item) { return sum + Math.max(0, Number(item && item.count) || 0); }, 0);
        var storedCounts = readJson(ENTRY_COUNT_KEY, {});
        days.forEach(function (item) {
          if (!item || !item.date) return;
          var dayCounts = storedCounts[item.date] || { comment: 0, suggestion: 0 };
          dayCounts[kind] = Math.max(0, Number(item.count) || 0);
          storedCounts[item.date] = dayCounts;
        });
        writeJson(ENTRY_COUNT_KEY, storedCounts);
        paintEntryCounts();
      }).catch(function () {}).finally(function () {
        delete globalEntryCountLoads[kind];
      });
    return globalEntryCountLoads[kind];
  }
  function pulseCounts() {
    var all = readJson(PULSE_KEY, {});
    return all[shiftDayKey()] || {};
  }
  function pendingPulseCounts(day) {
    var all = readJson(PENDING_PULSE_KEY, {});
    return all[day] || {};
  }
  async function fetchFeedback(path, options) {
    var url = feedbackUrl(path);
    if (!url) throw new Error('Feedback API nav konfigurēts');
    var response = await fetch(url, Object.assign({ cache: 'no-store' }, options || {}));
    if (!response.ok) throw new Error('Feedback API ' + response.status);
    var data = await response.json();
    if (!data || data.ok !== true) throw new Error('Nederīga Feedback API atbilde');
    return data;
  }
  /* ── Buy me a coffee ────────────────────────────────────────────────────
     Just the QR code on the card — nothing to open or close. People scan it
     with their phone; on a computer the code itself is the link. The code is
     drawn in Buy Me a Coffee's own QR style and encodes BMC_URL exactly. */
  var BMC_URL = 'https://buymeacoffee.com/rgapp';
  var BMC_BUTTON_URL = 'https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=rgapp&button_colour=FFDD00&font_colour=000000&font_family=Cookie&outline_colour=000000&coffee_colour=ffffff';
  // The official button draws the supporter count in white on yellow, which is
  // hard to read. Fetch its SVG once and draw only that number black; the
  // card's image waits for that one response (no second request for the same
  // picture) and falls back to the original button if it fails. The hour key
  // gets past BMC's year-long cache, which kept showing an old count.
  // Galvene X on a computer hides this card and shows the count in the
  // header instead: nothing is loaded for a card nobody can see.
  var bmcButtonSrc = '';
  var bmcButtonJob = null;
  function bmcCardHidden() {
    var root = document.documentElement;
    return root.classList.contains('mk-hx') && !root.classList.contains('mk-mobile-shell');
  }
  function darkenBmcCount() {
    if (bmcButtonJob) return;
    if (typeof fetch !== 'function' || !window.URL || typeof URL.createObjectURL !== 'function') { bmcButtonSrc = BMC_BUTTON_URL; return; }
    bmcButtonJob = fetch(BMC_BUTTON_URL + '&mk=' + Math.floor(Date.now() / 36e5)).then(function (r) { return r.ok ? r.text() : ''; }).then(function (svg) {
      var dark = svg.replace(/(<text[^>]*text-anchor="middle"[^>]*fill=")white(")/, '$1#000000$2');
      if (svg) bmcButtonSrc = URL.createObjectURL(new Blob([dark], { type: 'image/svg+xml' }));
    }).catch(function () {}).then(function () {
      if (!bmcButtonSrc) bmcButtonSrc = BMC_BUTTON_URL;
      document.querySelectorAll('img.rg-bmc-button').forEach(function (img) { img.src = bmcButtonSrc; });
    });
  }
  function bmcQrMarkup() {
    if (!bmcCardHidden()) darkenBmcCount();
    return '<a class="rg-bmc-qrblock" href="' + BMC_URL + '" target="_blank" rel="noopener" data-rg-bmc-qr="1"'
      + ' aria-label="Buy me a coffee: atbalsts RG attīstībai (buymeacoffee.com/rgapp)">'
      + '<img class="rg-bmc-qrimg" src="assets/coffee/bmc-qr.svg?v=official1" width="72" height="72" alt="">'
      + '<span class="rg-bmc-copy"><strong><img class="rg-bmc-button"' + (bmcButtonSrc ? ' src="' + bmcButtonSrc.replace(/&/g, '&amp;') + '"' : '') + ' width="235" height="50" alt="Buy me a coffee" decoding="async"></strong>'
      + '<em>Atbalsts RG attīstībai <span class="rg-bmc-heart">💚</span></em>'
      + '<small>Ja RG tev noder, vari uzsaukt man kafiju. Tā ir iespēja pateikt paldies par ieguldīto laiku un atbalstīt turpmākos uzlabojumus. RG lietošana ir bez maksas, un atbalsts ir pilnībā brīvprātīgs. Paldies! ☕</small></span></a>';
  }
  /* ── Noskaņa M3: the rating dial (the user, 2026-12-06): one pill instead of five faces. A blob with the face
     and its word slides along a track: left redder, right greener, five detents, a dry tick on each. Where it
     stops is the vote (a turn again inside the undo window changes it instead of adding one). */
  var DIAL = ['terrible', 'bad', 'ok', 'good', 'excellent'];
  function dialMarkup() {
    var arc = '<svg class="rg-pulse-dial-arc" viewBox="0 0 16 24" aria-hidden="true"><path d="M6 5Q2 12 6 19M10 7Q7 12 10 17M14 9Q12.5 12 14 15"/></svg>';
    var step = function (n, d) { return '<i class="rg-pulse-dial-step" data-dial-step="' + n + '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + d + '"/></svg></i>'; };
    return '<span class="rg-pulse-dial" role="slider" tabindex="0" aria-label="Novērtē maiņu" aria-valuemin="1" aria-valuemax="5" aria-valuetext="Novērtē" data-mood="">'
      + step(-1, 'M14.5 6 8.5 12l6 6') + '<span class="rg-pulse-dial-track">' + arc + arc
      + '<span class="rg-pulse-dial-run"><span class="rg-pulse-dial-thumb"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="9.6" r="1.7"/><circle cx="15.5" cy="9.6" r="1.7"/>'
      + '<path class="rg-pulse-dial-brow"/><path class="rg-pulse-dial-mouth"/></svg><b>Novērtē</b></span></span></span>' + step(1, 'M9.5 6l6 6-6 6') + '</span>';
  }
  function dialShow(el, i, p) {
    var r = reactions.find(function (x) { return x.key === DIAL[i]; }), word = r ? r.label : 'Novērtē', b = el.querySelector('b');
    el.dataset.mood = r ? r.key : '';
    el.style.setProperty('--rg-dial-p', p == null ? (r ? i / 4 : .5) : p);
    el.setAttribute('aria-valuetext', word);
    if (r) el.setAttribute('aria-valuenow', i + 1); else el.removeAttribute('aria-valuenow');
    if (b.textContent !== word) b.textContent = word;
    el.querySelector('.rg-pulse-dial-thumb').dataset.emoji = r ? r.emoji : '';
  }
  function reactionButtons() {
    if (M3) return dialMarkup() + ownMoodButton();
    return reactions.map(function (item) {
      return '<button class="rg-pulse-tap" type="button" data-rg-pulse="' + item.key + '" data-emoji="' + item.emoji + '" aria-label="' + item.label + '" aria-pressed="false">'
        + '<span aria-hidden="true">' + item.emoji + '</span><small class="rg-pulse-count" data-rg-count="' + item.key + '"></small><small class="rg-pulse-name" aria-hidden="true">' + item.label + '</small></button>';
    }).join('') + ownMoodButton();
  }
  function ownMoodButton() {
    return '<button class="rg-pulse-tap rg-pulse-own" type="button" data-rg-own-mood="1" aria-label="Savs emoji un pāris vārdi par maiņu" title="Savs emoji un pāris vārdi par maiņu">'
        + '<span aria-hidden="true"><svg class="rg-pulse-own-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">'
        + '<circle cx="12" cy="12" r="8.6"/><circle cx="9.1" cy="10.2" r=".9" fill="currentColor" stroke="none"/>'
        + '<circle cx="14.9" cy="10.2" r=".9" fill="currentColor" stroke="none"/><path d="M8.6 14.1c1.7 2 5.1 2 6.8 0"/></svg></span>'
        + '<small class="rg-pulse-name" aria-hidden="true">Savs vērtējums</small></button>';
  }
  // Fixed-size skeleton for the team curve (mood-trend.js fills it), so the
  // card has its final height from the first frame and nothing shifts later.
  function moodTrendMarkup() {
    var faces = '<span class="rg-trend-axis" aria-hidden="true"><i>😍</i><i>😠</i></span>';
    return '<button class="rg-trend" type="button" data-rg-trend title="Katrs vērtējums anonīmi nonāk komandas statistikā" aria-label="Novērtē maiņu. Komandas sajūta 14 dienās, atvērt statistiku">'
      + '<span class="rg-trend-head"><span class="rg-trend-title">Novērtē maiņu</span>'
      + '<span class="rg-trend-meta">14 dienas<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5 15 12l-5.5 5.5"/></svg></span></span>'
      + '<span class="rg-trend-plot">' + faces + '<svg class="rg-trend-svg" viewBox="0 0 280 44" aria-hidden="true" focusable="false"></svg></span>'
      + '</button>';
  }
  /* ── Mēnesis vienā klusā rindā: kafija, radio, bolus ─────────────────
     Skaitļi no tā, kas jau ir šajā ierīcē (kafijas dienas, bolusa vēsture,
     radio ieraksti + viens /api/radio pieprasījums mēnesī ik pēc 30 min).
     Katrs skaitlis atver statistiku uz savas cilnes. */
  function moodMonthMarkup() {
    return '<div class="rg-month" data-rg-month aria-label="Šis mēnesis">'
      + (window.MINKA_APP === 'rad' ? ['coffee', 'radio'] : ['coffee', 'radio', 'bolus']).map(function (k) {
        return '<button type="button" class="rg-month-item rg-month-item--' + k + '" data-rg-month-tab="' + k + '"><b><i class="rg-month-ico" aria-hidden="true"></i><em>—</em></b><span></span><small></small></button>';
      }).join('') + '</div>';
  }
  var monthRadio = { key: '', at: 0, days: [], busy: false, localAt: null };
  function monthRadioFetch(range) {
    var base = String(window.MINKA_RADIO_API_BASE || window.MINKA_FEEDBACK_API_BASE || '').replace(/\/$/, '');
    // a station played on another computer shows here within 30 s, as the coffee (it waited up to 30 min before, the
    // user saw 7 here and 8 there)
    if (!base || monthRadio.busy || (monthRadio.key === range.from && Date.now() - monthRadio.at < 29000)) return;
    monthRadio.busy = true;
    // this computer's switches as they stood when asking: the answer includes them (each is sent as it happens)
    var localAtAsk = {}, own = radioLocalPlays();
    Object.keys(own).forEach(function (dk) { localAtAsk[dk] = own[dk].n; });
    fetch(base + '/api/radio?from=' + range.from + '&to=' + range.to, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.ok) { monthRadio.days = d.days || []; monthRadio.key = range.from; monthRadio.at = Date.now(); monthRadio.localAt = localAtAsk; paintMonth(true); } })
      .catch(function () { monthRadio.at = Date.now(); monthRadio.key = range.from; })
      .then(function () { monthRadio.busy = false; });
  }
  // Every day of this month comes from the coffee API in one request, replacing
  // what this device cached earlier (a day cached mid-shift used to stay short
  // forever). Today and the day open in the calendar stay with the calendar,
  // which polls and posts them live; they are only filled when missing.
  // An older worker without ?month= falls back to the per-day fill below.
  var monthCoffeeTried = {};
  function monthCoffeeFill(range, today) {
    var M = window.MinkaDaybookModel, C = window.MinkaCoffeeStore;
    var base = String(window.MINKA_COFFEE_API_BASE || 'https://coffee.rgapp.page').replace(/\/+$/, '');
    if (!M || !C) return;
    var ym = range.from.slice(5, 7) + '.' + range.from.slice(0, 4);
    fetch(base + '/api/coffee?month=' + ym, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) {
        if (!v || !v.ok || v.month !== ym || !v.days) return monthCoffeeFillDays(range, today, base);
        var all = readJson('minkaCoffeeCountsV1', {}), det = readJson('minkaCoffeeDetailsV1', {});
        var live = [today.slice(8) + '.' + today.slice(5, 7) + '.' + today.slice(0, 4), String(window.__activeDateStr || '')];
        for (var d = new Date(range.from + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= range.to; d.setUTCDate(d.getUTCDate() + 1)) {
          var iso = d.toISOString().slice(0, 10), key = iso.slice(8) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
          if (live.indexOf(key) >= 0 && Object.prototype.hasOwnProperty.call(all, key)) continue;
          var day = v.days[key] || { counts: {}, details: {} };
          all[key] = C.counts(day.counts);
          det[key] = C.details(day.details);
        }
        writeJson('minkaCoffeeCountsV1', all);
        writeJson('minkaCoffeeDetailsV1', det);
        try { window.dispatchEvent(new Event('minka:coffee-store-written')); } catch (_e) {}   // the curve's beans follow (it heard nothing and kept grey beans)
        paintMonth(true);
      })
      .catch(function () {});
  }
  // Another month on demand (the curve reaches back into last month): one request a page load.
  var monthCoffeeAsked = {};
  window.MkCoffeeMonthFill = function (ym) {
    var M = window.MinkaDaybookModel;
    if (!M || !M.monthRange || monthCoffeeAsked[ym]) return;
    monthCoffeeAsked[ym] = true;
    monthCoffeeFill(M.monthRange(ym), M.dutyDay());
  };
  function monthCoffeeFillDays(range, today, base) {
    var M = window.MinkaDaybookModel, C = window.MinkaCoffeeStore;
    var store = readJson('minkaCoffeeCountsV1', {});
    var todo = [];
    for (var d = new Date(range.from + 'T12:00:00Z'); d.toISOString().slice(0, 10) < today; d.setUTCDate(d.getUTCDate() + 1)) {
      var iso = d.toISOString().slice(0, 10), key = iso.slice(8) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4);
      if (!Object.prototype.hasOwnProperty.call(store, key) && !monthCoffeeTried[key]) todo.push(key);
    }
    if (!M || !todo.length) return;
    todo.forEach(function (k) { monthCoffeeTried[k] = true; });
    var i = 0;
    function next() {
      if (i >= todo.length || document.hidden) return Promise.resolve();
      var key = todo[i++];
      return fetch(base + '/api/coffee?date=' + key, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
        if (!v || !v.ok) return;
        var all = readJson('minkaCoffeeCountsV1', {}); all[key] = C.counts(v.counts); writeJson('minkaCoffeeCountsV1', all);
        var det = readJson('minkaCoffeeDetailsV1', {}); det[key] = C.details(v.details); writeJson('minkaCoffeeDetailsV1', det); try { window.dispatchEvent(new Event('minka:coffee-store-written')); } catch (_e) {}
      }).catch(function () {}).then(next);
    }
    Promise.all([next(), next()]).then(function () { paintMonth(true); });
  }
  function monthNumbers() {
    var M = window.MinkaDaybookModel;
    if (!M || !M.dutyDay) return null;
    var today = M.dutyDay(), range = M.monthRange(today.slice(0, 7));
    var inMonth = function (day) { return day && day >= range.from && day <= range.to && day <= today; };
    // Coffee counts every day of the month: a cup logged for tomorrow's shift
    // is still this month's cup.
    var coffee = readJson('minkaCoffeeCountsV1', {}), cups = 0, people = {};
    Object.keys(coffee).forEach(function (key) {
      var day = M.day(key);
      if (!day || day < range.from || day > range.to) return;
      Object.keys(coffee[key] || {}).forEach(function (name) {
        var n = Math.max(0, Number(coffee[key][name]) || 0);
        if (n) { cups += n; people[M.norm(name)] = true; }
      });
    });
    // Station → days it played this month; the line shows the favourite.
    var stations = {}, radioDay = {}, radioPlays = 0, radioToday = 0;
    // Every switch to a station counts (the user). Per day and station: the server's count (all computers) plus this
    // computer's switches since that count was fetched, so a switch here shows at once on every computer, also on one
    // whose own count is far below the server's (taking the larger of the two hid those until the next fetch).
    var local = radioLocalPlays(), fetched = monthRadio.key === range.from, plays = {}, names = {};
    if (fetched) monthRadio.days.forEach(function (e) {
      if (!e || !e.station) return;
      var dk = e.day + '|' + M.norm(e.station);
      plays[dk] = (plays[dk] || 0) + Math.max(1, Number(e.plays) || 1); names[dk] = e.station;
    });
    Object.keys(local).forEach(function (dk) {
      var more = fetched ? local[dk].n - ((monthRadio.localAt || {})[dk] || 0) : local[dk].n;
      if (more > 0) plays[dk] = (plays[dk] || 0) + more;
      if (!names[dk]) names[dk] = local[dk].name;
    });
    Object.keys(plays).forEach(function (dk) {
      var day = dk.slice(0, 10);
      if (!inMonth(day)) return;
      radioDay[day] = true;                                  // (M3: on how many days of the month the radio played at all)
      radioPlays += plays[dk]; if (day === today) radioToday += plays[dk];
      var k = dk.slice(11);
      (stations[k] || (stations[k] = { name: String(names[dk]).trim(), days: 0 })).days++;
    });
    var bolus = 0, ge = 0, geToday = 0, phToday = 0;
    try {
      M.bolus(readJson('minkaBolusHistoryV1', {})).forEach(function (e) {
        if (!inMonth(e.day)) return;
        bolus++;
        if (e.room === 'ge') ge++;
        if (e.day === today) { if (e.room === 'ge') geToday++; else phToday++; }
      });
    } catch (_e) {}
    var top = Object.keys(stations).map(function (k) { return stations[k]; }).sort(function (a, b) { return b.days - a.days; })[0] || null;
    return { range: range, today: today, cups: cups, drinkers: Object.keys(people).length, stations: Object.keys(stations).length, radioDays: Object.keys(radioDay).length, radioPlays: radioPlays, radioToday: radioToday, top: top, bolus: bolus, ge: ge, philips: bolus - ge, geToday: geToday, phToday: phToday };
  }
  // this computer's radio switches per "day|station": { n, name } (js/radio-daybook.js writes them)
  function radioLocalPlays() {
    var M = window.MinkaDaybookModel, out = {};
    if (!M) return out;
    (readJson('minkaShiftRadioV1', []) || []).forEach(function (e) {
      if (!e || !e.day || !e.name) return;
      var dk = e.day + '|' + M.norm(e.name);
      out[dk] = { n: (out[dk] ? out[dk].n : 0) + Math.max(1, Number(e.plays) || 1), name: e.name };
    });
    return out;
  }
  var monthFillAt = 0, monthMemo = null;
  // The month's bars follow the other computers too, all three as the coffee: every 30 s while the page is seen, and
  // on coming back to it (the radio's stations come from the server here; coffee and bolus refresh their own stores)
  setInterval(function () { if (!document.hidden) paintMonth(true); }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) paintMonth(true); });
  // Called on every mood repaint (day switches too): the stores are parsed at
  // most every few seconds; fresh data passes fresh=true.
  function paintMonth(fresh) {
    var row = list && list.querySelector('[data-rg-month]');
    if (!row) return;
    if (fresh === true || !monthMemo || Date.now() - monthMemo.at > 5000) {
      var computed = monthNumbers();
      // The model script loads deferred: until it is there, nothing is cached.
      monthMemo = computed ? { at: Date.now(), n: computed } : null;
    }
    var n = monthMemo && monthMemo.n;
    if (!n) return;
    var set = function (k, value, label, detail, title) {
      var b = (row.closest('.rg-feedback-card') || row).querySelector('[data-rg-month-tab="' + k + '"]');
      if (!b) return;
      var num = String(value || '—'), slot = b.children[0].lastElementChild || b.children[0];
      if (slot.textContent !== num) slot.textContent = num;
      b.style.setProperty('--m3-len', num.length);   // M3: a longer number is drawn smaller, so it stays in its bar
      if (b.children[1].textContent !== label) b.children[1].textContent = label;
      if (b.children[2].innerHTML !== detail) b.children[2].innerHTML = detail;
      b.style.setProperty('--m3-slen', String(detail).replace(/<[^>]*>/g, '').length || 1);
      if (MX) { b.removeAttribute('title'); b.setAttribute('aria-label', title); } else b.title = title;   // no hover tips on the stage
      b.classList.toggle('is-empty', !value);
    };
    if (MX) monthIcons(row.closest('.rg-feedback-card') || row);
    if (MX) setTimeout(function () { mxMonthTicker(false); }, 0);
    var cupB = (row.closest('.rg-feedback-card') || row).querySelector('[data-rg-month-tab="coffee"] b');
    if (cupB) cupB.dataset.unit = n.cups % 10 === 1 && n.cups % 100 !== 11 ? 'kafija' : 'kafijas';
    // M3: what was drunk on this shift stands under the month's total as "+6" (the user: the separate "6 Dežūrā"
    // beside the glass was one thing too many there); read from the shift's own counter
    var monthHome = row.closest('.rg-feedback-card') || row, shiftCups = M3 ? parseInt((monthHome.querySelector('[data-rg-coffee-num]') || {}).textContent, 10) || 0 : 0;
    set('coffee', n.cups, 'kafijas šomēnes', shiftCups ? '+' + shiftCups : '', 'Šomēnes izdzertas ' + n.cups + ' kafijas' + (shiftCups ? ', šajā maiņā ' + shiftCups : '') + '. Atvērt statistiku');
    // M3: the radio switched on this month (every switch), and today's under it as "+2", as the coffee (the user)
    set('radio', M3 ? n.radioPlays : n.top ? n.top.name : '', n.top ? 'biežākā stacija' : 'radio šomēnes', M3 && n.radioToday ? '+' + n.radioToday : '', n.top ? 'Šomēnes biežāk skanēja ' + n.top.name + ' (' + n.top.days + ' dienas), kopā ' + n.stations + ' stacijas. Atvērt statistiku' : 'Radio šomēnes nav skanējis');
    // Bolus: GE against Philips as one split bar under the number.
    var share = n.bolus ? (n.ge / n.bolus).toFixed(3) : '0.5';
    // M3: today's boluses (GE and Philips together) under the bar as "+2", as the coffee's "+6" (the user)
    var bolusToday = M3 && (n.phToday || n.geToday) ? '<u class="rg-month-today" style="--m3-slen:' + (String(n.phToday + n.geToday).length + 1) + '">+' + (n.phToday + n.geToday) + '</u>' : '';
    set('bolus', n.bolus, 'bolusa maiņas', n.bolus ? '<i class="rg-month-split" style="--ge:' + share + '" aria-hidden="true"></i>' + (MB ? '<em><i>GE</i><span>' + n.ge + '</span></em><em><i>PH</i><span>' + n.philips + '</span></em>' : '<em>GE ' + n.ge + '</em><em>Ph ' + n.philips + '</em>') + bolusToday : '', 'Šomēnes ' + n.bolus + ' bolusa maiņas: GE ' + n.ge + ', Philips ' + n.philips + '. Atvērt statistiku');
    if (M3) {
      // M3: the month's coffee and radio are two small upright bars that fill from the bottom, each with its
      // number (the user: both at once, as the phone's brightness and volume bars). Coffee fills towards the next
      // hundred cups; the radio by the share of the month's days so far on which it played.
      var monthCard = row.closest('.rg-feedback-card') || row, dayNo = Number(String(n.today || '').slice(8, 10)) || 30;
      var fill = function (k, part) {
        var b = monthCard.querySelector('[data-rg-month-tab="' + k + '"]'), pct = Math.round(Math.max(0, Math.min(1, part)) * 100);
        if (!b) return;
        b.style.setProperty('--m3-fill', pct + '%');
      };
      fill('coffee', n.cups / Math.max(100, Math.ceil(n.cups / 100) * 100));
      fill('radio', n.radioPlays / Math.max(100, Math.ceil(n.radioPlays / 100) * 100));   // as the coffee's
      // the bolus bar is one bar of two full parts, GE below in blue and Philips above in green, by their share
      // (neither thinner than its number). The user tried it as a filling bar like the other two and took this
      // one back. And each bar says what it is under the pointer
      var tip = function (k, text) { var b = monthCard.querySelector('[data-rg-month-tab="' + k + '"]'); if (b && b.dataset.m3Tip !== text) b.dataset.m3Tip = text; return b; };
      tip('coffee', 'Kafijas šomēnes: ' + n.cups + (shiftCups ? ', šajā maiņā +' + shiftCups : ''));
      tip('radio', 'Radio šomēnes ieslēgts ' + n.radioPlays + (n.radioPlays % 10 === 1 && n.radioPlays % 100 !== 11 ? ' reizi' : ' reizes') + (n.radioToday ? ', šodien +' + n.radioToday : '') + (n.top ? '\nBiežāk ' + n.top.name : ''));
      var bb = tip('bolus', 'Bolus šomēnes: GE ' + n.ge + ', PH ' + n.philips + (n.phToday || n.geToday ? '\nŠodien +' + (n.phToday + n.geToday) + ' (GE ' + n.geToday + ', PH ' + n.phToday + ')' : ''));
      if (bb) bb.style.setProperty('--m3-ge', String(n.bolus ? Math.max(.44, Math.min(.56, n.ge / n.bolus))   /* each part tall enough for its label and number */ : .5));
    }
    monthRadioFetch(n.range);
    // Past days rarely change, but corrections from another device should
    // still arrive: one month request per page load, then every 15 minutes.
    if (!monthFillAt || Date.now() - monthFillAt > 15 * 60000) {
      monthFillAt = Date.now();
      var go = function () { monthCoffeeAsked[n.range.from.slice(0, 7)] = true; monthCoffeeFill(n.range, n.today); };
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 8000 }); else setTimeout(go, 4000);
    }
  }

  /* The pills' icons are the app's own: the cup of the shift's coffee pill
     and the radio button's icon from the dock, in the icon set chosen in
     Izskats (window.__mkDockIcon in the shell). Outside the shell, the
     radio emoji. */
  var monthIconSet = '';
  function monthIcons(row) {
    var dock = '', bolus = '';
    try { dock = window.parent && window.parent !== window && window.parent.__mkDockIcon ? window.parent.__mkDockIcon('radioIdleBtn') || window.parent.__mkDockIcon('radioToggle') : ''; } catch (_e) {}
    try { bolus = MB && window.parent && window.parent !== window && window.parent.__mkDockIcon ? window.parent.__mkDockIcon('bolusDocBtn') : ''; } catch (_e) {}   // B: the dock's own bolus icon by GE and Ph (the user)
    var key = dock.length + ':' + dock.slice(-60) + '|' + bolus.length;
    if (key === monthIconSet && row.querySelector('.rg-month-ico:not(:empty)')) return;
    monthIconSet = key;
    var cup = row.querySelector('.rg-month-item--coffee .rg-month-ico');
    if (cup) cup.innerHTML = moodPillCupSvg();
    var radio = row.querySelector('.rg-month-item--radio .rg-month-ico');
    if (radio) { radio.innerHTML = dock || '\ud83d\udcfb'; radio.classList.toggle('is-emoji', !dock); }
    var bol = bolus && row.querySelector('.rg-month-item--bolus .rg-month-ico');
    if (bol) bol.innerHTML = bolus;
  }
  function moodBlobMarkup() {
    var base = moodVisuals._none;
    var facePath = function (part) {
      var kind = moodFillParts.indexOf(part) >= 0 ? 'rg-mood-fill rg-mood-' + part.replace(/[LR]$/, '') : 'rg-mood-line';
      return '<path class="' + kind + '" data-rg-face="' + part + '" d="' + base.face[part] + '" opacity="' + moodPartOpacity(part, base) + '"></path>';
    };
    return '<div class="rg-mood-stage is-idle">'
      + '<span class="rg-mood-glow" style="color:' + base.glow + '"></span>'
      + '<span class="rg-mood-blob-wrap">'
      + '<svg class="rg-mood-blob" viewBox="0 0 100 100" focusable="false">'
      // The fill fades out before the outline, so the blob melts into the card
      // instead of ending on a hard vector edge — no blur filter needed.
      + '<defs><radialGradient id="rgMoodBlobGrad" cx="47%" cy="43%" r="56%">'
      + '<stop class="rg-mood-blob-stop" data-rg-stop="c1" offset="0%" style="stop-color:' + base.color1 + '"></stop>'
      + '<stop class="rg-mood-blob-stop" data-rg-stop="c1" offset="34%" style="stop-color:' + base.color1 + '"></stop>'
      + '<stop class="rg-mood-blob-stop" data-rg-stop="c2" offset="68%" style="stop-color:' + base.color2 + '"></stop>'
      + '<stop class="rg-mood-blob-stop" data-rg-stop="c2" offset="86%" stop-opacity=".58" style="stop-color:' + base.color2 + '"></stop>'
      + '<stop class="rg-mood-blob-stop" data-rg-stop="c2" offset="100%" stop-opacity="0" style="stop-color:' + base.color2 + '"></stop>'
      + '</radialGradient>'
      + '<radialGradient id="rgMoodBlobSheen" cx="34%" cy="24%" r="54%">'
      + '<stop offset="0%" stop-color="#ffffff" stop-opacity=".40"></stop>'
      + '<stop offset="62%" stop-color="#ffffff" stop-opacity="0"></stop>'
      + '</radialGradient>'
      + '<radialGradient id="rgMoodGlassShell" cx="34%" cy="24%" r="72%">'
      + '<stop offset="0%" stop-color="#ffffff" stop-opacity=".20"></stop>'
      + '<stop offset="42%" stop-color="#bfe8ff" stop-opacity=".06"></stop>'
      + '<stop offset="78%" stop-color="#07111f" stop-opacity=".16"></stop>'
      + '<stop offset="100%" stop-color="#020712" stop-opacity=".48"></stop>'
      + '</radialGradient>'
      + '<linearGradient id="rgMoodGlassRim" x1="16%" y1="10%" x2="82%" y2="92%">'
      + '<stop offset="0%" stop-color="#ffffff" stop-opacity=".80"></stop>'
      + '<stop offset="38%" stop-color="#bfe8ff" stop-opacity=".28"></stop>'
      + '<stop offset="72%" stop-color="#17263a" stop-opacity=".70"></stop>'
      + '<stop offset="100%" stop-color="#f5fbff" stop-opacity=".46"></stop>'
      + '</linearGradient></defs>'
      + '<circle class="rg-mood-glass-shell" cx="50" cy="50" r="44"></circle>'
      + '<circle class="rg-mood-glass-inner" cx="50" cy="50" r="41.5"></circle>'
      + '<path class="rg-mood-blob-shape" fill="url(#rgMoodBlobGrad)" d="' + base.path + '"></path>'
      + '<path class="rg-mood-blob-sheen" fill="url(#rgMoodBlobSheen)" d="' + base.path + '"></path>'
      + '<path class="rg-mood-blob-shape rg-mood-blob-fatigue" d="' + base.path + '"></path>'
      + '<path class="rg-mood-glass-highlight" d="M18 38 C22 22 35 12 51 11"></path>'
      + '<path class="rg-mood-glass-shadowline" d="M27 84 C45 92 67 87 79 72"></path>'
      + '<g class="rg-mood-face">' + facePath('browL') + facePath('browR')
      + '<g class="rg-mood-eyes">'
      + facePath('eyeWhiteL') + facePath('eyeWhiteR')
      + facePath('pupilL') + facePath('pupilR')
      + facePath('glintL') + facePath('glintR')
      + facePath('lidL') + facePath('lidR') + '</g>'
      + facePath('mouth') + facePath('mouthOpen') + facePath('teeth') + '</g>'
      + '</svg>'
      + '<span class="rg-mood-liquid-vessel" aria-hidden="true">'
      + '<i class="rg-mood-liquid rg-mood-liquid--coffee"></i>'
      + '<i class="rg-mood-liquid rg-mood-liquid--fatigue"></i>'
      + '</span>'
      + '<span class="rg-mood-fluent-face" data-rg-fluent-face aria-hidden="true">' + base.emoji + '</span>'
      + '<img class="rg-mood-glass-lens" src="assets/mood-glass-premium.webp?v=20260820b" width="512" height="512" alt="" aria-hidden="true" decoding="async">'
      + '<span class="rg-mood-ring" data-rg-ring></span>'
      + '</span>'
      + '<span class="rg-mood-side rg-mood-side--left" data-rg-chip="fatigue">'
      + '<span class="rg-mood-pill rg-mood-pill--fatigue"><svg viewBox="0 0 24 24" aria-hidden="true">'
      + '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" fill="currentColor"></path></svg>'
      + '<b data-rg-fatigue-num>0%</b></span>'
      + '<span class="rg-mood-side-label">Nogurums</span></span>'
      + '<span class="rg-mood-side rg-mood-side--right">'
      // The shift's coffee pill is itself the way into the coffee statistics.
      + '<span class="rg-mood-pill rg-mood-pill--coffee" data-rg-chip="coffee" data-rg-coffee-open role="button" tabindex="0" title="Kafijas statistika">'
      + moodPillCupSvg() + '<b data-rg-coffee-num>0</b></span>'
      + '<span class="rg-mood-side-label" title="Šīs dežūras kafija">Dežūrā</span>'
      + '</span>'
      + '<span class="rg-mood-label">' + (base.label || '&nbsp;') + '</span>'
      + '</div>';
  }
  function moodCupSvg() {
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">'
      + '<rect x="3" y="4" width="8" height="8" fill="#c8842a"></rect><rect x="4" y="12" width="6" height="1" fill="#c8842a"></rect>'
      + '<rect x="11" y="5" width="2" height="1" fill="#c8842a"></rect><rect x="13" y="5" width="1" height="4" fill="#c8842a"></rect>'
      + '<rect x="11" y="8" width="2" height="1" fill="#c8842a"></rect><rect x="4" y="5" width="6" height="1" fill="#f0b860"></rect>'
      + '</svg>';
  }
  // Solid single-colour cup for the pill, where the full-colour mug would
  // disappear against the warm background.
  function moodPillCupSvg() {
    // Filled body, outlined handle: at 14px a stroked-only mug turns into a
    // dark smudge, while the silhouette still reads as a cup.
    return '<svg viewBox="0 0 20 20" aria-hidden="true">'
      + '<path fill="currentColor" d="M2.6 5.6h11v7.6a3.6 3.6 0 0 1-3.6 3.6H6.2a3.6 3.6 0 0 1-3.6-3.6V5.6Z"></path>'
      + '<path fill="none" stroke="currentColor" stroke-width="1.7" d="M14.2 7.6h1.1a2.6 2.6 0 0 1 0 5.2h-1.1"></path>'
      + '<path fill="currentColor" opacity=".45" d="M4.4 3.1a1 1 0 0 1 1 1v.6h-2v-.6a1 1 0 0 1 1-1Zm3.6 0a1 1 0 0 1 1 1v.6h-2v-.6a1 1 0 0 1 1-1Zm3.6 0a1 1 0 0 1 1 1v.6h-2v-.6a1 1 0 0 1 1-1Z"></path>'
      + '</svg>';
  }
  function moodInitials(name) {
    return String(name || '').trim().split(/\s+/).slice(0, 2)
      .map(function (part) { return part.charAt(0).toLocaleUpperCase('lv-LV'); }).join('');
  }
  // Read-only snapshot of what the feedback card needs: today's staff, each
  // person's coffee count, the day's total, the all-time coffee top and the
  // shift's average fatigue.
  //
  // Cached on purpose. getCoffeeCount() re-parses the whole coffee store out of
  // localStorage once per name, and paintCounts() can run many times while the
  // grid is rebuilt on a day switch — recomputing there was pure waste.
  var moodStatsCache = { at: 0, day: null, data: null };
  function moodStats(force) {
    var day = String(window.__activeDateStr || '');
    var now = Date.now();
    if (!force && moodStatsCache.day === day && now - moodStatsCache.at < 900) return moodStatsCache.data;
    var names = [];
    var seen = {};
    var scores = [];
    var data = { total: null, top: [], fatigue: null, staff: [], sources: [] };
    list.querySelectorAll('.card.mk-mid-card[data-worker]').forEach(function (card) {
      var name = String(card.getAttribute('data-worker') || '').trim();
      var key = name.toLocaleLowerCase('lv-LV');
      if (!name || seen[key]) return;
      seen[key] = true;
      names.push(name);
      var emojiNode = card.querySelector('.mk-mid-person-emoji');
      // a 3D emoji is a picture on the card: its value rides along on the element
      var emoji = String(emojiNode && (emojiNode.getAttribute('data-mk-emoji') || emojiNode.textContent) || '').trim();
      data.staff.push({
        name: name,
        key: key,
        emoji: emoji,
        initials: moodInitials(name),
        role: card.classList.contains('mk-mid-card-rd') ? 'rd' : 'rg',
        fatigue: null,
        coffee: 0,
        coffeeSources: []
      });
      /* Noguruma procenti kartītē tagad dzīvo apakšējās joslas ailē
         (.mk-mid-meta-value, piem. “50% ↗”). Vecais .mk-mid-fat-pct paliek kā
         rezerve, ja kāds skats vēl zīmē veco svītriņu rindu. */
      var fatigueNode = card.querySelector('.mk-mid-fat-pct') || card.querySelector('.mk-mid-meta-value');
      // (the model's fatigue rides on the element: what is written there may be the energy left, 100 less it)
      var value = parseInt(fatigueNode && fatigueNode.dataset && fatigueNode.dataset.fat != null ? fatigueNode.dataset.fat : String(fatigueNode && fatigueNode.textContent || '').replace('%', ''), 10);
      if (Number.isFinite(value)) {
        // The person's own arc shows what their side card shows: the fatigue as it is felt now, lowered for a while
        // by the caffeine still in the body (calendar.js getSideFatigue), with the lowered part drawn beside it in
        // the caffeine's colour. (The user: one place said red, the other yellow.) The team's number stays the model's.
        var caf = null;
        try { caf = window.__minkaCaffeineNow ? window.__minkaCaffeineNow(name) : null; } catch (_e) {}
        var boost = caf && caf.pts ? Math.min(value, caf.pts) : 0;
        data.staff[data.staff.length - 1].fatigue = value - boost;
        data.staff[data.staff.length - 1].boost = boost;
        data.staff[data.staff.length - 1].cafSrc = boost ? caf.src : '';
        scores.push(value);
      }
    });
    // Visible cards drive the worker bubbles. Coffee totals use the complete
    // duty roster, so a finished 12h worker can leave the constellation without
    // erasing what they drank from the 08:00–08:00 total.
    var coffeeNames = names.slice();
    var coffeeSeen = Object.assign({}, seen);
    if (typeof window.__minkaGetDutyRosterForDate === 'function') {
      try {
        (window.__minkaGetDutyRosterForDate(day) || []).forEach(function (worker) {
          var name = String(worker && worker.name || '').trim();
          var key = name.toLocaleLowerCase('lv-LV');
          if (!name || coffeeSeen[key]) return;
          coffeeSeen[key] = true;
          coffeeNames.push(name);
        });
      } catch (_error) {}
    }
    var coffeePeople = coffeeNames.map(function (name) {
      return { name: name, key: name.toLocaleLowerCase('lv-LV'), coffee: 0, coffeeSources: [] };
    });
    if (coffeeNames.length && typeof window.__minkaGetCoffeeDetailsForNames === 'function') {
      try {
        var details = window.__minkaGetCoffeeDetailsForNames(coffeeNames) || {};
        data.total = 0;
        coffeePeople.forEach(function (person) {
          var detail = details[person.key] || {};
          person.coffee = Math.max(0, Number(detail.count) || 0);
          person.coffeeSources = Array.isArray(detail.sources) ? detail.sources : [];
          data.total += person.coffee;
        });
        data.staff.forEach(function (person) {
          var detail = details[person.key] || {};
          person.coffee = Math.max(0, Number(detail.count) || 0);
          person.coffeeSources = Array.isArray(detail.sources) ? detail.sources : [];
        });
      } catch (_error) {}
    } else if (coffeeNames.length && typeof window.__minkaGetCoffeeCountsForNames === 'function') {
      try {
        var counts = window.__minkaGetCoffeeCountsForNames(coffeeNames) || {};
        data.total = 0;
        coffeePeople.forEach(function (person) {
          person.coffee = Math.max(0, Number(counts[person.key]) || 0);
          data.total += person.coffee;
        });
        data.staff.forEach(function (person) {
          person.coffee = Math.max(0, Number(counts[person.key]) || 0);
        });
      } catch (_error) {}
    } else if (coffeeNames.length && typeof window.__minkaGetCoffeeCountForName === 'function') {
      data.total = 0;
      coffeePeople.forEach(function (person) {
        try { person.coffee = Math.max(0, Number(window.__minkaGetCoffeeCountForName(person.name)) || 0); }
        catch (_error) { person.coffee = 0; }
        data.total += person.coffee;
      });
      data.staff.forEach(function (person) {
        try { person.coffee = Math.max(0, Number(window.__minkaGetCoffeeCountForName(person.name)) || 0); }
        catch (_error) { person.coffee = 0; }
      });
    }
    var sourceTotals = {};
    coffeePeople.forEach(function (person) {
      (person.coffeeSources || []).forEach(function (source) {
        sourceTotals[source.key] = (sourceTotals[source.key] || 0) + Math.max(0, Number(source.count) || 0);
      });
    });
    data.sources = Object.keys(sourceTotals).map(function (key) {
      return { key: key, count: sourceTotals[key] };
    }).filter(function (source) { return source.count > 0; })
      .sort(function (a, b) { return b.count - a.count; });
    if (typeof window.__minkaGetCoffeeLeaderboard === 'function') {
      try { data.top = window.__minkaGetCoffeeLeaderboard(3) || []; } catch (_error) {}
    }
    // The fatigue percentage is already rendered on every employee card, so it
    // is read straight off the DOM rather than recomputed.
    if (scores.length) {
      data.fatigue = Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / scores.length);
    }
    moodStatsCache = { at: now, day: day, data: data };
    return data;
  }
  // Dark ink on the light end of the scale, light ink on the red end.
  function moodFatigueInk(score) { return score > 45 ? '#12161d' : '#0b1a10'; }
  function moodFatigueColor(score) {
    if (score > 70) return '#ff6b5f';
    if (score > 20) return '#f5df4d';
    return '#35d07f';
  }
  // The liquid intentionally avoids yellow/amber, which reads as urine next
  // to transparent glass. Mint → violet → coral remains ordered and stays
  // visually separate from the brown coffee layer.
  function moodFatigueLiquidRgb(score) {
    var value = Math.max(0, Math.min(100, Number(score) || 0));
    var from, to, progress;
    if (value <= 35) {
      from = [52, 211, 153];
      to = [45, 212, 191];
      progress = value / 35;
    } else if (value <= 65) {
      from = [45, 212, 191];
      to = [96, 165, 250];   // blue, never violet (the user)
      progress = (value - 35) / 30;
    } else {
      from = [96, 165, 250];
      to = [251, 113, 133];
      progress = (value - 65) / 35;
    }
    return from.map(function (channel, index) {
      return Math.round(channel + (to[index] - channel) * progress);
    }).join(',');
  }
  function moodFatigueRgb(score) {
    if (score > 70) return '255,107,95';
    if (score > 20) return '245,223,77';
    return '53,208,127';
  }
  // Worker bubbles use three deliberately clean traffic-light colours. The
  // middle band is a bright lemon yellow rather than amber/brown, so it stays
  // fresh inside transparent glass.
  function moodPersonLiquidRgb(score) {
    if (score > 70) return '255,92,113';
    if (score > 20) return '245,229,72';
    return '46,214,145';
  }
  // Static staff constellation. It is laid out once per render and depth is
  // expressed with size, distance, opacity and stacking only — no idle motion.
  var MOOD_PERSON_DEPTHS = [0.04, 0.68, 0.24, 0.88, 0.43, 0.12, 0.76, 0.34, 0.58, 0.19, 0.82, 0.49];
  var MOOD_BUBBLE_VIEWS = [
    [0.94, -5], [0.98, 3], [0.90, 6], [0.96, -4],
    [0.92, 5], [1, 0], [0.95, -6], [0.91, 4]
  ];
  function moodScatterSeed(text) {
    var hash = 2166136261;
    String(text || '').split('').forEach(function (char) {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    });
    return hash >>> 0;
  }
  // While the page is still being parsed most stylesheets are missing and the
  // calendar is hidden (calendar.js reveals it once styled): measuring now forces
  // a full layout for positions that would be wrong anyway. Measure once, after.
  var moodAfterParse = null;
  function afterParse(key, fn) {
    if (document.readyState !== 'loading') return false;
    if (!moodAfterParse) {
      moodAfterParse = {};
      document.addEventListener('DOMContentLoaded', function () {
        var jobs = moodAfterParse; moodAfterParse = null;
        Object.keys(jobs).forEach(function (k) { jobs[k](); });
      }, { once: true });
    }
    moodAfterParse[key] = fn;
    return true;
  }
  /* Noskaņa X: an orbit. The face is the centre; the shift's people float on
     one tilted ring round it, nearer (lower) ones larger and brighter, the
     far ones smaller, fainter and behind the glass; round each person their
     own coffee turns as small moons (the shift's total is the "Dežūrā" pill,
     the month's the tile below). Behind everything the fortnight lies as a
     3D surface of characters (mood-trend.js). Fully determined by the head
     count: no retries, no measuring loop. The ring's size is handed to CSS
     and to the drawing (card.__mx). */
  var MX_FACE_Y = M3 ? 146 : 132;        // face centre in the stage (M3: the glass is a quarter bigger, so it stands lower)
  var MX_BELOW = M3 ? 193 : 209;                    // stage under the face centre: ring front, curve, marks (the month strip now sits under the faces, the mood's name in the heading)
  // Their coffee: up to three moons on the upper right of the bubble, each
  // the calendar's own icon for that drink, with a count above one.
  function mxMoons(person, sources, size, side) {
    person.querySelectorAll('.rg-mood-moon').forEach(function (m) { m.remove(); });
    var list = (sources || []).filter(function (s) { return Number(s.count) > 0; }).slice(0, 3);
    if (side != null) {   // B: every kind drunk as its own icon in a tidy stack beside the bubble (towards the middle), its count
      // as a big tinted number only when more than one of that kind (the user: two Dynamit: "2" by it; one Löfbergs: just it)
      var kinds = (sources || []).filter(function (s) { return Number(s.count) > 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, M3 ? 5 : 3);   // M3: the fan round the disc has room for five; three hid a fourth drink (the user's own test)
      if (!kinds.length) return;
      var mark = document.createElement('span');
      mark.className = 'rg-mood-moon mb-cups mb-cups-' + kinds.length + (side ? ' is-right' : '');
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = kinds.map(function (k) { return '<i>' + moodSourceIcon(k.key) + (k.count > 1 ? '<b>' + k.count + '</b>' : '') + '</i>'; }).join('');
      person.appendChild(mark);
      return;
    }
    list.forEach(function (source, j) {
      // B (side 0 left, 1 right): down the bubble's side towards the middle, clear of the words above (the user)
      var deg = side == null ? -62 + j * 36 : side ? 180 + (j - (list.length - 1) / 2) * 38 : (j - (list.length - 1) / 2) * 38;
      var a = deg * Math.PI / 180, r = size / 2 + 10;
      var moon = document.createElement('span');
      moon.className = 'rg-mood-moon';
      moon.style.setProperty('--mx-mx', (Math.cos(a) * r).toFixed(1) + 'px');
      moon.style.setProperty('--mx-my', (Math.sin(a) * r).toFixed(1) + 'px');
      moon.setAttribute('aria-hidden', 'true');
      moon.innerHTML = moodSourceIcon(source.key);            // the calendar's own coffee icons
      if (source.count > 1) {
        var count = document.createElement('b');
        count.textContent = String(source.count);
        moon.appendChild(count);
      }
      person.appendChild(moon);
    });
  }
  // One slow turn every four minutes, run by the compositor: Web Animations
  // on translate, transform and opacity only, so it is smooth on any
  // computer with no script per frame. x and y are each an alternating
  // ease-in-out-sine half, which is a cosine, so together they trace the
  // ellipse; depth (size, fading) rides on y. Every bubble shares one start
  // time, so a day switch rebuilds the ring without a jump. Paused while the
  // stage is off screen; still for reduced motion.
  // Moved on the shared clock (MinkaMotion.onAmbientTick, 15 a second, the
  // same ticks as the sky and the header weather): the animations stay paused
  // and the tick sets their time, so the page draws one frame per tick
  // instead of every refresh. Each bubble is one animation: 48 points round
  // its ellipse, joined by straight segments (a chord is < 0.3 px off).
  var ORBIT_MS = 240000, ORBIT_POINTS = 48;
  var orbit = { anims: [], held: false, offscreen: false, io: null, stage: null, off: null, t0: null };
  function orbitTick(now) {
    var t = now - orbit.t0;
    for (var i = 0; i < orbit.anims.length; i++) orbit.anims[i].currentTime = t;
    if (mxRadio && mxRadio.on) mxSpecDraw();
  }
  function orbitListen() {
    var M = window.MinkaMotion, want = !orbit.held && orbit.anims.length > 0 && !!(M && M.onAmbientTick);
    if (want && !orbit.off) orbit.off = M.onAmbientTick(orbitTick);
    else if (!want && orbit.off) { orbit.off(); orbit.off = null; }
  }
  function orbitPose(t, geo, big, small) {
    var near = (Math.sin(t) + 1) / 2, size = small + near * (big - small);
    var y = Math.sin(t) * geo.ry + geo.cyRing;
    return {
      x: Math.cos(t) * geo.rx, y: y, size: size,
      transform: 'translate(-50%,-50%) translate(' + (Math.cos(t) * geo.rx).toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + (size / big).toFixed(3) + ')',
      opacity: (.6 + near * .4).toFixed(2)
    };
  }
  function orbitSpin(people, geo, big, small, phase, step) {
    orbit.anims.forEach(function (anim) { anim.cancel(); });
    orbit.anims = [];
    var still = document.documentElement.dataset.motion === 'reduced';
    if (orbit.t0 == null) orbit.t0 = performance.now();          // one clock: a rebuild never jumps
    people.forEach(function (person, i) {
      var th = (phase + i * step) * Math.PI / 180;
      if (still || typeof person.animate !== 'function') {
        var pose = orbitPose(th, geo, big, small);
        person.style.transform = pose.transform;
        person.style.opacity = pose.opacity;
        return;
      }
      person.style.transform = '';
      person.style.opacity = '';
      var frames = [];
      for (var k = 0; k <= ORBIT_POINTS; k++) {
        var p = orbitPose(th + k / ORBIT_POINTS * Math.PI * 2, geo, big, small);
        frames.push({ offset: k / ORBIT_POINTS, transform: p.transform, opacity: +p.opacity });
      }
      var anim = person.animate(frames, { duration: ORBIT_MS, iterations: Infinity });
      anim.pause();
      orbit.anims.push(anim);
    });
    if (orbit.anims.length) orbitTick(performance.now());
    orbitListen();
  }
  /* Noskaņa B: the colleagues still (the user: simpler, nothing turning), in two columns either side of the
     bubble, radiographers left and radiologists right; a column starts under the big number and the month's numbers
     (the user: nothing over anything) and ends a little under the bubble; more than four a side make two
     columns there, the inner one half a step lower. No animation, no tick. d: the bubble's size. */
  /* M3 "Orbīta" (the user chose it of three drawn): the colleagues stand on a circle round the glass, the
     radiographers on its left arc and the radiologists on its right, each a small disc with its own fatigue arc
     (mk-mood-m3.css); the drinks outside them. Still, as B's columns: placed once, nothing turns. */
  function m3Orbit(people, d) {
    var ringOut = d * .446 + 12;                           // the glass you see (the lens picture's clear part) and the fatigue ring's outer edge
    var isRd = function (p) { return p.classList.contains('is-rd'); };
    [people.filter(function (p) { return !isRd(p); }), people.filter(isRd)].forEach(function (side, s) {
      var k = side.length, size = 34, lo, hi = k > 4 ? 52 : 48, R, pitch;   // (the lowest disc no deeper than 46 degrees: under it runs the team's line over the curve, mood-trend.js m3Energy)   // degrees from the level line, down positive: under the number and the month, over the curve (five and more take a little more of the arc)
      if (!k) return;
      for (;;) {                                           // many on a side: smaller discs, never one over another
        R = ringOut + 11 + size / 2;                       // 5.5 px between a disc's own arc and the big one
        // the arc's top: the highest disc, its arc and bolt keep under the month's "+2" (65 px from the stage's top)
        lo = Math.asin(Math.max(-1, (65 + 4 + size / 2 + 13 - MX_FACE_Y) / R)) * 180 / Math.PI;
        pitch = (size + 15) / R * 180 / Math.PI;           // the disc, its arc on both sides (11) and 4 px between neighbours
        if (k < 2 || pitch * (k - 1) <= hi - lo || size <= 20) break;
        size -= 2;
      }
      if (k > 1) pitch = Math.min(pitch, (hi - lo) / (k - 1));
      var span = pitch * (k - 1), a0 = Math.max(lo, Math.min(hi - span, -span / 2));   // centred on the level line: two on a side stand exactly one above the other (it was 4 degrees lower and the pair leaned: the user, "nelīdzeni")
      side.forEach(function (person, r) {
        var a = (a0 + r * pitch) * Math.PI / 180;
        person.style.setProperty('--rg-person-size', size + 'px');
        person.style.transform = 'translate(-50%,-50%) translate(' + Math.round(R * Math.cos(a) * (s ? 1 : -1)) + 'px,' + Math.round(R * Math.sin(a)) + 'px)';   // whole pixels: a disc and its arc keep sharp edges
        person.style.opacity = '';
        mxMoons(person, person.__mxCoffee, size, s);
        // that person's drinks stand beside their own disc, right outside its arc on the side away from the glass:
        // a straight column centred on the disc, even steps (a fan round the disc was tried: three small icons on
        // a curve read as crooked, the user). Three to a column; a fourth and fifth kind in a second one further out.
        var cups = person.querySelector('.mb-cups'), n = cups ? cups.children.length : 0;
        if (n) {
          var kk = size < 28 ? 10 : 12, x0 = size / 2 + 5.5 + 4 + kk / 2, per = n > 3 ? Math.ceil(n / 2) : n, dir = s ? 1 : -1;
          cups.style.setProperty('--k', kk + 'px');
          [].forEach.call(cups.children, function (item, q) {
            var col = Math.floor(q / per), row = q - col * per, rows = col ? n - per : per;
            item.style.left = Math.round(dir * (x0 + col * (kk + 3))) + 'px';
            item.style.top = Math.round((row - (rows - 1) / 2) * (kk + 3)) + 'px';
          });
        }
      });
    });
  }
  function mbColumns(people, W, big, d) {
    orbit.anims.forEach(function (anim) { anim.cancel(); });
    orbit.anims = [];
    orbitListen();
    if (M3) { m3Orbit(people, d); return; }
    // the room for a column, as edges from the face's centre: under the big number and the month (84 px from the
    // stage's top) down to just above the curve's numbers; a column that would not fit gets smaller glass, never
    // glass over glass (the user: four a side overlapped)
    // radiographers on the left, radiologists on the right, as their walls stand (the user: no mixing)
    var topE = 84 - MX_FACE_Y, botE = d / 2 + 50;
    var isRd = function (p) { return p.classList.contains('is-rd'); };
    var card = people[0] && people[0].closest('.rg-feedback-card');
    var chip = !!(card && card.querySelector('.rg-mood-side--right.is-mounted'));   // the shift's coffee chip, top right
    [people.filter(function (p) { return !isRd(p); }), people.filter(isRd)].forEach(function (side, s) {
      var top = M3 ? 92 - MX_FACE_Y : chip ? 106 - MX_FACE_Y : topE;   // both columns from one height: under the shift's coffee line when it shows (M3: under the chips, always)
      var k = side.length, rows = k, size = big;
      if (rows > 1) size = Math.min(big, (botE - top - (rows - 1) * 6) / rows);
      var gap = rows > 1 ? Math.min(size + 16, (botE - top - size) / (rows - 1)) : 0, mid = (top + botE) / 2;
      var x = (W / 2 - 6 - size / 2) * (s ? 1 : -1);
      side.forEach(function (person, r) {
        var y = mid + (r - (rows - 1) / 2) * gap;
        person.style.setProperty('--rg-person-size', size.toFixed(1) + 'px');
        person.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        person.style.opacity = '';
        mxMoons(person, person.__mxCoffee, size, s);
      });
    });
  }
  function orbitHold(held) {
    if (orbit.held === held) return;
    orbit.held = held;
    orbitListen();
  }
  /* While the shift radio plays, the station joins the orbit as one more
     glass bubble (its cover or logo inside, in their own colours; a radio
     emoji without one) and turns with the colleagues; a tap opens the radio
     (daybook.js tells us the state). The old headphones and the radio
     box on the face are not shown in Noskaņa X (mk-mood-x.css). */
  var mxRadio = { on: false, art: '', name: '', tint: '' };
  function mxRadioArt(url) { return url && /^(https?:|data:)/.test(url) && !/radio-default\.svg(\?|$)|DefaultTrack/.test(url) ? url : ''; }
  function mxRadioOrb(ring) {
    // no station bubble among the colleagues any more (the user): the music shows as the dancers in the big one
    var orb = ring.querySelector('.rg-mood-radio-orb');
    if (orb) orb.remove();
  }
  /* The radio bubble's spectrum: five small bars, the bass in the middle and
     the higher notes out to both sides, in a low dome like the glass itself.
     Over a cover they stand on its lower edge on a soft dark chin; a station
     without a picture shows them alone in the middle of the glass (the radio
     emoji steps aside while they play; in a pause they rest as five dots).
     Each band is measured against its own recent level, so a loud and a
     quiet station both dance round the middle. Coloured by the album (the
     tint the shell samples from the cover): deep at the foot, light at the
     tips; over the cover itself lighter still, so they part from it.
     Read from the radio's own analyser, which the shell hands over read-only
     (js/radio.js is not touched), and drawn on the orbit's own tick (15 a
     second, the same frames, never one more), falling back like a VU meter.
     Silent, paused or off screen: nothing is drawn at all. */
  var MX_SPEC_BANDS = 3;                                      // bars: 2 1 0 1 2
  var MX_SPEC_DOME = [1, .84, .68];
  var mxSpec = { cv: null, orb: null, ctx: null, w: 0, h: 0, bed: null, fill: null, data: null, live: false, drawn: '', bars: new Float32Array(MX_SPEC_BANDS), avg: new Float32Array(MX_SPEC_BANDS) };
  // the album colour mixed toward white by t
  function mxTintMix(hex, t) {
    var v = parseInt(hex.slice(1), 16), c = [v >> 16 & 255, v >> 8 & 255, v & 255];
    return 'rgb(' + c.map(function (x) { return Math.round(x + (255 - x) * t); }).join(',') + ')';
  }
  function mxSpecFill(ctx, H, cover) {
    var key = (mxRadio.tint || 'white') + (cover ? 'c' : 's');
    if (mxSpec.fill && mxSpec.fill.key === key) return mxSpec.fill.paint;
    var paint = 'rgba(255, 255, 255, .92)';
    if (mxRadio.tint) {
      paint = ctx.createLinearGradient(0, cover ? H * .8 : H * .78, 0, cover ? H * .5 : H * .22);
      paint.addColorStop(0, mxTintMix(mxRadio.tint, cover ? .42 : .1));
      paint.addColorStop(1, mxTintMix(mxRadio.tint, cover ? .86 : .6));
    }
    mxSpec.fill = { key: key, paint: paint };
    return paint;
  }
  function mxAnalyser() {
    try { return window.parent.MinkaShiftRadio.analyser(); } catch (_e) { return null; }
  }
  function mxSpecDraw() {
    var cv = mxSpec.cv;
    if (!cv || !cv.isConnected) {
      cv = mxSpec.cv = list.querySelector('.rg-mood-radio-orb .rg-mood-radio-spec');
      mxSpec.ctx = null; mxSpec.w = 0; mxSpec.drawn = ''; mxSpec.live = false; mxSpec.fill = null;
      if (!cv) return;
      mxSpec.orb = cv.closest('.rg-mood-radio-orb');
    }
    var an = mxAnalyser(), live = !!(an && an.context && an.context.state === 'running');
    if (live !== mxSpec.live) { mxSpec.live = live; mxSpec.orb.classList.toggle('is-eq', live); }
    var bars = mxSpec.bars, n = bars.length, loud = 0, i;
    if (live) {
      var bins = an.frequencyBinCount;
      if (!mxSpec.data || mxSpec.data.length !== bins) mxSpec.data = new Uint8Array(bins);
      an.getByteFrequencyData(mxSpec.data);
      // log-spaced bands over the part of the range where the music is
      var top = Math.max(n + 1, Math.floor(bins * .6));
      for (i = 0; i < n; i++) {
        var a = i ? Math.floor(Math.pow(top, i / n)) : 0, b = Math.max(a + 1, Math.floor(Math.pow(top, (i + 1) / n)));
        var sum = 0;
        for (var k = a; k < b; k++) sum += mxSpec.data[k];
        var v = sum / (b - a) / 255;
        mxSpec.avg[i] += (v - mxSpec.avg[i]) * .06;         // about a second of memory
        var lvl = Math.min(1, Math.max(0, (v / (mxSpec.avg[i] + .02) - .5) * 1.3));
        bars[i] = Math.max(lvl, bars[i] * .72);
      }
    } else {
      for (i = 0; i < n; i++) bars[i] *= .72;
    }
    for (i = 0; i < n; i++) if (bars[i] > loud) loud = bars[i];
    var solo = mxSpec.orb.classList.contains('is-solo');
    // with a cover, a pause draws nothing; alone in the glass, the bars rest as dots
    var mode = loud >= .03 ? (solo ? 'solo' : 'cover') : (solo && live ? 'rest' : '');
    if (!mode || (mode === 'rest' && mxSpec.drawn === 'rest')) {
      if (!mode && mxSpec.drawn) { mxSpec.ctx.clearRect(0, 0, mxSpec.w, mxSpec.h); mxSpec.drawn = ''; }
      return;
    }
    if (!mxSpec.w) {                                          // sized once per bubble
      var dpr = moodDpr();
      var w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
      if (!w || !h) return;
      cv.width = mxSpec.w = w; cv.height = mxSpec.h = h;
      mxSpec.ctx = cv.getContext('2d');
      // a soft dark chin under the bars (the canvas is round), so they read on any cover
      mxSpec.bed = mxSpec.ctx.createLinearGradient(0, h * .46, 0, h);
      mxSpec.bed.addColorStop(0, 'rgba(4, 8, 16, 0)');
      mxSpec.bed.addColorStop(1, 'rgba(4, 8, 16, .66)');
    }
    var ctx = mxSpec.ctx, W = mxSpec.w, H = mxSpec.h, cover = mode === 'cover';
    ctx.clearRect(0, 0, W, H);
    if (cover) { ctx.fillStyle = mxSpec.bed; ctx.fillRect(0, H * .46, W, H * .54); }
    // whole pixels, so the thin bars stay crisp on a plain screen; one path, one fill
    var bw = Math.max(2, Math.round(W * .075)), gap = Math.max(1, Math.round(bw * .8));
    var count = n * 2 - 1, x0 = Math.round((W - (count * bw + (count - 1) * gap)) / 2);
    var span = cover ? H * .3 : H * .5, base = Math.round(H * .8), mid = H / 2;
    ctx.fillStyle = mxSpecFill(ctx, H, cover);
    ctx.beginPath();
    for (i = 0; i < count; i++) {
      var d = Math.abs(i - (n - 1)), lv = mode === 'rest' ? 0 : bars[d] * MX_SPEC_DOME[d];
      var bh = Math.max(bw, Math.round(bw + lv * (span - bw))), x = x0 + i * (bw + gap);
      var y = cover ? base - bh : Math.round(mid - bh / 2);  // over a cover from its edge up, alone from the middle out
      if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, bw / 2); else ctx.rect(x, y, bw, bh);
    }
    ctx.fill();
    mxSpec.drawn = mode;
  }
  if (MX) {
    document.addEventListener('minka-shift-radio', function (e) {
      var st = e.detail || {}, on = !!(st.playing && st.name), art = mxRadioArt(st.cover) || mxRadioArt(st.logo);
      var tint = /^#[0-9a-f]{6}$/i.test(st.tint || '') ? st.tint : '';
      if (tint !== mxRadio.tint) {                            // a new song's colour: the next tick repaints
        mxRadio.tint = tint;
        if (mxSpec.drawn) mxSpec.drawn = 'stale';
      }
      if (on === mxRadio.on && art === mxRadio.art && (st.name || '') === mxRadio.name) return;
      mxRadio = { on: on, art: art, name: st.name || '', tint: tint };
      var ring = list.querySelector('.rg-feedback-card [data-rg-ring]');
      if (ring) placeMoodStaffMx(ring);
    });
    list.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.rg-mood-radio-orb')) return;
      e.preventDefault();
      try { window.parent.postMessage({ type: 'minka-shift-radio-control', action: 'open' }, location.origin); } catch (_e) {}
    });
  }
  /* Text in a moving bubble trembles: at every tick the bubble is drawn a
     fraction of a pixel further on and the browser snaps letters to whole
     pixels, while the glass slides smoothly (measured: the emoji jumped up to
     a screen pixel against its glass). Pictures are not snapped, so each
     bubble's emoji or initials is drawn once into a small canvas of the same
     look (font, colour, shadows) that rides with the glass. One drawing per
     face and size, copied into every bubble that shows it. */
  var mxGlyphCache = {};
  function mxGlyphShadows(value) {
    if (!value || value === 'none') return [];
    return value.split(/,(?![^(]*\))/).map(function (part) {
      var color = (part.match(/rgba?\([^)]*\)|#[0-9a-f]+/i) || ['transparent'])[0];
      var len = (part.replace(color, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
      return { color: color, x: len[0] || 0, y: len[1] || 0, blur: len[2] || 0 };
    });
  }
  function mxGlyphDraw(g) {
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    if (!ctx) return null;
    var shadows = mxGlyphShadows(g.shadow), size = g.size, dpr = g.dpr;
    ctx.font = g.font;
    if (g.spacing !== 'normal' && 'letterSpacing' in ctx) ctx.letterSpacing = g.spacing;
    var m = ctx.measureText(g.text);
    var w = m.width, h = g.lineH;
    var pad = Math.ceil(size * .3 + shadows.reduce(function (a, s) { return Math.max(a, s.blur + Math.abs(s.x) + Math.abs(s.y)); }, 0));
    var cw = Math.ceil(w) + pad * 2, ch = Math.ceil(h) + pad * 2;
    cv.width = Math.ceil(cw * dpr);
    cv.height = Math.ceil(ch * dpr);
    ctx.scale(dpr, dpr);
    ctx.font = g.font;                                      // resizing the canvas reset the state
    if (g.spacing !== 'normal' && 'letterSpacing' in ctx) ctx.letterSpacing = g.spacing;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // the same baseline as the line box: half the leading above the ascent
    var asc = Math.round(m.fontBoundingBoxAscent || size * .8), desc = Math.round(m.fontBoundingBoxDescent || size * .2);
    var x = pad + Math.ceil(w) / 2, y = pad + (h - asc - desc) / 2 + asc;
    if (g.ink) {
      // an emoji: by the picture actually drawn, not by the font's line box. A wide low picture (the game pad)
      // sits low in its letter box and stood 2.7 px under the disc's middle (measured; the user saw it). The
      // font's own ink numbers are no better for colour glyphs (they moved the tall ones up by 1 to 1.6 px), so
      // the picture is drawn once on a spare canvas and its real edges are read. Once per emoji and size: the
      // result is kept (mxGlyphCache). Initials stay on their baseline, so two letters never stand at two heights.
      var probe = document.createElement('canvas'), pc = probe.getContext('2d', { willReadFrequently: true });
      probe.width = cv.width; probe.height = cv.height;
      if (pc) {
        pc.scale(dpr, dpr); pc.font = g.font; pc.textAlign = 'center'; pc.textBaseline = 'alphabetic';
        pc.fillText(g.text, x, y);
        var px = pc.getImageData(0, 0, probe.width, probe.height).data, W0 = probe.width, x0 = W0, x1 = -1, y0 = probe.height, y1 = -1;
        for (var q = 3, n = px.length; q < n; q += 4) if (px[q] > 40) { var k = (q - 3) / 4, cx = k % W0, cy = (k - cx) / W0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
        if (x1 >= x0 && y1 >= y0) {
          var lim = pad - 1;                                 // (the canvas has that much room on every side)
          x += Math.max(-lim, Math.min(lim, (W0 - (x0 + x1 + 1)) / 2 / dpr));
          y += Math.max(-lim, Math.min(lim, (probe.height - (y0 + y1 + 1)) / 2 / dpr));
        }
      }
    }
    ctx.fillStyle = g.color;
    // the shadows alone (the text of those passes lands out of sight), last one lowest, like CSS
    var away = cw + 40;
    for (var i = shadows.length - 1; i >= 0; i--) {
      var s = shadows[i];
      ctx.shadowColor = s.color;
      ctx.shadowBlur = s.blur * dpr;
      ctx.shadowOffsetX = (s.x + away) * dpr;
      ctx.shadowOffsetY = s.y * dpr;
      ctx.fillText(g.text, x - away, y);
    }
    ctx.shadowColor = 'transparent';
    ctx.fillText(g.text, x, y);
    return { cv: cv, w: w, h: h, pad: pad, cw: cw, ch: ch };
  }
  // Canvas pixels per css px: the screen's ratio times the mood card's own size (the layout's slider scales the
  // card, card-layout.js __mkMoodScale). Sized by the screen alone, an enlarged mood on a 1x Windows monitor was blurred.
  function moodDpr() { return Math.min(3, (window.devicePixelRatio || 1) * (window.__mkMoodScale || 1)); }
  function mxGlyphs(people) {
    var dpr = moodDpr(), jobs = [];
    people.forEach(function (person) {                     // read everything first, then write
      var span = person.querySelector('.rg-mood-person-emoji');
      if (!span) return;
      var text = span.__mxText != null ? span.__mxText : span.textContent;
      if (!text) return;
      var cs = getComputedStyle(span);
      if (cs.display === 'none') return;
      var size = parseFloat(cs.fontSize) || 0;
      if (!size) return;
      var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + size + 'px ' + cs.fontFamily;
      var g = {
        text: text, font: font, size: size, dpr: dpr, spacing: cs.letterSpacing,
        lineH: parseFloat(cs.lineHeight) || size, color: cs.webkitTextFillColor || cs.color, shadow: cs.textShadow,
        ink: !person.classList.contains('is-initials')      // an emoji is centred by its picture (mxGlyphDraw)
      };
      g.key = [text, font, g.spacing, g.lineH, g.color, g.shadow, dpr, g.ink].join('|');
      if (span.__mxKey === g.key) return;
      if (document.fonts && document.fonts.check && !document.fonts.check(font, text)) {
        document.fonts.load(font, text).then(function () { if (person.isConnected) mxGlyphs([person]); }, function () {});
        return;                                             // the letters as text until their font is in
      }
      jobs.push({ span: span, g: g });
    });
    jobs.forEach(function (job) {
      var g = job.g, span = job.span;
      var d = mxGlyphCache[g.key] || (mxGlyphCache[g.key] = mxGlyphDraw(g));
      if (!d) return;
      var cv = document.createElement('canvas');
      cv.className = 'rg-mood-person-glyph';
      cv.width = d.cv.width;
      cv.height = d.cv.height;
      var ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(d.cv, 0, 0);
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:absolute;left:' + (-d.pad) + 'px;top:' + (-d.pad) + 'px;width:' + d.cw + 'px;height:' + d.ch + 'px;pointer-events:none';
      span.__mxText = g.text;
      span.__mxKey = g.key;
      span.style.width = Math.ceil(d.w) + 'px';            // the box the text had, so nothing moves
      span.style.height = d.h + 'px';
      span.replaceChildren(cv);
    });
  }
  // The face and stage sizes come from a ResizeObserver (read where layout is
  // already clean): placing the ring on load and on every day switch read them
  // straight after the card was rebuilt, a forced layout of the whole page each
  // time. Until the first size is known the ring waits for it (same frame,
  // before paint); a size change places it again.
  var mxSizeRo = null, mxRing = null;
  function mxSize(el) {
    if (!el) return 0;
    if (el.__mxSize == null && typeof ResizeObserver === 'function') {
      if (!mxSizeRo) mxSizeRo = new ResizeObserver(function (entries) {
        var moved = false;
        entries.forEach(function (e) {
          var t = e.target, v = t.classList.contains('rg-mood-glass-lens') ? t.offsetWidth : t.clientWidth;
          if (t.__mxSize !== v) { t.__mxSize = v; moved = true; }
        });
        if (moved && mxRing && mxRing.isConnected) placeMoodStaffMx(mxRing);
      });
      if (!el.__mxSizeObserved) { el.__mxSizeObserved = true; mxSizeRo.observe(el); }
      return -1;
    }
    return el.__mxSize != null ? el.__mxSize : (el.classList.contains('rg-mood-glass-lens') ? el.offsetWidth : el.clientWidth);
  }
  // the layout slider resized the mood: the faces and the spectrum redraw at its new size (moodDpr)
  window.addEventListener('mk-card-layout', function () { mxSpec.w = 0; if (mxRing && mxRing.isConnected) placeMoodStaffMx(mxRing); });
  function placeMoodStaffMx(ring) {
    var card = ring && ring.closest('.rg-feedback-card');
    var stage = card && card.querySelector('.rg-mood-stage');
    if (!stage) return;
    mxRing = ring;
    var lens = card.querySelector('.rg-mood-glass-lens');
    var lensSize = lens ? mxSize(lens) : 0, stageSize = mxSize(stage);
    if (lensSize < 0 || stageSize < 0) return;           // placed by the observer, before paint
    var d = lensSize || 124;                             // layout size, unaffected by the tap pop
    mxRadioOrb(ring);
    var people = [].slice.call(ring.querySelectorAll('.rg-mood-person'));
    var n = people.length;
    var W = stageSize || 300;
    // Busy shifts get smaller glass, so the ring never crowds.
    var big = n > 10 ? 34 : n > 7 ? 38 : 42, small = big - 14;
    var rx = Math.min(W / 2 - 24, 136);
    // Tall enough that the far side passes above the face, never across it.
    var ry = Math.round(Math.max(d / 2 + small / 2 + 6, rx * .6));
    var geo = { faceY: MX_FACE_Y, faceD: d, stageH: MX_FACE_Y + MX_BELOW, rx: rx, ry: ry, cyRing: 4, groundGap: 6 };  // the curve's floor; "Novērtē maiņu" follows right under it
    card.__mx = geo;
    card.style.setProperty('--mx-face-y', geo.faceY + 'px');
    card.style.setProperty('--mx-stage-h', geo.stageH + 'px');
    var step = n ? 360 / n : 0, phase = 90 + step / 2;  // nobody sits right at the bottom
    people.forEach(function (person) {
      person.hidden = false;
      // no hover tooltips on the stage; the name stays for screen readers
      if (person.title) { person.setAttribute('aria-label', person.title); person.removeAttribute('title'); }
      person.style.setProperty('--rg-person-size', big + 'px');     // depth is the scale
      person.style.setProperty('--rg-person-z', '9');
      person.style.setProperty('--rg-bubble-squash', '1');
      person.style.setProperty('--rg-bubble-roll', '0deg');
      person.style.setProperty('--rg-bubble-content-x', '1');
      mxMoons(person, person.__mxCoffee, big);
    });
    if (MB) mbColumns(people, W, big, d);   // (first: it may make the glass smaller, and the letters follow its size)
    mxGlyphs(people);
    if (!MB) orbitSpin(people, geo, big, small, phase, step);
    if (orbit.stage !== stage && typeof IntersectionObserver === 'function') {
      if (orbit.io) orbit.io.disconnect();
      orbit.stage = stage;
      orbit.io = new IntersectionObserver(function (entries) {
        orbit.offscreen = !entries[entries.length - 1].isIntersecting;
        orbitHold(orbit.offscreen || document.hidden);
      });
      orbit.io.observe(stage);
      // Minimised or another tab: nothing turns in the background.
      document.addEventListener('visibilitychange', function () { orbitHold(orbit.offscreen || document.hidden); });
    }
    if (window.MinkaMoodTrend) window.MinkaMoodTrend.paint(card);
  }
  function placeMoodStaff(ring) {
    if (afterParse('place', function () { if (ring && ring.isConnected) placeMoodStaff(ring); })) return;
    if (MX) { placeMoodStaffMx(ring); return; }
    var wrap = ring && ring.parentElement;
    var blob = wrap && wrap.querySelector('.rg-mood-blob');
    var people = ring ? [].slice.call(ring.querySelectorAll('.rg-mood-person')) : [];
    if (!blob || !people.length) return;
    var blobRect = blob.getBoundingClientRect();
    var blobSize = blobRect.width || 100;
    var card = ring.closest('.rg-feedback-card');
    // Noskaņa X: the scatter stays inside the sky window, never under the
    // heading or the faces below it.
    var cardRect = (MX && card.querySelector('.rg-mood-stage') || card).getBoundingClientRect();
    var cx = blobRect.left + blobRect.width / 2;
    var cy = blobRect.top + blobRect.height / 2;
    var bounds = {
      l: cardRect.left - cx + 7, r: cardRect.right - cx - 7,
      t: cardRect.top - cy + 7, b: cardRect.bottom - cy - 7
    };
    var count = people.length;
    var baseSize = Math.max(23, Math.min(37, blobSize * (count > 9 ? .21 : count > 6 ? .245 : .285)));
    // Leave the horizontal centre clear for Nogurums and Kafija. People are
    // distributed over two open arcs instead of colliding with those pills.
    var topCount = Math.ceil(count / 2);
    var bottomCount = count - topCount;
    // No staff token may touch the central mood face. Depth is expressed with
    // size/opacity only; the centre remains an absolute exclusion zone.
    var centreTouchIndex = -1;
    // Alternate between the outer left/right slots first. Keeping the two
    // inner-bottom slots for last leaves a clean gap under the face.
    var bottomAngles = [42, 138, 68, 112, 24, 156, 90];
    /* A busy nine-person shift does not fit on one circular orbit without
       shrinking or hiding the final tokens. A deliberately uneven, fixed
       constellation uses the safe space around the face: everyone remains
       visible without turning the bubbles into obvious rows. */
    var useBusyRows = count >= 5;
    var busyRowMax = Math.max(topCount, bottomCount);
    var busyBaseSize = useBusyRows
      ? Math.max(30, Math.min(38, (bounds.r - bounds.l) / Math.max(1, busyRowMax * 1.42)))
      : 0;
    var staffOccupied = [];
    function nodeBox(node, pad) {
      if (!node) return null;
      var rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        l: rect.left - cx - pad, r: rect.right - cx + pad,
        t: rect.top - cy - pad, b: rect.bottom - cy + pad
      };
    }
    function hitsAny(box, boxes) {
      if (box.l < bounds.l || box.r > bounds.r || box.t < bounds.t || box.b > bounds.b) return true;
      return boxes.some(function (other) {
        return box.l < other.r && other.l < box.r && box.t < other.b && other.t < box.b;
      });
    }
    card.querySelectorAll('.rg-feedback-card-title, .rg-mood-side, .rg-mood-label, .rg-mood-now, .rg-pulse-taps, .rg-trend, .rg-month, .rg-feedback-card-actions, .rg-bmc-qrblock')
      .forEach(function (node) {
        var protectedText = node.classList.contains('rg-mood-label') || node.classList.contains('rg-mood-now') || node.classList.contains('rg-feedback-card-title');
        var box = nodeBox(node, protectedText ? 12 : 6);
        if (box) staffOccupied.push(box);
      });
    var faceBox = nodeBox(blob, 5);
    people.forEach(function (person, index) {
      var depth = MOOD_PERSON_DEPTHS[index % MOOD_PERSON_DEPTHS.length];
      var view = MOOD_BUBBLE_VIEWS[index % MOOD_BUBBLE_VIEWS.length];
      var onTop = index < topCount;
      var arcIndex = onTop ? index : index - topCount;
      var arcCount = onTop ? topCount : bottomCount;
      var degrees;
      if (onTop) {
        degrees = arcCount < 2 ? -90 : -150 + 120 * arcIndex / (arcCount - 1);
      } else {
        // Leave the bottom centre visually open under the face.
        degrees = bottomAngles[arcIndex % bottomAngles.length];
      }
      // Static perspective comes from size and distance, not motion. Keep the
      // foreground/background contrast strong but below the point where the
      // larger glass rims consume every free slot on a busy shift.
      var size = Math.max(28, Math.min(48, baseSize * (2.00 - depth * .75)));
      // Three deliberate depth planes use size, opacity and stacking. Only the
      // single selected token above the orb may graze its outer rim; side and
      // bottom tokens must stay completely visible.
      var isFar = depth >= .62;
      var isNear = depth <= .15;
      var canTouchCentre = index === centreTouchIndex;
      var baseRadius = canTouchCentre
        ? blobSize * .50 + size * .50 - 1
        : isNear
          ? blobSize * .50 + size * .54 + 9
          : blobSize * .50 + size * .54 + 11 + depth * 5;
      var coffeeExtra = person.querySelector('.rg-mood-person-coffee') ? 7 : 2;
      var chosen = null;
      if (MX) size = Math.min(size, 40);
      if (useBusyRows) {
        size = Math.max(32, Math.min(MX ? 40 : 46, busyBaseSize * (1.25 - depth * .48)));
        var busyVisualHalf = size * .59 + (coffeeExtra > 2 ? 4 : 0);
        var busyHalfWidth = Math.max(1, Math.min(-bounds.l, bounds.r) - busyVisualHalf);
        var busyTopX = arcCount === 5
          ? [-1, -.58, -.15, .38, 1]
          : arcCount === 4 ? [-1, -.35, .35, 1] : [-.78, 0, .78];
        var busyTopY = arcCount === 5
          ? [58, 0, 4, 10, 62]
          : arcCount === 4 ? [58, 0, 10, 62] : [44, 0, 48];
        var busyBottomX = arcCount === 4
          ? [-1, -.64, .64, 1]
          : arcCount === 3 ? [-.84, -.52, .55] : [-1, 1];
        var busyBottomY = arcCount === 4
          ? [-34, 12, 2, 16]
          : arcCount === 3 ? [-31, -10, -10] : [-18, 12];
        var busyXFactor = onTop
          ? busyTopX[Math.min(arcIndex, busyTopX.length - 1)]
          : busyBottomX[Math.min(arcIndex, busyBottomX.length - 1)];
        var busyYOffset = onTop
          ? busyTopY[Math.min(arcIndex, busyTopY.length - 1)]
          : busyBottomY[Math.min(arcIndex, busyBottomY.length - 1)];
        var busyX = busyXFactor * busyHalfWidth;
        var busyY = onTop
          ? bounds.t + busyVisualHalf + busyYOffset
          : blobSize * .50 + busyVisualHalf + busyYOffset;
        /* The constellation is only an anchor map. Validate each anchor
           against controls and already placed people, then nudge locally.
           This keeps the organic layout without ever stacking glass or
           hiding a coffee count behind the fatigue pill. */
        var busyNudges = [
          [0, 0], [0, -14], [-14, 0], [14, 0], [0, 14],
          [-18, -12], [18, -12], [-22, 14], [22, 14],
          [0, -28], [-34, 0], [34, 0], [0, 28]
        ];
        for (var busyAttempt = 0; busyAttempt < busyNudges.length && !chosen; busyAttempt++) {
          var busyCandidateX = busyX + busyNudges[busyAttempt][0];
          var busyCandidateY = busyY + busyNudges[busyAttempt][1];
          var busyBox = {
            l: busyCandidateX - busyVisualHalf, r: busyCandidateX + busyVisualHalf,
            t: busyCandidateY - busyVisualHalf, b: busyCandidateY + busyVisualHalf
          };
          var busyHitsCentre = faceBox
            && busyBox.l < faceBox.r && faceBox.l < busyBox.r
            && busyBox.t < faceBox.b && faceBox.t < busyBox.b;
          if (!busyHitsCentre && !hitsAny(busyBox, staffOccupied)) {
            chosen = { x: busyCandidateX, y: busyCandidateY, box: busyBox };
          }
        }
      }
      var angleOffsets = [0, -8, 8, -16, 16, -24, 24];
      var radiusOffsets = [0, 9, 18, -5, 27, 36, 45];
      for (var ri = 0; ri < radiusOffsets.length && !chosen; ri++) {
        for (var ai = 0; ai < angleOffsets.length; ai++) {
          var candidateAngle = (degrees + angleOffsets[ai]) * Math.PI / 180;
          var candidateRadius = baseRadius + radiusOffsets[ri];
          var x = Math.cos(candidateAngle) * candidateRadius;
          var y = Math.sin(candidateAngle) * candidateRadius;
          // The transparent lens extends beyond the token box. Reserve that
          // visible rim here so two glass shells never overlap.
          var halfW = size * .66 + coffeeExtra + 3;
          var halfH = size * .66 + coffeeExtra + 3;
          var candidateBox = { l: x - halfW, r: x + halfW, t: y - halfH, b: y + halfH };
          var hitsCentre = !canTouchCentre && faceBox
            && candidateBox.l < faceBox.r && faceBox.l < candidateBox.r
            && candidateBox.t < faceBox.b && faceBox.t < candidateBox.b;
          if (!hitsCentre && !hitsAny(candidateBox, staffOccupied)) {
            chosen = { x: x, y: y, box: candidateBox };
            break;
          }
        }
      }
      if (!chosen) {
        // Nine-person days can fill every regular orbit slot. Use a seeded
        // free-space search inside the same card instead of falling back onto
        // another employee or the heading.
        var personSeed = moodScatterSeed(person.title || index);
        for (var personAttempt = 0; personAttempt < 720; personAttempt++) {
          personSeed = (Math.imul(personSeed, 1664525) + 1013904223) >>> 0;
          var personRx = personSeed / 4294967296;
          personSeed = (Math.imul(personSeed, 1664525) + 1013904223) >>> 0;
          var personRy = personSeed / 4294967296;
          var personHalf = size * .66 + coffeeExtra + 3;
          var personX = bounds.l + personHalf + personRx * Math.max(1, bounds.r - bounds.l - personHalf * 2);
          var personY = bounds.t + personHalf + personRy * Math.max(1, bounds.b - bounds.t - personHalf * 2);
          var freeBox = {
            l: personX - personHalf, r: personX + personHalf,
            t: personY - personHalf, b: personY + personHalf
          };
          var freeHitsCentre = !canTouchCentre && faceBox
            && freeBox.l < faceBox.r && faceBox.l < freeBox.r
            && freeBox.t < faceBox.b && faceBox.t < freeBox.b;
          if (!freeHitsCentre && !hitsAny(freeBox, staffOccupied)) {
            chosen = { x: personX, y: personY, box: freeBox };
            break;
          }
        }
      }
      if (!chosen) {
        // Never fall back to a colliding orbit slot. On a packed shift, retry
        // this token compactly over the whole card; overlap is worse than a
        // slightly smaller far-away object.
        size = Math.min(size, 32);
        var compactSeed = moodScatterSeed((person.title || index) + ':compact');
        for (var compactPersonAttempt = 0; compactPersonAttempt < 1200; compactPersonAttempt++) {
          compactSeed = (Math.imul(compactSeed, 1664525) + 1013904223) >>> 0;
          var compactPersonRx = compactSeed / 4294967296;
          compactSeed = (Math.imul(compactSeed, 1664525) + 1013904223) >>> 0;
          var compactPersonRy = compactSeed / 4294967296;
          var compactPersonHalf = size * .68 + coffeeExtra + 3;
          var compactPersonX = bounds.l + compactPersonHalf + compactPersonRx * Math.max(1, bounds.r - bounds.l - compactPersonHalf * 2);
          var compactPersonY = bounds.t + compactPersonHalf + compactPersonRy * Math.max(1, bounds.b - bounds.t - compactPersonHalf * 2);
          var compactPersonBox = {
            l: compactPersonX - compactPersonHalf, r: compactPersonX + compactPersonHalf,
            t: compactPersonY - compactPersonHalf, b: compactPersonY + compactPersonHalf
          };
          var compactHitsCentre = !canTouchCentre && faceBox
            && compactPersonBox.l < faceBox.r && faceBox.l < compactPersonBox.r
            && compactPersonBox.t < faceBox.b && faceBox.t < compactPersonBox.b;
          if (!compactHitsCentre && !hitsAny(compactPersonBox, staffOccupied)) {
            chosen = { x: compactPersonX, y: compactPersonY, box: compactPersonBox };
            break;
          }
        }
      }
      if (!chosen) {
        /* Deterministic exhaustive fallback. It is intentionally allowed to
           reduce to 30px, but never to overlap another token or the face. */
        size = 30;
        var fallbackHalf = size * .68 + coffeeExtra + 3;
        for (var fallbackY = bounds.t + fallbackHalf; fallbackY <= bounds.b - fallbackHalf && !chosen; fallbackY += 5) {
          for (var fallbackX = bounds.l + fallbackHalf; fallbackX <= bounds.r - fallbackHalf; fallbackX += 5) {
            var fallbackBox = {
              l: fallbackX - fallbackHalf, r: fallbackX + fallbackHalf,
              t: fallbackY - fallbackHalf, b: fallbackY + fallbackHalf
            };
            var fallbackHitsCentre = faceBox
              && fallbackBox.l < faceBox.r && faceBox.l < fallbackBox.r
              && fallbackBox.t < faceBox.b && faceBox.t < fallbackBox.b;
            if (!fallbackHitsCentre && !hitsAny(fallbackBox, staffOccupied)) {
              chosen = { x: fallbackX, y: fallbackY, box: fallbackBox };
              break;
            }
          }
        }
      }
      if (!chosen) {
        /* Safety invariant: an impossible layout must never cover the face or
           another person. The busy-card height makes this unreachable for the
           supported 14-person maximum; QA checks every calendar date. */
        person.hidden = true;
        return;
      }
      person.hidden = false;
      person.style.setProperty('--rg-person-size', size.toFixed(1) + 'px');
      person.style.setProperty('--rg-x', chosen.x.toFixed(1) + 'px');
      person.style.setProperty('--rg-y', chosen.y.toFixed(1) + 'px');
      person.style.setProperty('--rg-person-opacity', (.98 - depth * .24).toFixed(2));
      person.style.setProperty('--rg-person-z', String(canTouchCentre || isNear ? 9 : isFar ? 2 : 5));
      person.style.setProperty('--rg-bubble-squash', String(view[0]));
      person.style.setProperty('--rg-bubble-roll', view[1] + 'deg');
      person.style.setProperty('--rg-bubble-content-x', (1 / Math.sqrt(view[0])).toFixed(3));
      if (chosen.box) staffOccupied.push(chosen.box);
    });
    var coffeeSources = [].slice.call(ring.querySelectorAll('.rg-mood-coffee-orbit'));
    if (!coffeeSources.length) return;
    var occupied = [];
    function addOccupied(node, pad) {
      if (!node) return;
      var rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var box = {
        l: rect.left - cx - pad, r: rect.right - cx + pad,
        t: rect.top - cy - pad, b: rect.bottom - cy + pad
      };
      occupied.push(box);
    }
    people.forEach(function (person) {
      addOccupied(person, Math.max(8, person.getBoundingClientRect().width * .18));
    });
    card.querySelectorAll('.rg-feedback-card-title, .rg-mood-side, .rg-mood-label, .rg-mood-now, .rg-pulse-taps, .rg-trend, .rg-month, .rg-feedback-card-actions, .rg-bmc-qrblock')
      .forEach(function (node) { addOccupied(node, 4); });
    addOccupied(blob, 4);
    function collidesWith(box, boxes) {
      if (box.l < bounds.l || box.r > bounds.r || box.t < bounds.t || box.b > bounds.b) return true;
      return boxes.some(function (other) {
        return box.l < other.r && other.l < box.r && box.t < other.b && other.t < box.b;
      });
    }
    var placements = [];
    /* Keep the scatter organic without allowing a seeded random run to dump
       every coffee source into one half of the card. Each source first gets a
       deterministic, pseudo-random quadrant; if that quadrant is full it may
       use the rest of the same half, and only then the whole free card. */
    var spreadSeed = moodScatterSeed(coffeeSources.map(function (source) {
      return source.dataset.rgCoffeeKey || '';
    }).join('|') + ':' + people.length);
    var verticalPhase = spreadSeed & 1;
    var horizontalPhase = (spreadSeed >>> 1) & 1;
    coffeeSources.forEach(function (source, index) {
      var depth = MOOD_PERSON_DEPTHS[(index + 4) % MOOD_PERSON_DEPTHS.length];
      var seed = moodScatterSeed(source.dataset.rgCoffeeKey || index);
      var chosen = null;
      function findCoffeeSlot(xMin, xMax, yMin, yMax, attempts, fixedSize) {
        if (!(xMax > xMin && yMax > yMin)) return null;
        for (var attempt = 0; attempt < attempts; attempt++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          var rx = seed / 4294967296;
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          var ry = seed / 4294967296;
          var x = xMin + rx * (xMax - xMin);
          var y = yMin + ry * (yMax - yMin);
          var distance = Math.sqrt(x * x + y * y);
          var near = Math.max(0, Math.min(1, 1 - (distance - blobSize * .56) / (blobSize * .92)));
          var size = fixedSize || Math.max(17, Math.min(40, 39 - depth * 23 + near));
          // The count sits just beside the SVG; this envelope matches the real
          // rendered badge closely without wasting most of the available gaps.
          var halfW = size / 2 + 10;
          var halfH = size / 2 + 4;
          var box = { l: x - halfW, r: x + halfW, t: y - halfH, b: y + halfH };
          if (!collidesWith(box, occupied)) return { x: x, y: y, box: box, size: size };
        }
        return null;
      }
      var xAllMin = bounds.l + 22;
      var xAllMax = bounds.r - 22;
      var yAllMin = bounds.t + 18;
      var yAllMax = bounds.b - 18;
      var wantsTop = (index + verticalPhase) % 2 === 0;
      var wantsLeft = (Math.floor(index / 2) + horizontalPhase) % 2 === 0;
      var xHalfMin = wantsLeft ? xAllMin : Math.max(8, xAllMin);
      var xHalfMax = wantsLeft ? Math.min(-8, xAllMax) : xAllMax;
      var yHalfMin = wantsTop ? yAllMin : Math.max(10, yAllMin);
      var yHalfMax = wantsTop ? Math.min(-10, yAllMax) : yAllMax;
      chosen = findCoffeeSlot(xHalfMin, xHalfMax, yHalfMin, yHalfMax, 180);
      if (!chosen) {
        chosen = findCoffeeSlot(xAllMin, xAllMax, yHalfMin, yHalfMax, 320);
      }
      if (!chosen) {
        chosen = findCoffeeSlot(xAllMin, xAllMax, yHalfMin, yHalfMax, 480, 19);
      }
      // Packed shifts may exhaust their assigned half. The final pass keeps
      // every source visible, but clustering is now the fallback, not default.
      if (!chosen) chosen = findCoffeeSlot(xAllMin, xAllMax, yAllMin, yAllMax, 640);
      if (!chosen) {
        // Preserve every source on the very fullest days: retry only that
        // badge a little smaller before considering it impossible to place.
        for (var compactAttempt = 0; compactAttempt < 720; compactAttempt++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          var compactRx = seed / 4294967296;
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          var compactRy = seed / 4294967296;
          var compactSize = 19;
          var compactHalfW = compactSize / 2 + 9;
          var compactHalfH = compactSize / 2 + 4;
          var compactX = bounds.l + 20 + compactRx * Math.max(1, bounds.r - bounds.l - 40);
          var compactY = bounds.t + 16 + compactRy * Math.max(1, bounds.b - bounds.t - 32);
          var compactBox = {
            l: compactX - compactHalfW, r: compactX + compactHalfW,
            t: compactY - compactHalfH, b: compactY + compactHalfH
          };
          if (!collidesWith(compactBox, occupied)) {
            chosen = { x: compactX, y: compactY, box: compactBox, size: compactSize };
            break;
          }
        }
      }
      if (!chosen) {
        source.hidden = true;
        return;
      }
      source.hidden = false;
      occupied.push(chosen.box);
      placements.push({ source: source, size: chosen.size, depth: depth, x: chosen.x, y: chosen.y });
    });
    placements.forEach(function (placement) {
      var source = placement.source;
      source.style.setProperty('--rg-coffee-size', placement.size.toFixed(1) + 'px');
      source.style.setProperty('--rg-x', placement.x.toFixed(1) + 'px');
      source.style.setProperty('--rg-y', placement.y.toFixed(1) + 'px');
      source.style.setProperty('--rg-coffee-opacity', (.99 - placement.depth * .42).toFixed(2));
      source.style.setProperty('--rg-coffee-z', String(Math.round((1 - placement.depth) * 8) + 1));
    });
  }
  // energy that is left (the default) or the fatigue as before: the switch is the team's number (js/page/mk-outline.js keeps it)
  function moodEnergyView() { return !window.MkOutline || !window.MkOutline.energyView || window.MkOutline.energyView(); }
  function buildMoodStaff(ring, staff, coffeeSources) {
    var moodCard = ring && ring.closest('.rg-feedback-card');
    var staffList = staff || [];
    if (moodCard) {
      /* Five people already consume every safe corner around the face at the
         wide full-PWA breakpoint. Expand from five onward so the fifth worker
         always receives a real slot instead of reaching the hidden fallback. */
      moodCard.classList.toggle('rg-busy-staff', staffList.length >= 5);
      moodCard.classList.toggle('rg-six-staff', staffList.length === 6);
      moodCard.classList.toggle('rg-super-busy-staff', staffList.length >= 7
        && staffList.filter(function (person) { return Number(person.coffee) > 0; }).length >= 4);
    }
    var fragment = document.createDocumentFragment();
    staffList.slice(0, 14).forEach(function (person) {
      var item = document.createElement('span');
      item.className = 'rg-mood-person' + (person.role === 'rd' ? ' is-rd' : '') + (!person.emoji ? ' is-initials' : '');
      item.setAttribute('data-rg-worker', person.name || '');
      item.title = person.name + (person.coffee ? ' · kafija ×' + person.coffee : '');
      item.__mxCoffee = person.coffeeSources || [];
      if (Number.isFinite(person.fatigue)) {
        var fatigueLevel = Math.max(0, Math.min(100, Number(person.fatigue) || 0));
        item.style.setProperty('--rg-person-fatigue', moodFatigueColor(person.fatigue));
        item.style.setProperty('--rg-person-fatigue-rgb', moodFatigueRgb(person.fatigue));
        item.style.setProperty('--rg-person-fatigue-level', fatigueLevel.toFixed(1) + '%');
        item.style.setProperty('--rg-person-liquid-rgb', moodPersonLiquidRgb(person.fatigue));
        var boosted = Math.max(0, Math.min(100 - fatigueLevel, Number(person.boost) || 0));
        item.style.setProperty('--mb-pf', fatigueLevel.toFixed(0));   // B: the ring round the person, as the side card's line
      }
      var glass = document.createElement('span');
      glass.className = 'rg-mood-person-glass';
      var liquidVessel = document.createElement('i');
      liquidVessel.className = 'rg-mood-person-liquid-vessel';
      var liquid = document.createElement('i');
      liquid.className = 'rg-mood-person-liquid';
      liquidVessel.appendChild(liquid);
      var identity = document.createElement('span');
      identity.className = 'rg-mood-person-emoji';
      var pic3d = person.emoji && window.MinkaEmoji3D && window.MinkaEmoji3D.html(person.emoji, false, 'rg-mood-e3d');
      if (pic3d) { identity.innerHTML = pic3d; identity.classList.add('is-e3d'); }
      else identity.textContent = person.emoji || person.initials || '?';
      glass.appendChild(liquidVessel);
      glass.appendChild(identity);
      /* M3: the disc and the ring of the person's fatigue are ONE drawing with one coordinate system (the user
         measured the ring 2 px off the disc when they were two boxes): viewBox 184, both centred on 92,92; the
         disc r 68, the ring r 82 and 16 wide, so 6 between them all the way round (34 px disc: 4 px ring, 1.5 px
         gap). The ring is MkOutline's (js/page/mk-outline.js), as on the side cards' edges: one path from the
         top, clockwise; the fatigue, then the caffeine's part in the last drink's tone. */
      if (M3 && window.MkOutline) {
        // energy, as on the side cards: what is left of one's own (100 less the model's fatigue), then what the caffeine adds for now
        var fat = Number.isFinite(person.fatigue) ? Math.max(0, Math.min(100, person.fatigue)) : 100, pb = Math.max(0, Math.min(100 - fat, Number(person.boost) || 0)), en = moodEnergyView(), pf = en ? 100 - fat - pb : fat;
        if (Number.isFinite(person.fatigue)) item.title += en ? ' · enerģija ' + Math.round(100 - fat) + '%' + (pb ? ' (bāzes ' + Math.round(pf) + '%, kofeīns +' + Math.round(pb) + ')' : '') : ' · nogurums ' + Math.round(fat) + '%' + (pb ? ' (kofeīns uz laiku −' + Math.round(pb) + ')' : '');
        glass.insertAdjacentHTML('afterbegin', window.MkOutline.svg('<path d="M92 10A82 82 0 1 1 92 174A82 82 0 1 1 92 10" pathLength="100"/>', {
          cls: 'mb-arc', attrs: 'viewBox="0 0 184 184"', box: 'x="0" y="0" width="184" height="184"', before: '<circle class="d" cx="92" cy="92" r="68"/>',
          key: 'mb|' + person.key, pf: Math.round(pf), pb: Math.round(pb),
          marks: [{ at: 0, icon: 'bolt' }].concat(pb >= 4 ? [{ at: Math.round(pf) + Math.round(pb) / 2, icon: 'bean' }] : []),   // the same signs as on the side cards' edges
          tone: pb ? window.MkOutline.tone(window.__minkaCoffeeColor ? window.__minkaCoffeeColor(person.cafSrc) : '', moodFatigueColor(person.fatigue)) : null }));
        window.MkOutline.settle(glass);
      }
      item.appendChild(glass);
      if (person.coffee > 0) {
        var coffee = document.createElement('small');
        coffee.className = 'rg-mood-person-coffee';
        var cup = document.createElement('span');
        cup.className = 'rg-mood-person-coffee-source';
        cup.innerHTML = moodCupSvg();
        var cupCount = document.createElement('b');
        cupCount.textContent = String(person.coffee);
        cup.appendChild(cupCount);
        coffee.appendChild(cup);
        item.appendChild(coffee);
      }
      fragment.appendChild(item);
    });
    (MX ? [] : coffeeSources || []).slice(0, 7).forEach(function (source) {
      var item = document.createElement('span');
      item.className = 'rg-mood-coffee-orbit';
      item.dataset.rgCoffeeKey = source.key;
      item.title = (MOOD_SOURCE_NAMES[source.key] || source.key) + ': ' + source.count;
      item.innerHTML = moodSourceIcon(source.key);
      var count = document.createElement('b');
      count.textContent = String(source.count);
      item.appendChild(count);
      fragment.appendChild(item);
    });
    ring.replaceChildren(fragment);
    placeMoodStaff(ring);
    watchMoodGeometry(ring);
  }
  /* The ring is solved against the card's furniture (title, pills, curve,
     month line, rating row). When any of those changes size after the solve
     (fonts, late data, the curve), solve again: a bubble must never end up on
     top of text. Size changes only, debounced; nothing runs per frame. */
  var moodGeometryObserver = null, moodGeometryTimer = 0, moodGeometryCard = null;
  function watchMoodGeometry(ring) {
    var card = ring && ring.closest('.rg-feedback-card');
    if (!card || typeof ResizeObserver !== 'function' || card === moodGeometryCard) return;
    if (moodGeometryObserver) moodGeometryObserver.disconnect();
    moodGeometryCard = card;
    var first = true;
    moodGeometryObserver = new ResizeObserver(function () {
      if (first) { first = false; return; }          // the initial report is the solve we just did
      clearTimeout(moodGeometryTimer);
      moodGeometryTimer = setTimeout(function () {
        var refs = moodRefs();
        fitTrendUnderLabel(card, moodPreviewing);
        if (refs && refs.ring && refs.ring.firstChild && refs.ring.isConnected) placeMoodStaff(refs.ring);
      }, 120);
    });
    card.querySelectorAll('.rg-feedback-card-main, .rg-trend, .rg-month, .rg-pulse-taps, .rg-mood-stage').forEach(function (node) { moodGeometryObserver.observe(node); });
  }
  /* The curve is pulled up into the belt under the face (the -26px margin in
     mk-rg-pulse-v2.css). On some card sizes the mood label under the face
     ("Slikti", or the day's own note) sits lower than that belt, and then the
     label pill lay on top of "Novērtē maiņu". Pull up only as far as the
     label leaves room; with no label showing, the full pull-up stays.
     RG and /rad alike.
     A hover preview never moves anything: the faces sit under the curve, so
     pushing the curve down slid the face out from under the pointer, the
     preview ended, the curve came back and the card shook. While previewing,
     a label that has no room is hidden instead. */
  var moodPreviewing = false;
  function fitTrendUnderLabel(card, preview) {
    var trend = card && card.querySelector('.rg-trend');
    var label = card && card.querySelector('.rg-mood-label');
    // Noskaņa X: the label sits on the face and the curve lies behind it.
    if (!trend || !label || MX) return;
    label.style.visibility = '';
    if (preview) {
      if (getComputedStyle(label).opacity === '0') return;
      var labRect = label.getBoundingClientRect();
      var headRect = (trend.querySelector('.rg-trend-head') || trend).getBoundingClientRect();
      if (labRect.height && labRect.bottom + 6 > headRect.top) label.style.visibility = 'hidden';
      return;
    }
    trend.style.marginTop = '';
    if (getComputedStyle(label).opacity === '0') return;
    var lab = label.getBoundingClientRect();
    if (!lab.height) return;
    var head = (trend.querySelector('.rg-trend-head') || trend).getBoundingClientRect();
    var clash = lab.bottom + 6 - head.top;
    if (clash > 0) trend.style.marginTop = (parseFloat(getComputedStyle(trend).marginTop) + clash) + 'px';
  }
  var trendFitFrame = 0;
  function scheduleTrendFit(stage, preview) {
    cancelAnimationFrame(trendFitFrame);
    trendFitFrame = requestAnimationFrame(function () {
      var card = stage && stage.closest('.rg-feedback-card');
      if (!card) return;
      var before = card.querySelector('.rg-trend');
      var was = before ? before.style.marginTop : '';
      fitTrendUnderLabel(card, preview);
      // the curve moved: the ring was solved against its old place
      var refs = moodRefs();
      if (before && before.style.marginTop !== was && refs && refs.ring && refs.ring.firstChild) placeMoodStaff(refs.ring);
    });
  }
  // Every source gets its own place all the way around the blob — nothing is
  // ever collapsed into a "+N". Depth is what makes it read as an orbit rather
  // than a clock face: a badge sitting close to the blob is drawn bigger and
  // fully opaque, one pushed further out is drawn smaller and dimmer. The
  // depths come from a fixed scatter sequence, so the ring looks unordered but
  // never reshuffles between renders, and it keeps working for any number of
  // sources added later — nothing here is written per source count.
  var MOOD_DEPTHS = [0.06, 0.66, 0.28, 0.92, 0.44, 0.14, 0.78, 0.36, 0.58, 0.22];
  var MOOD_SRC_GAP = 10;
  var MOOD_SOURCES = ['philips', 'lofbergs', 'narvesen', 'monster', 'monsterultra', 'redbull', 'brite', 'dynamit', 'kongstrong', 'cupcoffee', 'mycoffee'];
  var MOOD_SOURCE_NAMES = {
    philips: 'Philips', lofbergs: 'Löfbergs', narvesen: 'Narvesen', monster: 'Monster',
    monsterultra: 'Monster Ultra', redbull: 'Red Bull', brite: 'Brite', dynamit: 'Dynamit', kongstrong: 'Kong Strong', cupcoffee: 'Cita kafija', mycoffee: 'Mana kafija'
  };
  // Badge sizes follow the card's container queries, so a resize moves the
  // whole ring. Lay it out again instead of rebuilding the DOM.
  var moodRingResize = 0;
  var moodRingRetry = 0;
  var moodRingTries = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(moodRingResize);
    moodRingResize = window.setTimeout(function () {
      var refs = moodRefs();
      if (refs && refs.ring && refs.ring.firstChild) placeMoodStaff(refs.ring);
    }, 180);
  }, { passive: true });
  /* Noskaņa X "burka": the shift's drinks (its own icon for each: Monster, Philips…) and its
     ratings (their faces) gather as marbles at the bottom of the glass. A new one drops in and
     rolls to rest; then nothing runs. A day switch, a first paint or reduced motion: everything
     stands at rest at once. One small canvas inside the lens, a few dozen circles at most. */
  var JAR_MAX = 28;
  var jar = { day: '', bodies: [], cv: null, ctx: null, D: 0, dpr: 1, raf: 0, still: 0, steps: 0, sprites: {} };
  function jarHash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  function jarItems(stats) {
    var out = [], counts = pulseCounts();
    reactions.forEach(function (r) {
      for (var i = 0, n = Math.max(0, Number(counts[r.key]) || 0); i < n && out.length < JAR_MAX; i++) out.push({ id: 'r:' + r.key + ':' + i, kind: 'r', key: r.key, emoji: r.emoji });
    });
    (stats.sources || []).forEach(function (src) {
      for (var i = 0, n = Math.max(0, Number(src.count) || 0); i < n && out.length < JAR_MAX; i++) out.push({ id: 'c:' + src.key + ':' + i, kind: 'c', key: src.key });
    });
    return out;
  }
  // A picture per kind, made once: a drink's own icon (its PNG where the icon is one), a face drawn in the emoji font.
  function jarSprite(item) {
    var k = item.kind + ':' + item.key;
    if (jar.sprites[k]) return jar.sprites[k];
    var sp = jar.sprites[k] = { ready: false, img: null };
    if (item.kind === 'r') {
      var c = document.createElement('canvas'); c.width = c.height = 96;
      var x = c.getContext('2d');
      x.font = '80px "Fluent Emoji Gaps","Fluent Emoji Color","Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      var draw = function () { x.clearRect(0, 0, 96, 96); x.fillText(item.emoji, 48, 52); sp.img = c; sp.ready = true; jarDraw(); };
      if (document.fonts && document.fonts.load) document.fonts.load(x.font, item.emoji).then(draw, draw); else draw();
      return sp;
    }
    var svg = moodSourceIcon(item.key), png = /<image[^>]+href="([^"]+)"/.exec(svg);
    if (!svg) return sp;
    var img = new Image();
    img.onload = function () { sp.img = img; sp.ready = true; jarDraw(); };
    img.src = png ? png[1] : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.indexOf('xmlns') < 0 ? svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"') : svg);
    return sp;
  }
  function jarCanvas(refs) {
    if (jar.cv && jar.cv.isConnected && jar.cv.parentNode === refs.wrap) return true;
    var lens = refs.wrap && refs.wrap.querySelector('.rg-mood-glass-lens');
    var w = (lens && lens.offsetWidth) || 124;
    if (!refs.wrap) return false;
    jar.cv = document.createElement('canvas');
    jar.cv.className = 'mx-jar';
    jar.cv.setAttribute('aria-hidden', 'true');
    jar.D = Math.round(w * .84);
    jar.dpr = moodDpr();
    jar.cv.width = jar.cv.height = Math.round(jar.D * jar.dpr);
    jar.cv.style.width = jar.cv.style.height = jar.D + 'px';
    if (lens) refs.wrap.insertBefore(jar.cv, lens); else refs.wrap.appendChild(jar.cv);
    jar.ctx = jar.cv.getContext('2d');
    jar.bodies = []; jar.day = '';
    return true;
  }
  function jarRadius(n) { return jar.D * (n <= 6 ? .15 : n <= 12 ? .11 : n <= 20 ? .09 : .078); }
  function jarStep() {   // one 1/60 s step: gravity, the round glass, the marbles against each other
    var B = jar.bodies, R = jar.D / 2, n = B.length, i, j, a, b;
    for (i = 0; i < n; i++) { a = B[i]; a.vy += .32; a.vx *= .992; a.vy *= .992; a.x += a.vx; a.y += a.vy; a.rot += a.vx / a.r; }
    for (var pass = 0; pass < 3; pass++) {
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        a = B[i]; b = B[j];
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || .001, min = a.r + b.r;
        if (d >= min) continue;
        var nx = dx / d, ny = dy / d, push = (min - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { var imp = -rv * .62; a.vx -= nx * imp; a.vy -= ny * imp; b.vx += nx * imp; b.vy += ny * imp; }
      }
      for (i = 0; i < n; i++) {
        a = B[i];
        var ox = a.x - R, oy = a.y - R, od = Math.sqrt(ox * ox + oy * oy) || .001, lim = R - a.r - 1;
        if (od <= lim) continue;
        var ux = ox / od, uy = oy / od;
        a.x = R + ux * lim; a.y = R + uy * lim;
        var vn = a.vx * ux + a.vy * uy;
        if (vn > 0) { a.vx -= vn * ux * 1.3; a.vy -= vn * uy * 1.3; a.vx *= .9; a.vy *= .9; }
      }
    }
  }
  function jarDraw() {
    var ctx = jar.ctx; if (!ctx) return;
    var s = jar.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, jar.cv.width, jar.cv.height);
    jar.bodies.forEach(function (b) {
      var sp = b.sprite; if (!sp || !sp.ready) return;
      ctx.setTransform(s, 0, 0, s, b.x * s, b.y * s);
      ctx.rotate(b.rot);
      ctx.drawImage(sp.img, -b.r * 1.08, -b.r * 1.08, b.r * 2.16, b.r * 2.16);
    });
  }
  function jarRun() {
    jar.raf = 0;
    if (!jar.cv || !jar.cv.isConnected) return;
    jarStep();
    jarDraw();
    var moving = jar.bodies.some(function (b) { return Math.abs(b.vx) + Math.abs(b.vy) > .08; });
    jar.still = moving ? 0 : jar.still + 1;
    if (++jar.steps < 360 && jar.still < 12) jar.raf = requestAnimationFrame(jarRun);
  }
  function jarSettle() { for (var k = 0; k < 420; k++) jarStep(); jar.bodies.forEach(function (b) { b.vx = b.vy = 0; }); }
  function mxJarSync(refs, stats) {
    if (MB) { if (jar.cv) { jar.cv.remove(); jar.cv = null; } return; }   // B: no marbles over the face (the cups are by each person and in the shift's line)
    if (!jarCanvas(refs)) return;
    var day = shiftDayKey(), items = jarItems(stats), r = jarRadius(items.length);
    var instant = day !== jar.day || document.documentElement.dataset.motion === 'reduced' || document.hidden;
    var have = {}, fresh = [];
    jar.bodies.forEach(function (b) { have[b.id] = b; });
    var next = items.map(function (it) {
      var b = have[it.id];
      if (b) { b.r = r; return b; }
      var h = jarHash(it.id);
      b = { id: it.id, sprite: jarSprite(it), r: r, x: jar.D / 2 + (h - .5) * jar.D * .5, y: r + 2, vx: (h - .5) * 1.4, vy: 0, rot: (h - .5) * 1.2 };
      fresh.push(b);
      return b;
    });
    if (next.length === jar.bodies.length && !fresh.length && day === jar.day) return;   // nothing changed
    jar.day = day;
    jar.bodies = next;
    if (instant) {
      // at rest at once, the same for the same day: dropped one by one, in their order
      jar.bodies.forEach(function (b, i) { b.y = jar.D / 2 - jar.D * .38 - i * r * .6; });
      jarSettle();
      if (jar.raf) { cancelAnimationFrame(jar.raf); jar.raf = 0; }
      jarDraw();
      return;
    }
    jar.steps = 0; jar.still = 0;
    if (!jar.raf) jar.raf = requestAnimationFrame(jarRun);
  }
  function paintMoodCoffee(force) {
    var refs = moodRefs();
    if (!refs) return;
    // A coffee change (force) recounts the month line too, inside the same
    // debounced repaint, so a cup shows there without waiting for the memo.
    paintMonth(force === true);
    var stats = moodStats(force);
    var coffeeTotal = stats.total === null ? 0 : Math.max(0, Number(stats.total) || 0);
    var coffeeFill = coffeeTotal > 0 ? Math.min(28, 8 + Math.log(coffeeTotal + 1) / Math.LN2 * 5.5) : 0;
    var fatigueValue = stats.fatigue === null ? 0 : Math.max(0, Number(stats.fatigue) || 0);
    var fatigueFill = fatigueValue > 0 ? Math.min(53, 8 + fatigueValue * .45) : 0;
    refs.stage.style.setProperty('--rg-coffee-fill', coffeeFill.toFixed(1) + '%');
    refs.stage.style.setProperty('--rg-fatigue-fill', fatigueFill.toFixed(1) + '%');
    refs.stage.style.setProperty('--rg-fatigue-liquid-rgb', moodFatigueLiquidRgb(fatigueValue));
    refs.stage.classList.toggle('has-liquid', coffeeFill > .4 || fatigueFill > .4);
    // desktop: the glass's liquid is drawn from the values themselves (js/page/mk-liquid.js); the fills above stay for the phone
    if (window.MkLiquid) window.MkLiquid.sync(refs.stage, { fatigue: stats.fatigue === null ? null : fatigueValue, cups: coffeeTotal });
    var liquidSignature = coffeeFill.toFixed(1) + ':' + fatigueFill.toFixed(1);
    var previousLiquidSignature = refs.stage.dataset.rgLiquidLevel || '';
    refs.stage.dataset.rgLiquidLevel = liquidSignature;
    if (previousLiquidSignature && previousLiquidSignature !== liquidSignature) {
      refs.stage.classList.remove('is-sloshing');
      window.clearTimeout(moodLiquidTimer);
      requestAnimationFrame(function () {
        var live = moodRefs();
        if (!live || live.stage.dataset.rgLiquidLevel !== liquidSignature) return;
        live.stage.classList.add('is-sloshing');
        moodLiquidTimer = window.setTimeout(function () {
          var current = moodRefs();
          if (current) current.stage.classList.remove('is-sloshing');
        }, 760);
      });
    }
    if (MX) mxJarSync(refs, stats);
    // Mount the fixed side furniture before measuring the scatter field. If it
    // is revealed afterwards, a perfectly valid coffee position can suddenly
    // sit under the counter.
    var preCoffee = refs.chips.coffee;
    if (preCoffee) {
      preCoffee.classList.toggle('is-mounted', stats.total !== null);
      var preRight = preCoffee.closest('.rg-mood-side');
      if (preRight) preRight.classList.toggle('is-mounted', stats.total !== null);
    }
    var preFatigue = refs.chips.fatigue;
    if (preFatigue) {
      preFatigue.classList.toggle('is-mounted', stats.fatigue !== null);
      preFatigue.classList.add('rg-mood-side');
    }
    var ring = refs.ring;
    if (ring) {
      var signature = stats.staff.map(function (person) {
        var sources = (person.coffeeSources || []).map(function (source) { return source.key + source.count; }).join(',');
        return [person.key, person.emoji, person.role, person.fatigue, person.boost || 0, person.cafSrc || '', person.coffee, sources].join(':');
      }).join('|') + '::' + stats.sources.map(function (source) { return source.key + source.count; }).join(',') + (moodEnergyView() ? '' : '::fat');
      if (ring.dataset.rgStaff !== signature) {
        buildMoodStaff(ring, stats.staff, stats.sources);
        ring.dataset.rgStaff = signature;
      }
    }
    var coffee = refs.chips.coffee;
    if (coffee) {
      coffee.classList.toggle('is-mounted', stats.total !== null);
      coffee.classList.toggle('rg-mood-pill', true);
      var num = coffee.querySelector('[data-rg-coffee-num]');
      if (num && num.textContent !== String(stats.total === null ? 0 : stats.total)) { num.textContent = String(stats.total === null ? 0 : stats.total); if (M3) paintMonth(); }   // (M3 shows it under the month's coffee bar)
      coffee.classList.toggle('is-on', (stats.total || 0) > 0);
      var rightSide = coffee.closest('.rg-mood-side');   // shown only once a coffee is logged on the shift (the user)
      if (rightSide) {
        var chipWas = rightSide.classList.contains('is-mounted');
        rightSide.classList.toggle('is-mounted', (stats.total || 0) > 0);
        if (MB && chipWas !== rightSide.classList.contains('is-mounted') && refs.ring) placeMoodStaff(refs.ring);   // B: the right column makes room for it
      }
    }
    var fatigue = refs.chips.fatigue;
    if (fatigue) {
      fatigue.classList.toggle('is-mounted', stats.fatigue !== null);
      fatigue.classList.add('rg-mood-side');
      if (stats.fatigue !== null) {
        var fnum = fatigue.querySelector('[data-rg-fatigue-num]');
        // the team's number the same way round as the people's: energy left (100 less the fatigue) or the fatigue;
        // its colour and the stage's wash stay the fatigue's
        var teamEn = moodEnergyView(), teamNum = teamEn ? 100 - stats.fatigue : stats.fatigue, teamLabel = fatigue.querySelector('.rg-mood-side-label');
        // The word over the number says what it is, as it always did (nothing above or under it moves).
        if (teamLabel) { var word = teamEn ? 'Enerģija' : 'Nogurums'; if (teamLabel.textContent !== word) teamLabel.textContent = word; }
        // The switch between the two stands where the word over the number stood, in its place (the user: "Enerģija"
        // written twice, and beside the number it ran onto the bolus bars). As low as that word's line, so the number
        // under it does not move (taller, it pushed the number into the colleagues' discs). M3 Expressive's connected
        // buttons: the chosen one a round pill with its icon and word, the other its icon alone on a dark tinted
        // shape with small inner corners.
        var mbCard = M3 && window.MkOutline && window.MkOutline.setEnergyView && fatigue.closest('.rg-feedback-card');
        if (mbCard) {
          var sw = mbCard.querySelector(':scope > .mb-en');
          if (!sw) {
            sw = document.createElement('span');
            sw.className = 'mb-en'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Ko rādīt: enerģiju vai nogurumu');
            // each button: its own sign and word (shown when it is the chosen one), and the two arrows (shown when it
            // is not: a press on it changes what is shown; a moon alone read as the moon, the user)
            var SWAP = '<svg class="mb-en-swap" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h14M14.5 4.5l4 4-4 4M20 15.5H6M9.5 11.5l-4 4 4 4"/></svg>';
            sw.innerHTML = '<button type="button" data-mb-en="1"><svg class="mb-en-own" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/></svg>' + SWAP + '<span>Enerģija</span></button>'
              + '<button type="button" data-mb-en="0"><svg class="mb-en-own" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8 8 0 0 1 9.8 4a8 8 0 1 0 10.2 10.2Z"/></svg>' + SWAP + '<span>Nogurums</span></button>';
            mbCard.appendChild(sw);
          }
          mbCard.classList.add('has-mb-en');   // the switch says what the number is: the word over it steps aside (its room kept)
          [].forEach.call(sw.querySelectorAll('[data-mb-en]'), function (btn) {
            var isEn = btn.getAttribute('data-mb-en') === '1', on = isEn === teamEn;
            if (btn.getAttribute('aria-pressed') !== String(on)) btn.setAttribute('aria-pressed', String(on));
            // the words the user chose, as the browser's own tooltip (nothing drawn over the card)
            var t = on ? (isEn ? 'Enerģija: komandas vidējā atlikusī enerģija, ieskaitot kofeīna īslaicīgo efektu.' : 'Nogurums: komandas vidējais noguruma līmenis.')
              : (isEn ? 'Pārslēgt uz enerģiju.' : 'Pārslēgt uz nogurumu.');
            if (btn.title !== t) { btn.title = t; btn.setAttribute('aria-label', t); }
          });
        }
        if (fnum) { if (MB) fnum.innerHTML = teamNum + '<small>%</small>'; else fnum.textContent = teamNum + '%'; }   // B: the % smaller, in the accent
        fatigue.style.setProperty('--rg-fat', moodFatigueColor(stats.fatigue));
        fatigue.style.setProperty('--rg-fat-ink', moodFatigueInk(stats.fatigue));
        refs.stage.style.setProperty('--rg-fatigue-wash', moodFatigueColor(stats.fatigue));
        refs.stage.style.setProperty('--rg-fatigue-alpha', (.12 + Math.min(100, stats.fatigue) * .0022).toFixed(3));
        mbFatigue(refs, stats.fatigue, teamEn ? teamNum : null);
      } else {
        refs.stage.style.removeProperty('--rg-fatigue-wash');
        refs.stage.style.removeProperty('--rg-fatigue-alpha');
        mbFatigue(refs, null);
      }
    }
  }
  // Everything the badges have to stay off, in blob-centre coordinates. The
  // boxes are read rather than hard-coded, so the ring re-solves itself if the
  // pills, the title or the mood row ever move.
  function moodObstacles(card, cx, cy) {
    var boxes = [];
    var add = function (rect, padX, padY) {
      if (!rect || !rect.width || !rect.height) return;
      boxes.push({
        l: rect.left - cx - padX, r: rect.right - cx + padX,
        t: rect.top - cy - padY, b: rect.bottom - cy + padY
      });
    };
    card.querySelectorAll('.rg-feedback-card-title, .rg-mood-pill, .rg-mood-side-label,'
      + ' .rg-pulse-taps, .rg-trend, .rg-month, .rg-feedback-card-actions, .rg-bmc-qrblock').forEach(function (node) {
      add(node.getBoundingClientRect(), 5, 5);
    });
    var label = card.querySelector('.rg-mood-label');
    if (label) {
      var r = label.getBoundingClientRect();
      boxes.push({ l: -42, r: 42, t: r.top - cy - 5, b: r.bottom - cy + 5 });
    }
    return boxes;
  }
  function moodBoxHits(box, boxes) {
    for (var i = 0; i < boxes.length; i++) {
      var o = boxes[i];
      if (box.l < o.r && o.l < box.r && box.t < o.b && o.t < box.b) return true;
    }
    return false;
  }
  // Distance from the blob's centre to the nearest edge or corner of the badge.
  function moodBoxDistance(box) {
    var dx = Math.max(box.l, 0, -box.r);
    var dy = Math.max(box.t, 0, -box.b);
    return Math.sqrt(dx * dx + dy * dy);
  }
  // The smallest radius at which a badge of this size sits clear of the blob,
  // the card edges and the fixed furniture at the given angle — or 0 if the
  // angle has no room at all. Tracing this for every angle gives the ring
  // curve: a rounded shape that hugs the blob evenly all the way round.
  function moodRingRadius(deg, hw, hh, blobR, blocked, bounds, cap) {
    var a = deg * Math.PI / 180;
    var ux = Math.sin(a), uy = -Math.cos(a);
    var start = blobR + MOOD_SRC_GAP;
    for (var r = start; r <= cap; r += 1) {
      var x = ux * r, y = uy * r;
      var box = { l: x - hw, r: x + hw, t: y - hh, b: y + hh };
      if (box.l < bounds.l || box.r > bounds.r || box.t < bounds.t || box.b > bounds.b) return 0;
      if (moodBoxDistance(box) < start) continue;
      if (moodBoxHits(box, blocked)) continue;
      return r;
    }
    return 0;
  }
  function moodSourceIcon(key) {
    if (typeof window.__minkaCoffeeIcon !== 'function') return '';
    try { return window.__minkaCoffeeIcon(key) || ''; } catch (_error) { return ''; }
  }
  // "Rihards Gavriļenko" -> "Rihards G." — readable, and never a bare initial.
  function moodShortName(name) {
    var parts = String(name || '').trim().split(/\s+/);
    if (parts.length < 2) return parts[0] || '';
    return parts[0] + ' ' + parts[1].charAt(0).toLocaleUpperCase('lv-LV') + '.';
  }
  // The card is rebuilt whenever the schedule re-renders, so the lookups are
  // cached against the live stage and re-resolved once it is replaced.
  var moodNodes = null;
  function moodRefs(what) {
    if (!moodNodes || !moodNodes.stage || !moodNodes.stage.isConnected) {
      var stage = list.querySelector('.rg-mood-stage');
      if (!stage) { moodNodes = null; return null; }
      moodNodes = {
        stage: stage,
        wrap: stage.querySelector('.rg-mood-blob-wrap'),
        shapes: stage.querySelectorAll('.rg-mood-blob-shape, .rg-mood-blob-sheen'),
        stops: stage.querySelectorAll('.rg-mood-blob-stop'),
        glow: stage.querySelector('.rg-mood-glow'),
        fluentFace: stage.querySelector('[data-rg-fluent-face]'),
        label: (stage.closest('.rg-feedback-card') || stage).querySelector('.rg-mood-label'),
        ring: stage.querySelector('[data-rg-ring]'),
        top: stage.querySelector('[data-rg-top]'),
        chips: {
          coffee: stage.querySelector('[data-rg-chip="coffee"]'),
          fatigue: stage.querySelector('[data-rg-chip="fatigue"]')
        },
        face: {}
      };
      moodFaceParts.forEach(function (part) {
        moodNodes.face[part] = stage.querySelector('[data-rg-face="' + part + '"]');
      });
    }
    return what ? moodNodes[what] : moodNodes;
  }
  // Visual only — called from paintCounts() once the existing mood state has
  // already been read, changed or reloaded. Touches nothing but the blob.
  // `preview` renders a mood the finger/cursor is hovering without committing
  // it, so nothing is stored, sent or counted until the tap actually lands.
  // The pop acknowledges the user's own tap only. Switching days or a sync
  // changes the mood too, but then it simply shows (no bounce, no forced layout).
  var moodPopNext = false;
  function updateMoodBlob(key, preview, faceOnly) {
    var refs = moodRefs();
    if (!refs) return;
    var stage = refs.stage;
    moodRenderedKey = key || null;
    if (!preview) {
      if (moodPopNext && moodBlobKey !== key && (moodBlobKey || key)) popMoodBlob(refs);
      moodPopNext = false;
      moodBlobKey = key || null;
    }
    stage.classList.toggle('is-idle', !moodBlobKey && !preview);
    stage.classList.toggle('is-preview', !!preview);
    stage.classList.remove('is-bored');
    stage.classList.remove('is-waiting');
    var visual = moodVisuals[key] || moodVisuals._none;
    stage.dataset.rgMood = key || 'none';
    stage.style.setProperty('--rg-mood-primary', visual.color1);
    stage.style.setProperty('--rg-mood-secondary', visual.color2);
    stage.style.setProperty('--rg-mood-glow-color', visual.glow);
    refs.shapes.forEach(function (el) { el.setAttribute('d', visual.path); });
    refs.stops.forEach(function (stop) {
      stop.style.stopColor = stop.dataset.rgStop === 'c1' ? visual.color1 : visual.color2;
    });
    if (refs.glow) refs.glow.style.color = visual.glow;
    var own = ownMoodFor(shiftDayKey());
    if (refs.fluentFace) {
      refs.fluentFace.textContent = (!preview && own && own.emoji) || visual.emoji || moodVisuals._none.emoji;
      if (window.MkLiquid) window.MkLiquid.sync(refs.stage);   // the face behind the liquid changed
    }
    if (refs.stage) refs.stage.classList.toggle('has-own-mood', !preview && !!(own && own.emoji));
    if (refs.label) {
      // The day's own note belongs in the visible label under the blob — the
      // card's other label is screen-reader only, so a note written there was
      // never seen.
      var ownNote = !preview && own && own.note ? own.note : '';
      refs.label.textContent = ownNote || visual.label || (MX ? '' : '\u00a0');   // MX: empty hides the chip
      refs.label.style.color = ownNote ? '' : (key ? visual.color1 : '');
      refs.label.classList.toggle('is-own-note', !!ownNote);
      refs.label.title = ownNote;
      scheduleTrendFit(refs.stage, !!preview);
    }
    moodFaceParts.forEach(function (part) {
      var el = refs.face[part];
      if (!el) return;
      el.setAttribute('d', visual.face[part]);
      el.setAttribute('opacity', moodPartOpacity(part, visual));
    });
    syncMoodBoredState(key, preview, refs);
    if (!faceOnly) paintMoodCoffee();   // a hover preview changes the face only: no coffee/month repaint, no forced layout
  }
  function syncMoodBoredState(key, preview, refs) {
    var day = shiftDayKey();
    if (key) {
      window.clearTimeout(moodBoredTimer);
      moodBoredTimer = 0;
      moodBoredSince = 0;
      moodBoredDay = day;
      refs.stage.classList.remove('is-bored');
      refs.stage.classList.remove('is-waiting');
      return;
    }
    if (moodBoredDay !== day) {
      window.clearTimeout(moodBoredTimer);
      moodBoredTimer = 0;
      moodBoredDay = day;
      moodBoredSince = Date.now();
    }
    if (!moodBoredSince) moodBoredSince = Date.now();
    if (preview) return;

    var showBored = function () {
      moodBoredTimer = 0;
      var live = moodRefs();
      if (!live || moodBlobKey || shiftDayKey() !== moodBoredDay) return;
      if (live.stage.classList.contains('is-preview')) {
        moodBoredTimer = window.setTimeout(showBored, 700);
        return;
      }
      // Asleep is only honest at night. During the day an unrated shift gets
      // the waiting face and the label says so, instead of the app looking
      // like it has dozed off.
      var hour = new Date().getHours();
      var night = hour >= 22 || hour < 6;
      live.stage.classList.toggle('is-bored', night);
      live.stage.classList.toggle('is-waiting', !night);
      if (live.fluentFace) live.fluentFace.textContent = night ? '😴' : (moodVisuals._none.emoji || '🙂');
      if (window.MkLiquid) window.MkLiquid.sync(live.stage);
    };
    var remaining = MOOD_BORED_DELAY - (Date.now() - moodBoredSince);
    if (remaining <= 0) showBored();
    else if (!moodBoredTimer) moodBoredTimer = window.setTimeout(showBored, remaining);
  }
  // Closed lids cross-fade against the open eyes, and the toothy open mouth
  // against the drawn one, so each mood can wear the face from the reference.
  function moodPartOpacity(part, visual) {
    if (part === 'browL' || part === 'browR') return visual.brows ? '1' : '0';
    if (part === 'lidL' || part === 'lidR') return visual.lids ? '1' : '0';
    if (part === 'mouth') return visual.openMouth ? '0' : '1';
    if (part === 'mouthOpen' || part === 'teeth') return visual.openMouth ? '1' : '0';
    return visual.lids ? '0' : '1';   // eye whites, pupils, glints
  }
  function popMoodBlob(refs) {
    var wrap = refs && refs.wrap;
    if (!wrap) return;
    wrap.classList.remove('is-pop');
    void wrap.offsetWidth;   // restart the animation on repeated taps
    wrap.classList.add('is-pop');
  }
  function previewMoodBlob(key) {
    if (!key) return;
    if (key === moodBlobKey) { if (moodPreviewing) endMoodBlobPreview(); return; }
    if (moodPreviewing && key === moodRenderedKey) return;   // the pointer crossed a child of the same tap
    moodPreviewing = true;
    updateMoodBlob(key, true, true);
  }
  function endMoodBlobPreview() {
    if (!moodPreviewing) return;
    moodPreviewing = false;
    updateMoodBlob(moodBlobKey, false, true);
  }
  // the dial: pointer, wheel and keys, for the card's own and the centre game's copy of the row (card-layout.js)
  if (M3) (function () {
    var drag = null, wheelSum = 0, ac = null, acT = 0;
    function idx(el) { return DIAL.indexOf(el.dataset.mood); }
    function dialOf(e) { return e.target.closest && e.target.closest('.rg-pulse-dial:not([aria-disabled="true"])'); }
    // a detent: 6 ms of filtered noise, a little higher to the right (dry, as the system's own ticks)
    function tick(i) {
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        if (ac.state === 'suspended') ac.resume();
        clearTimeout(acT); acT = setTimeout(function () { ac.suspend(); }, 20000);
        var n = Math.round(ac.sampleRate * .006), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        for (var k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 3);
        var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1800 + i * 300; f.Q.value = 3; g.gain.value = .5;
        src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
      } catch (_) {}
    }
    function go(el, i, p) {
      i = Math.max(0, Math.min(4, i));
      if (i !== idx(el)) { tick(i); if (window.MinkaEmojiParticles) window.MinkaEmojiParticles.haptic('light'); previewMoodBlob(DIAL[i]); }
      dialShow(el, i, p);
    }
    // only a change is a vote (a press on the blob by mistake was one: the user); Enter says the same again
    function vote(el, later, again) {
      clearTimeout(el.__settle);
      el.dataset.busy = '1';
      el.__settle = setTimeout(function () {
        el.removeAttribute('data-busy');
        var i = idx(el), th = el.querySelector('.rg-pulse-dial-thumb');
        endMoodBlobPreview();
        if (i < 0) return;
        // in the coffee window's question (calendar.js askMood) the turn is the answer; the vote follows the window
        if (el.closest('.mk-coffee-ask')) { el.dispatchEvent(new CustomEvent('rg-dial-pick', { bubbles: true, detail: DIAL[i] })); return; }
        if (!again && DIAL[i] === el.__voted) return;
        if (rateHold && rateHold.day === shiftDayKey()) { undoRating(); rateUndone = null; }
        rateLockUntil = {};
        th.dataset.rgDial = DIAL[i];
        addReaction(th);
      }, later ? 650 : 0);
    }
    function from(el) { var i = idx(el); return i < 0 ? 2 : i; }
    document.addEventListener('pointerdown', function (e) {
      var el = dialOf(e), step = el && e.target.closest('[data-dial-step]');
      if (!el || e.button > 0 || futureDay(shiftDayKey())) return;
      if (step) { e.preventDefault(); go(el, from(el) + +step.dataset.dialStep); vote(el, true); return; }
      var track = el.querySelector('.rg-pulse-dial-track'), th = el.querySelector('.rg-pulse-dial-thumb');
      drag = { el: el, x: e.clientX, p: parseFloat(el.style.getPropertyValue('--rg-dial-p')) || .5, travel: Math.max(1, track.offsetWidth - th.offsetWidth), on: th.contains(e.target), id: e.pointerId };
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    document.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (!drag.el.classList.contains('is-drag') && Math.abs(dx) < 4) return;
      drag.el.classList.add('is-drag');
      var p = Math.max(0, Math.min(1, drag.p + dx / drag.travel));
      go(drag.el, Math.round(p * 4), p);
    });
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag, el = d.el, moved = el.classList.contains('is-drag');
      drag = null;
      el.classList.remove('is-drag');
      if (moved) { go(el, idx(el)); vote(el); return; }
      if (e.type === 'pointercancel' || d.on) return;
      var T = el.querySelector('.rg-pulse-dial-track').getBoundingClientRect(), tw = el.querySelector('.rg-pulse-dial-thumb').offsetWidth;
      go(el, Math.round(Math.max(0, Math.min(1, (e.clientX - T.left - tw / 2) / Math.max(1, T.width - tw))) * 4));
      vote(el);
    }
    window.MinkaMoodDial = {
      markup: dialMarkup,
      vote: function (key) { var el = list.querySelector('.rg-feedback-card .rg-pulse-dial'); if (el && DIAL.indexOf(key) >= 0) { dialShow(el, DIAL.indexOf(key)); vote(el, false, true); } }
    };
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    document.addEventListener('wheel', function (e) {
      var el = dialOf(e);
      if (!el || futureDay(shiftDayKey())) return;
      e.preventDefault();
      wheelSum += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY;   // up or right: greener
      if (Math.abs(wheelSum) < 40) return;
      go(el, from(el) + (wheelSum > 0 ? 1 : -1));
      wheelSum = 0;
      vote(el, true);
    }, { passive: false });
    document.addEventListener('keydown', function (e) {
      var el = dialOf(e), k = e.key;
      if (!el || futureDay(shiftDayKey())) return;
      var n = k === 'ArrowLeft' || k === 'ArrowDown' ? -1 : k === 'ArrowRight' || k === 'ArrowUp' ? 1 : k === 'Home' ? -4 : k === 'End' ? 4 : 0;
      if (n) { e.preventDefault(); go(el, from(el) + n); vote(el, true); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); go(el, from(el)); vote(el, false, true); }
    });
  })();
  var moodSectionLayoutFrame = 0;
  var moodSectionLayoutBusy = false;
  var moodCardResizeObserver = null;
  var moodCardObserved = null;
  var moodSectionResizeTimer = 0;
  var moodDayRefreshToken = 0;
  var moodDayRefreshFrame = 0;
  var moodDayRefreshIdle = 0;
  var moodDayRefreshTimer = 0;

  function cancelMoodDayRefresh() {
    if (moodDayRefreshFrame) cancelAnimationFrame(moodDayRefreshFrame);
    if (moodDayRefreshIdle && typeof cancelIdleCallback === 'function') cancelIdleCallback(moodDayRefreshIdle);
    if (moodDayRefreshTimer) clearTimeout(moodDayRefreshTimer);
    moodDayRefreshFrame = 0;
    moodDayRefreshIdle = 0;
    moodDayRefreshTimer = 0;
  }

  // Staff/source placement is the expensive part of the mood card: it reads
  // real geometry and runs collision searches for every badge. It used to run
  // inside the day-click task, consuming most of that interaction's frame on
  // older Windows CPUs. Let the new roster paint first, then refresh the mood
  // module in idle time. A token cancels stale work when days are clicked fast.
  function scheduleMoodDayRefresh() {
    cancelMoodDayRefresh();
    var token = ++moodDayRefreshToken;
    var day = shiftDayKey();

    moodDayRefreshFrame = requestAnimationFrame(function () {
      moodDayRefreshFrame = requestAnimationFrame(function () {
        moodDayRefreshFrame = 0;
        var run = function () {
          moodDayRefreshIdle = 0;
          moodDayRefreshTimer = 0;
          if (token !== moodDayRefreshToken || day !== shiftDayKey()) return;
          try {
            // paintCounts() rebuilds and places the constellation synchronously
            // (paintCounts → updateMoodBlob → paintMoodCoffee → buildMoodStaff),
            // so by this line the badges already sit at their final spots.
            // The constellation is already complete when this idle refresh
            // finishes. Keep it static: replaying a staggered 420ms burst here
            // made every day switch look like the emoji rendered twice.
            paintCounts();
            loadRatings(day, true);
          } catch (_error) {}
        };
        if (typeof requestIdleCallback === 'function') {
          moodDayRefreshIdle = requestIdleCallback(run, { timeout: 140 });
        } else {
          moodDayRefreshTimer = setTimeout(run, 0);
        }
      });
    });
  }
  function clearMoodSectionLayout(section, grid) {
    if (section) {
      section.classList.remove('rg-mood-pullup');
      section.style.removeProperty('--rg-mood-pullup');
    }
    if (grid) {
      [].slice.call(grid.children).forEach(function (card) {
        card.style.removeProperty('grid-row');
        card.style.removeProperty('grid-column');
        card.style.removeProperty('margin-bottom');
      });
    }
  }
  function setMoodLift(mood, px) {
    if (!mood) return;
    if (px > 0) mood.style.setProperty('--rg-mood-lift', px + 'px');
    else mood.style.removeProperty('--rg-mood-lift');
  }
  function layoutMoodSections() {
    var mood = list.querySelector('.rg-feedback-card');
    var rdLabel = list.querySelector('.cards-section-label-rd');
    var rgLabel = list.querySelector('.cards-section-label-rg');
    var rdSection = rdLabel && rdLabel.closest('.cards-section');
    var rgSection = rgLabel && rgLabel.closest('.cards-section');
    var rdGrid = rdSection && rdSection.querySelector('.cards-subgrid');
    var rgGrid = rgSection && rgSection.querySelector('.cards-subgrid');
    if (!mood || !rdGrid || !rgGrid || !rgSection) {
      clearMoodSectionLayout(rgSection, rgGrid);
      return;
    }
    var mobile = document.documentElement.classList.contains('mk-mobile-shell');
    // Radio mode uses one compact, shared roster grid (see the final style
    // block). The old cross-section pull-up was designed for two tall desktop
    // rows; in the shortened radio viewport it moved RADIOGRĀFERI over the
    // RADIOLOGI cards and left most of the centre panel empty.
    if (document.documentElement.classList.contains('host-radio-open') || document.documentElement.classList.contains('mk-corridor')) {
      setMoodLift(mood, 0);
      clearMoodSectionLayout(rdSection, rdGrid);
      clearMoodSectionLayout(rgSection, rgGrid);
      return;
    }
    // autoSizeCards() has already written the authoritative tracks. Read
    // those actual tracks instead of rebuilding a second, approximate column
    // count from viewport breakpoints. The two guesses diverged on Windows
    // scaling/zoom and assigned following cards to non-existent columns.
    var columns = String(getComputedStyle(rdGrid).gridTemplateColumns || '')
      .trim().split(/\s+/).filter(Boolean).length;
    var employees = [].slice.call(rdGrid.querySelectorAll('.card:not(.rg-feedback-card)'));
    var employee = employees[0] || rgGrid.querySelector('.card');
    clearMoodSectionLayout(null, rdGrid);
    if (mobile || columns < 3 || !employee) {
      setMoodLift(mood, 0);
      clearMoodSectionLayout(rgSection, rgGrid);
      return;
    }
    var besideSlots = Math.max(1, columns - 2);
    // A busy day: more workers than fit beside the mood card. They keep every column; the
    // mood card starts after them (beside their last row when it has room, else level with
    // the RADIOGRĀFERI heading) and hangs down beside RADIOGRĀFERI, so no blank band
    // opens between the two sections and nothing is drawn over a card.
    var stacked = employees.length > besideSlots;
    var moodBesideLast = false;
    if (stacked) {
      setMoodLift(mood, 0);
      var rdRows = Math.ceil(employees.length / columns);
      moodBesideLast = employees.length - (rdRows - 1) * columns <= besideSlots;
      mood.style.setProperty('grid-row', String(moodBesideLast ? rdRows : rdRows + 1));
    }
    var currentLift = parseFloat(mood.style.getPropertyValue('--rg-mood-lift')) || 0;
    var moodRect = mood.getBoundingClientRect();
    var employeeRect = employee.getBoundingClientRect();
    // Pull the next profession into the free tracks only when the feedback
    // module really shares the employee row. On narrow layouts it wraps below
    // the workers; pulling there would create an overlap.
    if (!stacked && Math.abs(moodRect.top + currentLift - employeeRect.top) > 4) {
      setMoodLift(mood, 0);
      clearMoodSectionLayout(rgSection, rgGrid);
      return;
    }
    // Beside the workers the RADIOLOGI heading row is empty above the mood
    // column, so the card starts there. That strip holds the team curve and
    // everything under it moves up by the same amount.
    var lift = stacked ? 0 : Math.max(0, Math.round(moodRect.top + currentLift - rdLabel.getBoundingClientRect().top));
    if (!stacked && lift !== currentLift) {
      setMoodLift(mood, lift);
      moodRect = mood.getBoundingClientRect();
    }
    if (stacked) {
      // its row keeps the workers' height (or none of its own): the taller mood card hangs
      // below the grid (negative bottom margin) rather than stretching the rows apart
      var hang = moodRect.height - (moodBesideLast ? employeeRect.height : 0);
      if (hang > 0) mood.style.setProperty('margin-bottom', (-hang).toFixed(1) + 'px', 'important');
      moodRect = mood.getBoundingClientRect();
    }
    var employeeBottom = Math.max.apply(null, employees.map(function(card) {
      return card.getBoundingClientRect().bottom;
    }).concat(employeeRect.bottom));
    var currentPullup = parseFloat(rgSection.style.getPropertyValue('--rg-mood-pullup')) || 0;
    var labelRect = rgLabel.getBoundingClientRect();
    var naturalLabelTop = labelRect.top - currentPullup;
    // Recalculate from the current DOM every time. Caching by width/height was
    // wrong because two days can have identical card sizes but different
    // topper clearance; returning to the first day then reused the second
    // day's larger pull-up and placed RADIOGRĀFERI inside the upper card.
    var moodOverhang = Math.max(0, moodRect.bottom - employeeBottom);
    var headingSafePullup = Math.max(0, naturalLabelTop - employeeBottom - 12);
    var pullup = Math.min(moodOverhang, headingSafePullup);
    if (pullup < 12) {
      if (!stacked || moodOverhang <= 0) {
        clearMoodSectionLayout(rgSection, rgGrid);
        return;
      }
      pullup = 0;   // stacked: the mood card already hangs into RADIOGRĀFERI, which go beside it
    }
    if (stacked) {
      // only a sliver of the mood card reaches their first row: move that row just below it
      // instead, so it keeps every column rather than splitting 4 + 2 for a few pixels
      var intrude = moodRect.bottom + (parseFloat(getComputedStyle(rgGrid).rowGap) || 0) - (rgGrid.getBoundingClientRect().top - currentPullup - pullup);
      if (intrude > 0 && intrude < employeeRect.height / 2) pullup -= intrude;
    }
    var cards = [].slice.call(rgGrid.children).filter(function (card) {
      return card.classList.contains('card');
    });
    // Every row that still sits beside the mood card gets only the free
    // columns; only rows that start below it get all of them. The old rule
    // gave the free columns to the first row alone, so a mood card taller
    // than one row of workers had the second row drawn on top of it.
    var gridTopAfter = rgGrid.getBoundingClientRect().top - currentPullup - pullup;
    var rowGap = parseFloat(getComputedStyle(rgGrid).rowGap) || 0;
    var rowHeight = (cards[0] && cards[0].getBoundingClientRect().height) || employeeRect.height;
    var rowSlots = function (row) {
      var rowTop = gridTopAfter + (row - 1) * (rowHeight + rowGap);
      return rowTop < moodRect.bottom - 4 ? besideSlots : columns;
    };
    var row = 1, column = 0;
    cards.forEach(function (card) {
      if (column >= rowSlots(row)) { row += 1; column = 0; }
      card.style.setProperty('grid-row', String(row));
      card.style.setProperty('grid-column', String(column + 1));
      column += 1;
    });
    rgSection.style.setProperty('--rg-mood-pullup', (-pullup).toFixed(2) + 'px');
    rgSection.classList.add('rg-mood-pullup');
  }
  // The pull-up moves the whole RADIOGRĀFERI row. A charm that crosses the
  // grid's bottom scroll edge is drawn by a fixed-position copy living outside
  // the list, and that copy is positioned from a measurement — so every solve
  // has to tell the add-ons to re-read the geometry. Without it the copy keeps
  // its pre-pull-up coordinates and is left hanging in empty space far below
  // its card. Only the portals are refreshed here: section clearance feeds
  // back into this very layout, so requesting it would loop.
  function runMoodSectionLayout() {
    if (afterParse('sections', runMoodSectionLayout)) return;
    if (moodSectionLayoutFrame) {
      cancelAnimationFrame(moodSectionLayoutFrame);
      moodSectionLayoutFrame = 0;
    }
    if (moodSectionLayoutBusy) return;
    moodSectionLayoutBusy = true;
    try {
      layoutMoodSections();
      watchMoodCardSize();
      var addons = window.MinkaCardAddons;
      if (addons && typeof addons.refreshPortals === 'function') addons.refreshPortals();
    } finally {
      moodSectionLayoutBusy = false;
    }
  }
  /* The feedback card is reused across day switches, so it carries the previous
     day's rendered height until the deferred paintCounts() rebuilds its
     illustration — a change of ~80px. A ResizeObserver callback runs after
     layout and before paint, so the pull-up is corrected in the same frame the
     card resizes; scheduling it left the radiographer row visibly misplaced for
     a frame or two. Only the card is observed, and the pull-up moves the
     section below it, so this cannot feed back into itself. */
  function watchMoodCardSize() {
    if (typeof ResizeObserver !== 'function') return;
    var mood = list.querySelector('.rg-feedback-card');
    if (!mood || mood === moodCardObserved) return;
    if (!moodCardResizeObserver) {
      moodCardResizeObserver = new ResizeObserver(function () { runMoodSectionLayout(); });
    }
    if (moodCardObserved) moodCardResizeObserver.unobserve(moodCardObserved);
    moodCardObserved = mood;
    moodCardResizeObserver.observe(mood);
  }
  function scheduleMoodSectionLayout() {
    if (moodSectionLayoutFrame) return;
    // requestAnimationFrame, not setTimeout(0): a timeout can land after the
    // browser has already painted the roster at its natural position, which
    // reads as the radiographer row dropping to the bottom and snapping back
    // up. A frame callback writes the pull-up before that paint.
    moodSectionLayoutFrame = requestAnimationFrame(function () {
      moodSectionLayoutFrame = 0;
      runMoodSectionLayout();
    });
  }
  // Card add-ons calculate topper clearance after their images have decoded.
  // Let that one geometry change request a fresh mood/roster placement without
  // polling or observing the whole document.
  window.__minkaScheduleMoodSectionLayout = scheduleMoodSectionLayout;
  /* Radio open/close resizes this frame. The card used to follow only
     120–180 ms later (section pull-up, curve, the ring of bubbles), after the
     cards had faded back in: a visible jump. The host now calls this in its
     own reflow task, under the dim, so the card arrives in place. The usual
     size-change reactions still run afterwards as a safety net; with nothing
     left to move they change nothing. */
  window.__minkaMoodHostLayout = function () {
    if (!list.querySelector('.rg-feedback-card')) return;
    runMoodSectionLayout();
    var refs = moodRefs();
    if (refs && refs.ring && refs.ring.isConnected) {
      var card = refs.ring.closest('.rg-feedback-card');
      if (card) fitTrendUnderLabel(card, moodPreviewing);
      if (refs.ring.firstChild) placeMoodStaff(refs.ring);
    }
  };
  window.addEventListener('resize', function () {
    window.clearTimeout(moodSectionResizeTimer);
    moodSectionResizeTimer = window.setTimeout(runMoodSectionLayout, 180);
  }, { passive: true });
  /* Noskaņa X: the few nodes the redesigned card adds to the shared
     markup (idempotent: the card is reused across days). */
  function mxEnhance(card) {
    if (!MX || !card || card.__mxReady) return;
    card.__mxReady = true;
    var label = card.querySelector('.rg-feedback-card-reaction-label');
    if (label && !label.parentElement.classList.contains('rg-rate-state')) {
      var state = document.createElement('div');
      state.className = 'rg-rate-state';
      label.parentNode.insertBefore(state, label);
      state.appendChild(label);
      var undo = document.createElement('button');
      undo.type = 'button';
      undo.className = 'rg-rate-undo';
      undo.dataset.rgUndo = '1';
      undo.hidden = true;
      undo.textContent = 'Atsaukt';
      undo.setAttribute('aria-label', 'Atsaukt savu vērtējumu');
      state.appendChild(undo);
    }
    // No "Statistika" link in the heading: the sky itself (the curve's
    // button) and the month's three numbers open the statistics.
    // The mood's name sits right after the heading ("Novērtē maiņu  Lieliski"),
    // so the rating comes straight under the curve with no empty row.
    var title = card.querySelector('.rg-feedback-card-title'), moodName = card.querySelector('.rg-mood-label');
    if (title && moodName && !card.querySelector('.rg-rate-head')) {
      var head = document.createElement('div');
      head.className = 'rg-rate-head';
      title.parentNode.insertBefore(head, title);
      head.appendChild(title);
      head.appendChild(moodName);
    }
    var write = card.querySelector('.rg-pulse-write--comment');
    if (write && !write.querySelector('.rg-comment-preview')) {
      var preview = document.createElement('span');
      preview.className = 'rg-comment-preview';
      preview.hidden = true;
      write.appendChild(preview);
    }
    // One compact row: the five faces, your own, then the comments (the cat's
    // white bubble in miniature, with its counts). The cat waits under the card.
    var taps = card.querySelector('.rg-pulse-taps');
    if (write && taps && write.parentNode !== taps) taps.appendChild(write);
    if (taps && !taps.querySelector('[data-mx-draw]')) {
      var draw = document.createElement('button');
      draw.type = 'button';
      draw.className = 'rg-pulse-tap mx-draw-tap';
      draw.dataset.mxDraw = '1';
      draw.title = 'Galerija';
      draw.setAttribute('aria-label', 'Zīmējumu galerija');
      draw.innerHTML = '<span aria-hidden="true">\ud83c\udfa8</span><small class="rg-pulse-count mx-draw-count" data-mx-draw-count></small><small class="mx-draw-new" data-mx-draw-new></small>';
      taps.appendChild(draw);
    }
    card.classList.add('mx-compact');
    // The month's numbers go up into the stage's top band, between the two
    // corner pills: the one strip the orbit never reaches (its far side
    // passes lower). Coffee and the favourite station, bolus under them.
    var month = card.querySelector('.rg-month'), stage = card.querySelector('.rg-mood-stage');
    if (month && stage && !stage.querySelector('.mx-month-top')) {
      // one pill for the month, in the same row as the corner pills
      var top = document.createElement('div');
      top.className = 'mx-month-top';
      top.setAttribute('role', 'group');
      top.setAttribute('aria-label', 'Šomēnes');
      top.innerHTML = '<span class="mx-mt-cap" aria-hidden="true">Šomēnes</span>';
      ['coffee', 'radio', 'bolus'].forEach(function (k) { var item = month.querySelector('.rg-month-item--' + k); if (item) top.appendChild(item); });
      stage.appendChild(top);
      mxMonthTicker();
      card.classList.add('mx-month-sides');
    }
    if (MB) mbEnhance(card);
    requestAnimationFrame(function () { mxCenterFaces(card); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (card.isConnected) mxCenterFaces(card); });
  }
  /* Noskaņa B: a still sky behind the card, drawn once by CSS (no canvas, nothing moving): by day the sun behind
     a cloud and a warm light low in one corner, by night the moon and a few small stars (the user: as a watch face
     that changes with the time). Day is 7:00 to 20:00; the switch is one timer, at the next sunrise or nightfall.
     And a ring round the big bubble that fills with the fatigue, in its colour (paintMoodCoffee). */
  var MB_SUN = 'assets/emoji3d/n6v-320.webp?v=20261010no5', MB_MOON = 'assets/emoji3d/n3q-320.webp?v=20261010no5';
  function mbEnhance(card) {
    var wrap = card.querySelector('.rg-mood-blob-wrap');
    if (!M3 && !card.querySelector('.mb-scene')) {   // (M3: flat tonal surfaces, no sky picture)
      var scene = document.createElement('div');
      scene.className = 'mb-scene';
      scene.setAttribute('aria-hidden', 'true');
      scene.innerHTML = '<i class="mb-wave"></i><img class="mb-sun" alt="" decoding="async" src="' + MB_SUN + '"><img class="mb-moon" alt="" decoding="async" src="' + MB_MOON + '"><i class="mb-stars"></i>';
      card.insertBefore(scene, card.firstChild);
    }
    if (wrap && !wrap.querySelector('.mb-ring')) {
      wrap.insertAdjacentHTML('afterbegin', '<svg class="mb-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"/><circle class="mb-ring-on" cx="50" cy="50" r="47" pathLength="100"/></svg>');
    }
    mbDayNight();
    m3Web(card);
  }
  /* Material Web (material-components/material-web; vendor/material-web/md-web-mood.js: its ripple and focus ring,
     29 KB, built by scripts/build-md-web.sh) on what is pressed in the M3 card: the ratings, the chat, the month's
     tiles, the shift's coffee. Loaded once, when the browser is idle after the page (never at startup, and only
     with the M3 look); until then, and without it, everything works as it did. */
  function m3Web(card) {
    if (!M3) return;
    if (!window.__mdWebMood) {
      window.__mdWebMood = 1;
      var load = function () {
        var el = document.createElement('script');
        el.src = '../vendor/material-web/md-web-mood.js?v=250a';
        el.onload = function () { m3Web(list.querySelector('.rg-feedback-card')); };
        document.head.appendChild(el);
      };
      if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 5000 }); else setTimeout(load, 2500);
      return;
    }
    if (!card || !window.customElements || !customElements.get('md-ripple')) return;
    [].forEach.call(card.querySelectorAll('.rg-pulse-tap, .rg-pulse-write--comment, .mx-month-top .rg-month-item, [data-rg-coffee-open]'), function (el) {
      if (el.querySelector(':scope > md-ripple')) return;
      el.appendChild(document.createElement('md-ripple'));        // both attach to their parent by themselves
      el.appendChild(document.createElement('md-focus-ring'));
    });
  }
  var mbDayT = 0;
  function mbDayNight() {
    var now = new Date(), h = now.getHours(), day = h >= 7 && h < 20, next = new Date(now);
    document.documentElement.dataset.mbSky = day ? 'day' : 'night';
    next.setHours(day ? 20 : 7, 0, 5, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    clearTimeout(mbDayT);
    mbDayT = setTimeout(mbDayNight, next - now);
  }
  /* Noskaņa B: the card's accent and the bubble's ring from the fatigue. Another day: the ring stands at its
     value at once (the user: it slid while the day came in); within a day a change glides. No value: empty. */
  function mbFatigue(refs, fatigue, shown) {   // shown: the arc's length when it is not the fatigue's (the energy view)
    var card = MB && refs.stage && refs.stage.closest('.rg-feedback-card');
    if (!card) return;
    var day = String(window.__activeDateStr || '');
    if (card.__mbDay !== day) {
      card.__mbDay = day;
      card.classList.add('mb-jump');
      requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.remove('mb-jump'); }); });
    }
    card.style.setProperty('--mb-acc', mbAccent(fatigue || 0));
    card.style.setProperty('--mb-fat', String(fatigue == null ? 0 : Math.max(0, Math.min(100, shown == null ? fatigue : shown))));
  }
  // the accent of the whole card: green while rested, orange tired, red very tired (the fatigue pill's own bands)
  function mbAccent(score) { return score > 70 ? '#ff6b5f' : score > 20 ? '#f7a43a' : '#3ad07a'; }
  /* The faces sit in round glass, so each is centred by its drawn picture,
     not by its letter box: an emoji font draws the glyph off the box's middle
     (and by a different amount in each font), which showed as a face pushed
     to one side of its bubble. Measured once the font is in; the offset is a
     translate on the glyph, nothing else moves. */
  var mxInkCtx = null;
  function mxCenterFaces(card) {
    var spans = card && card.querySelectorAll('.rg-pulse-tap:not(.rg-pulse-own) > span:first-child');
    if (!spans || !spans.length || !spans[0].offsetWidth) return;
    var cs = getComputedStyle(spans[0]);
    var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    mxInkCtx = mxInkCtx || document.createElement('canvas').getContext('2d');
    if (!mxInkCtx) return;
    mxInkCtx.font = font;
    var reads = [];
    spans.forEach(function (span) {                        // read everything first, then write
      var text = span.firstChild;
      if (!text || text.nodeType !== 3) return;
      var m = mxInkCtx.measureText(text.data);
      if (!m.actualBoundingBoxAscent && !m.actualBoundingBoxDescent) return;
      var range = document.createRange();
      range.selectNodeContents(span);
      var glyph = range.getBoundingClientRect(), box = span.getBoundingClientRect();
      var k = box.width / span.offsetWidth || 1;           // a hover scale must not count
      var ascent = m.fontBoundingBoxAscent != null ? m.fontBoundingBoxAscent : m.actualBoundingBoxAscent;
      var inkX = glyph.left / k + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
      var inkY = glyph.top / k + ascent + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
      // the box and the glyph carry the same translate, so this is the whole offset
      reads.push([span, (box.left / k + box.width / k / 2) - inkX, (box.top / k + box.height / k / 2) - inkY]);
    });
    reads.forEach(function (r) {
      var dx = Math.round(r[1] * 2) / 2, dy = Math.round(r[2] * 2) / 2;
      r[0].__mxInk = [dx, dy];
      r[0].style.translate = dx + 'px ' + dy + 'px';
    });
  }
  // The newest message of the selected day in the comment bubble. It comes
  // from the same day request that already looks for mood markers
  // (loadOwnMood), so it costs no extra call.
  /* Anonīmi dzīvnieki komentāros, kā Google dokumentos ("Anonymous Fox"):
     vārds nav jāizvēlas. Latviski, ar pareizo dzimti, un tikai dzīvnieki,
     kuru vārds latviski nav lamuvārds (nav govs, cūkas, brieža, zaķa,
     sliņķa...). Emoji ir viena kodpunkta (Fluent fonts). Kurš dzīvnieks ir
     tavs, izlemj myAnimal(). Arī /rad (no 2026-09-30): tur agrāk izvēlējās vārdu no saraksta. */
  var ANIMAL_IDS = true;
  var ANIMALS = [
    ['lapsa', '🦊', 'f'], ['ezis', '🦔', 'm'], ['pūce', '🦉', 'f'], ['lācis', '🐻', 'm'], ['panda', '🐼', 'f'],
    ['koala', '🐨', 'f'], ['tīģeris', '🐯', 'm'], ['lauva', '🦁', 'f'], ['vilks', '🐺', 'm'], ['jenots', '🦝', 'm'],
    ['ūdrs', '🦦', 'm'], ['bebrs', '🦫', 'm'], ['ķengurs', '🦘', 'm'], ['lama', '🦙', 'f'], ['pingvīns', '🐧', 'm'],
    ['ronis', '🦭', 'm'], ['delfīns', '🐬', 'm'], ['astoņkājis', '🐙', 'm'], ['krabis', '🦀', 'm'], ['ķirzaka', '🦎', 'f'],
    ['varde', '🐸', 'f'], ['flamingo', '🦩', 'm'], ['gulbis', '🦢', 'm'], ['pīle', '🦆', 'f'], ['bite', '🐝', 'f'],
    ['tauriņš', '🦋', 'm'], ['mārīte', '🐞', 'f'], ['žirafe', '🦒', 'f'], ['zebra', '🦓', 'f'], ['bizons', '🦬', 'm'],
    ['zirgs', '🐴', 'm'], ['vienradzis', '🦄', 'm'], ['trusis', '🐰', 'm'], ['kāmis', '🐹', 'm'], ['kaķis', '🐱', 'm'],
    ['pele', '🐭', 'f'], ['sikspārnis', '🦇', 'm'], ['pūķis', '🐉', 'm']
  ];
  // Avatar tones: M3 dark containers with their on-colour (teal, amber,
  // green, blue, coral, lime; no purple).
  var ANIMAL_TONES = [['#12383f', '#9eeffd'], ['#3a2f12', '#ffe08a'], ['#153a24', '#a6f3c0'], ['#12304f', '#b3d7ff'], ['#43241c', '#ffc2ae'], ['#2f3813', '#dcef9a']];
  function animalName(animal) { return (animal[2] === 'f' ? 'Anonīmā ' : 'Anonīmais ') + animal[0]; }
  var ANIMAL_BY_NAME = {};
  ANIMALS.forEach(function (animal, index) { ANIMAL_BY_NAME[animalName(animal).toLocaleLowerCase('lv-LV')] = index; });
  function animalIndex(name) {
    var index = ANIMAL_BY_NAME[String(name || '').trim().toLocaleLowerCase('lv-LV')];
    return index == null ? -1 : index;
  }
  // An author's avatar: the animal on its tone, else initials as before.
  function paintAnimalAvatar(el, name) {
    var index = animalIndex(name);
    el.classList.toggle('is-animal', index >= 0);
    if (index < 0) {
      el.textContent = communityInitials(name || 'Anonīms');
      el.style.removeProperty('--rg-ava-bg');
      el.style.removeProperty('--rg-ava-fg');
      return;
    }
    var tone = ANIMAL_TONES[index % ANIMAL_TONES.length];
    el.textContent = ANIMALS[index][1];
    el.style.setProperty('--rg-ava-bg', tone[0]);
    el.style.setProperty('--rg-ava-fg', tone[1]);
  }
  function authorWithAnimal(name) {
    var index = animalIndex(name);
    return (index >= 0 ? ANIMALS[index][1] + ' ' : '') + name;
  }
  var commentPreviews = {};              // day -> { author, body, at } | null
  function paintCommentPreview(card) {
    var preview = card && card.querySelector('.rg-comment-preview');
    if (!preview) return;
    var item = commentPreviews[shiftDayKey()];
    preview.hidden = !item;
    card.classList.toggle('mx-has-comment', !!item);
    if (!item) return;
    var who = item.author || 'Anonīmi';
    if (preview.dataset.at === String(item.at) && preview.dataset.who === who) return;
    preview.dataset.at = String(item.at);
    preview.dataset.who = who;
    var name = document.createElement('b');
    name.textContent = authorWithAnimal(who) + ': ';
    preview.replaceChildren(name, document.createTextNode(item.body));
    preview.title = who + ': ' + item.body;
    var write = card.querySelector('.rg-pulse-write--comment');
    if (write) write.setAttribute('aria-label', 'Atvērt komentārus. Jaunākais: ' + who + ': ' + item.body);
  }
  // A day's chat and drawings (not the mood markers), newest first.
  // A drawing is an ordinary chat message whose whole text is this marker.
  // [[rgdraw;art=ID]] or [[rgdraw;art=ID;f=N]]: N is the gallery frame it was drawn in
  // (the frame's number on that day's wall), so it hangs there for everyone;
  // ;t=… the drawing's name given in the gallery's Paint (URI-encoded, at most 40 letters)
  var DRAW_MARK = /^\[\[rgdraw;art=([a-f0-9]{32})(?:;f=(\d{1,2}))?(?:;t=([^\]\s;]{1,240}))?\]\]\s*$/;
  function cleanDrawTitle(text) { return String(text || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40); }
  function drawTitle(body) {
    var match = String(body || '').trim().match(DRAW_MARK);
    if (!match || !match[3]) return '';
    try { return cleanDrawTitle(decodeURIComponent(match[3])); } catch (_e) { return ''; }
  }
  function drawArt(body) {
    var match = String(body || '').trim().match(DRAW_MARK);
    return match ? match[1] : '';
  }
  function drawFrame(body) {
    var match = String(body || '').trim().match(DRAW_MARK);
    return match && match[2] != null ? +match[2] : -1;
  }
  // A drawing in the chat opened at full size: dark cover, the picture as large as fits, its name;
  // a click anywhere or Esc closes it
  function artViewer(src, title) {
    var old = document.querySelector('.rg-art-viewer'); if (old) old.remove();
    var box = document.createElement('div');
    box.className = 'rg-art-viewer';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title || 'Zīmējums');
    var img = document.createElement('img'); img.src = src; img.alt = title || 'Zīmējums';
    box.appendChild(img);
    if (title) { var cap = document.createElement('div'); cap.className = 'rg-art-viewer-cap'; cap.textContent = title; box.appendChild(cap); }
    var close = function () { box.remove(); window.removeEventListener('keydown', onKey, true); };
    var onKey = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    box.addEventListener('click', close);
    window.addEventListener('keydown', onKey, true);
    document.body.appendChild(box);
  }
  document.addEventListener('click', function (e) {
    var pic = e.target.closest && e.target.closest('.rg-comms-art');
    if (pic) { e.preventDefault(); artViewer(pic.src, pic.dataset.artTitle || ''); }
  });
  document.addEventListener('keydown', function (e) {
    var pic = e.target && e.target.classList && e.target.classList.contains('rg-comms-art') ? e.target : null;
    if (pic && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); artViewer(pic.src, pic.dataset.artTitle || ''); }
  });
  function chatItems(messages) {
    var out = [];
    (messages || []).forEach(function (item) {
      // a vote with "Savs emoji" and a few words: the cat reads those too
      var mood = parseMoodMessage(item);
      if (mood) { if (mood.note) out.push({ type: 'note', emoji: mood.emoji, body: mood.note, author: '', at: mood.at }); return; }
      var at = Number(item.createdAt) || 0, message = communityDecode(item), art = drawArt(message.body);
      if (art) { out.push({ type: 'art', art: art, author: message.author, at: at, key: message.key, parent: message.parent, title: drawTitle(message.body) }); return; }
      var body = String(message.body || '').replace(/\s+/g, ' ').trim();
      if (body) out.push({ type: 'chat', author: message.author, body: body.slice(0, 160), at: at });
    });
    return out.sort(function (a, b) { return b.at - a.at; }).slice(0, 12);
  }
  function newestChat(items) {
    for (var i = 0; i < (items || []).length; i++) if (items[i].type === 'chat') return items[i];
    return null;
  }

  /* ── Noskaņa X: kaķis runā, debesis rāda zīmējumus ─────────────────────
     Ik pa laikam: ja šodien šajā datorā vēl nav balsots, kaķis pasaka
     "Novērtē maiņu!" (klikšķis palēkā sejiņu burbuļus); citreiz kaķis
     nolasa kādu uzrakstītu komentāru (jaunos, vēl neredzētos, vispirms) ar
     rakstītāja dzīvnieku, parāda jaunu zīmējumu mazu savā burbulī (klikšķis:
     galerija) vai aicina "Apskaties galeriju un uzzīmē!". Ja kaķa nav
     (izslēgts, šaurs logs), komentārs uzpeld debesīs; zīmējums ne.
     Pirmais ~8 s pēc ielādes, tad ik 24–40 s. Viens elements un divas īsas
     animācijas uz parādīšanos; starp tām nekas nedarbojas, paslēptā cilnē vai
     ārpus ekrāna nekas nenotiek. Ziņas: izvēlētā diena jau nāk ar
     loadOwnMood; vēl līdz trim jaunākajām līknes dienām ar ierakstiem (dienu
     skaitus jau glabā ENTRY_COUNT_KEY), ne biežāk kā reizi 10 minūtēs. */
  var commentFeed = {};                  // day -> [{ type: 'chat'|'art', ... }], newest first
  var MX_SAY_FIRST = 8000, MX_SAY_GAP = 24000, MX_SAY_SPREAD = 16000, MX_SAY_HOLD = 7000;
  var mxSay = { timer: 0, hide: 0, el: null, anim: null, shown: {}, last: '', feedAt: 0, busy: false, hover: false, count: 0, token: 0 };
  /* The cat speaks less and only of what is new (the user: smarter, lighter, not in the way). It used to speak
     every 24 to 40 s for ever: the same comments round and round, "Novērtē maiņu!" every other turn, the gallery
     every fourth. Now: a comment or a drawing is read once and remembered on this computer (never again); the
     vote is asked for once a shift, the gallery offered once a day; after it has spoken it keeps quiet for a
     minute or more, and with nothing new it only looks again every five minutes. It waits while the person is
     pressing or typing, and a day switch no longer starts it talking. */
  var MX_SAID_KEY = 'mkCatSaidV1', MX_ASKED_KEY = 'mkCatAskedV1', mxInputAt = 0;
  function mxSaid() { var o = {}; (readJson(MX_SAID_KEY, []) || []).forEach(function (k) { o[k] = 1; }); return o; }
  function mxSaidAdd(key) { var a = readJson(MX_SAID_KEY, []) || []; if (a.indexOf(key) < 0) { a.push(key); writeJson(MX_SAID_KEY, a.slice(-300)); } }
  function mxAsked(what, day) { var o = readJson(MX_ASKED_KEY, {}) || {}; if (day == null) return o[what] || ''; o[what] = day; writeJson(MX_ASKED_KEY, o); }
  if (MX) ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) { window.addEventListener(ev, function () { mxInputAt = Date.now(); }, { passive: true, capture: true }); });
  var mxSpringEase = '';
  function mxSpring() {
    if (!mxSpringEase) mxSpringEase = getComputedStyle(document.documentElement).getPropertyValue('--mk-ease-spring').trim() || 'cubic-bezier(.2, .9, .25, 1)';
    return mxSpringEase;
  }
  function mxReduced() { return document.documentElement.dataset.motion === 'reduced'; }
  function mxApi() {
    function ready(api) { return api && typeof api.apiFetch === 'function' && api.getToken && api.getToken(); }
    try { if (ready(window.MinkaApi)) return window.MinkaApi; } catch (_e) {}
    try { if (window.parent !== window && ready(window.parent.MinkaApi)) return window.parent.MinkaApi; } catch (_e) {}
    return null;
  }
  function skyArtUrl(id) {
    var base = window.MINKA_API_BASE || '';
    try { base = base || (window.parent && window.parent.MINKA_API_BASE) || ''; } catch (_e) {}
    return String(base).replace(/\/$/, '') + '/skin-assets/' + id + '.webp';
  }
  function mxSayFeed() {
    var trend = window.MinkaMoodTrend;
    if (mxSay.busy || Date.now() - mxSay.feedAt < 10 * 60000 || !trend || !trend.days) return;
    mxSay.feedAt = Date.now();
    var counts = readJson(ENTRY_COUNT_KEY, {}), selected = shiftDayKey();
    var todo = trend.days().filter(function (day) {
      return day !== selected && counts[day] && Number(counts[day].comment) > 0;
    }).sort().reverse().slice(0, 3);
    if (!todo.length) return;
    mxSay.busy = true;
    Promise.all(todo.map(function (day) {
      return fetchFeedback('/api/feedback?date=' + encodeURIComponent(day) + '&kind=comment&limit=20')
        .then(function (data) { commentFeed[day] = chatItems(data.messages); }, function () {});
    })).then(function () { mxSay.busy = false; });
  }
  // Unread first, then newest, each once before any comes back, never the
  // same twice in a row.
  function mxSayPick() {
    var trend = window.MinkaMoodTrend;
    if (!trend || !trend.point) return null;
    var pool = [];
    Object.keys(commentFeed).forEach(function (day) {
      var point = trend.point(day);
      if (point) (commentFeed[day] || []).forEach(function (c) {
        pool.push({ day: day, c: c, point: point, key: day + '|' + c.at + '|' + (c.art || c.body.length) });
      });
    });
    if (!pool.length) return null;
    var seen = readSeenAt('comment');
    pool.sort(function (a, b) { return ((b.c.at > seen) - (a.c.at > seen)) || b.c.at - a.c.at; });
    var said = mxSaid();
    var fresh = pool.filter(function (p) { return !mxSay.shown[p.key] && !said[p.key]; });
    if (!fresh.length) return null;   // nothing new: the cat keeps quiet (it used to start over and read them all again)
    var pick = fresh[0];
    mxSay.shown[pick.key] = true;
    mxSay.last = pick.key;
    return pick;
  }
  function mxSayEl(main) {
    var el = mxSay.el;
    if (el && el.parentNode === main) return el;
    if (el) el.remove();
    el = document.createElement('button');
    el.type = 'button';
    el.className = 'mx-say';
    el.hidden = true;
    el.innerHTML = '<span class="mx-say-ava" aria-hidden="true"></span><span class="mx-say-text"></span><img class="mx-say-art" alt="" decoding="async" hidden>'
      + '<svg class="mx-say-shape" aria-hidden="true"><path/></svg>';
    el.addEventListener('pointerenter', function () { mxSay.hover = true; });
    el.addEventListener('pointerleave', function () { mxSay.hover = false; });
    el.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      mxSayOut(true);
      mxOpenComments(el);
    });
    main.appendChild(el);
    mxSay.el = el;
    return el;
  }
  function mxSayDay(day) {
    var live = liveShiftDayKey();
    if (day === live) return 'šodien';
    var d = new Date(day + 'T12:00:00Z'), l = new Date(live + 'T12:00:00Z');
    if (Math.round((l - d) / 864e5) === 1) return 'vakar';
    return d.getUTCDate() + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.';
  }
  function mxSayShow(pick) {
    var main = list.querySelector('.rg-feedback-card .rg-feedback-card-main');
    if (!main) return false;
    var el = mxSayEl(main), c = pick.c, token = ++mxSay.token;
    clearTimeout(mxSay.hide);
    if (mxSay.anim) mxSay.anim.cancel();
    el.hidden = true;
    var ava = el.children[0], text = el.children[1], img = el.children[2];
    el.dataset.act = c.type === 'art' ? 'art' : 'chat';
    el.classList.toggle('is-art', c.type === 'art');
    ava.style.removeProperty('--mx-ava');
    if (c.type === 'art') {
      var artist = animalIndex(c.author);
      ava.textContent = artist >= 0 ? ANIMALS[artist][1] : '';
      if (artist >= 0) ava.style.setProperty('--mx-ava', ANIMAL_TONES[artist % ANIMAL_TONES.length][0]);
      text.textContent = '';
      el.setAttribute('aria-label', 'Zīmējums ' + mxSayDay(pick.day) + '. Atvērt komentārus');
    } else {
      var index = animalIndex(c.author);
      ava.textContent = index >= 0 ? ANIMALS[index][1] : '💬';
      if (index >= 0) ava.style.setProperty('--mx-ava', ANIMAL_TONES[index % ANIMAL_TONES.length][0]);
      text.textContent = c.body;
      el.setAttribute('aria-label', 'Komentārs ' + mxSayDay(pick.day) + ': ' + c.body + '. Atvērt komentārus');
    }
    var place = function () {
      if (token !== mxSay.token || !el.isConnected) return;
      // Measured hidden, then just above the day's point with the tail on it.
      el.style.visibility = 'hidden';
      el.hidden = false;
      var W = main.clientWidth, w = el.offsetWidth, h = el.offsetHeight;
      var x = Math.max(6, Math.min(W - w - 6, pick.point.x - w / 2));
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = Math.max(4, pick.point.y - pick.point.r - 10 - h).toFixed(1) + 'px';
      mxSayShape(el, w, h, Math.max(16, Math.min(w - 16, pick.point.x - x)));
      el.style.visibility = '';
      if (!mxReduced() && el.animate) {
        mxSay.anim = el.animate([
          { opacity: 0, transform: 'translateY(10px) scale(.55)' },
          { opacity: 1, offset: .35 },
          { opacity: 1, transform: 'none' }
        ], { duration: 560, easing: mxSpring() });
      }
      if (window.MinkaMoodTrend) window.MinkaMoodTrend.ping(pick.day);
      var cat = window.__minkaDailyCat;
      if (cat && cat.notice) cat.notice('review');
      mxSay.hide = setTimeout(mxSayOut, MX_SAY_HOLD + (c.type === 'art' ? 1500 : 0));
    };
    img.hidden = c.type !== 'art';
    if (c.type !== 'art') { place(); return true; }
    var url = skyArtUrl(c.art);
    if (img.getAttribute('src') !== url) img.src = url;
    // The picture is shown only once it is in (never an empty frame).
    (img.decode ? img.decode() : Promise.resolve()).then(place, function () {});
    return true;
  }
  // the bubble and its tail as one outline (as the cat's): the tail leaves the
  // bottom edge straight and curves down to the day's point
  function mxSayShape(el, w, h, tailX) {
    var svg = el.querySelector('.mx-say-shape'), path = svg && svg.firstChild;
    if (!path) return;
    var r = Math.min(16, h / 2), T = 9, half = 6, x0 = Math.max(r, tailX - half), x1 = Math.min(w - r, tailX + half);
    var f = function (n) { return Math.round(n * 10) / 10; };
    path.setAttribute('d', 'M' + f(r) + ' 0H' + f(w - r) + 'Q' + w + ' 0 ' + w + ' ' + f(r) + 'V' + f(h - r)
      + 'Q' + w + ' ' + h + ' ' + f(w - r) + ' ' + h + 'H' + f(x1)
      + 'C' + f(x1 - half * .55) + ' ' + h + ' ' + f(tailX + 1) + ' ' + f(h + T * .5) + ' ' + f(tailX) + ' ' + (h + T)
      + 'C' + f(tailX - 1) + ' ' + f(h + T * .5) + ' ' + f(x0 + half * .55) + ' ' + h + ' ' + f(x0) + ' ' + h
      + 'H' + f(r) + 'Q0 ' + h + ' 0 ' + f(h - r) + 'V' + f(r) + 'Q0 0 ' + f(r) + ' 0Z');
    el.style.setProperty('--mx-say-tail', f(tailX) + 'px');        // it grows from its tail
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + (h + T));
    svg.setAttribute('width', w);
    svg.setAttribute('height', h + T);
  }
  function mxSayOut(now) {
    clearTimeout(mxSay.hide);
    mxSay.hide = 0;
    var el = mxSay.el;
    if (!el || el.hidden) return;
    if (mxSay.hover && now !== true) { mxSay.hide = setTimeout(mxSayOut, 1500); return; }
    if (mxSay.anim) mxSay.anim.cancel();
    if (now === true || mxReduced() || !el.animate) { el.hidden = true; return; }
    var anim = mxSay.anim = el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(.94)' }],
      { duration: 220, easing: 'cubic-bezier(.3, 0, .8, .15)' });
    anim.onfinish = function () { if (mxSay.anim === anim) { el.hidden = true; mxSay.anim = null; } };
  }
  function mxSaySchedule(ms) {
    clearTimeout(mxSay.timer);
    mxSay.timer = setTimeout(mxSayNext, ms != null ? ms : 5 * 60000);   // nothing to say: a look again in five minutes
  }
  function mxSayNext() {
    mxSay.timer = 0;
    // Off screen, another tab or the comments open: look again a little later.
    if (document.hidden || orbit.offscreen || (modal && !modal.hidden) || document.querySelector('.mk-draw-overlay')
      || !list.querySelector('.rg-feedback-card .rg-mood-stage')) {
      mxSaySchedule(20000);
      return;
    }
    if (Date.now() - mxInputAt < 4000) { mxSaySchedule(6000); return; }   // the person is at something: not now
    mxSayFeed();
    mxSay.count++;
    var cat = window.__minkaDailyCat, next = MX_SAY_HOLD + 60000 + Math.random() * 30000;
    var day = shiftDayKey();
    // today without a vote from this computer: every other turn the cat asks
    // (the first turn goes to today's new comments, if there are any)
    if (day === liveShiftDayKey() && !pulseCounts()._last && mxAsked('vote') !== day
      && !(mxSay.count === 1 && newTodayCount('comment') > 0) && cat && cat.say
      && cat.say({ text: 'Novērtē maiņu!', ask: true, onClick: function () { mxInvite(true); } })) {
      mxAsked('vote', day);   // once a shift
      mxSaySchedule(next);
      return;
    }
    // now and then (not on a day still to come) the cat invites into the gallery
    if (mxSay.count >= 2 && mxAsked('gallery') !== liveShiftDayKey() && !futureDay(day) && cat && cat.say
      && cat.say({ text: 'Apskaties galeriju un uzzīmē!', ask: true, onClick: function () { mxOpenGallery3D(list.querySelector('.rg-feedback-card .mx-draw-tap')); } })) {
      mxAsked('gallery', liveShiftDayKey());   // once a day
      mxSaySchedule(next);
      return;
    }
    var pick = mxSayPick();
    if (pick && cat && cat.say) {
      var index = animalIndex(pick.c.author), drawing = pick.c.type === 'art', note = pick.c.type === 'note';
      var who = index >= 0 ? ANIMALS[index][0] : '';
      // a drawing: the cat shows it small in its bubble (a click opens the gallery)
      if (cat.say({
        text: drawing ? (who ? who + ' uzzīmēja ' : 'Uzzīmēts ') + mxSayDay(pick.day) : pick.c.body,
        art: drawing ? skyArtUrl(pick.c.art) : '',
        ava: note ? pick.c.emoji : index >= 0 ? ANIMALS[index][1] : '💬',
        avaBg: !note && index >= 0 ? ANIMAL_TONES[index % ANIMAL_TONES.length][0] : '',
        label: drawing ? 'Zīmējums ' + mxSayDay(pick.day) + '. Atvērt galeriju'
          : note ? 'Par maiņu ' + mxSayDay(pick.day) + ': ' + pick.c.body
          : 'Komentārs ' + mxSayDay(pick.day) + ': ' + pick.c.body + '. Atvērt komentārus',
        onClick: drawing ? function () { mxOpenGallery3D(list.querySelector('.rg-feedback-card .mx-draw-tap')); } : function () { mxOpenComments(null); }
      })) { mxSaidAdd(pick.key); mxSaySchedule(next); return; }
      // the cat is there but busy (running about, on the glass): it reads
      // this one a little later, rather than the sky covering the curve
      if (cat.present && cat.present()) {
        delete mxSay.shown[pick.key];
        mxSaySchedule(9000);
        return;
      }
    }
    // no cat on screen (switched off, a narrow window): a comment rises in the
    // sky instead; a drawing waits for the cat (no pictures over the curve)
    if (pick && pick.c.type === 'chat' && mxSayShow(pick)) { mxSaidAdd(pick.key); mxSaySchedule(next); }
    else mxSaySchedule(null);
  }
  function mxOpenComments(from) {
    openModal('comment', list.querySelector('.rg-feedback-card [data-rg-write="comment"]') || from);
  }
  function mxSayReset() {
    mxSayOut(true);
    mxSay.shown = {};
    mxSay.count = 0;
    mxSaySchedule(20000);   // (a day switch does not start the cat talking: it looks in a while)
  }
  if (MX) {
    mxSaySchedule(MX_SAY_FIRST);
    window.addEventListener('daySelected', mxSayReset);
  }

  /* ── Zīmējums komentāros ───────────────────────────────────────────────
     Tas pats zīmēšanas redaktors, kas kartītes fonam un nakts tāfelei
     (skin-draw.js, režīms "sky": caurspīdīgs fons uz nakts debesīm). Bilde
     glabājas minka-api (/api/sky-art, 60 dienas), un sarakstē tā ir parasta
     ziņa (tavs dzīvnieks, tēma, atbilde, dzēšana), kuras teksts ir tikai
     marķieris [[rgdraw;art=…]]. Sarakstē to rāda kā bildi, debesīs tā uzpeld
     pie savas dienas tāpat kā komentāri. Atver no komentāru loga (ota pie
     emoji) vai no kaķa aicinājuma debesīs. */
  function mxOpenDraw(fromComments) {
    var day = shiftDayKey();
    if (!window.MinkaSkinDraw || futureDay(day)) return;
    mxSayOut(true);
    window.MinkaSkinDraw.open({
      mode: 'sky',
      name: 'Visi to redzēs komentāros',
      onSave: function (blob) { return mxSkyUpload(blob, day, fromComments === true); }
    });
  }
  async function mxSkyUpload(blob, day, fromComments, overKey, frame, title) {
    var api = mxApi();
    if (!api) throw new Error('Nav savienojuma ar mākoni');
    var form = new FormData();
    form.append('image', blob, 'sky.webp');
    var response = await api.apiFetch('/api/sky-art', { method: 'POST', body: form });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok || !/^[a-f0-9]{32}$/.test(String(data.artId || ''))) throw new Error(data.error || 'Neizdevās saglabāt zīmējumu');
    title = cleanDrawTitle(title);
    var author = await postDrawing(data.artId, day, fromComments === true, overKey, frame, title);
    var item = { type: 'art', art: data.artId, author: author, at: Date.now(), parent: overKey || '', frame: frame >= 0 ? frame : -1, title: title };
    (commentFeed[day] = commentFeed[day] || []).unshift(item);
    mxPaintDrawCount(list.querySelector('.rg-feedback-card'));
    // no picture over the curve: the cat shows it in its bubble, once the editor has closed
    if (!fromComments) setTimeout(function () {
      var cat = window.__minkaDailyCat;
      if (cat && cat.say) cat.say({ text: 'Tavs zīmējums ir galerijā!', art: skyArtUrl(item.art), ava: '🎨', onClick: function () { mxOpenGallery3D(list.querySelector('.rg-feedback-card .mx-draw-tap')); } });
    }, 900);
    return item;
  }

  /* ── Galerija ──────────────────────────────────────────────────────────
     🎨 burbulis atver visus zīmējumus kā sienu pa dežūrām: augšā šī dežūra,
     tad pārējās, jaunākās vispirms; pie katra zīmējuma autora dzīvnieks.
     Tie paši dati, ko komentāru logs (ziņas ar [[rgdraw]] marķieri), tāpēc
     nekādu jaunu pieprasījumu veidu; pirmais skats uzreiz no tā, kas jau ir
     zināms, tad pilns saraksts. Logs izaug no burbuļa un atgriežas tajā. */
  var gallery = null, galleryOrigin = null, galleryClosing = false;
  var monthGapRo = null;
  // The pill sits between the two side pills, so it only moves when they or
  // the stage change size: measured from the ResizeObserver (layout is clean
  // there) and never on the paint call itself, which ran during the card's
  // first mount and forced a layout of the whole page (~25 ms at load).
  function mxPlaceMonth(card, measured) {
    if (MB) return;   // Noskaņa B: the month's numbers stand in the top right corner (mk-mood-b.css)
    var top = card && card.querySelector('.mx-month-top');
    var left = card && card.querySelector('.rg-mood-side--left .rg-mood-pill'), right = card && card.querySelector('.rg-mood-side--right .rg-mood-pill');
    if (!top || !left || !right) return;
    if (!monthGapRo && typeof ResizeObserver === 'function') {
      monthGapRo = new ResizeObserver(function () { mxPlaceMonth(list.querySelector('.rg-feedback-card'), true); });
    }
    if (monthGapRo) {
      [left, right, top.parentElement].forEach(function (el) {
        if (el && !el.__mxGap) { el.__mxGap = true; monthGapRo.observe(el); }
      });
      if (!measured) return;
    }
    var stage = top.parentElement.getBoundingClientRect(), l = left.getBoundingClientRect(), r = right.getBoundingClientRect();
    if (!l.width || !r.width || !stage.width) return;
    var a = l.right - stage.left + 8, b = r.left - stage.left - 8;
    top.style.left = ((a + b) / 2).toFixed(1) + 'px';
    top.style.maxWidth = Math.max(0, b - a).toFixed(1) + 'px';
  }
  /* The month's pill shows one thing at a time, each whole and readable
     after "Šomēnes": the coffee, the favourite station, the bolus changes,
     in turn every ~5 s (only while it is on screen; a pointer over it holds
     it). One class swap and one short animation a turn. */
  var monthTick = 0;
  function mxMonthTicker(step) {
    clearTimeout(monthTick);
    if (M3) {                                                // M3 shows the month's facts all at once: nothing to turn through
      var all = list.querySelector('.rg-feedback-card .mx-month-top');
      if (all) [].forEach.call(all.querySelectorAll('.rg-month-item'), function (b) { b.classList.toggle('is-on', !b.classList.contains('is-empty')); });   // ("is-on" is what B's and X's rules show)
      return;
    }
    monthTick = setTimeout(function () { mxMonthTicker(true); }, 5200);
    var top = list.querySelector('.rg-feedback-card .mx-month-top');
    if (!top) return;
    var items = [].slice.call(top.querySelectorAll('.rg-month-item')).filter(function (b) { return !b.classList.contains('is-empty'); });
    var cur = top.querySelector('.rg-month-item.is-on');
    if (!items.length) return;
    if (cur && items.indexOf(cur) >= 0 && (step !== true || document.hidden || orbit.offscreen || top.matches(':hover'))) return;
    var next = items[(items.indexOf(cur) + 1) % items.length];
    if (!cur || cur === next || mxReduced() || !next.animate) {
      if (cur) cur.classList.remove('is-on');
      next.classList.add('is-on');
      return;
    }
    // M3 fade through: the old one goes, the pill eases to its new width,
    // the new one comes up into it
    var out = cur.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px)' }], { duration: 140, easing: 'cubic-bezier(.3, 0, .8, .15)', fill: 'forwards' });
    out.onfinish = function () {
      var w0 = top.offsetWidth;
      cur.classList.remove('is-on');
      out.cancel();
      next.classList.add('is-on');
      var w1 = top.offsetWidth;
      if (Math.abs(w1 - w0) > 1) top.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: 420, easing: mxSpring() });
      next.animate([{ opacity: 0, transform: 'translateY(5px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: mxSpring() });
    };
  }
  // 🎨 like 💬: the shift's drawings in the red badge; drawings nobody has
  // seen here yet (since the gallery was last opened on this computer) tint
  // the bubble and show "+N".
  var GALLERY_SEEN_KEY = mkKey('minkaGallerySeenV1');
  var GALLERY_SLOTS_KEY = mkKey('minkaGallerySlotsV1');      // drawing → the frame it was drawn in (this computer)
  function mxPaintDrawCount(card) {
    var badge = card && card.querySelector('[data-mx-draw-count]'), fresh = card && card.querySelector('[data-mx-draw-new]');
    if (!badge) return;
    var n = (commentFeed[shiftDayKey()] || []).filter(function (c) { return c.type === 'art'; }).length;
    var seen = Number(localStorage.getItem(GALLERY_SEEN_KEY)) || 0, seenArt = {}, unseen = 0;
    Object.keys(commentFeed).forEach(function (day) {
      (commentFeed[day] || []).forEach(function (c) { if (c.type === 'art' && c.at > seen && !seenArt[c.art]) { seenArt[c.art] = true; unseen++; } });
    });
    var text = n ? String(n) : '';
    if (badge.textContent !== text) badge.textContent = text;
    if (fresh) fresh.textContent = unseen ? '+' + unseen : '';
    badge.parentElement.classList.toggle('has-new', unseen > 0);
    badge.parentElement.setAttribute('aria-label', 'Zīmējumu galerija' + (n ? ', šai dežūrai ' + n : '') + (unseen ? ', jauni ' + unseen : ''));
  }
  function galleryDayTitle(day) {
    var d = new Date(day + 'T12:00:00Z');
    var months = ['janvāris', 'februāris', 'marts', 'aprīlis', 'maijs', 'jūnijs', 'jūlijs', 'augusts', 'septembris', 'oktobris', 'novembris', 'decembris'];
    var text = d.getUTCDate() + '. ' + months[d.getUTCMonth()];
    return day === shiftDayKey() ? 'Šī dežūra, ' + text : 'Dežūra ' + text;
  }
  function galleryItems() {
    var byKey = {}, out = [];
    (communityMessages || []).forEach(function (item) {
      var art = drawArt(item.body);
      if (!art || byKey[art]) return;
      byKey[art] = true;
      out.push({ day: item.date || item.shiftDay || shiftDayKey(), art: art, author: item.author, at: Number(item.createdAt) || 0, key: item.key || '', parent: item.parent || '', frame: drawFrame(item.body), title: drawTitle(item.body) });
    });
    Object.keys(commentFeed).forEach(function (day) {
      (commentFeed[day] || []).forEach(function (c) {
        if (c.type !== 'art' || byKey[c.art]) return;
        byKey[c.art] = true;
        out.push({ day: day, art: c.art, author: c.author, at: c.at, key: c.key || '', parent: c.parent || '', frame: c.frame >= 0 ? c.frame : -1, title: c.title || '' });
      });
    });
    return out;
  }
  /* ── Slavas zāle ────────────────────────────────────────────────────────
     Visi zīmējumi uz dither fona (js/dither-backdrop.js) kā kartītes pa
     vienai: vidū liela, sānos nākamās; bultas, vilkšana vai klikšķis uz
     sānu kartītes pārslēdz. "Jaunākie" vai "Labākie" pēc sirsniņām (tikai
     patīk, nepatīk nav; minka-api /api/art-likes, viena no ierīces).
     Pie kartītes: Komentāros, Pārzīmēt (pa virsu vecajam, tas paliek čatā)
     un Dzēst (tikai savus, kā ziņas sarakstē). Zīmē tikai redzamās kartītes. */
  var hof = { at: 0, sort: 'new', likes: {}, mine: {}, likesOk: false, list: [], confirm: '' };
  function hofItems() {
    var items = galleryItems(), keys = {}, covered = {};
    items.forEach(function (it) { if (it.key) keys[it.key] = true; });
    items.forEach(function (it) { if (it.parent && keys[it.parent]) covered[it.parent] = true; });
    items.forEach(function (it) {
      it.covered = !!covered[it.key];
      it.likes = hof.likes[it.art] || 0;
      it.liked = !!hof.mine[it.art];
      var msg = communityMessages.find(function (m) { return drawArt(m.body) === it.art; });
      it.clientId = msg ? msg.clientId : '';
      it.own = !!(msg && (msg.pending || communityEditToken(msg.clientId)));
    });
    return items.sort(hof.sort === 'best' ? function (a, b) { return (b.likes - a.likes) || (b.at - a.at); } : function (a, b) { return b.at - a.at; });
  }
  function hofLoadLikes() {
    var api = mxApi(), ids = galleryItems().map(function (it) { return it.art; }).slice(0, 200);
    if (!api || !ids.length) return Promise.resolve();
    return api.apiFetch('/api/art-likes?ids=' + ids.join(',')).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
      hof.likesOk = !!(data && data.ok);
      if (!hof.likesOk) return;
      hof.likes = data.likes || {};
      hof.mine = {};
      (data.mine || []).forEach(function (id) { hof.mine[id] = true; });
    }, function () { hof.likesOk = false; });
  }
  function hofLike(it) {
    var api = mxApi();
    if (!api || !hof.likesOk) return;
    var like = !hof.mine[it.art];
    hof.mine[it.art] = like;
    hof.likes[it.art] = Math.max(0, (hof.likes[it.art] || 0) + (like ? 1 : -1));
    renderGallery();
    api.apiFetch('/api/art-likes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ artId: it.art, like: like }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.ok) hof.likes[it.art] = data.count;
        else { hof.mine[it.art] = !like; hof.likes[it.art] = Math.max(0, (hof.likes[it.art] || 0) + (like ? -1 : 1)); }
        if (gallery && !gallery.hidden) renderGallery();
      });
  }
  // a drawing gone: out of the comments, the hall of fame and the hall
  function artGone(art) {
    Object.keys(commentFeed).forEach(function (day) { commentFeed[day] = (commentFeed[day] || []).filter(function (c) { return c.art !== art; }); });
    return loadCommunity().then(function () {
      renderGallery();
      if (window.MinkaGallery3D && window.MinkaGallery3D.isOpen()) window.MinkaGallery3D.refresh(gallery3dOptions(null));
    });
  }
  // The gallery's administrator (Paint's Start menu): minka-api checks the password
  // (its ADMIN_PASSWORD secret), deletes the picture and gives a ticket with which
  // the feedback API deletes the drawing's messages; for good, for everyone.
  function adminPost(path, body) {
    var api = mxApi();
    if (!api) return Promise.reject(new Error('Nav pieteikšanās'));
    return api.apiFetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok || !d || !d.ok) throw new Error(d && d.error || 'Neizdevās (' + r.status + ')');
        return d;
      });
    });
  }
  var galleryAdmin = {
    check: function (password) { return adminPost('/api/admin/check', { password: password }); },
    remove: function (pic, password) {
      var art = pic && pic.item && pic.item.art;
      if (!art) return Promise.reject(new Error('Zīmējums nav atrasts'));
      return adminPost('/api/admin/art-delete', { password: password, artId: art }).then(function (d) {
        return fetchFeedback('/api/feedback/admin', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ artId: art, ticket: d.ticket }) });
      }).then(function () { return artGone(art); });
    }
  };
  // returns a promise (the Paint desktop's folder waits on it); the hall of fame only fires it
  function hofDelete(it) {
    var msg = communityMessages.find(function (m) { return m.clientId === it.clientId; });
    if (!msg) return Promise.reject(new Error('Zīmējums nav atrasts'));
    var done = function () { return artGone(it.art); };
    if (msg.pending) { removePendingMessage(msg.clientId); return done(); }
    var editToken = communityEditToken(msg.clientId);
    if (!editToken) return Promise.reject(new Error('Dzēst var tikai savus zīmējumus'));
    return fetchFeedback('/api/feedback/message', {
      method: 'DELETE', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientId: msg.clientId, editToken: editToken })
    }).then(function () {
      forgetCommunityOwnership(msg.clientId);
      return loadGlobalEntryCount('comment', true);
    }).then(done).catch(function (err) { var s = gallery && gallery.querySelector('.mx-hof-status'); if (s) s.textContent = 'Neizdevās izdzēst'; throw err; });
  }
  function hofDraw(it) {
    var day = shiftDayKey();
    if (!window.MinkaSkinDraw || futureDay(day)) return;
    window.MinkaSkinDraw.open({
      mode: 'sky',
      initialUrl: it ? skyArtUrl(it.art) : '',
      name: it ? 'Zīmē pa virsu: jaunais būs rāmī, vecais paliks čatā' : 'Visi to redzēs galerijā un komentāros',
      onSave: function (blob) {
        return mxSkyUpload(blob, day, 'gallery', it ? it.key : '').then(function () {
          hof.at = 0; hof.sort = 'new';
          renderGallery();
          if (window.MinkaGallery3D && window.MinkaGallery3D.isOpen()) window.MinkaGallery3D.refresh(gallery3dOptions(null));
        });
      }
    });
  }
  function renderGallery(loading) {
    if (!gallery) return;
    var list = hof.list = hofItems(), n = list.length;
    hof.at = Math.max(0, Math.min(n - 1, hof.at));
    gallery.querySelector('.mx-hof-sub').textContent = n ? n + (n % 10 === 1 && n % 100 !== 11 ? ' zīmējums' : ' zīmējumi') : (loading ? 'Ielādē…' : '');
    gallery.querySelectorAll('[data-hof-sort]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.hofSort === hof.sort)); b.disabled = b.dataset.hofSort === 'best' && !hof.likesOk; });
    var stage = gallery.querySelector('.mx-hof-stage'), keep = {};
    gallery.querySelector('.mx-hof-empty').hidden = !!n || loading;
    gallery.querySelector('.mx-hof-foot').hidden = !n;
    var cardW = Math.min(stage.clientWidth * 0.62, stage.clientHeight * 0.78, 460) || 360;
    stage.style.setProperty('--hof-w', Math.round(cardW) + 'px');
    for (var i = Math.max(0, hof.at - 3); i <= Math.min(n - 1, hof.at + 3); i++) {
      var it = list[i], o = i - hof.at, card = stage.querySelector('[data-hof-art="' + it.art + '"]');
      keep[it.art] = true;
      if (!card) {
        card = document.createElement('article');
        card.className = 'mx-hof-card';
        card.dataset.hofArt = it.art;
        var index = animalIndex(it.author);
        card.innerHTML = '<div class="mx-hof-pic"><img alt="" decoding="async"></div><span class="mx-hof-rank" hidden></span><span class="mx-hof-tag" hidden>pārzīmēts</span>'
          + '<footer><span class="mx-hof-ava"></span><span class="mx-hof-who"><b></b><small></small></span>'
          + '<button type="button" class="mx-hof-like" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19.9 4.78 11.3A4.2 4.2 0 1 1 12 7.32a4.2 4.2 0 1 1 7.22 3.98z"/></svg><span></span></button></footer>';
        card.querySelector('img').src = skyArtUrl(it.art);
        card.querySelector('.mx-hof-ava').textContent = index >= 0 ? ANIMALS[index][1] : '🎨';
        if (index >= 0) card.querySelector('.mx-hof-ava').style.setProperty('--mx-ava', ANIMAL_TONES[index % ANIMAL_TONES.length][0]);
        card.querySelector('.mx-hof-who b').textContent = it.author || 'Anonīms';
        card.querySelector('.mx-hof-who small').textContent = galleryDayTitle(it.day);
        stage.appendChild(card);
      }
      var ao = Math.abs(o);
      card.style.setProperty('--hof-x', (o * 0.66) + '');
      card.style.setProperty('--hof-s', ao ? String(0.8 - (ao - 1) * 0.1) : '1');
      card.style.opacity = ao > 2 ? '0' : ao ? String(0.7 - (ao - 1) * 0.25) : '1';
      card.style.zIndex = String(10 - ao);
      card.classList.toggle('is-now', !o);
      card.setAttribute('aria-hidden', String(!!o));
      card.dataset.hofAt = String(i);
      var rank = card.querySelector('.mx-hof-rank');
      rank.hidden = !(hof.sort === 'best' && it.likes && i < 3);
      rank.textContent = String(i + 1);
      card.querySelector('.mx-hof-tag').hidden = !it.covered;
      var like = card.querySelector('.mx-hof-like');
      like.hidden = !hof.likesOk;
      like.setAttribute('aria-pressed', String(it.liked));
      like.setAttribute('aria-label', (it.liked ? 'Noņemt sirsniņu' : 'Patīk') + ', ' + it.likes);
      like.querySelector('span').textContent = it.likes ? String(it.likes) : '';
    }
    stage.querySelectorAll('.mx-hof-card').forEach(function (c) { if (!keep[c.dataset.hofArt]) c.remove(); });
    var cur = list[hof.at];
    gallery.querySelector('.mx-hof-count').textContent = n ? (hof.at + 1) + ' / ' + n : '';
    gallery.querySelector('.mx-hof-prev').disabled = hof.at <= 0;
    gallery.querySelector('.mx-hof-next').disabled = hof.at >= n - 1;
    var del = gallery.querySelector('.mx-hof-del');
    del.hidden = !(cur && cur.own);
    del.textContent = cur && hof.confirm === cur.art ? 'Tiešām dzēst?' : 'Dzēst';
    del.classList.toggle('is-confirm', !!(cur && hof.confirm === cur.art));
    gallery.querySelector('.mx-hof-redraw').hidden = !cur || !cur.key || futureDay(shiftDayKey());
  }
  function hofGo(at) {
    if (!hof.list.length) return;
    hof.at = Math.max(0, Math.min(hof.list.length - 1, at));
    hof.confirm = '';
    renderGallery();
  }
  function galleryNode() {
    if (gallery) return gallery;
    gallery = document.createElement('div');
    gallery.id = 'mxGallery';
    gallery.hidden = true;
    gallery.innerHTML = '<section class="mx-gal mx-hof" role="dialog" aria-modal="true" aria-labelledby="mxGalTitle">'
      + '<header class="mx-hof-head"><span class="mx-gal-logo" aria-hidden="true">🏆</span>'
      + '<div class="mx-gal-heading"><h2 id="mxGalTitle">Slavas zāle</h2><p class="mx-hof-sub"></p></div>'
      + '<div class="mx-hof-sort" role="group" aria-label="Kārtot"><button type="button" data-hof-sort="new" aria-pressed="true">Jaunākie</button><button type="button" data-hof-sort="best" aria-pressed="false">Labākie</button></div>'
      + '<button class="mx-gal-draw" type="button">Uzzīmēt</button>'
      + '<button class="mx-gal-close" type="button" aria-label="Aizvērt (Esc)">×</button></header>'
      + '<div class="mx-hof-stage"><p class="mx-hof-empty" hidden>Vēl nav neviena zīmējuma. Uzzīmē pirmo!</p>'
      + '<button type="button" class="mx-hof-nav mx-hof-prev" aria-label="Iepriekšējais">‹</button><button type="button" class="mx-hof-nav mx-hof-next" aria-label="Nākamais">›</button></div>'
      + '<footer class="mx-hof-foot"><span class="mx-hof-count"></span>'
      + '<button type="button" class="mx-hof-act mx-hof-chat">Komentāros</button><button type="button" class="mx-hof-act mx-hof-redraw">Pārzīmēt</button>'
      + '<button type="button" class="mx-hof-act mx-hof-del" hidden>Dzēst</button><span class="mx-hof-status" role="status"></span></footer></section>';
    gallery.addEventListener('click', function (event) {
      var cur = hof.list[hof.at];
      if (event.target.closest('.mx-gal-close')) { mxCloseGallery(); return; }      // a click beside it does nothing
      if (event.target.closest('.mx-gal-draw')) { hofDraw(null); return; }
      var sort = event.target.closest('[data-hof-sort]');
      if (sort) { hof.sort = sort.dataset.hofSort; hof.at = 0; renderGallery(); return; }
      if (event.target.closest('.mx-hof-prev')) { hofGo(hof.at - 1); return; }
      if (event.target.closest('.mx-hof-next')) { hofGo(hof.at + 1); return; }
      var likeBtn = event.target.closest('.mx-hof-like');
      if (likeBtn) { var it = hof.list[+likeBtn.closest('.mx-hof-card').dataset.hofAt]; if (it) hofLike(it); return; }
      var card = event.target.closest('.mx-hof-card');
      if (card && !card.classList.contains('is-now')) { hofGo(+card.dataset.hofAt); return; }
      if (!cur) return;
      if (event.target.closest('.mx-hof-chat')) { mxCloseGallery(); if (window.MinkaGallery3D && window.MinkaGallery3D.isOpen()) window.MinkaGallery3D.close(); mxOpenComments(null); return; }
      if (event.target.closest('.mx-hof-redraw')) { hofDraw(cur); return; }
      if (event.target.closest('.mx-hof-del')) {
        if (hof.confirm === cur.art) { hof.confirm = ''; hofDelete(cur).catch(function () {}); }
        else { hof.confirm = cur.art; renderGallery(); setTimeout(function () { if (hof.confirm === cur.art) { hof.confirm = ''; renderGallery(); } }, 3500); }
      }
    });
    // a swipe sideways goes to the next or the previous one
    var swipe = null;
    gallery.querySelector('.mx-hof-stage').addEventListener('pointerdown', function (e) { swipe = { x: e.clientX, y: e.clientY }; });
    gallery.querySelector('.mx-hof-stage').addEventListener('pointerup', function (e) {
      if (!swipe) return;
      var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) hofGo(hof.at + (dx < 0 ? 1 : -1));
    });
    document.addEventListener('keydown', function (event) {
      if (!gallery || gallery.hidden || document.querySelector('.mk-draw-overlay')) return;
      if (event.key === 'Escape') { event.stopPropagation(); mxCloseGallery(); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); hofGo(hof.at - 1); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); hofGo(hof.at + 1); }
    }, true);
    window.addEventListener('resize', function () { if (gallery && !gallery.hidden) renderGallery(); });
    document.body.appendChild(gallery);
    return gallery;
  }
  function mxOpenGallery(trigger) {
    var g = galleryNode();
    var wasShown = !g.hidden && !galleryClosing;
    galleryClosing = false;
    g.classList.remove('is-closing');
    g.hidden = false;
    var dialog = g.querySelector('.mx-gal');
    if (!wasShown && window.MinkaMotion && dialog) {
      galleryOrigin = trigger || null;
      window.MinkaMotion.openSurface(dialog, { key: 'gallery', origin: galleryOrigin, scrim: g });
    }
    syncFeedbackModalState(true);
    if (window.MinkaDitherBackdrop) window.MinkaDitherBackdrop.attach(g, { box: dialog });
    if (window.MinkaGallery3D && window.MinkaGallery3D.pause) window.MinkaGallery3D.pause(true);
    hof.confirm = '';
    renderGallery(true);
    // the full list comes with the comments' own loader, the hearts from minka-api
    var again = function () { if (!g.hidden) renderGallery(); };
    Promise.all([loadCommunity().catch(function () {}), hofLoadLikes()]).then(again, again);
  }
  /* Galerija kā Doom (js/page/mood-gallery-3d.js, ielādējas tikai pirmajā
     reizē): pastaiga pa zāli ar zīmējumiem uz sienām. Ja tā neielādējas,
     paliek parastā galerija (režģis augstāk). */
  var GALLERY3D_SRC = 'js/page/mood-gallery-3d.js?v=20261203cs1';
  var gallery3dLoad = null;
  // the gallery's own paint window (js/page/mood-gallery-paint.js): only for the
  // gallery's frames; everywhere else the usual editor (js/skin-draw.js)
  var GALLERY_PAINT_SRC = 'js/page/mood-gallery-paint.js?v=20261003gp19';
  var galleryPaintLoad = null;
  function galleryPaint() {
    if (window.MinkaGalleryPaint) return Promise.resolve(window.MinkaGalleryPaint);
    if (!galleryPaintLoad) {
      galleryPaintLoad = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = GALLERY_PAINT_SRC;
        script.onload = function () { window.MinkaGalleryPaint ? resolve(window.MinkaGalleryPaint) : reject(new Error('paint')); };
        script.onerror = function () { galleryPaintLoad = null; reject(new Error('paint')); };
        document.head.appendChild(script);
      });
    }
    return galleryPaintLoad;
  }
  function gallery3d() {
    if (window.MinkaGallery3D) return Promise.resolve(window.MinkaGallery3D);
    if (!gallery3dLoad) {
      gallery3dLoad = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = GALLERY3D_SRC;
        script.onload = function () { window.MinkaGallery3D ? resolve(window.MinkaGallery3D) : reject(new Error('gallery')); };
        script.onerror = function () { gallery3dLoad = null; reject(new Error('gallery')); };
        document.head.appendChild(script);
      });
    }
    return gallery3dLoad;
  }
  // Who sleeps tonight (Nakts sadalījums plan for the day open): name,
  // their emoji, from–to, whether it is their turn right now, and their bed
  // and colour as the night panel shows them.
  function gallerySleepers() {
    var plan = null, rooms = null;
    try { plan = window.__ns && window.__ns.getPlan ? window.__ns.getPlan() : null; } catch (_e) {}
    try { rooms = window.__ns && window.__ns.getRoomBeds ? window.__ns.getRoomBeds() : null; } catch (_e) {}
    if (!plan || !plan.segments || !plan.segments.length) return [];
    var staff = (moodStats(false) || {}).staff || [];
    var mins = function (t) { var m = String(t || '').match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
    var nowD = new Date(), now = nowD.getHours() * 60 + nowD.getMinutes();
    var live = shiftDayKey() === liveShiftDayKey();
    return plan.segments.map(function (seg, i) {
      var key = String(seg.name || '').trim().toLocaleUpperCase('lv-LV');
      var person = staff.find(function (p) { return String(p.name || '').trim().toLocaleUpperCase('lv-LV') === key; }) || {};
      var a = mins(seg.start), b = mins(seg.end);
      var inTurn = live && a != null && b != null && (a <= b ? now >= a && now < b : now >= a || now < b);
      return {
        name: seg.name, first: seg.firstName || String(seg.name || '').split(/\s+/)[0],
        emoji: person.emoji || '', from: seg.start, to: seg.end, now: inTurn,
        bed: rooms ? rooms.order.indexOf(seg.name) : -1,
        color: (rooms && rooms.colors[seg.name]) || ['#5b7fd1', '#4c6fbd', '#6a8ddb', '#4565a8', '#7896de'][i % 5]
      };
    });
  }
  function gallery3dOptions(origin) {
    var selected = shiftDayKey(), items = galleryItems();
    items.sort(function (a, b) { return a.day === b.day ? b.at - a.at : a.day === selected ? -1 : b.day === selected ? 1 : (a.day < b.day ? 1 : -1); });
    var meName = myAnimal(selected, false), meIndex = animalIndex(meName);
    var month = monthMemo && monthMemo.n;
    return {
      origin: origin,
      items: items.map(function (it) {
        var index = animalIndex(it.author);
        return { day: it.day, art: it.art, url: skyArtUrl(it.art), at: it.at, key: it.key || '', parent: it.parent || '', frame: it.frame, name: it.title || '', authorName: it.author || '', authorEmoji: index >= 0 ? ANIMALS[index][1] : '' };
      }),
      sleepers: gallerySleepers(),
      today: selected,
      slotMap: readJson(GALLERY_SLOTS_KEY, {}),
      me: { name: meName, emoji: meIndex >= 0 ? ANIMALS[meIndex][1] : '🐱', short: meIndex >= 0 ? ANIMALS[meIndex][0] : '' },
      stats: {
        today: items.filter(function (it) { return it.day === selected; }).length,
        coffee: month ? month.cups : '',
        comments: globalEntryCounts.comment != null ? globalEntryCounts.comment : ''
      },
      dayTitle: galleryDayTitle,
      onComments: function () { mxOpenComments(null); },
      // "Visi zīmējumi": the hall of fame over the game
      onAll: function (from) { mxOpenGallery(from); },
      // a drawing for this dežūra; from an empty frame it hangs in that frame;
      // over a drawing (info.over, info.base): the old picture is under the
      // pen, the new one takes its frame, the old one stays in the chat
      onDraw: function (info) {
        var day = shiftDayKey();
        if (futureDay(day)) return;
        var editor = function (paint) {
          var draw = paint || window.MinkaSkinDraw;
          if (draw) draw.open(drawOptions);
        };
        var drawOptions = {
          mode: 'sky',
          initialUrl: info && info.base || '',
          // the gallery's drawings for the Paint desktop's "Mani attēli" folder, newest first
          pictures: hofItems().slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).map(function (it) { return { url: skyArtUrl(it.art), author: it.author || '', day: it.day || '', at: it.at || 0, own: !!it.own, title: it.title || '', item: it }; }),
          // only one's own drawings (the device's edit token, as in the hall of fame); gone from the gallery for everyone
          onDelete: function (pic) { return hofDelete(pic.item); },
          admin: galleryAdmin,
          name: info && info.over ? 'Zīmē pa virsu: jaunais būs rāmī, vecais paliks čatā' : 'Visi to redzēs galerijā un komentāros',
          onSave: function (blob, title) {
            return mxSkyUpload(blob, day, 'gallery', info && info.over, info && info.frame >= 0 && !info.over && (!info.day || info.day === day) ? info.frame : -1, title).then(function (item) {
              if (item && info && info.slot) {
                var map = readJson(GALLERY_SLOTS_KEY, {});
                map[item.art] = info.slot;
                var keys = Object.keys(map);
                if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(function (k) { delete map[k]; });
                writeJson(GALLERY_SLOTS_KEY, map);
              }
              if (window.MinkaGallery3D && window.MinkaGallery3D.isOpen()) window.MinkaGallery3D.refresh(gallery3dOptions(null));
            });
          }
        };
        galleryPaint().then(editor, function () { editor(null); });
      }
    };
  }
  function mxOpenGallery3D(trigger) {
    try { localStorage.setItem(GALLERY_SEEN_KEY, String(Date.now())); } catch (_e) {}
    mxPaintDrawCount(list.querySelector('.rg-feedback-card'));
    gallery3d().then(function (g) {
      var count = galleryItems().length;
      g.open(gallery3dOptions(trigger));
      // the whole list comes with the comments' own loader; the hall is
      // rebuilt once if it brought drawings not known yet
      loadCommunity().then(function () {
        if (g.isOpen() && galleryItems().length !== count) g.refresh(gallery3dOptions(null));
      }, function () {});
    }, function () { mxOpenGallery(trigger); });
  }
  function mxCloseGallery() {
    var g = gallery;
    if (!g || g.hidden || galleryClosing) return;
    if (window.MinkaGallery3D && window.MinkaGallery3D.pause) window.MinkaGallery3D.pause(false);
    var dialog = g.querySelector('.mx-gal');
    syncFeedbackModalState(false);
    if (window.MinkaMotion && dialog) {
      galleryClosing = true;
      g.classList.add('is-closing');
      window.MinkaMotion.closeSurface(dialog, { key: 'gallery', origin: galleryOrigin, scrim: g }, function () {
        if (!galleryClosing) return;
        galleryClosing = false;
        g.classList.remove('is-closing');
        g.hidden = true;
      });
    } else g.hidden = true;
  }

  /* ── Noskaņa X: ko dara viena balss ────────────────────────────────────
     Burbulis ar emoji ieknikšķas un atlec; kad emoji ir aizlidojuši līdz
     sejai, kolēģu burbuļi orbītā viens pēc otra pamāj (vilnis), un kaķis
     uzlec uz lielā burbuļa un parāda, kā tas jūtas (daily-cat.js cheer).
     Tikai vienreizējas transform animācijas uz klikšķi; nekas nepaliek
     darbojamies. Ja šajā datorā šodien vēl nav balsots, burbuļi ik pēc
     pāris minūtēm viegli palēkājas, lai aicinātu (tikai šodienai). */
  function mxCheer(button, key) {
    if (mxReduced()) {
      if (window.__minkaDailyCat && window.__minkaDailyCat.cheer) window.__minkaDailyCat.cheer(key);
      return;
    }
    if (button.animate) {
      button.animate([{ scale: '1' }, { scale: '.84', offset: .22 }, { scale: '1.08', offset: .55 }, { scale: '1' }],
        { duration: 520, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    }
    var ring = list.querySelector('.rg-feedback-card [data-rg-ring]');
    if (ring) {
      [].slice.call(ring.querySelectorAll('.rg-mood-person-glass')).forEach(function (glass, i) {
        if (!glass.animate) return;
        glass.animate([
          { scale: '1', easing: 'cubic-bezier(.2, 0, 0, 1)' },
          { scale: '1.18', offset: .36, easing: 'cubic-bezier(.34, 1.4, .64, 1)' },
          { scale: '1' }
        ], { duration: 560, delay: 620 + i * 55 });
      });
    }
    if (window.__minkaDailyCat && window.__minkaDailyCat.cheer) window.__minkaDailyCat.cheer(key);
  }
  var mxInviteTimer = 0;
  function mxInvite(force) {
    if (force !== true) {
      clearTimeout(mxInviteTimer);
      mxInviteTimer = setTimeout(mxInvite, 150000);
    }
    var taps = list.querySelector('.rg-feedback-card .rg-pulse-taps');
    var day = shiftDayKey();
    if (!taps || document.hidden || mxReduced() || futureDay(day)) return;
    if (force !== true && (orbit.offscreen || day !== liveShiftDayKey() || pulseCounts()._last)) return;
    taps.classList.remove('mx-invite');
    void taps.offsetWidth;
    taps.classList.add('mx-invite');
    setTimeout(function () { taps.classList.remove('mx-invite'); }, 1400);
  }
  if (MX) mxInviteTimer = setTimeout(mxInvite, 6000);
  function mount(deferLayout, skipRatings, skipMoodPaint) {
    var label = list.querySelector('.cards-section-label-rd');
    var section = label && label.closest('.cards-section');
    var grid = section && section.querySelector('.cards-subgrid');
    if (!grid) return;
    grid.classList.add('rg-has-mood-card');
    // Telefonā (mobile-v2) noskaņojuma kartīte stāv pilnā platumā ZEM darbinieku
    // režģa, tāpēc to pieliek sekcijai, ne režģim. Darbvirsmā — režģī kā līdz šim.
    var moodHost = document.documentElement.classList.contains('mk-mobile-shell') ? section : grid;
    if (section.querySelector('.rg-feedback-card')) {
      if (!deferLayout) scheduleMoodSectionLayout();
      return;
    }
    var pulse = window.__minkaReusableFeedbackCard;
    if (pulse && pulse.nodeType === 1) {
      window.__minkaReusableFeedbackCard = null;
    } else {
      pulse = document.createElement('div');
      pulse.className = 'card mk-mid-card mk-mid-card-rd rg-feedback-card';
      pulse.setAttribute('aria-label', 'Novērtē maiņu');
      pulse.innerHTML = '<div class="rg-feedback-cloud" aria-hidden="true"></div><div class="rg-feedback-card-head-spacer" aria-hidden="true"></div>'
        + '<div class="rg-feedback-card-main"><strong class="rg-feedback-card-title">Novērtē maiņu</strong>'
        + moodBlobMarkup() + moodTrendMarkup() + moodMonthMarkup()
        + '<span class="rg-pulse-taps" role="group" aria-label="Ātrās reakcijas">' + reactionButtons() + '</span>'
        + '<small class="rg-feedback-card-reaction-label" aria-live="polite">Izvēlies sajūtu</small></div>'
        + '<div class="rg-feedback-card-actions"><button class="rg-pulse-write rg-pulse-write--comment" type="button" data-rg-write="comment" title="Atvērt komentārus"><b class="rg-comment-icon" aria-hidden="true"></b><span>Komentāri</span><small class="rg-feedback-action-count" data-rg-action-count="comment"></small></button></div>'
        + bmcQrMarkup();
    }
    mxEnhance(pulse);
    moodHost.appendChild(pulse);
    window.MinkaDaybook?.enhance(pulse);
    if (!deferLayout) scheduleMoodSectionLayout();
    if (!skipMoodPaint) paintCounts();
    paintMonth();
    // A selected-day render already has one forced refresh queued by the
    // daySelected listener below. Avoid issuing the same API request twice.
    if (!skipRatings) loadRatings(shiftDayKey());
  }

  // calendar.js calls this while rebuilding a selected day. Mounting the mood
  // card, sizing every column and applying the pull-up before returning keeps
  // the browser from ever painting the intermediate "cards moved down" state.
  window.__minkaFinalizeRosterCards = function (rosterWidth) {
    var measure = !!window.__minkaMeasureDaySwitches;
    var startedAt = measure ? performance.now() : 0;
    // The mood's geometry solver is deliberately excluded from the click
    // frame. scheduleMoodDayRefresh() updates it after the roster is visible.
    mount(true, true, true);
    var mountedAt = measure ? performance.now() : 0;
    if (typeof window.__minkaAutoSizeCardsNow === 'function') {
      window.__minkaAutoSizeCardsNow(rosterWidth);
    }
    if (window.MinkaCardAddons && typeof window.MinkaCardAddons.applyRosterNow === 'function') {
      window.MinkaCardAddons.applyRosterNow();
    }
    var sizedAt = measure ? performance.now() : 0;
    // Synchronous, and it drops any solve queued for the next frame — the day
    // switch must not pay for the same geometry pass twice.
    runMoodSectionLayout();
    // The paint was skipped above because a day switch queues its own refresh.
    // A rebuild without one (a shift ended, the tab came back) would leave the
    // finished worker's bubble on the mood card: refresh from the new cards.
    // Cheap when nothing changed — the staff signature skips the rebuild.
    if (!moodDayRefreshFrame && !moodDayRefreshIdle && !moodDayRefreshTimer) scheduleMoodCoffeeRefresh();
    if (measure) {
      (window.__minkaRosterFinalizeMetrics ||= []).push({
        mountMs: +(mountedAt - startedAt).toFixed(2),
        sizeMs: +(sizedAt - mountedAt).toFixed(2),
        layoutMs: +(performance.now() - sizedAt).toFixed(2)
      });
    }
  };
  function paintCounts() {
    var counts = pulseCounts(), day = shiftDayKey();
    list.querySelectorAll('[data-rg-count]').forEach(function (item) {
      var count = Math.max(0, Number(counts[item.dataset.rgCount]) || 0);
      // a vote rolls the number up (CSS .is-roll): only a rise on the same day,
      // never a repaint or a switch to another day
      var shown = item.dataset.rgDay === day ? Number(item.dataset.rgShown) : NaN;
      item.textContent = count ? String(count) : '';
      if (count > shown) { item.classList.remove('is-roll'); void item.offsetWidth; item.classList.add('is-roll'); }
      item.dataset.rgShown = String(count); item.dataset.rgDay = day;
    });
    var card = list.querySelector('.rg-feedback-card');
    if (!card) return;
    var oldBmc = card.querySelector('[data-rg-bmc]');
    if (oldBmc) oldBmc.remove();
    var qrBlock = card.querySelector('[data-rg-bmc-qr]');
    var actions = card.querySelector('.rg-feedback-card-actions');
    if (!qrBlock && actions) actions.insertAdjacentHTML('afterend', bmcQrMarkup());
    else if (qrBlock && actions && actions.nextElementSibling !== qrBlock) actions.parentNode.insertBefore(qrBlock, actions.nextSibling);
    var selected = reactions.find(function (item) { return item.key === counts._last; });
    var dominant = null;
    var dominantCount = 0;
    reactions.forEach(function (item) {
      var count = Math.max(0, Number(counts[item.key]) || 0);
      if (count > dominantCount || (count === dominantCount && count > 0 && item.key === counts._last)) {
        dominant = item;
        dominantCount = count;
      }
    });
    if (dominant) card.dataset.mood = dominant.key;
    else card.removeAttribute('data-mood');
    var reactionLabel = card.querySelector('.rg-feedback-card-reaction-label');
    if (MX) {
      mxEnhance(card);
      paintRateState();
      paintCommentPreview(card);
      mxPaintDrawCount(card);
      mxPlaceMonth(card);
    } else if (reactionLabel) {
      var voted = reactions.reduce(function (sum, item) { return sum + Math.max(0, Number(counts[item.key]) || 0); }, 0);
      var isLiveDay = shiftDayKey() === liveShiftDayKey();
      var own = ownMoodFor(shiftDayKey());
      reactionLabel.textContent = own && own.note ? own.note
        : selected ? selected.label
        : dominant ? dominant.label + ' · ' + voted
        : isLiveDay ? 'Vēl neviens nav novērtējis' : 'Šai maiņai nav novērtējumu';
      reactionLabel.classList.toggle('is-empty-state', !own && !selected && !dominant);
      reactionLabel.classList.toggle('is-own-note', !!(own && own.note));
      reactionLabel.title = own && own.note ? own.note : '';
    }
    card.querySelectorAll('[data-rg-pulse]').forEach(function (button) {
      var isSelected = !!selected && button.dataset.rgPulse === selected.key;
      button.classList.toggle('is-selected', isSelected);
      // Noskaņa X: a face is an action (each tap is a vote), not a toggle.
      if (MX) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });
    card.querySelectorAll('.rg-pulse-dial:not(.is-drag):not([data-busy])').forEach(function (d) { d.__voted = selected && selected.key; dialShow(d, selected ? DIAL.indexOf(selected.key) : -1); });
    paintEntryCounts();
    // Single hook for the mood blob: paintCounts() already runs after every
    // path that can change the mood — emoji tap, Cloudflare load, day switch,
    // storage event and mount. `selected` is this device's last tap, `dominant`
    // is the day's leading reaction restored from the server.
    updateMoodBlob((selected && selected.key) || (dominant && dominant.key) || null);
    window.MinkaMoodTrend?.paint(card);
    window.MinkaDaybook?.enhance(card);
    // updateMoodBlob() also rebuilds the responsive feedback illustration.
    // Its final height is only known after that synchronous rebuild, so place
    // the following profession once more. Synchronously: the rebuild and the
    // pull-up it invalidates then land in the same frame. Deferring it to the
    // next frame painted the radiographer row against the new card height but
    // the old pull-up, which is a visible jump. Event-driven (day/rating
    // changes only), not a polling loop.
    runMoodSectionLayout();
  }
  function addBurst(button, emoji) {
    var particles = window.MinkaEmojiParticles;
    var card = button && button.closest('.rg-feedback-card');
    var target = card && (card.querySelector('.rg-mood-glass-lens') || card.querySelector('.rg-mood-blob-wrap'));
    if (particles && target) {
      particles.flyTo(button, target, emoji, {
        count: 4 + Math.floor(Math.random() * 4),
        size: 38,
        duration: 1080,
        targetSpread: 16,
        endScale: .18,
        peakScale: 1.45,
        peakAt: .3,
        arcSpread: 150,
        lift: 72,
        trail: true
      });
      particles.haptic('selection');
      return;
    }
    var burst = document.createElement('span');
    burst.className = 'rg-pulse-burst';
    burst.textContent = emoji;
    burst.style.setProperty('--rg-fly-x', (Math.round(Math.random() * 22) - 11) + 'px');
    button.appendChild(burst);
    burst.addEventListener('animationend', function () { burst.remove(); }, { once: true });
  }
  /* ── Noskaņa X: novērtējums ar atsaukšanu ──────────────────────────────
     The API only adds votes, so "Atsaukt" works by waiting: the newest tap
     stays on this device for a few seconds (counted and shown at once) and
     is sent when that time runs out, when another face is tapped, the day
     changes or the page is hidden. Undo drops it before it ever leaves.
     Shared work PCs: several people may vote one after another, so taps are
     not limited, but a double click on the same face counts once. */
  var MX_UNDO_MS = 6000;
  var rateHold = null;                   // { day, key, timer }
  var rateUndone = null;                 // { day, at }: "Vērtējums atsaukts."
  var rateLockUntil = {};
  function holdRating(day, key) {
    rateHold = { day: day, key: key, timer: window.setTimeout(function () { releaseHold(true); }, MX_UNDO_MS) };
  }
  function releaseHold(send) {
    var hold = rateHold;
    if (!hold) return;
    window.clearTimeout(hold.timer);
    rateHold = null;
    if (send) flushRatings(hold.day);
    if (hold.day === shiftDayKey()) paintRateState();
  }
  function undoRating() {
    var hold = rateHold;
    if (!hold) return;
    window.clearTimeout(hold.timer);
    rateHold = null;
    var all = readJson(PULSE_KEY, {}), counts = all[hold.day] || {};
    counts[hold.key] = Math.max(0, (Number(counts[hold.key]) || 0) - 1);
    if (counts._last === hold.key) delete counts._last;
    all[hold.day] = counts;
    writeJson(PULSE_KEY, all);
    var pending = readJson(PENDING_PULSE_KEY, {}), dayPending = pending[hold.day] || {};
    dayPending[hold.key] = Math.max(0, (Number(dayPending[hold.key]) || 0) - 1);
    if (!dayPending[hold.key]) delete dayPending[hold.key];
    if (Object.keys(dayPending).length) pending[hold.day] = dayPending;
    else delete pending[hold.day];
    writeJson(PENDING_PULSE_KEY, pending);
    rateUndone = { day: hold.day, at: Date.now() };
    window.setTimeout(function () { if (rateUndone && Date.now() - rateUndone.at >= 3900) { rateUndone = null; paintRateState(); } }, 4000);
    paintCounts();
    var undo = list.querySelector('.rg-feedback-card [data-rg-undo]');
    var focusBack = list.querySelector('.rg-feedback-card [data-rg-pulse="' + hold.key + '"]');
    if (undo && document.activeElement === undo && focusBack) focusBack.focus({ preventScroll: true });
  }
  function futureDay(day) { return day > liveShiftDayKey(); }
  function voteWord(n) { return n % 10 === 1 && n % 100 !== 11 ? 'vērtējums' : 'vērtējumi'; }
  // The one line under the faces: what a tap did, or what there is so far.
  function mxStateText(voted) {
    var day = shiftDayKey(), live = liveShiftDayKey();
    if (futureDay(day)) return 'Šo maiņu varēs novērtēt, kad tā sāksies.';
    if (rateHold && rateHold.day === day) {
      var held = reactions.find(function (item) { return item.key === rateHold.key; });
      return 'Paldies! Tu novērtēji: ' + (held ? held.label : '') + '.';
    }
    if (rateUndone && rateUndone.day === day && Date.now() - rateUndone.at < 4000) return 'Vērtējums atsaukts.';
    if (!voted) return day === live ? 'Vēl neviens nav novērtējis. Balsojums ir anonīms.' : 'Šai maiņai vērtējumu nav.';
    return (day === live ? 'Šodien ' : 'Šai maiņai ') + voted + ' ' + voteWord(voted) + '. Balsojums ir anonīms.';
  }
  function paintRateState() {
    if (!MX) return;
    var card = list.querySelector('.rg-feedback-card');
    if (!card) return;
    var counts = pulseCounts();
    var voted = reactions.reduce(function (sum, item) { return sum + Math.max(0, Number(counts[item.key]) || 0); }, 0);
    var label = card.querySelector('.rg-feedback-card-reaction-label');
    if (label) {
      var text = mxStateText(voted);
      if (label.textContent !== text) label.textContent = text;
      label.classList.toggle('is-empty-state', !voted);
    }
    var undo = card.querySelector('[data-rg-undo]');
    var holding = !!(rateHold && rateHold.day === shiftDayKey());
    if (undo) undo.hidden = !holding;
    var closed = futureDay(shiftDayKey());
    var state = card.querySelector('.rg-rate-state');
    if (state) state.classList.toggle('is-on', holding || closed || !!(rateUndone && rateUndone.day === shiftDayKey() && Date.now() - rateUndone.at < 4000));
    card.querySelectorAll('[data-rg-pulse], [data-rg-own-mood], .rg-pulse-dial').forEach(function (button) {
      if (closed) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    });
  }
  function addReaction(button) {
    var key = button.dataset.rgPulse || button.dataset.rgDial;
    var day = shiftDayKey();
    if (MX) {
      if (futureDay(day)) { paintRateState(); return; }
      var tappedAt = Date.now();
      if (rateLockUntil[key] && tappedAt < rateLockUntil[key]) return;
      rateLockUntil[key] = tappedAt + 1200;
      // A new tap closes the previous one's undo window: that one goes now.
      releaseHold(true);
    }
    var all = readJson(PULSE_KEY, {});
    var counts = all[day] || {};
    counts[key] = Math.max(0, Number(counts[key]) || 0) + 1;
    counts._last = key;
    all[day] = counts;
    writeJson(PULSE_KEY, all);
    var pending = readJson(PENDING_PULSE_KEY, {});
    var dayPending = pending[day] || {};
    dayPending[key] = Math.max(0, Number(dayPending[key]) || 0) + 1;
    pending[day] = dayPending;
    writeJson(PENDING_PULSE_KEY, pending);
    moodPopNext = true;
    if (MX) holdRating(day, key);
    paintCounts();
    addBurst(button, button.dataset.emoji || '❤️');
    if (MX) { mxCheer(button, key); return; }
    var reaction = reactions.find(function (item) { return item.key === key; });
    var label = button.closest('.rg-feedback-card') && button.closest('.rg-feedback-card').querySelector('.rg-feedback-card-reaction-label');
    if (label) label.textContent = reaction ? reaction.label : 'Paldies!';
    // One timer per day: switching days within the delay used to cancel
    // the previous day's send.
    window.clearTimeout(ratingFlushTimers[day]);
    ratingFlushTimers[day] = window.setTimeout(function () { delete ratingFlushTimers[day]; flushRatings(day); }, 320);
  }

  /* ── Sava noskaņa: emoji + pāris vārdi ─────────────────────────────────
     Glabājas kā parasta dienas ziņa ar marķieri, tāpat kā čata tēmas — tā
     tā ir visiem, bez jaunas API tabulas. Lentē šīs ziņas nerāda. */
  // Pāris vārdi, ne stāsts: tikpat īsi kā “Lieliski” vai “Ļoti slikti”, ko
  // raksta piecas gatavās reakcijas.
  var MOOD_NOTE_MAX = 24;
  var MOOD_NOTE_MIN = 2;
  var MOOD_NOTE_WORDS = 3;
  var MOOD_POST_GAP = 5000;           // tikai pret dubultklikšķi, ne pret rakstīšanu
  var moodOwnCache = {};              // day -> { emoji, note, at }
  var moodOwnLoadedAt = {};
  var moodLastPostAt = 0;
  function moodMarker(emoji, note) {
    return '[[rgmood;emoji=' + encodeURIComponent(emoji) + ']]' + note;
  }
  function parseMoodMessage(item) {
    var raw = String(item && item.text || '');
    var match = raw.match(/^\[\[rgmood;emoji=([^\]]*)\]\]/);
    if (!match) return null;
    var emoji = '';
    try { emoji = decodeURIComponent(match[1] || ''); } catch (_error) { return null; }
    if (!emoji) return null;
    return { emoji: emoji, note: raw.slice(match[0].length).trim().slice(0, MOOD_NOTE_MAX), at: Number(item.createdAt) || 0 };
  }
  /* Spama bremzes: garums abos galos, atkārtotu rakstzīmju un tukšumu
     savilkšana, saites nost un viens ieraksts reizi 20 sekundēs. */
  function cleanMoodNote(value) {
    var text = String(value || '').replace(/\s+/g, ' ').trim();
    text = text.replace(/https?:\/\/\S+/gi, '').trim();
    text = text.replace(/(.)\1{2,}/g, '$1$1');
    text = text.split(' ').slice(0, MOOD_NOTE_WORDS).join(' ');
    return text.slice(0, MOOD_NOTE_MAX);
  }
  // Savs emoji paliek visu dienu: pēc pārlādes vai kamēr serveris vēl nav
  // atbildējis (vai neatbild), rādām to, kas saglabāts šajā ierīcē, nevis
  // noklusēto sejiņu.
  function ownMoodFor(day) {
    if (moodOwnCache[day]) return moodOwnCache[day];
    var saved = readJson(OWN_MOOD_KEY, {});
    var entry = saved && typeof saved === 'object' ? saved[day] : null;
    return entry && entry.emoji ? entry : null;
  }
  // The statistics view reads the same fact from this key, so a mood saved
  // on the card shows there without waiting for its own fetch.
  function shareOwnMood(day, value) {
    var all = readJson(OWN_MOOD_KEY, {});
    if (!all || typeof all !== 'object') all = {};
    if (value && value.emoji) all[day] = { emoji: value.emoji, note: value.note || '', at: value.at || Date.now() };
    else delete all[day];
    writeJson(OWN_MOOD_KEY, all);
  }
  async function loadOwnMood(day, force) {
    var now = Date.now();
    if (!force && moodOwnLoadedAt[day] && now - moodOwnLoadedAt[day] < 20000) return;
    moodOwnLoadedAt[day] = now;
    try {
      var data = await fetchFeedback('/api/feedback?date=' + encodeURIComponent(day) + '&kind=comment&limit=100');
      var newest = null;
      (data.messages || []).forEach(function (item) {
        var parsed = parseMoodMessage(item);
        if (parsed && (!newest || parsed.at > newest.at)) newest = parsed;
      });
      // Noskaņa X: the day's newest chat message goes into the bubble, and
      // the day's chat into the sky (mxSay).
      if (MX) {
        commentFeed[day] = chatItems(data.messages);
        commentPreviews[day] = newestChat(commentFeed[day]);
      }
      // Tukša atbilde (ziņa izkritusi no loga, ieraksts vēl ceļā) nenodzēš jau
      // izvēlēto emoji — tikai jaunāks ieraksts to nomaina.
      var known = ownMoodFor(day);
      if (!newest || (known && known.at > newest.at)) newest = known;
      moodOwnCache[day] = newest;
      shareOwnMood(day, newest);
      if (day === shiftDayKey()) paintCounts();
    } catch (_error) {}
  }
  async function postOwnMood(day, emoji, note) {
    var now = Date.now();
    var clean = cleanMoodNote(note);
    if (clean.length < MOOD_NOTE_MIN) return { ok: false, error: 'Uzraksti vismaz vārdu.' };
    if (now - moodLastPostAt < MOOD_POST_GAP) return { ok: false, error: 'Mirkli pagaidi.' };
    moodLastPostAt = now;
    moodOwnCache[day] = { emoji: emoji, note: clean, at: now };
    shareOwnMood(day, moodOwnCache[day]);
    moodPopNext = true;
    paintCounts();
    try {
      await fetchFeedback('/api/feedback/message', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ date: day, kind: 'comment', text: moodMarker(emoji, clean), clientId: newClientId() })
      });
      loadOwnMood(day, true);
      return { ok: true };
    } catch (_error) {
      return { ok: false, error: 'Nevarēja nosūtīt — pamēģini vēlreiz.' };
    }
  }
  function updateLocalRating(day, key, serverCount, pendingCount) {
    var all = readJson(PULSE_KEY, {});
    var counts = all[day] || {};
    counts[key] = Math.max(Number(counts[key]) || 0, Math.max(0, Number(serverCount) || 0) + Math.max(0, Number(pendingCount) || 0));
    all[day] = counts;
    writeJson(PULSE_KEY, all);
    if (day === shiftDayKey()) paintCounts();
  }
  function flushRatings(day) {
    if (ratingSyncs[day]) {
      // Taps made while a send is on its way go out right after it, instead
      // of waiting for the next ratings load.
      ratingSyncs[day].again = true;
      return ratingSyncs[day];
    }
    var failed = false;
    var job = ratingSyncs[day] = (async function () {
      var snapshot = Object.assign({}, pendingPulseCounts(day));
      // The newest tap still inside its undo window stays here (Noskaņa X).
      if (rateHold && rateHold.day === day) snapshot[rateHold.key] = Math.max(0, (Number(snapshot[rateHold.key]) || 0) - 1);
      var keys = reactions.map(function (item) { return item.key; }).filter(function (key) { return Number(snapshot[key]) > 0; });
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var sent = Math.min(1000, Math.max(1, Math.trunc(Number(snapshot[key]) || 0)));
        try {
          var data = await fetchFeedback('/api/feedback/rating', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ date: day, reaction: key, delta: sent })
          });
          var allPending = readJson(PENDING_PULSE_KEY, {});
          var currentDayPending = allPending[day] || {};
          var remaining = Math.max(0, (Number(currentDayPending[key]) || 0) - sent);
          if (remaining) currentDayPending[key] = remaining;
          else delete currentDayPending[key];
          if (Object.keys(currentDayPending).length) allPending[day] = currentDayPending;
          else delete allPending[day];
          writeJson(PENDING_PULSE_KEY, allPending);
          updateLocalRating(day, key, data.count, remaining);
        } catch (_error) {
          failed = true;
          break;
        }
      }
    })().finally(function () {
      delete ratingSyncs[day];
      if (job.again && !failed) flushRatings(day);
    });
    return job;
  }
  async function loadRatings(day, force) {
    var now = Date.now();
    loadOwnMood(day, force);
    if (!force && ratingsLoadedAt[day] && now - ratingsLoadedAt[day] < 15000) return;
    ratingsLoadedAt[day] = now;
    await flushRatings(day);
    try {
      var data = await fetchFeedback('/api/feedback?date=' + encodeURIComponent(day) + '&messages=0');
      var all = readJson(PULSE_KEY, {});
      var counts = all[day] || {};
      var pending = pendingPulseCounts(day);
      reactions.forEach(function (item) {
        counts[item.key] = Math.max(0, Number(data.ratings && data.ratings[item.key]) || 0) + Math.max(0, Number(pending[item.key]) || 0);
      });
      all[day] = counts;
      writeJson(PULSE_KEY, all);
      saveServerEntryCounts(day, data.entryCounts || { comment: 0, suggestion: 0 });
      if (day === shiftDayKey()) paintCounts();
    } catch (_error) {}
  }

  var modal = document.createElement('div');
  modal.id = 'rgFeedbackModal';
  modal.hidden = true;
  // Saziņa: M3 Expressive (css/page/mood-comms-m3.css). Galva ar autoru un kopīgo "Aizvērt" pilli, tēmas kā čipi,
  // ziņas pa visu platumu, rakstīšana peldošā rīkjoslā ar sūtīšanas FAB.
  modal.innerHTML = '<section class="rg-feedback-dialog rg-comms" role="dialog" aria-modal="true" aria-labelledby="rgFeedbackTitle">'
    + '<header class="rg-comms-head"><span class="rg-comms-logo" aria-hidden="true"><svg viewBox="0 -960 960 960"><path d="M240-400h320v-80H240v80Zm0-120h480v-80H240v80Zm0-120h480v-80H240v80ZM80-80v-720q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H240L80-80Z"/></svg></span>'
    + '<h2 id="rgFeedbackTitle">Saziņa</h2>'
    + (ANIMAL_IDS
      ? '<span class="rg-comms-me" id="rgCommsMe" title="Komentāri ir anonīmi: katrai dienai tev ir savs dzīvnieks, kā Google dokumentos."><span class="rg-comms-avatar rg-comms-me-ava" id="rgCommsMeAva" aria-hidden="true"></span><span class="rg-comms-me-name" id="rgCommsMeName"></span></span><input type="hidden" id="rgCommsAuthor" value="">'
      : '<label class="rg-comms-author-wrap"><span>Autors</span><select class="rg-comms-author" id="rgCommsAuthor" aria-label="Izvēlies komentāra autoru"><option value="">Anonīmi</option></select></label>')
    + '<button class="rg-feedback-close" type="button" data-rg-close="1" aria-label="Aizvērt Saziņu" title="Aizvērt (Esc)"><svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z"/></svg><span>Aizvērt</span></button></header>'
    + '<nav class="rg-comms-chips" aria-label="Tēmas"><button class="rg-comms-nav-button is-active" type="button" data-rg-comms-view="all">Visi<small class="rg-comms-count" id="rgCommsAllCount">0</small></button>'
    + '<button class="rg-comms-nav-button" type="button" data-rg-comms-view="today">Šodien<small class="rg-comms-count" id="rgCommsTodayCount">0</small></button>'
    + '<div class="rg-comms-topic-list" id="rgCommsTopics"></div>'
    + '<button class="rg-comms-new-topic" id="rgCommsNewTopic" type="button" title="Sākt jaunu tēmu"><svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M440-440H200v-80h240v-240h80v240h240v80H520v240h-80v-240Z"/></svg>Jauna tēma</button></nav>'
    + '<main class="rg-comms-main">'
    + '<div class="rg-feedback-list rg-comms-feed" id="rgFeedbackList" aria-live="polite"></div><button class="rg-feedback-more" id="rgFeedbackMore" type="button" hidden>Rādīt vēl</button>'
    + '<div class="rg-comms-composer"><div class="rg-comms-compose-context"><span class="rg-comms-replying" id="rgCommsReplying"></span><button class="rg-comms-cancel-reply" id="rgCommsCancelReply" type="button" hidden aria-label="Atcelt atbildi">Atcelt</button></div>'
    + '<div class="rg-comms-bar"><div class="rg-comms-tools" aria-label="Ātrie emoji"><button class="rg-comms-emoji rg-comms-draw" type="button" id="rgCommsDraw" title="Uzzīmē" aria-label="Uzzīmēt zīmējumu">🎨</button><button class="rg-comms-emoji" type="button" data-rg-chat-emoji="👍">👍</button><button class="rg-comms-emoji" type="button" data-rg-chat-emoji="😂">😂</button><button class="rg-comms-emoji" type="button" data-rg-chat-emoji="❤️">❤️</button><button class="rg-comms-emoji" type="button" data-rg-chat-emoji="🔥">🔥</button><button class="rg-comms-emoji" type="button" data-rg-chat-emoji="☕">☕</button><button class="rg-comms-emoji rg-comms-emoji-more" type="button" id="rgCommsEmojiMore" title="Visi emoji" aria-label="Atvērt emoji sarakstu"><svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M440-440H200v-80h240v-240h80v240h240v80H520v240h-80v-240Z"/></svg></button></div>'
    + '<textarea id="rgFeedbackText" maxlength="560" rows="1" placeholder="Raksti ziņu…"></textarea><span class="rg-comms-status" id="rgCommsStatus"></span><span class="rg-comms-char-count" id="rgFeedbackChars">0 / 560</span>'
    + '<span class="rg-comms-topic-field"><span class="rg-comms-topic-hash" aria-hidden="true">#</span><input class="rg-comms-topic-input" id="rgCommsTopicInput" maxlength="44" placeholder="Tēma" autocomplete="off" title="Tēma, zem kuras ziņa parādīsies"><button type="button" class="rg-comms-topic-emoji-btn" id="rgCommsTopicEmoji" title="Tēmas emoji" aria-label="Izvēlēties tēmas emoji">☺</button></span></div>'
    + '<button class="rg-comms-send" id="rgFeedbackSave" type="button" disabled aria-label="Nosūtīt ziņu" title="Nosūtīt ziņu"><svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M120-160v-640l760 320-760 320Zm80-120 474-200-474-200v140l240 60-240 60v140Z"/></svg></button></div>'
    + '</main><div id="rgFeedbackDays" hidden></div><span id="rgFeedbackTargetDay" hidden></span>'
    + '</section>';
  document.body.appendChild(modal);
  var textarea = modal.querySelector('#rgFeedbackText');
  var save = modal.querySelector('#rgFeedbackSave');
  var chars = modal.querySelector('#rgFeedbackChars');
  var daysList = modal.querySelector('#rgFeedbackDays');
  var targetDay = modal.querySelector('#rgFeedbackTargetDay');
  var messageList = modal.querySelector('#rgFeedbackList');
  var moreButton = modal.querySelector('#rgFeedbackMore');
  var commsTopics = modal.querySelector('#rgCommsTopics');
  var commsTopicInput = modal.querySelector('#rgCommsTopicInput');
  var commsAuthor = modal.querySelector('#rgCommsAuthor');
  var commsMe = modal.querySelector('#rgCommsMe');
  var commsMeAva = modal.querySelector('#rgCommsMeAva');
  var commsMeName = modal.querySelector('#rgCommsMeName');
  var commsAllCount = modal.querySelector('#rgCommsAllCount');
  var commsTodayCount = modal.querySelector('#rgCommsTodayCount');
  var commsReplying = modal.querySelector('#rgCommsReplying');
  var commsCancelReply = modal.querySelector('#rgCommsCancelReply');
  var commsStatus = modal.querySelector('#rgCommsStatus');
  var modalDay = '';
  var remoteMessages = [];
  var nextBefore = null;
  var messagesLoading = false;
  var remoteDays = [];
  var daysLoading = false;
  var dayRequestId = 0;
  var messageRequestId = 0;


  function syncFeedbackModalState(open) {
    if (window.parent === window) return;
    try {
      window.parent.postMessage({ type: 'mk_feedback_modal', open: !!open }, window.location.origin);
    } catch (_e) {}
  }

  function updateTextState() {
    var length = textarea.value.length;
    chars.textContent = length + ' / 700';
    save.disabled = !textarea.value.trim();
  }
  function openModal(kind, trigger) {
    var isComment = kind === 'comment';
    lastWriteButton = trigger || null;
    modal.dataset.kind = isComment ? 'comment' : 'suggestion';
    modalDay = shiftDayKey();
    modal.querySelector('#rgFeedbackTitle').textContent = isComment ? 'Komentāri' : 'Idejas RG lietotnei';
    targetDay.textContent = 'Par ' + displayDay(modalDay);
    textarea.placeholder = isComment ? 'Uzraksti komentāru…' : 'Ko RG lietotnē vajadzētu uzlabot vai pievienot?';
    modal.hidden = false;
    syncFeedbackModalState(true);
    textarea.value = '';
    updateTextState();
    remoteMessages = [];
    remoteDays = [];
    nextBefore = null;
    daysLoading = false;
    messagesLoading = false;
    dayRequestId += 1;
    messageRequestId += 1;
    renderDayGroups('Ielādē datumus…');
    loadDayGroups();
    loadMessages(true);
  }
  function closeModal() {
    modal.hidden = true;
    syncFeedbackModalState(false);
    var closedAt = Date.now();
    markSeen('comment', closedAt);
    markSeen('suggestion', closedAt);
    dayRequestId += 1;
    messageRequestId += 1;
    daysLoading = false;
    messagesLoading = false;
  }
  function localMessages(day, kind) {
    var items = readJson(TEXT_KEY, []);
    if (!Array.isArray(items)) return [];
    return items.filter(function (item) { return item && item.shiftDay === day && item.type === kind; });
  }
  function renderDayGroups(loadingText) {
    daysList.replaceChildren();
    if (loadingText && !remoteDays.length && !localMessages(modalDay, modal.dataset.kind).length) {
      var loading = document.createElement('span');
      loading.className = 'rg-feedback-empty';
      loading.textContent = loadingText;
      daysList.appendChild(loading);
      return;
    }
    var counts = {};
    remoteDays.forEach(function (item) {
      if (item && item.date) counts[item.date] = Math.max(0, Number(item.count) || 0);
    });
    var allLocal = readJson(TEXT_KEY, []);
    if (Array.isArray(allLocal)) {
      allLocal.forEach(function (item) {
        if (item && item.type === modal.dataset.kind && item.shiftDay) counts[item.shiftDay] = (counts[item.shiftDay] || 0) + 1;
      });
    }
    if (!(modalDay in counts)) counts[modalDay] = 0;
    Object.keys(counts).sort(function (a, b) {
      if (a === modalDay) return -1;
      if (b === modalDay) return 1;
      return b.localeCompare(a);
    }).forEach(function (day) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'rg-feedback-day-tab' + (day === modalDay ? ' is-active' : '');
      button.dataset.rgDay = day;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', day === modalDay ? 'true' : 'false');
      button.title = displayDay(day);
      button.appendChild(document.createTextNode(compactDay(day)));
      if (counts[day] > 0) {
        var count = document.createElement('small');
        count.className = 'rg-feedback-day-count';
        count.textContent = String(counts[day]);
        count.setAttribute('aria-label', counts[day] + ' ieraksti');
        button.appendChild(count);
      }
      daysList.appendChild(button);
    });
  }
  async function loadDayGroups() {
    if (daysLoading) return;
    daysLoading = true;
    var requestId = ++dayRequestId;
    var requestedKind = modal.dataset.kind;
    try {
      var data = await fetchFeedback('/api/feedback/days?kind=' + encodeURIComponent(requestedKind) + '&limit=90');
      if (requestId !== dayRequestId || requestedKind !== modal.dataset.kind) return;
      remoteDays = Array.isArray(data.days) ? data.days : [];
      newestEntryAt[requestedKind] = remoteDays.reduce(function (newest, item) {
        return Math.max(newest, Math.max(0, Number(item && item.lastActivity) || 0));
      }, 0);
      if (data.total != null) globalEntryCounts[requestedKind] = Math.max(0, Number(data.total) || 0);
      var storedCounts = readJson(ENTRY_COUNT_KEY, {});
      remoteDays.forEach(function (item) {
        if (!item || !item.date) return;
        var dayCounts = storedCounts[item.date] || { comment: 0, suggestion: 0 };
        dayCounts[requestedKind] = Math.max(0, Number(item.count) || 0);
        storedCounts[item.date] = dayCounts;
      });
      writeJson(ENTRY_COUNT_KEY, storedCounts);
    } catch (_error) {
      if (requestId !== dayRequestId) return;
      remoteDays = [];
    } finally {
      if (requestId !== dayRequestId) return;
      daysLoading = false;
      renderDayGroups();
      paintEntryCounts();
    }
  }
  function selectMessageDay(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day || ''))) return;
    modalDay = day;
    targetDay.textContent = 'Par ' + displayDay(modalDay);
    remoteMessages = [];
    nextBefore = null;
    messageRequestId += 1;
    messagesLoading = false;
    renderDayGroups();
    loadMessages(true);
  }
  function removePendingMessage(clientId) {
    var all = readJson(TEXT_KEY, []);
    if (!Array.isArray(all)) return;
    writeJson(TEXT_KEY, all.filter(function (item) { return item && item.clientId !== clientId; }));
    if (Array.isArray(communityMessages)) {
      communityMessages = communityMessages.filter(function (item) { return item && item.clientId !== clientId; });
    }
    renderDayGroups();
    renderMessages();
    paintEntryCounts();
  }
  function renderMessages(loadingText) {
    messageList.replaceChildren();
    var kind = modal.dataset.kind || 'suggestion';
    var local = localMessages(modalDay, kind);
    var seen = {};
    remoteMessages.forEach(function (item) { if (item.clientId) seen[item.clientId] = true; });
    var combined = remoteMessages.concat(local.filter(function (item) { return !item.clientId || !seen[item.clientId]; }));
    combined.sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); });
    if (!combined.length) {
      var empty = document.createElement('p');
      empty.className = 'rg-feedback-empty';
      empty.textContent = loadingText || (kind === 'comment' ? 'Šajā datumā vēl nav komentāru.' : 'Šajā datumā vēl nav ideju.');
      messageList.appendChild(empty);
    } else {
      combined.forEach(function (item) {
        var entry = document.createElement('article');
        entry.className = 'rg-feedback-entry' + (item.pending ? ' is-pending' : '');
        var textNode = document.createElement('p');
        textNode.className = 'rg-feedback-entry-text';
        textNode.textContent = item.text;
        var meta = document.createElement('time');
        meta.className = 'rg-feedback-entry-meta';
        meta.textContent = displayEntryTime(item) + (item.pending ? ' · gaida savienojumu' : '');
        entry.append(textNode, meta);
        if (item.pending && item.clientId) {
          var remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'rg-feedback-entry-remove';
          remove.dataset.rgRemovePending = item.clientId;
          remove.setAttribute('aria-label', 'Dzēst nesinhronizēto ierakstu');
          remove.textContent = '×';
          entry.appendChild(remove);
        }
        messageList.appendChild(entry);
      });
    }
    moreButton.hidden = !nextBefore;
    moreButton.disabled = messagesLoading;
  }
  async function postPendingMessages(day, kind) {
    var all = readJson(TEXT_KEY, []);
    if (!Array.isArray(all)) return;
    var targets = all.filter(function (item) { return item && item.pending && item.shiftDay === day && item.type === kind; });
    var postedAny = false;
    for (var i = 0; i < targets.length; i++) {
      var item = targets[i];
      try {
        var editToken = item.editToken || communityEditToken(item.clientId);
        await fetchFeedback('/api/feedback/message', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            date: item.shiftDay,
            kind: item.type,
            text: item.text,
            clientId: item.clientId,
            editToken: editToken || undefined
          })
        });
        if (editToken) rememberCommunityToken(item.clientId, editToken);
        all = readJson(TEXT_KEY, []);
        all = Array.isArray(all) ? all.filter(function (saved) { return saved.clientId !== item.clientId; }) : [];
        writeJson(TEXT_KEY, all);
        postedAny = true;
      } catch (_error) {
        break;
      }
    }
    if (postedAny) await loadGlobalEntryCount(kind, true);
  }
  async function loadMessages(reset) {
    if ((messagesLoading && !reset) || !modalDay) return;
    messagesLoading = true;
    var requestId = ++messageRequestId;
    var requestedDay = modalDay;
    var requestedKind = modal.dataset.kind;
    if (reset) {
      remoteMessages = [];
      nextBefore = null;
      renderMessages('Ielādē…');
    }
    try {
      await postPendingMessages(requestedDay, requestedKind);
      var path = '/api/feedback?date=' + encodeURIComponent(requestedDay) + '&kind=' + encodeURIComponent(requestedKind) + '&limit=50';
      if (!reset && nextBefore) path += '&before=' + encodeURIComponent(nextBefore);
      var data = await fetchFeedback(path);
      if (requestId !== messageRequestId || requestedDay !== modalDay || requestedKind !== modal.dataset.kind) return;
      remoteMessages = reset ? (data.messages || []) : remoteMessages.concat(data.messages || []);
      nextBefore = data.hasMore ? data.nextBefore : null;
    } catch (_error) {
      if (requestId !== messageRequestId) return;
      nextBefore = null;
    } finally {
      if (requestId !== messageRequestId) return;
      messagesLoading = false;
      renderMessages();
    }
  }
  async function saveText() {
    var text = textarea.value.trim();
    if (!text) return;
    var items = readJson(TEXT_KEY, []);
    if (!Array.isArray(items)) items = [];
    items.unshift({ clientId: newClientId(), type: modal.dataset.kind || 'suggestion', text: text, shiftDay: modalDay, createdAt: Date.now(), pending: true });
    writeJson(TEXT_KEY, items.slice(0, 500));
    paintEntryCounts();
    textarea.value = '';
    updateTextState();
    renderMessages();
    await postPendingMessages(modalDay, modal.dataset.kind);
    await loadMessages(true);
    await loadDayGroups();
    var writeButton = lastWriteButton;
    if (writeButton) {
      var original = writeButton.innerHTML;
      writeButton.innerHTML = '<b aria-hidden="true">✓</b><span>Saglabāts</span>';
      window.setTimeout(function () { if (writeButton.isConnected) writeButton.innerHTML = original; }, 1300);
    }
  }

  /* Topic chat layer. The API remains date-based; the client combines those
     pages into one inbox and stores the optional topic/reply metadata inside
     the message body, so existing comments stay readable and no data is lost. */
  var TOPIC_EMOJI_KEY = mkKey('minkaCommunityTopicEmojiV1');
  var COMMUNITY_OWNED_KEY = mkKey('minkaCommunityOwnedV1');
  var COMMUNITY_EDIT_TOKEN_KEY = mkKey('minkaCommunityEditTokensV1');
  var COMMUNITY_AUTHOR_KEY = mkKey('minkaCommunityAuthorV1');
  var COMMUNITY_ANIMAL_KEY = mkKey('minkaCommunityAnimalV1');   // { seed, days: { day: name } }
  var communityMessages = [];
  var communityView = 'all';
  var communityTopic = '';
  var communityReply = null;
  var communityEditing = null;
  var communityLoadId = 0;

  // Topic emoji are optional decoration kept on this device: the API stores
  // only the topic's name, and an emoji nobody else sees is better than a
  // schema change for a label.
  function topicEmojiMap() {
    var value = readJson(TOPIC_EMOJI_KEY, {});
    return value && typeof value === 'object' ? value : {};
  }
  function topicEmoji(topic) {
    var value = topicEmojiMap()[String(topic || '')];
    return typeof value === 'string' ? value : '';
  }
  function setTopicEmoji(topic, emoji) {
    var map = topicEmojiMap();
    var key = String(topic || '');
    if (!key) return;
    if (emoji) map[key] = emoji;
    else delete map[key];
    writeJson(TOPIC_EMOJI_KEY, map);
    renderCommunity();
  }
  function communityOwnedIds() {
    var value = readJson(COMMUNITY_OWNED_KEY, []);
    return Array.isArray(value) ? value : [];
  }
  function rememberCommunityId(clientId) {
    var items = communityOwnedIds();
    if (items.indexOf(clientId) < 0) items.push(clientId);
    writeJson(COMMUNITY_OWNED_KEY, items.slice(-500));
  }
  function communityEditTokens() {
    var value = readJson(COMMUNITY_EDIT_TOKEN_KEY, {});
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }
  function communityEditToken(clientId) {
    var token = communityEditTokens()[String(clientId || '')];
    return /^[a-zA-Z0-9_-]{43}$/.test(String(token || '')) ? token : '';
  }
  function rememberCommunityToken(clientId, editToken) {
    if (!clientId || !/^[a-zA-Z0-9_-]{43}$/.test(String(editToken || ''))) return;
    var tokens = communityEditTokens();
    delete tokens[clientId];
    tokens[clientId] = editToken;
    var keys = Object.keys(tokens);
    while (keys.length > 500) delete tokens[keys.shift()];
    writeJson(COMMUNITY_EDIT_TOKEN_KEY, tokens);
  }
  function forgetCommunityOwnership(clientId) {
    var tokens = communityEditTokens();
    delete tokens[clientId];
    writeJson(COMMUNITY_EDIT_TOKEN_KEY, tokens);
    writeJson(COMMUNITY_OWNED_KEY, communityOwnedIds().filter(function (item) { return item !== clientId; }));
  }
  function communityEncode(topic, parent, author, body) {
    var cleanTopic = String(topic || '').trim().slice(0, 44) || 'Vispārīgi';
    var cleanParent = String(parent || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    var cleanAuthor = String(author || '').trim().slice(0, 60);
    return '[[rgchat;topic=' + encodeURIComponent(cleanTopic) + ';parent=' + cleanParent + ';author=' + encodeURIComponent(cleanAuthor) + ']]\n' + String(body || '').trim();
  }
  function communityDecode(item) {
    var raw = String(item && item.text || '');
    var match = raw.match(/^\[\[rgchat;topic=([^;\]]*);parent=([^;\]]*)(?:;author=([^\]]*))?\]\]\n?/);
    var topic = item && item.kind === 'suggestion' ? 'Idejas' : 'Vispārīgi';
    var parent = '';
    var author = '';
    if (match) {
      try { topic = decodeURIComponent(match[1]) || topic; } catch (_error) {}
      parent = match[2] || '';
      try { author = decodeURIComponent(match[3] || ''); } catch (_error) {}
      raw = raw.slice(match[0].length);
    }
    return Object.assign({}, item, {
      topic: String(topic || 'Vispārīgi').slice(0, 44),
      parent: parent,
      author: String(author || '').slice(0, 60),
      body: raw,
      key: String(item && (item.id || item.clientId) || '')
    });
  }
  // Number of emoji when a message is nothing but emoji (up to 8), else 0.
  var COMMUNITY_EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\uFE0F\u200D\u20E3#*0-9]|\s)+$/u;
  function communityEmojiOnlyCount(text) {
    var value = String(text || '').trim();
    if (!value || value.length > 64 || !COMMUNITY_EMOJI_ONLY.test(value) || !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value)) return 0;
    var count = 0;
    if (window.Intl && Intl.Segmenter) { var seg = new Intl.Segmenter('lv', { granularity: 'grapheme' }); for (var part of seg.segment(value)) if (part.segment.trim()) count++; }
    else count = (value.match(/\p{Extended_Pictographic}/gu) || []).length;
    return count > 0 && count <= 8 ? count : 0;
  }
  function communityInitials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'A';
    return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toLocaleUpperCase('lv-LV');
  }
  /* Your animal for a day: the same all day (so a thread can be followed),
     another the next day. It starts from a random seed kept on this device
     (never sent) and skips animals others already used that day, so two
     people rarely share one; once you write, that day's animal is kept. */
  function communityAnimalState() {
    var state = readJson(COMMUNITY_ANIMAL_KEY, {});
    if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
    if (!state.days || typeof state.days !== 'object') state.days = {};
    if (typeof state.seed !== 'string' || state.seed.length < 8) {
      state.seed = newClientId();
      writeJson(COMMUNITY_ANIMAL_KEY, state);
    }
    return state;
  }
  // the day's anonymous animal, for the game in the calendar's middle (card-layout.js): its day table
  // shows the same names as the gallery's, never a real one
  // the same anonymous names for the game's "Kas spēlē?" list (mood-gallery-pc.js)
  window.MinkaAnimals = function () { return ANIMALS.map(function (a) { return { name: animalName(a), emoji: a[1] }; }); };
  window.MinkaMyAnimal = function () { try { return myAnimal(shiftDayKey(), false); } catch (_e) { return ''; } };
  function myAnimal(day, keep) {
    var state = communityAnimalState();
    if (animalIndex(state.days[day]) >= 0) return state.days[day];
    var owned = communityOwnedIds(), taken = {};
    communityMessages.forEach(function (item) {
      if ((item.date || item.shiftDay) !== day || owned.indexOf(item.clientId) >= 0) return;
      var index = animalIndex(item.author);
      if (index >= 0) taken[index] = true;
    });
    var seed = state.seed + '|' + day, hash = 2166136261;
    for (var c = 0; c < seed.length; c++) { hash ^= seed.charCodeAt(c); hash = Math.imul(hash, 16777619); }
    var start = (hash >>> 0) % ANIMALS.length, pick = start;
    for (var k = 0; k < ANIMALS.length; k++) {
      var index = (start + k) % ANIMALS.length;
      if (!taken[index]) { pick = index; break; }
    }
    var name = animalName(ANIMALS[pick]);
    if (keep) {
      state.days[day] = name;
      var days = Object.keys(state.days).sort();
      while (days.length > 40) delete state.days[days.shift()];
      writeJson(COMMUNITY_ANIMAL_KEY, state);
    }
    return name;
  }
  function paintCommunityMe(name) {
    commsAuthor.value = name;
    if (!commsMe) return;
    paintAnimalAvatar(commsMeAva, name);
    commsMeName.textContent = name || 'Anonīmi';
    commsMe.setAttribute('aria-label', 'Tu raksti kā ' + (name || 'Anonīmi'));
  }
  function refreshCommunityAuthors() {
    if (ANIMAL_IDS) {
      paintCommunityMe(communityEditing ? (communityEditing.author || '') : myAnimal(shiftDayKey(), false));
      return;
    }
    var selected = localStorage.getItem(COMMUNITY_AUTHOR_KEY) || '';
    var names = [];
    var nameKeys = {};
    function add(name) {
      var clean = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      if (clean && clean === clean.toLocaleUpperCase('lv-LV')) {
        clean = clean.split(' ').map(function (part) {
          var lower = part.toLocaleLowerCase('lv-LV');
          return lower.charAt(0).toLocaleUpperCase('lv-LV') + lower.slice(1);
        }).join(' ');
      }
      var key = clean.toLocaleLowerCase('lv-LV');
      if (clean && !nameKeys[key]) {
        nameKeys[key] = true;
        names.push(clean);
      }
    }
    try {
      var stats = moodStats(true);
      (stats.staff || []).forEach(function (person) { add(person.name); });
    } catch (_error) {}
    list.querySelectorAll('.mk-mid-name-wrap').forEach(function (node) {
      var first = node.querySelector('.name-main');
      var last = node.querySelector('.name-sub');
      add(((first && first.textContent) || '') + ' ' + ((last && last.textContent) || ''));
    });
    if (selected) add(selected);
    names.sort(function (a, b) { return a.localeCompare(b, 'lv'); });
    commsAuthor.replaceChildren();
    var anonymous = document.createElement('option');
    anonymous.value = '';
    anonymous.textContent = 'Anonīmi';
    commsAuthor.appendChild(anonymous);
    names.forEach(function (name) {
      var option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      commsAuthor.appendChild(option);
    });
    var selectedKey = selected.toLocaleLowerCase('lv-LV');
    var canonicalSelected = names.find(function (name) { return name.toLocaleLowerCase('lv-LV') === selectedKey; }) || '';
    commsAuthor.value = canonicalSelected;
  }
  function communityMessageTime(item) {
    var stamp = Number(item.createdAt) || 0;
    // only the time: the day is the label above that day's messages
    return stamp ? new Date(stamp).toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit' }) : '';
  }
  function communityTopicStats() {
    var stats = {};
    communityMessages.forEach(function (item) {
      var topic = item.topic || 'Vispārīgi';
      if (!stats[topic]) stats[topic] = { topic: topic, count: 0, latest: 0 };
      stats[topic].count += 1;
      stats[topic].latest = Math.max(stats[topic].latest, Number(item.createdAt) || 0);
    });
    return Object.keys(stats).map(function (key) { return stats[key]; }).sort(function (a, b) { return b.latest - a.latest; });
  }
  function selectCommunityTopic(topic) {
    communityView = 'topic';
    communityTopic = topic || 'Vispārīgi';
    commsTopicInput.value = communityTopic === 'Vispārīgi' ? '' : communityTopic;
    renderCommunity();
  }
  /* Tēmas emoji izvēle. Izmanto to pašu Fluent komplektu, kas appā jau ir
     (js/emoji.js katalogs), nevis piecas iepriekš izvēlētas sejiņas. Skaidrība
     pirms blīvuma: virsraksts nosauc tēmu, meklēšana ir pirmais lauks,
     kategorijas ir kapsulas, un abas darbības — noņemt un aizvērt — ir
     redzami vārdi, nevis ikonas. */
  var topicPicker = null;
  var topicPickerTopic = '';
  var topicPickerReturn = null;
  var topicPickerTab = 'all';
  var topicPickerQuery = '';
  var topicPickerMode = 'topic';   // 'topic' | 'message'
  /* Kuri koda punkti Fluent fontam tiešām ir. Saraksts nāk no paša fonta CSS
     (unicode-range gabali), tāpēc tas nekad nenovecos attiecībā pret fontu, un
     emoji, ko uzzīmētu sistēmas fonts, izvēlnē vispār neparādās. */
  var fluentRanges = null;
  function fluentCoverage() {
    if (fluentRanges) return fluentRanges;
    var ranges = [];
    var sheets = Array.prototype.slice.call(document.styleSheets);
    sheets.forEach(function (sheet) {
      if (!/FluentEmojiColor/.test(sheet.href || '')) return;
      var rules;
      try { rules = sheet.cssRules; } catch (_error) { return; }
      Array.prototype.forEach.call(rules || [], function (rule) {
        if (!rule || rule.type !== 5 || !rule.style) return;       // @font-face
        String(rule.style.unicodeRange || '').split(',').forEach(function (part) {
          var match = part.trim().match(/^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/);
          if (!match) return;
          var from = parseInt(match[1], 16);
          ranges.push([from, match[2] ? parseInt(match[2], 16) : from]);
        });
      });
    });
    fluentRanges = ranges;
    return fluentRanges;
  }
  // U+FE0F (variation selector) and U+200D (joiner) are glue, not glyphs.
  function fluentDraws(emoji) {
    var ranges = fluentCoverage();
    if (!ranges.length) return true;                                // font CSS not parsed: show everything
    var points = Array.from(String(emoji || ''));
    for (var i = 0; i < points.length; i++) {
      var code = points[i].codePointAt(0);
      if (code === 0xFE0F || code === 0x200D || code === 0xFE0E) continue;
      var covered = ranges.some(function (range) { return code >= range[0] && code <= range[1]; });
      if (!covered) return false;
    }
    return true;
  }
  /* Meklēšanas vārdi. Blakus rokā rakstītajiem nosaukumiem der arī animēto
     Fluent failu vārdi (x-ray.webp -> "x ray"), tāpēc meklē arī tie emoji,
     kuriem latviskā nosaukuma nav. */
  var fluentFileNames = null;
  function loadFluentNames() {
    if (fluentFileNames) return;
    fluentFileNames = {};
    fetch('assets/emoji-anim/manifest.json?v=' + (window.__minkaLocalBuild || '1'), { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var all = data && data.emoji ? data.emoji : {};
        Object.keys(all).forEach(function (key) {
          var file = String(all[key] && all[key].file || '').replace(/\.webp$/, '').replace(/-/g, ' ');
          if (file) fluentFileNames[key] = file;
        });
        if (topicPicker) renderTopicEmojiGrid();
      })
      .catch(function () {});
  }
  function emojiCatalogue() {
    try {
      if (window.MinkaEmoji && typeof window.MinkaEmoji.catalogue === 'function') return window.MinkaEmoji.catalogue();
    } catch (_error) {}
    return { sections: [{ id: 'all', label: '⭐', title: 'Visi' }], bySection: { all: ['💬', '☕', '🩻', '🌙', '⚡', '🔥'] }, names: {} };
  }
  // The picker grows out of the button that opened it and returns into it
  // (js/mk-motion.js). `instant`: replaced or handed over to the mood note.
  function closeTopicEmojiPicker(instant) {
    if (!topicPicker) return;
    var box = topicPicker, sheet = box.querySelector('.rg-emoji-sheet'), MM = window.MinkaMotion;
    topicPicker = null;
    if (instant === true || !MM || !sheet) box.remove();
    else {
      box.style.pointerEvents = 'none';
      MM.closeSurface(sheet, { key: 'topic-emoji', origin: box._origin, scrim: box.querySelector('.rg-emoji-scrim') }, function () { box.remove(); });
    }
    if (topicPickerReturn && topicPickerReturn.isConnected) topicPickerReturn.focus({ preventScroll: true });
    topicPickerReturn = null;
  }
  function renderTopicEmojiGrid() {
    if (!topicPicker) return;
    var data = emojiCatalogue();
    var list = (data.bySection[topicPickerTab] || data.bySection.all || []).slice();
    var query = topicPickerQuery.trim().toLocaleLowerCase('lv-LV');
    if (query) list = (data.bySection.all || []).slice();
    list = list.filter(fluentDraws);
    if (query) {
      list = list.filter(function (emoji) {
        var name = String(data.names[emoji] || '').toLocaleLowerCase('lv-LV');
        var file = String((fluentFileNames || {})[emoji] || '').toLocaleLowerCase('lv-LV');
        return emoji === query || name.indexOf(query) >= 0 || file.indexOf(query) >= 0;
      });
    }
    var grid = topicPicker.querySelector('.rg-emoji-grid');
    grid.replaceChildren();
    if (!list.length) {
      var empty = document.createElement('p');
      empty.className = 'rg-emoji-empty';
      empty.textContent = 'Nekas neatbilst. Pamēģini citu vārdu vai izvēlies kategoriju.';
      grid.appendChild(empty);
      return;
    }
    var current = topicPickerMode === 'topic' ? topicEmoji(topicPickerTopic) : '';
    list.forEach(function (emoji) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'rg-emoji-cell' + (emoji === current ? ' is-on' : '');
      button.dataset.rgPickEmoji = emoji;
      var label = data.names[emoji] || (fluentFileNames || {})[emoji] || emoji;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.textContent = emoji;
      button.addEventListener('mouseenter', function () { previewPickedEmoji(emoji, label); });
      button.addEventListener('focus', function () { previewPickedEmoji(emoji, label); });
      grid.appendChild(button);
    });
  }
  /* Pāris vārdu lodziņš pēc emoji izvēles. Skaitītājs rāda, cik atlicis,
     poga ir neaktīva, kamēr teksts par īsu, un Esc aizver. */
  var moodNoteBox = null;
  // The sheet grows out of the chosen emoji and returns into it
  // (js/mk-motion.js); a note replaced by a new one goes at once.
  function closeMoodNote(instant) {
    if (!moodNoteBox) return;
    var box = moodNoteBox, sheet = box.querySelector('.rg-mood-note-sheet'), MM = window.MinkaMotion;
    moodNoteBox = null;
    if (instant === true || !MM || !sheet) { box.remove(); return; }
    box.style.pointerEvents = 'none';
    MM.closeSurface(sheet, { key: 'mood-note', origin: box._origin, scrim: box.querySelector('.rg-mood-note-scrim') }, function () { box.remove(); });
  }
  function openMoodNote(emoji, anchor) {
    closeMoodNote(true);
    var day = shiftDayKey();
    var existing = ownMoodFor(day);
    moodNoteBox = document.createElement('div');
    moodNoteBox.className = 'rg-mood-note';
    moodNoteBox.setAttribute('role', 'dialog');
    moodNoteBox.setAttribute('aria-label', 'Pāris vārdi par maiņu');
    moodNoteBox.innerHTML = '<div class="rg-mood-note-scrim"></div><div class="rg-mood-note-sheet">'
      + '<div class="rg-mood-note-head"><span class="rg-mood-note-emoji" aria-hidden="true">' + emoji + '</span>'
      + '<div><strong>Kā bija maiņa?</strong><small>Pāris vārdi — paliek uz kartītes visu dienu</small></div></div>'
      + '<input class="rg-mood-note-text" type="text" maxlength="' + MOOD_NOTE_MAX + '" placeholder="Piem. mierīga nakts" autocomplete="off">'
      + '<div class="rg-mood-note-foot"><span class="rg-mood-note-count">0/' + MOOD_NOTE_MAX + '</span>'
      + '<span class="rg-mood-note-error" role="status"></span>'
      + '<button type="button" class="rg-mood-note-cancel">Atcelt</button>'
      + '<button type="button" class="rg-mood-note-save" disabled>Saglabāt</button></div>'
      + '</div>';
    document.body.appendChild(moodNoteBox);
    var sheet = moodNoteBox.querySelector('.rg-mood-note-sheet');
    var field = moodNoteBox.querySelector('.rg-mood-note-text');
    var counter = moodNoteBox.querySelector('.rg-mood-note-count');
    var errorLine = moodNoteBox.querySelector('.rg-mood-note-error');
    var saveButton = moodNoteBox.querySelector('.rg-mood-note-save');
    if (existing && existing.emoji === emoji) field.value = existing.note || '';
    var sync = function () {
      var clean = cleanMoodNote(field.value);
      counter.textContent = clean.length + '/' + MOOD_NOTE_MAX;
      saveButton.disabled = clean.length < MOOD_NOTE_MIN;
    };
    field.addEventListener('input', sync);
    field.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !saveButton.disabled) { event.preventDefault(); saveButton.click(); }
    });
    sync();
    if (anchor) {
      var rect = anchor.getBoundingClientRect();
      var width = sheet.offsetWidth || 300;
      var height = sheet.offsetHeight || 190;
      var left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
      var top = rect.top - height - 10 >= 8 ? rect.top - height - 10 : Math.min(window.innerHeight - height - 8, rect.bottom + 10);
      sheet.style.left = Math.round(left) + 'px';
      sheet.style.top = Math.round(top) + 'px';
    }
    moodNoteBox._origin = anchor && anchor.isConnected ? anchor : null;
    if (window.MinkaMotion) window.MinkaMotion.openSurface(sheet, { key: 'mood-note', origin: moodNoteBox._origin, scrim: moodNoteBox.querySelector('.rg-mood-note-scrim') });
    moodNoteBox.addEventListener('click', function (event) {
      if (event.target === moodNoteBox || event.target.classList.contains('rg-mood-note-scrim') || event.target.closest('.rg-mood-note-cancel')) { closeMoodNote(); return; }
      if (!event.target.closest('.rg-mood-note-save')) return;
      saveButton.disabled = true;
      errorLine.textContent = '';
      var work = postOwnMood(day, emoji, field.value).then(function (result) {
        if (result.ok) return result;
        errorLine.textContent = result.error || 'Neizdevās.';
        saveButton.disabled = false;
        return false;
      });
      // Label → spinner → check, then the sheet closes once the check is drawn.
      var MM = window.MinkaMotion;
      (MM && MM.pending ? MM.pending(saveButton, work) : work).then(function (result) {
        if (!result) return;
        // Noskaņa X has no line for it on the card: the cat says the words back
        if (MX && window.__minkaDailyCat && window.__minkaDailyCat.say) {
          var said = cleanMoodNote(field.value);
          window.setTimeout(function () { window.__minkaDailyCat.say({ text: said, ava: emoji, label: 'Par maiņu: ' + said }); }, 700);
          (commentFeed[day] = commentFeed[day] || []).unshift({ type: 'note', emoji: emoji, body: said, author: '', at: Date.now() });
        }
        if (MM && MM.pending && MM.level() !== 'reduced') window.setTimeout(function () { closeMoodNote(); }, 380);
        else closeMoodNote();
      });
    });
    window.setTimeout(function () { field.focus(); }, 60);
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && moodNoteBox) { event.stopPropagation(); closeMoodNote(); }
  }, true);
  function previewPickedEmoji(emoji, label) {
    if (!topicPicker) return;
    var face = topicPicker.querySelector('.rg-emoji-preview');
    var name = topicPicker.querySelector('.rg-emoji-preview-name');
    if (face) face.textContent = emoji;
    if (name) name.textContent = label;
  }
  // The popover sits next to the button that opened it, flipping above when
  // there is no room below, and never leaves the dialog.
  function placeTopicPicker(anchor) {
    if (!topicPicker || !anchor) return;
    var sheet = topicPicker.querySelector('.rg-emoji-sheet');
    var host = topicPicker.getBoundingClientRect();
    var rect = anchor.getBoundingClientRect();
    var width = sheet.offsetWidth || 320;
    var height = sheet.offsetHeight || 360;
    var left = Math.min(Math.max(8, rect.left - host.left), host.width - width - 8);
    var below = rect.bottom - host.top + 8;
    var above = rect.top - host.top - height - 8;
    var top = below + height <= host.height - 8 ? below : Math.max(8, above);
    sheet.style.left = Math.round(left) + 'px';
    sheet.style.top = Math.round(top) + 'px';
  }
  function openTopicEmojiPicker(topic, anchor, mode) {
    closeTopicEmojiPicker(true);
    topicPickerMode = mode === 'message' || mode === 'mood' ? mode : 'topic';
    topicPickerTopic = String(topic || '');
    topicPickerReturn = anchor || null;
    topicPickerQuery = '';
    topicPickerTab = 'all';
    if (topicPickerMode === 'topic' && !topicPickerTopic) return;
    var data = emojiCatalogue();
    topicPicker = document.createElement('div');
    topicPicker.className = 'rg-emoji-picker';
    topicPicker.setAttribute('role', 'dialog');
    topicPicker.setAttribute('aria-modal', 'true');
    var isTopic = topicPickerMode === 'topic';
    topicPicker.setAttribute('aria-label', isTopic ? 'Tēmas emoji: ' + topicPickerTopic
      : topicPickerMode === 'mood' ? 'Savs maiņas emoji' : 'Emoji ziņai');
    topicPicker.innerHTML = '<div class="rg-emoji-scrim"></div><div class="rg-emoji-sheet">'
      + '<input class="rg-emoji-search" type="search" placeholder="Meklēt emoji" autocomplete="off" aria-label="Meklēt emoji pēc nosaukuma">'
      + '<div class="rg-emoji-tabs" role="tablist">' + data.sections.map(function (sec) {
        return '<button type="button" class="rg-emoji-tab' + (sec.id === 'all' ? ' is-on' : '') + '" data-rg-emoji-tab="' + sec.id + '" title="' + sec.title + '" aria-label="' + sec.title + '"><span>' + sec.label + '</span></button>';
      }).join('') + '</div>'
      + '<div class="rg-emoji-grid"></div>'
      + '<div class="rg-emoji-foot"><span class="rg-emoji-preview" aria-hidden="true">' + (isTopic ? (topicEmoji(topicPickerTopic) || '☺') : '☺') + '</span>'
      + '<span class="rg-emoji-preview-name">' + (isTopic ? '# ' + topicPickerTopic
        : topicPickerMode === 'mood' ? 'Izvēlies emoji, tad uzraksti pāris vārdus' : 'Izvēlies emoji') + '</span>'
      + (isTopic ? '<button type="button" class="rg-emoji-clear" data-rg-emoji-clear="1">Noņemt</button>' : '')
      + '</div>'
      + '</div>';
    var host = modal.hidden ? document.body : modal;
    if (host === document.body) topicPicker.classList.add('rg-emoji-picker-loose');
    host.appendChild(topicPicker);
    loadFluentNames();
    renderTopicEmojiGrid();
    placeTopicPicker(anchor);
    topicPicker._origin = anchor && anchor.isConnected ? anchor : null;
    if (window.MinkaMotion) window.MinkaMotion.openSurface(topicPicker.querySelector('.rg-emoji-sheet'), { key: 'topic-emoji', origin: topicPicker._origin, scrim: topicPicker.querySelector('.rg-emoji-scrim') });
    var search = topicPicker.querySelector('.rg-emoji-search');
    search.addEventListener('input', function () {
      topicPickerQuery = search.value || '';
      renderTopicEmojiGrid();
    });
    topicPicker.addEventListener('click', function (event) {
      if (event.target === topicPicker || event.target.classList.contains('rg-emoji-scrim') || event.target.closest('[data-rg-emoji-close]')) { closeTopicEmojiPicker(); return; }
      var tab = event.target.closest('[data-rg-emoji-tab]');
      if (tab) {
        topicPickerTab = tab.dataset.rgEmojiTab;
        topicPickerQuery = '';
        search.value = '';
        topicPicker.querySelectorAll('.rg-emoji-tab').forEach(function (button) {
          button.classList.toggle('is-on', button === tab);
        });
        renderTopicEmojiGrid();
        return;
      }
      if (event.target.closest('[data-rg-emoji-clear]')) {
        setTopicEmoji(topicPickerTopic, '');
        closeTopicEmojiPicker();
        return;
      }
      var cell = event.target.closest('[data-rg-pick-emoji]');
      if (cell) {
        var picked = cell.dataset.rgPickEmoji;
        if (topicPickerMode === 'mood') {
          var moodAnchor = topicPickerReturn;
          closeTopicEmojiPicker(true);                  // the note takes its place
          openMoodNote(picked, moodAnchor);
          return;
        }
        if (topicPickerMode === 'message') {
          textarea.value += picked;
          updateTextState();
          closeTopicEmojiPicker();
          textarea.focus();
          return;
        }
        // The topic may still be being typed, so remember the emoji for the
        // name in the field and show it right there.
        var typed = String(commsTopicInput.value || '').trim() || topicPickerTopic;
        setTopicEmoji(typed, picked);
        syncTopicEmojiButton();
        closeTopicEmojiPicker();
      }
    });
    window.setTimeout(function () { search.focus(); }, 60);
  }
  function syncTopicEmojiButton() {
    var button = modal.querySelector('#rgCommsTopicEmoji');
    if (!button) return;
    var typed = String(commsTopicInput.value || '').trim();
    var chosen = typed ? topicEmoji(typed) : '';
    button.textContent = chosen || '☺';
    button.classList.toggle('has-emoji', !!chosen);
    button.classList.toggle('can-pick', !!typed && !chosen);
    button.title = typed
      ? (chosen ? 'Mainīt šīs tēmas emoji' : 'Piešķirt emoji tēmai “' + typed + '”')
      : 'Ieraksti tēmas nosaukumu, tad šeit var piešķirt tai emoji';
    button.setAttribute('aria-label', button.title);
    commsTopicInput.placeholder = 'Tēma';
  }
  function renderCommunityTopics() {
    commsTopics.replaceChildren();
    communityTopicStats().forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'rg-comms-topic' + (communityView === 'topic' && communityTopic === item.topic ? ' is-active' : '');
      button.dataset.rgCommunityTopic = item.topic;
      var chosen = topicEmoji(item.topic);
      var icon = document.createElement('span');
      icon.className = 'rg-comms-nav-icon' + (chosen ? ' rg-comms-topic-emoji' : '');
      icon.textContent = chosen || (item.topic === 'Idejas' ? '✦' : '#');
      var copy = document.createElement('span');
      copy.className = 'rg-comms-topic-copy';
      var title = document.createElement('strong');
      title.textContent = item.topic;
      button.title = item.topic;
      var activity = document.createElement('small');
      activity.textContent = item.latest ? new Date(item.latest).toLocaleDateString('lv-LV', { day: '2-digit', month: 'short' }) : '';
      copy.append(title, activity);
      var count = document.createElement('small');
      count.className = 'rg-comms-count';
      count.textContent = String(item.count);
      button.append(icon, copy, count);
      commsTopics.appendChild(button);
    });
  }
  function renderCommunity(loadingText) {
    renderCommunityTopics();
    var today = shiftDayKey();
    commsAllCount.textContent = String(communityMessages.length);
    commsTodayCount.textContent = String(communityMessages.filter(function (item) {
      return (item.date || item.shiftDay) === today;
    }).length);
    modal.querySelectorAll('[data-rg-comms-view]').forEach(function (button) {
      button.classList.toggle('is-active', communityView === button.dataset.rgCommsView);
    });
    var items = communityMessages.filter(function (item) {
      if (communityView === 'today' && (item.date || item.shiftDay) !== today) return false;
      if (communityView === 'topic' && item.topic !== communityTopic) return false;
      return true;
    }).sort(function (a, b) { return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0); });
    messageList.replaceChildren();
    if (!items.length) {
      var empty = document.createElement('p');
      empty.className = 'rg-comms-empty';
      empty.textContent = loadingText || 'Te vēl ir kluss. Uzraksti pirmo ziņu laukā zemāk un spied Sūtīt.';
      messageList.appendChild(empty);
      return;
    }
    var byKey = {};
    communityMessages.forEach(function (item) { if (item.key) byKey[item.key] = item; });
    var owned = communityOwnedIds();
    var yesterday = new Date(today + 'T12:00:00'); yesterday.setDate(yesterday.getDate() - 1);
    yesterday = yesterday.toISOString().slice(0, 10);
    var lastDay = null, lastArticle = null, lastGroup = '';
    // each writer's bubbles in a colour of their own: one of seven tonal pairs, dealt in the order the writers first
    // appear, so two writers after one another never share one (a hash of the name gave three neighbours the same)
    var tones = {}, toneN = 0, toneOf = function (name) { if (!(name in tones)) tones[name] = toneN++ % 7; return tones[name]; };
    items.forEach(function (item) {
      var day = item.date || item.shiftDay || '';
      if (day !== lastDay) {
        if (lastArticle) lastArticle.classList.add('is-last');
        var label = document.createElement('p');
        label.className = 'rg-comms-day';
        var when = new Date(day + 'T12:00:00');
        label.textContent = day === today ? 'Šodien' : day === yesterday ? 'Vakar'
          : isNaN(when) ? day : when.toLocaleDateString('lv-LV', { weekday: 'long', day: 'numeric', month: 'long' });
        messageList.appendChild(label);
        lastDay = day;
      }
      var editToken = communityEditToken(item.clientId);
      var own = !!item.pending || !!editToken || owned.indexOf(item.clientId) >= 0;
      var canMutate = !!item.pending || !!editToken;
      var authorName = item.author || 'Anonīms';
      var article = document.createElement('article');
      article.className = 'rg-comms-message' + (own ? ' is-own' : '') + (lastArticle && lastArticle.dataset.day === day ? '' : ' is-first');
      article.dataset.day = day;
      // messages of one writer in a row are one group: the name over its first bubble, the picture beside its last
      var group = day + '|' + (own ? '*' : authorName);
      if (group === lastGroup) article.classList.add('is-cont'); else { if (lastArticle) lastArticle.classList.add('is-end'); lastGroup = group; }
      if (!own) article.dataset.tone = toneOf(authorName);
      lastArticle = article;
      article.dataset.rgMessageKey = item.key;
      var avatar = document.createElement('span');
      avatar.className = 'rg-comms-avatar';
      paintAnimalAvatar(avatar, authorName);
      var main = document.createElement('div');
      main.className = 'rg-comms-message-main';
      var head = document.createElement('div');
      head.className = 'rg-comms-message-head';
      var author = document.createElement('strong');
      author.textContent = authorName;
      var time = document.createElement('time');
      time.textContent = communityMessageTime(item) + (item.pending ? ', gaida savienojumu' : '');
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'rg-comms-topic-chip';
      chip.dataset.rgCommunityTopic = item.topic;
      var chipEmoji = topicEmoji(item.topic);
      var chipMark = document.createElement('span');
      chipMark.className = chipEmoji ? 'rg-comms-topic-emoji' : '';
      chipMark.textContent = chipEmoji || '#';
      chip.append(chipMark, document.createTextNode(' ' + item.topic));
      head.append(author, time, chip);
      var bubble = document.createElement('div');
      bubble.className = 'rg-comms-bubble';
      if (item.parent && byKey[item.parent]) {
        var quote = document.createElement('span');
        quote.className = 'rg-comms-reply-quote';
        quote.textContent = '↳ ' + (drawArt(byKey[item.parent].body) ? 'Zīmējums' : byKey[item.parent].body.slice(0, 110));
        bubble.appendChild(quote);
      }
      // Emoji-only messages are shown large, like in messengers (1–3 big, up to 8 a bit smaller).
      var art = drawArt(item.body);
      var emojiCount = art ? 0 : communityEmojiOnlyCount(item.body);
      if (art) {
        bubble.classList.add('is-art');
        var picture = document.createElement('img');
        picture.className = 'rg-comms-art';
        picture.src = skyArtUrl(art);
        picture.alt = 'Zīmējums';
        picture.loading = 'lazy';
        picture.decoding = 'async';
        picture.width = 192;
        picture.height = 192;
        picture.tabIndex = 0;
        picture.setAttribute('role', 'button');
        picture.title = drawTitle(item.body) || 'Atvērt pilnā izmērā';
        picture.dataset.artTitle = drawTitle(item.body);
        bubble.appendChild(picture);
      } else if (emojiCount) {
        bubble.classList.add('is-emoji-only');
        bubble.dataset.emojiCount = emojiCount <= 3 ? 'few' : 'many';
        var big = document.createElement('span');
        big.className = 'rg-comms-emoji-body';
        big.textContent = item.body.trim();
        bubble.appendChild(big);
      } else bubble.appendChild(document.createTextNode(item.body));
      var actions = document.createElement('div');
      actions.className = 'rg-comms-message-actions';
      var reply = document.createElement('button');
      reply.type = 'button';
      reply.dataset.rgCommunityReply = item.key;
      reply.textContent = '↩ Atbildēt';
      actions.appendChild(reply);
      if (canMutate && item.clientId) {
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.dataset.rgCommunityDelete = item.key;
        remove.textContent = 'Dzēst';
        if (!art) {
          var edit = document.createElement('button');
          edit.type = 'button';
          edit.dataset.rgCommunityEdit = item.key;
          edit.textContent = 'Rediģēt';
          actions.appendChild(edit);
        }
        actions.appendChild(remove);
      }
      main.append(head, bubble, actions);
      article.append(avatar, main);
      messageList.appendChild(article);
    });
    if (lastArticle) lastArticle.classList.add('is-last', 'is-end');
    var toEnd = function () { messageList.scrollTop = messageList.scrollHeight; };
    window.requestAnimationFrame(toEnd);
    // the first open also loads the emoji font chunks, which makes the messages taller after this frame
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(toEnd);
  }
  async function flushAllCommunityPending() {
    var pending = readJson(TEXT_KEY, []);
    var seen = {};
    if (!Array.isArray(pending)) return;
    for (var i = 0; i < pending.length; i++) {
      var item = pending[i];
      if (!item || !item.pending) continue;
      var key = item.shiftDay + '|' + item.type;
      if (seen[key]) continue;
      seen[key] = true;
      await postPendingMessages(item.shiftDay, item.type);
    }
  }
  async function loadCommunityPair(pair) {
    var messages = [];
    var before = null;
    var seenCursors = {};
    while (true) {
      var path = '/api/feedback?date=' + encodeURIComponent(pair.date)
        + '&kind=' + encodeURIComponent(pair.kind) + '&limit=100';
      if (before != null) path += '&before=' + encodeURIComponent(before);
      var data = await fetchFeedback(path);
      // a message always knows its day (the gallery hangs it on that day's wall)
      messages = messages.concat((data.messages || []).map(function (m) { return m && !m.date ? Object.assign({ date: pair.date }, m) : m; }));
      if (!data.hasMore || data.nextBefore == null || seenCursors[data.nextBefore]) break;
      seenCursors[data.nextBefore] = true;
      before = data.nextBefore;
    }
    return messages;
  }
  async function loadCommunity() {
    var requestId = ++communityLoadId;
    commsStatus.textContent = 'Ielādē saraksti…';
    renderCommunity('Ielādē saraksti…');
    try {
      await flushAllCommunityPending();
      var groups = await Promise.all(['comment', 'suggestion'].map(function (kind) {
        return fetchFeedback('/api/feedback/days?kind=' + kind + '&limit=180').then(function (data) {
          return (data.days || []).map(function (day) { return { date: day.date, kind: kind }; });
        }).catch(function () { return []; });
      }));
      var pairs = [].concat.apply([], groups);
      ['comment', 'suggestion'].forEach(function (kind) {
        if (!pairs.some(function (pair) { return pair.date === shiftDayKey() && pair.kind === kind; })) pairs.push({ date: shiftDayKey(), kind: kind });
      });
      var pages = await Promise.all(pairs.map(function (pair) {
        return loadCommunityPair(pair).catch(function () { return []; });
      }));
      if (requestId !== communityLoadId) return;
      var combined = [].concat.apply([], pages);
      var local = readJson(TEXT_KEY, []);
      if (Array.isArray(local)) combined = combined.concat(local);
      var seen = {};
      communityMessages = combined.filter(function (item) {
        var key = item.clientId || ('id-' + item.id);
        if (seen[key]) return false;
        seen[key] = true;
        // Dienas noskaņas ieraksti brauc pa to pašu ceļu, bet pieder kartītei,
        // nevis sarakstei.
        if (parseMoodMessage(item)) return false;
        return item && (item.text || '').trim();
      }).map(communityDecode);
      remoteMessages = communityMessages;
      commsStatus.textContent = '';
      renderCommunity();
    } catch (_error) {
      if (requestId !== communityLoadId) return;
      var localOnly = readJson(TEXT_KEY, []);
      communityMessages = (Array.isArray(localOnly) ? localOnly : []).map(communityDecode);
      commsStatus.textContent = 'Bezsaistes režīms';
      renderCommunity();
    }
  }

  updateTextState = function () {
    var length = textarea.value.length;
    chars.textContent = length + ' / 560';
    save.disabled = !textarea.value.trim();
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(120, Math.max(44, textarea.scrollHeight)) + 'px';
  };
  // M3 container transform (js/mk-motion.js): the conversation grows out of
  // the button that opened it and returns into it. `hidden` is only set once
  // the close has played; `commsClosing` is the logical state meanwhile.
  var commsClosing = false;
  var commsOrigin = null;
  openModal = function (kind, trigger) {
    lastWriteButton = trigger || null;
    modal.dataset.kind = 'comment';
    modalDay = shiftDayKey();
    var wasShown = !modal.hidden && !commsClosing;
    commsClosing = false;
    modal.classList.remove('is-closing');
    modal.hidden = false;
    var dialog = modal.querySelector('.rg-feedback-dialog');
    if (!wasShown && window.MinkaMotion && dialog) {
      commsOrigin = trigger || window.MinkaMotion.recentLauncher();
      window.MinkaMotion.openSurface(dialog, { key: 'comms', origin: commsOrigin, scrim: modal });
    }
    syncFeedbackModalState(true);
    textarea.value = '';
    refreshCommunityAuthors();
    commsTopicInput.value = kind === 'suggestion' ? 'Idejas' : '';
    commsTopicInput.placeholder = 'Tēma';
    communityReply = null;
    communityEditing = null;
    commsReplying.textContent = '';
    commsCancelReply.hidden = true;
    communityView = kind === 'suggestion' ? 'topic' : 'all';
    communityTopic = kind === 'suggestion' ? 'Idejas' : '';
    updateTextState();
    renderCommunity();
    loadCommunity();
    window.setTimeout(function () { textarea.focus(); }, 80);
  };
  closeModal = function () {
    if (modal.hidden || commsClosing) return;
    var dialog = modal.querySelector('.rg-feedback-dialog');
    if (window.MinkaMotion && dialog) {
      commsClosing = true;
      modal.classList.add('is-closing');
      window.MinkaMotion.closeSurface(dialog, { key: 'comms', origin: commsOrigin, scrim: modal }, function () {
        if (!commsClosing) return;
        commsClosing = false;
        modal.classList.remove('is-closing');
        modal.hidden = true;
      });
    } else {
      modal.hidden = true;
    }
    communityLoadId += 1;
    syncFeedbackModalState(false);
    var closedAt = Date.now();
    markSeen('comment', closedAt);
    markSeen('suggestion', closedAt);
  };
  renderMessages = renderCommunity;
  loadMessages = function () { return loadCommunity(); };
  loadDayGroups = function () { return loadCommunity(); };
  selectMessageDay = function (day) {
    communityView = day === shiftDayKey() ? 'today' : 'all';
    renderCommunity();
  };
  saveText = async function () {
    var body = textarea.value.trim();
    if (!body) return;
    var topic = commsTopicInput.value.trim() || (communityView === 'topic' ? communityTopic : 'Vispārīgi');
    var parent = communityEditing ? (communityEditing.parent || '') : (communityReply && communityReply.key || '');
    var authorName = !ANIMAL_IDS ? commsAuthor.value
      : communityEditing ? (communityEditing.author || '') : myAnimal(shiftDayKey(), true);
    var encoded = communityEncode(topic, parent, authorName, body);
    save.disabled = true;
    commsStatus.textContent = communityEditing ? 'Saglabā izmaiņas…' : 'Nosūta…';
    if (communityEditing && communityEditing.clientId) {
      if (communityEditing.pending) {
        var pendingItems = readJson(TEXT_KEY, []);
        if (!Array.isArray(pendingItems)) pendingItems = [];
        pendingItems = pendingItems.map(function (item) {
          if (!item || item.clientId !== communityEditing.clientId) return item;
          return Object.assign({}, item, { text: encoded });
        });
        writeJson(TEXT_KEY, pendingItems);
      } else {
        var ownedToken = communityEditToken(communityEditing.clientId);
        if (!ownedToken) {
          commsStatus.textContent = 'Šī vecā ziņa ir tikai lasāma';
          save.disabled = false;
          return false;
        }
        try {
          await fetchFeedback('/api/feedback/message', {
            method: 'PATCH', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ clientId: communityEditing.clientId, editToken: ownedToken, text: encoded })
          });
        } catch (_error) {
          commsStatus.textContent = 'Neizdevās rediģēt';
          save.disabled = false;
          return false;
        }
      }
    } else {
      var clientId = newClientId();
      var editToken = newEditToken();
      rememberCommunityId(clientId);
      var items = readJson(TEXT_KEY, []);
      if (!Array.isArray(items)) items = [];
      items.unshift({ clientId: clientId, editToken: editToken, type: 'comment', text: encoded, shiftDay: shiftDayKey(), createdAt: Date.now(), pending: true });
      writeJson(TEXT_KEY, items.slice(0, 500));
      await postPendingMessages(shiftDayKey(), 'comment');
    }
    textarea.value = '';
    communityReply = null;
    communityEditing = null;
    commsReplying.textContent = '';
    commsCancelReply.hidden = true;
    updateTextState();
    await loadCommunity();
    refreshCommunityAuthors();
  };

  // A drawing goes out like any message from you: your animal for the day,
  // the topic and reply open in the composer (from the comments window).
  // overKey: drawn over another drawing in the gallery; posted as an answer to
  // it (older versions show it so in the chat), the gallery hangs it in that frame
  async function postDrawing(artId, day, fromComments, overKey, frame, title) {
    var open = fromComments && !modal.hidden;
    var topic = open ? (commsTopicInput.value.trim() || (communityView === 'topic' ? communityTopic : 'Vispārīgi')) : 'Vispārīgi';
    var parent = overKey ? String(overKey) : open && communityReply ? (communityReply.key || '') : '';
    var authorName = ANIMAL_IDS ? myAnimal(day, true) : (commsAuthor.value || '');
    var clientId = newClientId();
    var editToken = newEditToken();
    rememberCommunityId(clientId);
    var items = readJson(TEXT_KEY, []);
    if (!Array.isArray(items)) items = [];
    items.unshift({ clientId: clientId, editToken: editToken, type: 'comment', text: communityEncode(topic, parent, authorName, '[[rgdraw;art=' + artId + (frame >= 0 && frame < 100 ? ';f=' + frame : '') + (title ? ';t=' + encodeURIComponent(cleanDrawTitle(title)) : '') + ']]'), shiftDay: day, createdAt: Date.now(), pending: true });
    writeJson(TEXT_KEY, items.slice(0, 500));
    await postPendingMessages(day, 'comment');
    if (open) {
      communityReply = null;
      commsReplying.textContent = '';
      commsCancelReply.hidden = true;
      await loadCommunity();
    }
    return authorName;
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && topicPicker) { event.stopPropagation(); closeTopicEmojiPicker(); }
  }, true);
  modal.addEventListener('click', function (event) {
    var topicEmojiButton = event.target.closest('#rgCommsTopicEmoji');
    if (topicEmojiButton) {
      event.stopPropagation();
      var typed = String(commsTopicInput.value || '').trim();
      if (!typed) { commsTopicInput.focus(); commsStatus.textContent = 'Vispirms ieraksti tēmas nosaukumu.'; return; }
      openTopicEmojiPicker(typed, topicEmojiButton, 'topic');
      return;
    }
    if (event.target.closest('#rgCommsDraw')) {
      event.stopPropagation();
      mxOpenDraw(true);
      return;
    }
    if (event.target.closest('#rgCommsEmojiMore')) {
      event.stopPropagation();
      openTopicEmojiPicker('', event.target.closest('#rgCommsEmojiMore'), 'message');
      return;
    }
    var view = event.target.closest('[data-rg-comms-view]');
    if (view) {
      communityView = view.dataset.rgCommsView;
      communityTopic = '';
      renderCommunity();
      return;
    }
    var topic = event.target.closest('[data-rg-community-topic]');
    if (topic) { selectCommunityTopic(topic.dataset.rgCommunityTopic); return; }
    var emoji = event.target.closest('[data-rg-chat-emoji]');
    if (emoji) {
      textarea.value += emoji.dataset.rgChatEmoji;
      updateTextState();
      textarea.focus();
      return;
    }
    var reply = event.target.closest('[data-rg-community-reply]');
    if (reply) {
      communityReply = communityMessages.find(function (item) { return item.key === reply.dataset.rgCommunityReply; }) || null;
      if (communityReply) {
        commsTopicInput.value = communityReply.topic === 'Vispārīgi' ? '' : communityReply.topic;
        commsReplying.textContent = 'Atbilde: ' + (drawArt(communityReply.body) ? 'zīmējumam' : communityReply.body.slice(0, 75));
        commsCancelReply.hidden = false;
        textarea.focus();
      }
      return;
    }
    var edit = event.target.closest('[data-rg-community-edit]');
    if (edit) {
      communityEditing = communityMessages.find(function (item) { return item.key === edit.dataset.rgCommunityEdit; }) || null;
      if (communityEditing) {
        textarea.value = communityEditing.body;
        commsTopicInput.value = communityEditing.topic === 'Vispārīgi' ? '' : communityEditing.topic;
        if (ANIMAL_IDS) paintCommunityMe(communityEditing.author || '');
        else {
          if (communityEditing.author && ![].slice.call(commsAuthor.options).some(function (option) { return option.value === communityEditing.author; })) {
            var authorOption = document.createElement('option');
            authorOption.value = communityEditing.author;
            authorOption.textContent = communityEditing.author;
            commsAuthor.appendChild(authorOption);
          }
          commsAuthor.value = communityEditing.author || '';
        }
        commsReplying.textContent = 'Rediģē ziņu';
        commsCancelReply.hidden = false;
        updateTextState();
        textarea.focus();
      }
      return;
    }
    var remove = event.target.closest('[data-rg-community-delete]');
    if (remove) {
      var item = communityMessages.find(function (entry) { return entry.key === remove.dataset.rgCommunityDelete; });
      if (!item || !item.clientId || !window.confirm('Dzēst šo ziņu?')) return;
      if (item.pending) {
        removePendingMessage(item.clientId);
        commsStatus.textContent = '';
        return;
      }
      var editToken = communityEditToken(item.clientId);
      if (!editToken) {
        commsStatus.textContent = 'Šī vecā ziņa ir tikai lasāma';
        return;
      }
      fetchFeedback('/api/feedback/message', {
        method: 'DELETE', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ clientId: item.clientId, editToken: editToken })
      }).then(function () {
        forgetCommunityOwnership(item.clientId);
        return loadGlobalEntryCount('comment', true);
      })
        .then(loadCommunity).catch(function () { commsStatus.textContent = 'Neizdevās izdzēst'; });
    }
  });
  modal.querySelector('#rgCommsNewTopic').addEventListener('click', function () {
    communityView = 'all';
    communityTopic = '';
    commsTopicInput.value = '';
    commsTopicInput.placeholder = 'Nosauc jauno tēmu…';
    commsTopicInput.focus();
    renderCommunity();
  });
  commsCancelReply.addEventListener('click', function () {
    communityReply = null;
    communityEditing = null;
    commsReplying.textContent = '';
    commsCancelReply.hidden = true;
    textarea.value = '';
    updateTextState();
    refreshCommunityAuthors();
  });
  if (!ANIMAL_IDS) {
    commsAuthor.addEventListener('change', function () {
      localStorage.setItem(COMMUNITY_AUTHOR_KEY, commsAuthor.value);
    });
  }
  textarea.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); sendWithMotion(); }
  });

  list.addEventListener('click', function (event) {
    var undo = event.target.closest('[data-rg-undo]');
    if (undo) { event.preventDefault(); event.stopPropagation(); undoRating(); return; }
    var drawTap = event.target.closest('[data-mx-draw]');
    if (drawTap) {
      event.preventDefault();
      event.stopPropagation();
      mxOpenGallery3D(drawTap);
      return;
    }
    var ownMood = event.target.closest('[data-rg-own-mood]');
    if (ownMood) {
      event.preventDefault();
      event.stopPropagation();
      if (ownMood.getAttribute('aria-disabled') === 'true') { paintRateState(); return; }
      openTopicEmojiPicker('', ownMood, 'mood');
      return;
    }
    var tap = event.target.closest('[data-rg-pulse]');
    if (tap) { event.preventDefault(); event.stopPropagation(); addReaction(tap); return; }
    var writeButton = event.target.closest('[data-rg-write]');
    if (writeButton) { event.preventDefault(); event.stopPropagation(); openModal(writeButton.dataset.rgWrite, writeButton); }

  });
  // Hover/press preview. Purely visual — it renders the mood under the pointer
  // and rolls back on leave; only the real click commits anything.
  // Opens the shell's own coffee statistics panel — the one with the per-person
  // and per-day views — instead of a second, poorer copy inside this card.
  // Month line: each number opens the statistics on its own tab.
  list.addEventListener('click', function (event) {
    var item = event.target.closest('[data-rg-month-tab]');
    if (!item || typeof window.openStatsModal !== 'function') return;
    event.preventDefault();
    window.__mkStatsOpenTab = item.dataset.rgMonthTab;
    window.openStatsModal({ from: item });
  });
  if (document.readyState === 'complete') setTimeout(function () { paintMonth(true); }, 0);
  else window.addEventListener('load', function () { paintMonth(true); }, { once: true });
  window.addEventListener('storage', function (event) {
    if (/^(minkaCoffeeCountsV1|minkaBolusHistoryV1|minkaShiftRadioV1)$/.test(event.key || '')) paintMonth(true);
  });
  function openCoffeeStats(button) {
    var rect = button.getBoundingClientRect();
    try {
      window.parent.postMessage({
        type: 'minka-open-coffee-stats',
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
      }, window.location.origin);
    } catch (_error) {}
  }
  list.addEventListener('click', function (event) {
    var button = event.target.closest('[data-rg-coffee-open]');
    if (!button) return;
    event.preventDefault();
    openCoffeeStats(button);
  });
  list.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var button = event.target.closest && event.target.closest('[data-rg-coffee-open]');
    if (!button) return;
    event.preventDefault();
    openCoffeeStats(button);
  });
  list.addEventListener('pointerover', function (event) {
    var tap = event.target.closest('[data-rg-pulse]');
    if (tap) previewMoodBlob(tap.dataset.rgPulse);
  });
  list.addEventListener('pointerout', function (event) {
    var tap = event.target.closest('[data-rg-pulse]');
    // straight onto another tap: its pointerover previews that one (no detour through the saved face)
    var next = event.relatedTarget && event.relatedTarget.closest && event.relatedTarget.closest('[data-rg-pulse]');
    if (tap && !tap.contains(event.relatedTarget) && !next) endMoodBlobPreview();
  });
  list.addEventListener('pointercancel', endMoodBlobPreview);
  // Noskaņa X: the held tap is sent as soon as its day is left or the page
  // goes away (it is also kept in the pending store, so nothing is lost).
  window.addEventListener('daySelected', function () { releaseHold(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) releaseHold(true); });
  window.addEventListener('pagehide', function () { releaseHold(true); });
  modal.addEventListener('click', function (event) {
    if (event.target === modal || event.target.closest('[data-rg-close]')) closeModal();
    var dayButton = event.target.closest('[data-rg-day]');
    if (dayButton) selectMessageDay(dayButton.dataset.rgDay);
    var removePending = event.target.closest('[data-rg-remove-pending]');
    if (removePending) removePendingMessage(removePending.dataset.rgRemovePending);
  });
  textarea.addEventListener('input', updateTextState);
  commsTopicInput.addEventListener('input', syncTopicEmojiButton);
  // Send button: arrow → spinner → check (MinkaMotion.pending), no layout change.
  function sendWithMotion() {
    if (!textarea.value.trim()) return saveText();
    var MM = window.MinkaMotion;
    return MM && MM.pending ? MM.pending(save, saveText) : saveText();
  }
  save.addEventListener('click', sendWithMotion);
  moreButton.addEventListener('click', function () { loadMessages(false); });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !modal.hidden && !commsClosing) closeModal();
  });
  // The shell page shares this origin, so each of its localStorage writes (radio,
  // theme, bolus…) fires `storage` here — about 30 during startup, each one a full
  // card repaint plus a forced layout. Repaint only for keys paintCounts() reads,
  // plus the shift-radio history that MinkaDaybook.enhance() draws; a null key
  // means storage was cleared.
  var PAINT_STORAGE_KEYS = [PULSE_KEY, PENDING_PULSE_KEY, TEXT_KEY, ENTRY_COUNT_KEY,
    SEEN_KEY, SEEN_COUNT_KEY, OWN_MOOD_KEY, 'minkaShiftRadioV1'];
  window.addEventListener('storage', function (event) {
    if (event.key === null || PAINT_STORAGE_KEYS.indexOf(event.key) >= 0) paintCounts();
  });
  window.addEventListener('daySelected', scheduleMoodDayRefresh);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      loadRatings(shiftDayKey(), true);
      loadGlobalEntryCount('comment', true);
    }
  });
  new MutationObserver(function () {
    // Most subtree changes are counters, emoji or card text and cannot alter
    // the feedback card's grid placement. Re-running mount() for all of them
    // scheduled a needless forced layout after every day switch. Only recover
    // the card when the roster was rebuilt without one.
    var label = list.querySelector('.cards-section-label-rd');
    var section = label && label.closest('.cards-section');
    var grid = section && section.querySelector('.cards-subgrid');
    if (grid && !grid.querySelector('.rg-feedback-card')) mount();
  }).observe(list, { childList: true, subtree: true });
  // The data owner signals one completed snapshot, including source-only changes.
  // No whole-roster DOM observer or extra network polling is needed here.
  var moodCoffeeWatch = 0;
  function scheduleMoodCoffeeRefresh() {
    window.clearTimeout(moodCoffeeWatch);
    moodStatsCache.at = 0;
    if (document.hidden) return;
    moodCoffeeWatch = window.setTimeout(function () { paintMoodCoffee(true); }, 120);
  }
  document.addEventListener('minka:coffee-changed', function (event) {
    if (event.detail && event.detail.day && event.detail.day !== String(window.__activeDateStr || '')) return;
    scheduleMoodCoffeeRefresh();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) scheduleMoodCoffeeRefresh();
  });
  // Card fatigue percentages appear only once the fatigue model has decorated
  // the roster (and change with night plans). Without these the mood card kept
  // the "0 %" it read before that, unless an unrelated repaint happened to follow.
  document.addEventListener('minka:initial-decorations-ready', scheduleMoodCoffeeRefresh);
  document.addEventListener('minka:fatigue-updated', scheduleMoodCoffeeRefresh);
  window.addEventListener('mk-energy-view', scheduleMoodCoffeeRefresh);   // the switch: energy or fatigue
  // the switch itself: the two joined buttons over the team's number
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest && e.target.closest('.rg-feedback-card [data-mb-en]');
    if (!btn || !window.MkOutline) return;
    e.preventDefault(); e.stopPropagation();
    var want = btn.getAttribute('data-mb-en') === '1';
    if (window.MkOutline.energyView() !== want) window.MkOutline.setEnergyView(want);
  }, true);
  // someone chose a new emoji: the bubbles show it now, not after the next day switch
  document.addEventListener('minka:personal-emoji', scheduleMoodCoffeeRefresh);
  if (window.__minkaInitialDecorationsReady) scheduleMoodCoffeeRefresh();
  syncFeedbackModalState(false);
  mount();
  paintCounts();
  loadGlobalEntryCount('comment');
})();
