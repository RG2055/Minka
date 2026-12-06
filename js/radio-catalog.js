/* On-demand Radio Browser directory. No requests until browsing or resolving
   saved rb: UUIDs. The existing player owns playback and profile persistence. */
(function () {
    const HOSTS = ['https://de1.api.radio-browser.info', 'https://nl1.api.radio-browser.info', 'https://at1.api.radio-browser.info'];
    const PAGE_SIZE = 60, TTL = 5 * 60 * 1000;
    const cache = new Map(), pending = new Map();
    let preferredHost = 0;
    const uuid = value => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
    function safeURL(value) {
        try {
            const u = new URL(value);
            if (u.protocol !== 'https:' || u.username || u.password || /^(localhost|127\.|10\.|192\.168\.|\[|169\.254\.)/i.test(u.hostname)) return '';
            return u.href;
        } catch (_) { return ''; }
    }
    function normalize(row) {
        const url = safeURL(row?.url_resolved || row?.url);
        if (!url || !uuid(row?.stationuuid) || !String(row?.name || '').trim()) return null;
        const country = /^[A-Z]{2}$/.test(row.countrycode) ? row.countrycode : '';
        return { id: row.stationuuid, catalogKey: 'rb:' + row.stationuuid,
            title: String(row.name).trim().slice(0, 180), group: 'world', country,
            tooltip: [countryName(country), String(row.tags || '').split(',').filter(Boolean).slice(0, 3).join(', ')].filter(Boolean).join(': '),
            // http: favicons are fetched over https (as Chrome would upgrade
            // them on this https page anyway) instead of being dropped.
            cover: safeURL(String(row.favicon || '').trim().replace(/^http:\/\//i, 'https://')), stream_320: url, stream_128: url,
            stream_hls: row.hls === 1 || url.includes('.m3u8') ? url : '', stream_64: '', prefix: '',
            codec: String(row.codec || '').slice(0, 20), bitrate: Number(row.bitrate) || 0 };
    }
    let names;
    try { names = new Intl.DisplayNames(['lv'], { type: 'region' }); } catch (_) {}
    function countryName(code) { try { return names?.of(code) || code; } catch (_) { return code; } }
    async function request(path) {
        const hit = cache.get(path);
        if (hit && Date.now() - hit.time < TTL) return hit.data;
        if (pending.has(path)) return pending.get(path);
        const task = (async () => {
            for (let attempt = 0; attempt < HOSTS.length; attempt++) {
                const host = (preferredHost + attempt) % HOSTS.length;
                const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 9000);   // deep pages answer slowly
                try {
                    const response = await fetch(HOSTS[host] + path, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
                    if (!response.ok) throw new Error('catalog HTTP ' + response.status);
                    const data = await response.json();
                    if (!Array.isArray(data) && !(path === '/json/stats' && Number.isFinite(data?.stations))) throw new Error('Invalid catalogue');
                    preferredHost = host;
                    cache.delete(path); cache.set(path, {time: Date.now(), data});
                    while (cache.size > 8) cache.delete(cache.keys().next().value);
                    return data;
                } catch (_) { /* Try a different public mirror. */ }
                finally { clearTimeout(timer); }
            }
            throw new Error('Staciju katalogs pašlaik nav sasniedzams. Mēģini vēlreiz.');
        })();
        pending.set(path, task);
        try { return await task; } finally { pending.delete(path); }
    }
    // A page comes from RG's own server, which has already left out the stations this player cannot play (their
    // servers do not let a page read the sound; cloudflare/radio-proxy/src/world.js). Nothing is tried in this
    // browser. If that server does not answer, the directory itself is asked, unfiltered, as before.
    async function playablePage(params) {
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 12000);
        try {
            const response = await fetch('https://radio.rgapp.page/world/search?' + params, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
            const page = response.ok ? await response.json() : null;
            return page && Array.isArray(page.rows) ? page : null;
        } catch (_) { return null; }
        finally { clearTimeout(timer); }
    }
    // `countries`: a region, as its country codes. RG's server reads it out of the directory and answers `next`,
    // where the region's following page starts (that goes back as `offset`).
    async function search({ country = '', countries = '', genre = '', query = '', offset = 0, bitrateMin = 0 } = {}) {
        const params = new URLSearchParams({ offset: String(Math.max(0, offset)) });
        if (/^[A-Z]{2}$/.test(country)) params.set('countrycode', country);
        else if (countries) params.set('countries', countries);
        if (genre) params.set('tag', genre.slice(0, 60));
        if ([128, 192, 256].includes(Number(bitrateMin))) params.set('bitrateMin', String(bitrateMin));
        if (query.trim()) params.set('name', query.trim().slice(0, 100));
        const page = await playablePage(params);
        params.delete('countries');   // without RG's server: the directory's own page, less the other regions' stations
        for (const [k, v] of Object.entries({ hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: String(PAGE_SIZE) })) params.set(k, v);
        const rows = page ? page.rows : await request('/json/stations/search?' + params);
        const seen = new Set(), items = [];
        for (const row of rows) {
            if (row.lastcheckok !== 1 || (!page && countries && !countries.includes(row.countrycode))) continue;
            const station = normalize(row);
            if (!station || seen.has(station.stream_128)) continue;
            seen.add(station.stream_128); items.push(station);
        }
        return { items, hasNext: page ? !!page.hasNext : rows.length === PAGE_SIZE, offset, next: page ? page.next : countries ? offset + PAGE_SIZE : undefined };
    }
    async function countries() {
        const rows = await request('/json/countrycodes?hidebroken=true');
        return rows.filter(row => /^[A-Z]{2}$/.test(row.name) && row.stationcount > 0)
            .map(row => ({code: row.name, name: countryName(row.name), count: Number(row.stationcount)})).sort((a, b) => a.name.localeCompare(b.name, 'lv'));
    }
    async function genres() {
        const rows = await request('/json/tags?hidebroken=true&order=stationcount&reverse=true&limit=100');
        return rows.filter(row => typeof row.name === 'string' && row.name.length <= 60 && row.stationcount > 0)
            .map(row => ({name: row.name, count: Number(row.stationcount)}));
    }
    let featuredRequest = null;
    function featured() {
        if (!featuredRequest) featuredRequest = fetch('data/radio-featured.json?v=20261012rv1').then(r => {
            if (!r.ok) throw new Error('Neizdevās ielādēt staciju izlasi.');
            return r.json();
        }).catch(error => { featuredRequest = null; throw error; });
        return featuredRequest;
    }
    async function resolve(keys) {
        const ids = [...new Set(keys.map(key => String(key).replace(/^rb:/, '')).filter(uuid))];
        const result = keys.some(key => key.startsWith('featured:')) ? (await featured()).filter(s => keys.includes(s.catalogKey)) : [];
        for (let i = 0; i < ids.length; i += 40) {
            const rows = await request('/json/stations/byuuid?uuids=' + ids.slice(i, i + 40).join(','));
            result.push(...rows.map(normalize).filter(Boolean));
        }
        return result;
    }
    // The tops (hot, rising, all-time, countries, genres, less known) are made in the background on RG's server
    // from the whole directory, every station checked to play here (cloudflare/radio-proxy/src/tops.js). One
    // compact file; the last good copy stays in this browser, so the tab opens with tops at once and offline.
    const TOPS_KEY = 'rg_world_tops_v1';
    let topsRequest = null;
    function unpackTops(data) {
        if (!data || data.v !== 1 || !Array.isArray(data.stations) || !Array.isArray(data.tops)) return null;
        const stations = data.stations.map(a => {
            const s = normalize({ stationuuid: a[0], name: a[1], countrycode: a[2], url_resolved: a[3], favicon: a[4], tags: a[5], bitrate: a[6], codec: a[7], hls: a[8], lastcheckok: 1 });
            if (s) s.tags = String(a[5] || '').toLowerCase();
            return s;
        });
        const tops = data.tops.map(t => ({ id: String(t.id), items: (t.items || []).map(i => stations[i]).filter(Boolean) })).filter(t => t.items.length);
        return tops.length ? { at: Number(data.at) || 0, tops } : null;
    }
    function cachedTops() { try { return unpackTops(JSON.parse(localStorage.getItem(TOPS_KEY) || 'null')); } catch (_) { return null; } }
    function tops() {
        if (!topsRequest) topsRequest = fetch('https://radio.rgapp.page/world/tops', { credentials: 'omit', referrerPolicy: 'no-referrer' })
            .then(r => r.ok ? r.json() : null)
            .then(data => { const t = unpackTops(data); if (t) { try { localStorage.setItem(TOPS_KEY, JSON.stringify(data)); } catch (_) {} } else topsRequest = null; return t; })
            .catch(() => { topsRequest = null; return null; });
        return topsRequest;
    }
    window.rgRadioCatalog = { search, countries, genres, resolve, featured, tops, cachedTops, stats: () => request('/json/stats'), normalize, PAGE_SIZE };
})();
