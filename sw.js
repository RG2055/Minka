const CACHE = 'minka-4.7.650-perf3b';
const APP_ROOT = new URL('./', self.registration.scope);
const appUrl = relativePath => new URL(relativePath, APP_ROOT).href;

const isHttpRequest = request => {
  try {
    const url = new URL(request.url);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_e) {
    return false;
  }
};

const safeCachePut = async (request, response) => {
  if (!response || (!response.ok && response.type !== 'opaque') || !isHttpRequest(request)) return;
  const requestUrl = new URL(request.url);
  if (requestUrl.searchParams.has('token') || requestUrl.searchParams.has('pw') || requestUrl.searchParams.has('pair')) return;
  // Never cache.put audio/stream bodies: a live Icecast/HLS response has no
  // end, so put() would consume it forever and balloon memory.
  const ctype = (response.headers.get('content-type') || '').toLowerCase();
  if (ctype.startsWith('audio/') || ctype.includes('mpegurl') || ctype.includes('octet-stream')) return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, response);
  } catch (_e) {
    // Ignore unsupported schemes and transient cache failures.
  }
};

// A content-hashed file (?v=….1a2b3c4d: the first 8 hex of its SHA-1, scripts/build-pages.mjs) must hash to
// that. Right after a deploy an edge can still hand out the previous body under the new URL; kept as "final" below
// it stayed until the next release (the worker window ran without the caffeine). Such a body is fetched once more
// past the HTTP cache, and never kept if it is still wrong.
const HASHED = /[?&]v=[\w-]+\.([0-9a-f]{8})$/;
async function bodyHashIs(response, hex) {
  try {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-1', await response.clone().arrayBuffer()));
    return Array.from(d.slice(0, 4), b => b.toString(16).padStart(2, '0')).join('') === hex;
  } catch (_e) { return true; }
}
async function fetchVersioned(request) {
  const m = HASHED.exec(request.url), res = await fetch(request);
  if (!m || !res.ok || await bodyHashIs(res, m[1])) return { res, keep: true };
  try {
    const again = await fetch(request, { cache: 'reload' });
    if (again.ok && await bodyHashIs(again, m[1])) return { res: again, keep: true };
  } catch (_e) {}
  return { res, keep: false };
}

self.addEventListener('install', event => {
  // Precache only the entry shell and three small role icons. Other assets
  // are runtime-cached on first request by the fetch handler below, so
  // offline keeps working after one normal visit. The old ~35-file addAll
  // downloaded everything in parallel with the page's own requests on every
  // SW update — a noticeable morning-after-update stall on the slow,
  // AV-scanned work machines.
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll([
      appUrl('./'),
      appUrl('index.html'),
      appUrl('mobile.html'),
      // The first calendar navigation predates SW control. Without this
      // HTML the offline iframe has no entry point until a second visit.
      appUrl('kalendars/index.html'),
      appUrl('kalendars/data/radiograferi.svg'),
      appUrl('kalendars/data/radiologi.svg'),
      appUrl('kalendars/data/rezidenti.svg'),
      appUrl('manifest.json'),
      appUrl('manifest-mobile.json'),
      appUrl('manifest-rad.json'),
      appUrl('manifest-mobile-rad.json'),
    ]))
  );
  // No self.skipWaiting() here: a new version waits until the page asks for
  // it (SKIP_WAITING from js/app-update.js at a safe moment or the button), so
  // an update never cuts the radio or reloads under someone's hand. With no
  // worker yet (first visit) it takes over at once anyway.
});

