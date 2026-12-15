// One bounded read for a month. Older deployments answer 404/405.
(function () {
  'use strict';
  async function month(base, key) {
    var r = await fetch(base + '/api/feedback/month?month=' + key, {cache:'no-store', signal:AbortSignal.timeout(10000)});
    if (r.status === 404 || r.status === 405) return null;
    if (!r.ok) throw Error('Feedback month ' + r.status);
    var result = await r.json();
    if (!result.ok || result.month !== key || !result.days) throw Error('Incomplete feedback month');
    return result.days;
  }
  // The trend and the statistics dialog can open in either order. Only
  // reuse complete server summaries, never local votes or discussion text.
  var reads = new Map();
  function share(key, load) {
    var entry = reads.get(key);
    if (entry && entry.until > Date.now()) return entry.job;
    var current = { until: Infinity };
    function drop() { if (reads.get(key) === current) reads.delete(key); }
    current.job = load().then(function (value) {
      current.until = Date.now() + 15000;
      if (!value) drop();
      return value;
    }, function (error) { drop(); throw error; });
    reads.set(key, current);
    if (reads.size > 6) reads.delete(reads.keys().next().value);
    return current.job;
  }
  document.addEventListener('rg:change', function (e) {
    if (e.detail === 'resume') { reads.clear(); return; }
    var hit = /^(rating|comment|radio):(\d{4}-\d{2})-\d{2}$/.exec(e.detail);
    if (hit) reads.delete((hit[1] === 'radio' ? 'r' : 'm') + hit[2]);
  });
  window.MinkaFeedbackReads = {
    month: function (base, key) { return share('m' + key, function () { return month(base, key); }); },
    radio: function (base, range) {
      return share('r' + range.from.slice(0,7), async function () {
        var r = await fetch(base + '/api/radio?from=' + range.from + '&to=' + range.to,
          {cache:'no-store',signal:AbortSignal.timeout(10000)});
        if (!r.ok) return null;
        var data = await r.json();
        return data && data.ok ? data : null;
      });
    }
  };
})();
