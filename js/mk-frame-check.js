/* Development only, loaded by js/mk-frame.js on a local server or with ?mfcheck: a MkFrame.measure() that writes the
   page makes every read after it lay the page out again, which is what MkFrame exists to prevent. Such a read is
   named in the console with where it was queued, so a module cannot bring layout thrashing back unnoticed. */
(function () {
  'use strict';
  if (!window.MkFrame || !MkFrame.check) return;
  var mo = new MutationObserver(function () {});
  mo.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  MkFrame.check({
    before: function () { mo.takeRecords(); },
    after: function (fn) {
      var records = mo.takeRecords();
      if (!records.length) return;
      var t = records[0].target, what = records[0].type + (records[0].attributeName ? ' ' + records[0].attributeName : '') + ' on '
        + (t.nodeType === 1 ? t.nodeName.toLowerCase() + (t.id ? '#' + t.id : '') + (typeof t.className === 'string' && t.className ? '.' + t.className.split(' ')[0] : '') : t.nodeName);
      console.warn('MkFrame.measure wrote to the page (' + records.length + 'x, first: ' + what + '); use fit() or queue the write with mutate(). Queued at:\n' + (fn.at || '?'));
    }
  });
})();
