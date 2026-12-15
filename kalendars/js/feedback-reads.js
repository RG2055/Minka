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
  window.MinkaFeedbackReads = { month: month };
})();
