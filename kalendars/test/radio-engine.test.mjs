import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import proxy from '../../cloudflare/radio-proxy/src/index.js';

const read = file => fs.readFileSync(new URL('../../js/' + file, import.meta.url), 'utf8');
function engine() {
    const timers = new Map(), window = {};
    let id = 0;
    vm.runInNewContext(read('radio-engine.js'), {
        window, setTimeout(fn, ms) { timers.set(++id, {fn, ms}); return id; },
        clearTimeout(key) { timers.delete(key); }
    });
    function tick() {
        const [key, timer] = timers.entries().next().value;
        timers.delete(key);
        timer.fn();
        return timer.ms;
    }
    return {...window.RGStationEngine, timers, tick};
}

const record = {
    group:'radiorecord', stream_320:'https://record.example/r96.aacp',
    stream_hls:'https://record.example/r.m3u8', stream_128:'https://record.example/r96.aacp'
};

test('one source policy deduplicates aliases and preserves direct high quality streams', () => {
    const {plan} = engine();
    assert.deepEqual([...plan(record)], [record.stream_hls, record.stream_320]);
    assert.deepEqual([...plan(record, url => url === record.stream_hls ? 'fail' : '')], [record.stream_320, record.stream_hls]);
    for (const group of ['latvija','world','gta','radiorecord']) {
        const st = {...record, group, stream_320:'live.mp3', stream_128:'live.mp3'};
        assert.deepEqual([...plan(st)], ['live.mp3',record.stream_hls]);
    }
});
test('codec follows the actual source and selected HLS rendition', () => {
    const {describe} = engine();
    const st = {...record, codec:'MP3', bitrate:320};
    const hls = describe(st.stream_hls, st, {audioCodec:'mp4a.40.2', averageBitrate:112000, bitrate:113945});
    assert.equal(hls.codec,'AAC');
    assert.equal(hls.quality,'112 KBPS');
    assert.equal(describe('fallback.aac', st).quality,'LIVE');
    assert.equal(describe('unknown.m3u8', st).codec,'HLS');
    assert.equal(describe('https://stream.radioskonto.lv:8443/stereo', {}).codec,'AAC');
    assert.equal(describe('live.m4a', {}).quality,'LIVE');
});
test('one deadline per selection, no idle timers, bounded retries and cancellation', () => {
    const {session, tick, timers} = engine();
    const s = session(record), calls = [], open = () => calls.push(s.url);
    s.watch(open); s.watch(open);
    assert.equal(timers.size,1);
    s.playing();
    assert.equal(timers.size,0);
    assert.ok(s.recover(open));
    assert.equal(tick(),250);
    assert.deepEqual(calls,[record.stream_320]);
    for (const delay of [1000,2000,4000]) {
        assert.ok(s.recover(open));
        assert.equal(tick(),delay);
    }
    assert.equal(s.recover(open),false);
    s.watch(open); s.pause(); s.watch(open);
    assert.equal(timers.size,0);
    s.resume(); s.watch(open); s.close();
    assert.equal(timers.size,0);
    assert.equal(s.recover(open),false);
});
test('active mount is used for ICY, split UTF-8 titles survive and a failed status route is skipped', async () => {
    const window = {}, urls = [];
    const bytes = new TextEncoder().encode("noiseStreamTitle='Rīga - Dziesma';");
    vm.runInNewContext(read('radio-metadata.js'), {window, AbortController, setTimeout, clearTimeout, URL, TextDecoder,
        async fetch(url) {
            urls.push(url);
            if (url.endsWith('xsl')) return new Response(null, {status:404});
            return new Response(new ReadableStream({start(controller) {
                for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
                controller.close();
            }}));
        }
    });
    const mount = 'https://test.example/second';
    for (let i=0;i<2;i++) {
        const song = await window.rgRadioMetadata.fetch({stream_320:'https://test.example/first'}, undefined, mount);
        assert.equal(song.artist, 'Rīga');
        assert.equal(song.title, 'Dziesma');
    }
    assert.deepEqual(urls, ['https://test.example/status-json.xsl', mount, mount]);
});
test('visible mini keeps a single refresh and hiding it aborts the pending request', () => {
    const source = read('radio.js');
    const mini = {hidden:false}, timers = new Set(), signals = [];
    const c = vm.createContext({window:{}, document:{hidden:false, getElementById:()=>mini}, MK_LOW_SPEC:false,
        audio:{paused:false}, radioVisualsInactive:()=>true, AbortController, npGeneration:0,
        npInFlight:null, npTimer:null, npLastKey:'', npMetadataController:null, npStationLogo:'',
        stationLogoUrl:()=>'', deriveRRPrefix:s=>s.prefix, setNowUI(){}, npBlankTimer:0, airTimer:0, setTimeout:()=>0, clearTimeout(){},
        fetchNowForStation(st,signal){signals.push(signal); return new Promise(()=>{});},
        setInterval(fn){timers.add(fn);return fn;}, clearInterval(fn){timers.delete(fn);}
    });
    vm.runInContext(source.slice(source.indexOf('async function updateNowPlaying('),source.indexOf('function toggleMenu(')), c);
    c.startNowPlaying({prefix:'record'});
    c.syncMetadataPolling();
    assert.equal(timers.size,1);
    assert.equal(signals.length,1);
    mini.hidden = true; c.syncMetadataPolling();
    assert.equal(timers.size,0);
    assert.ok(signals[0].aborted);
    mini.hidden = false; c.syncMetadataPolling();
    assert.equal(signals.length,2);
    c.window.__mkRadioSupersededByLacitis = true; c.syncMetadataPolling();
    assert.ok(signals[1].aborted);
    assert.equal(timers.size,0);
});
test('compact responses share the upstream cache with legacy clients without leaking other tracks', async t => {
    const cache = new Map(), calls = [];
    const rows = [{id:1,track:{song:'One',image600:'https://images.example/1'}},{id:2,track:{song:'Two'}}];
    const old = globalThis.caches;
    globalThis.caches = {default:{match:req=>cache.get(req.url)?.clone(),put:(req,res)=>cache.set(req.url,res)}};
    t.after(()=>{if(old) globalThis.caches=old; else delete globalThis.caches;});
    let offline = false;
    t.mock.method(globalThis,'fetch',async target=>{
        calls.push(target);
        if (offline) return new Response(null,{status:429});
        return Response.json({result:target.includes('/now/') ? rows : {stations:[{id:1, title:'One', stream_hls:'r.m3u8',bg_image_mobile:'logo',unused:'x'}]}});
    });
    const get = path=>proxy.fetch(new Request('https://test.example/api/stations/'+path),{}, {waitUntil(){}});
    const catalogue = await (await get('?rg=compact')).json();
    assert.equal(catalogue.rg,1);
    assert.deepEqual(catalogue.result.stations,[{id:1,title:'One',stream_hls:'r.m3u8',cover:'logo'}]);
    assert.equal((await (await get('')).json()).result.stations[0].unused,'x');
    assert.deepEqual((await (await get('now/?rg_station=1')).json()).result,[rows[0]]);
    assert.deepEqual((await (await get('now/?rg_station=2')).json()).result,[rows[1]]);
    assert.deepEqual((await (await get('now/')).json()).result,rows);
    assert.deepEqual(calls,['https://www.radiorecord.ru/api/stations/','https://www.radiorecord.ru/api/stations/now/']);
    offline = true;
    for (const key of cache.keys()) if (key.includes('/fresh/')) cache.delete(key);
    const stale = await get('now/?rg_station=2');
    assert.equal(stale.headers.get('x-proxy-cache'),'stale');
    assert.deepEqual((await stale.json()).result,[rows[1]]);
});