// Old caches into the new one, in the background (first fetch after this worker starts; a later start finds nothing
// left to do). It was done inside "activate", before the pages were taken over: with a full cache that copy ran for a
// long time, and the app's "Atjaunina…" stood there until it ended (the user, on a Mac).
let migrating = null;
function migrateOldCaches() {
  return migrating || (migrating = (async () => {
    await new Promise(resolve => setTimeout(resolve, 15000));   // the reloaded page loads first, the disk is its own
    // Still-valid entries are carried over instead of deleted outright: versioned (?v=) assets change URL when they
    // change content, so this is safe and saves re-downloading the whole app after every update.
    const keys = await caches.keys();
    const fresh = await caches.open(CACHE);
    for (const key of keys) {
      // (earlier versions of this cache only: the app keeps other stores here, such as the effects' pictures, and
      // this now runs at every start of the worker, not once a release)
      if (key === CACHE || !/^minka-\d+\.\d+\./.test(key)) continue;
      try {
        const old = await caches.open(key);
        // Keep only the newest ?v= of each file (keys() is in insertion order):
        // older variants are never requested again and used to pile up forever.
        const latest = new Map();
        for (const req of await old.keys()) {
          const u = new URL(req.url);
          u.searchParams.delete('v');
          latest.set(u.href, req);
        }
        for (const req of latest.values()) {
          // Never carry over code assets: unversioned .js/.css/.html change in place between releases. (Until the
          // old cache is gone the fetch handler looks for code in this version's cache only.)
          if (/\.(m?js|css|html)(\?|$)/i.test(req.url) || /scene_manifest\.json(\?|$)/i.test(req.url)) continue;
          if (await fresh.match(req)) continue;
          const res = await old.match(req);
          // Opaque entries (cross-origin no-cors) may be a cached error:
          // their status is invisible. Drop them; online they are refetched.
          if (res && res.type !== 'opaque') await fresh.put(req, res);
        }
      } catch (_e) {
        // Best effort — worst case the asset is refetched on demand.
      }
      await caches.delete(key);
    }
  })().catch(() => {}));
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Navigation preload: the HTML request starts while this worker is still
    // waking up (hundreds of ms on the slow, AV-scanned work PCs).
    try { await self.registration.navigationPreload?.enable(); } catch (_e) {}
    await self.clients.claim();
    // Tell the pages which version just took over. A document that is already
    // open keeps running the code it loaded, so without this the release only
    // shows up on the *next* reload after the one that installed it — the
    // "press Ctrl+F5 twice" that every deploy used to need.
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      try { client.postMessage({ type: 'MINKA_SW_ACTIVATED', version: CACHE }); } catch (_e) {}
    }
  })());
});