test('provider-specific track IDs cannot send Latvian and world stations to Record', () => {
    const source = read('radio.js'), c = vm.createContext({});
    vm.runInContext(source.slice(source.indexOf('function deriveRRPrefix('),source.indexOf('function setNowUI(')), c);
    for (const group of ['latvija','world','gta','ehr']) {
        assert.equal(c.deriveRRPrefix({group,prefix:'record',id:1}),'');
    }
    assert.equal(c.deriveRRPrefix({group:'radiorecord',prefix:'rmx'}),'rmx');
});

test('discovery probes only visible stations once when the row is full and skips the playing stream', async () => {
    const source = read('radio.js'), seen = [];
    const current = {url:'on-air'}, other = {url:'second'};
    const c = vm.createContext({
        stationPickerSource:'featured', document:{hidden:false,getElementById:()=>({style:{display:'grid'}})},
        navigator:{onLine:true}, discoveryChecking:false, radioStreamURL:current.url, audio:{paused:false},
        stationsList:[current,other], featuredKeys:new Set([current.url,other.url]),
        discoveryVerified:[other], discoveryStations:[other,{url:'extra'}],
        DISCOVERY_SHOWN:2, discoveryLogoStations:()=>[current,other],
        radioStationKey:x=>x.url, stationStreamUrl:x=>x.url, refreshDiscoveryRail(){},
        radioHealth:{status:()=>'',check:async url=>seen.push(url)}
    });
    vm.runInContext(source.slice(source.indexOf('async function checkDiscoveryStations('),source.indexOf('function resumeDiscovery(')), c);
    await c.checkDiscoveryStations();
    assert.deepEqual(seen,['second']);
    c.document.hidden=true;
    await c.checkDiscoveryStations();
    assert.deepEqual(seen,['second']);
});