self.addEventListener('message', event => {
  const data = event && event.data;
  if (!data) return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = request.url;

  if (request.method !== 'GET' || !isHttpRequest(request)) return;

  // Live radio streams: never intercept. Piping an endless stream through the
  // SW keeps it alive all session, and the generic branch below would
  // clone()+cache.put the infinite body — unbounded memory growth that shows
  // up as a multi-second freeze when the PWA returns to the foreground.
  if (request.destination === 'audio' || request.destination === 'video') return;

  // A plain fetch() inside a service worker still reads the browser's HTTP
  // cache. The host serves the shell with `cache-control: max-age=600`, so
  // after a deploy the worker could update, re-fetch the HTML, and still be
  // handed the previous copy out of the HTTP cache — the new inline code did
  // not run for up to ten minutes and only a manual cache clear helped.
  // `no-cache` forces a conditional request instead: unchanged files come back
  // as a 304 with no body, so this costs a round trip, not a re-download.
  const revalidatingFetch = req => {
    try {
      return fetch(new Request(req, { cache: 'no-cache' }));
    } catch (_e) {
      // Some engines refuse to rebuild a navigation request. Freshness is a
      // best effort here — never lose the response over it.
      return fetch(req);
    }
  };

  const isApiRequest = (() => {
    try {
      const parsed = new URL(url);
      // ZET metadata uses JSONP scripts with a fresh URL every 30 seconds.
      // Keep those live responses out of the persistent asset cache.
      return parsed.pathname.includes('/api/') ||
        (parsed.hostname === 'rds.eurozet.pl' && parsed.pathname === '/reader/history.php');
    } catch (_e) {
      return false;
    }
  })();

  // API calls are left to the browser (no respondWith): relaying them gained
  // nothing, and a request relayed by this worker died with it when a new
  // version took over during page load ("Failed to fetch"; the phone list
  // then stayed empty until the next reload).
  if (isApiRequest) return;
  if (!migrating) event.waitUntil(migrateOldCaches());

  // Respect callers that explicitly request fresh data. Without this guard,
  // the generic cache-first branch below can return an old response even when
  // fetch(..., { cache: 'no-store' }) was used.
  if (request.cache === 'no-store') {
    // Cross-origin no-store requests (e.g. the radio picker's station check,
    // which reads one chunk of a live stream and aborts) go straight to the
    // network: relaying an endless body through the worker gains nothing.
    try { if (new URL(url).origin !== self.location.origin) return; } catch (_e) {}
    event.respondWith(fetch(request));
    return;
  }

  // Cross-origin fetch()/XHR responses are live data (Google Apps Script,
  // weather, RSS, Workers, radio metadata), not app-shell assets. Some of
  // these URLs contain timestamp cache-busters, so caching them would create
  // a new Cache Storage entry on every poll.
  const parsedUrl = new URL(url);
  if (!request.destination && parsedUrl.origin !== self.location.origin) return;

  // Cross-origin images (station logos from the world catalogue, album
  // covers, flags) are left to the browser's HTTP cache. They arrive as
  // opaque responses whose status cannot be seen: the cache-first branch
  // below kept a one-off 503/403 or a proxy's block page as "the logo" for
  // good, carried it across versions, and every new track cover added one
  // more padded entry. The HTTP cache honours each host's own headers and
  // retries a failure on the next request.
  if (request.destination === 'image' && parsedUrl.origin !== self.location.origin) return;

  // The installed app reads its presentation metadata from the web app
  // manifest. Never pin that metadata behind cache-first, so installation
  // settings and icons update without requiring a manual cache clear.
  const isAppManifest =
    request.destination === 'manifest' ||
    (parsedUrl.origin === self.location.origin && /\/manifest(?:-mobile)?\.json$/i.test(parsedUrl.pathname));

  if (isAppManifest) {
    event.respondWith(
      fetch(request)
        .then(response => {
          event.waitUntil(safeCachePut(request, response.clone()));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Always prefer the current HTML while online. Cached HTML remains the
  // offline fallback, avoiding the old-shell-first / current-shell-on-reload
  // behavior of stale-while-revalidate navigations.
  if (request.mode === 'navigate') {
    event.respondWith(
      Promise.resolve(event.preloadResponse).catch(() => null)
        .then(preloaded => preloaded || revalidatingFetch(request))
        .then(response => {
          event.waitUntil(safeCachePut(request, response.clone()));
          return response;
        })
        // ?app=rad pages are the same files: match them without the query.
        // The shell stands in only for the top-level page: inside the calendar
        // iframe it would draw the whole app a second time.
        .catch(async () => (await caches.match(request)) || (await caches.match(request, { ignoreSearch: true })) || (request.destination === 'document' && await caches.match(appUrl('index.html'))) || new Response('', { status: 503, statusText: 'Offline' }))
    );
    return;
  }

  const isRemoteNetworkFirst =
    url.includes('cdn.') ||
    url.includes('fonts.') ||
    url.includes('cdnjs.') ||
    url.includes('googleapis.') ||
    url.includes('openweathermap') ||
    url.includes('rss2json') ||
    url.includes('streamtheworld') ||
    url.includes('radiorecord') ||
    url.includes('raw.githubusercontent.com') ||
    url.includes('api.github.com');

  if (isRemoteNetworkFirst) {
    event.respondWith(
      fetch(request)
        .then(response => {
          event.waitUntil(safeCachePut(request, response.clone()));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  const isCodeAsset = /\.(m?js|html|css)$/i.test(new URL(url).pathname);

  if (isCodeAsset) {
    // Stale-while-revalidate: serve from cache instantly (fast PWA wake even on
    // slow/AV-scanned networks), refresh the cache in the background. New
    // deploys still apply immediately via the CACHE version bump (precache on
    // install + old-cache cleanup on activate).
    // Versioned assets get a new URL when their content changes, so the HTTP
    // cache can never hand back the wrong body for them. Everything else is
    // unversioned and must be revalidated against the server, or the
    // background refresh silently re-reads the same stale HTTP-cached copy and
    // the deploy never lands.
    const isVersioned = /[?&]v=/.test(url);
    event.respondWith(
      caches.match(request, { cacheName: CACHE }).then(cached => {   // (this version's cache only: an old one may still be there, with old code)
        // A versioned file never changes under its URL, and no release
        // carries cached code over: the copy is final. Refreshing it
        // anyway re-downloaded and re-wrote ~170 files on every page load.
        if (cached && isVersioned) return cached;
        const network = (isVersioned ? fetchVersioned(request) : revalidatingFetch(request).then(res => ({ res, keep: true })))
          .then(({ res, keep }) => {
            if (keep) event.waitUntil(safeCachePut(request, res.clone()));
            return res;
          })
          .catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));
        if (cached) {
          event.waitUntil(network.catch(() => {}));
          return cached;
        }
        return network;
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        // An opaque reply may be an error page whose status cannot be seen;
        // kept cache-first it would stay "the file" until the next release.
        if (response.type !== 'opaque') event.waitUntil(safeCachePut(request, response.clone()));
        return response;
      } catch (_e) {
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })
  );
});
