/* One source policy for the whole catalogue. The audio element, DSP and UI
   belong to radio.js. This module never starts a second decoder or probe. */
(function () {
    'use strict';
    const isHls = url => /\.m3u8(?:[?#]|$)/i.test(url);
    const isRecord = station => station.group === 'radiorecord';
    function plan(station, status = () => '') {
        const {stream_320, stream_128, stream_hls, stream_64} = station;
        // The Record API names its 96 kb/s AAC endpoint "320". Its official
        // adaptive playlist also carries AAC-LC at ~112 kb/s. Never promote
        // an arbitrary HLS alternative over a known high-quality direct URL.
        const adaptive = isRecord(station) && isHls(stream_hls) &&
            (!stream_320 || /96\.aacp?(?:[?#]|$)/i.test(stream_320));
        const ordered = adaptive ? [stream_hls, stream_320, stream_128, stream_64]
                                 : [stream_320, stream_128, stream_hls, stream_64];
        const urls = [...new Set(ordered.filter(url => typeof url === 'string' && url.trim()))];
        const good = urls.filter(url => status(url) !== 'fail');
        return good.concat(urls.filter(url => !good.includes(url)));
    }

    // Short ffprobe samples from the fixed LV/EHR directory (2026-12-17).
    // Only exact, public, query-free URLs. These estimates are display hints,
    // never instructions to transcode, downshift or probe during playback.
    const samples = new Map([
        ['https://25593.live.streamtheworld.com/RADIO_ZET.mp3', ['MP3', 128]],
        ['https://c22.radioboss.fm:18318/stream', ['MP3', 128]],
        ['https://c34.radioboss.fm:8234/stream', ['MP3', 192]],
        ['https://chanson.hostingradio.ru:8041/chanson64.mp3', ['MP3', 64]],
        ['https://choco.hostingradio.ru:10010/fm', ['MP3', 256]],
        ['https://dfm.hostingradio.ru/dfm128.mp3', ['MP3', 128]],
        ['https://dor2server.streamr.ru:8000/dor_64_no', ['MP3', 64]],
        ['https://ep128.hostingradio.ru:8030/ep128', ['MP3', 128]],
        ['https://fm2inet.aliseplus.lv/', ['MP3', 256]],
        ['https://hitfm.hostingradio.ru/hitfm128.mp3', ['MP3', 128]],
        ['https://icecast-newradio.cdnvideo.ru/newradio3', ['MP3', 128]],
        ['https://icecast.radiofrance.fr/fip-midfi.mp3', ['MP3', 128]],
        ['https://icepool.silvacast.com/ESCRADIO.mp3', ['MP3', 128]],
        ['https://listen.openstream.co/4457/audio', ['MP3', 128]],
        ['https://listen.radio.tomsk.ru/vanya', ['MP3', 128]],
        ['https://listen.radio7.lv:2053/Radio7', ['MP3', 320]],
        ['https://live.dkradio.lv/01', ['AAC', 95]],
        ['https://live.njoyradio.lv/02', ['AAC', 191]],
        ['https://live.radioswh.lv:8443/goldmp3', ['MP3', 192]],
        ['https://live.radioswh.lv:8443/plusmp3', ['MP3', 192]],
        ['https://live.radioswh.lv:8443/rockmp3', ['MP3', 192]],
        ['https://live.radioswh.lv:8443/spinmp3', ['MP3', 192]],
        ['https://live.radioswh.lv:8443/swh_lv', ['MP3', 192]],
        ['https://live.radioswh.lv:8443/swhmp3', ['MP3', 192]],
        ['https://live.relaxfm.lv/02', ['AAC', 96]],
        ['https://live.relaxfm.lv/03', ['AAC', 96]],
        ['https://live.relaxfm.lv/06', ['AAC', 96]],
        ['https://live.relaxfm.lv/07', ['AAC', 96]],
        ['https://live.relaxfm.lv/08', ['AAC', 96]],
        ['https://live.xo.fm/xofm128', ['AAC', 128]],
        ['https://maximum.hostingradio.ru/maximum128.mp3', ['MP3', 128]],
        ['https://media-ssl.musicradio.com/CapitalTeesside', ['AAC', 50]],
        ['https://media-ssl.musicradio.com/SmoothLondonMP3', ['MP3', 128]],
        ['https://muste.latvijasradio.lv/shoutcast/mp4:lr1a.stream/playlist.m3u8', ['AAC', 126]],
        ['https://muste.latvijasradio.lv/shoutcast/mp4:lr2a.stream/playlist.m3u8', ['AAC', 157]],
        ['https://muste.latvijasradio.lv/shoutcast/mp4:lr3a.stream/playlist.m3u8', ['AAC', 189]],
        ['https://muste.latvijasradio.lv/shoutcast/mp4:naba.stream/playlist.m3u8', ['AAC', 126]],
        ['https://nashe.streamr.ru/nashe-128.mp3', ['MP3', 128]],
        ['https://nashe1.hostingradio.ru/jazz-128.mp3', ['MP3', 128]],
        ['https://orfeyfm.hostingradio.ru:8034/orfeyfm128.mp3', ['MP3', 128]],
        ['https://play.radioking.io/nordic-chillout-radio/736489', ['AAC', 64]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_2000_X.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_DANCE.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_DARBAM.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_FESTIVALU_HITI.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_FRESH.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_IDEAL_MUSIC.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_KOOL.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_LATVIESU_HITI.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_LIDO_GARSU_HITI.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_LMT_STRAUME.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_PARTY_SERVICE.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_PIE_STURES.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_PLUS.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_RU_REMIXES.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_RU_TOP_40.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SEZONAS_STRIMS_01.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS_GOLD.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS_HIPHOP_RNB.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS_ROCK.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPER_HITS_CHILLOUT.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_TIKTOK_HITS.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_TOP_40.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_DEJU_HITI.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_LV_REPS.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_ZELTA_HITI.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM.mp3', ['MP3', 128]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM_LATVIJA_DISCO.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_LATVIJA_FM_70_80_90S.mp3', ['MP3', 112]],
        ['https://playerservices.streamtheworld.com/api/livestream-redirect/SUPERHITS_SUPER_DANCE.mp3', ['MP3', 112]],
        ['https://radio.powerfm.lv:8000/;stream.mp3', ['MP3', 192]],
        ['https://radio.vaticannews.va/stream-lv', ['MP3', 128]],
        ['https://radio2.vip-radios.fm:18068/stream-128kmp3-CafeSoulside', ['MP3', 128]],
        ['https://radioshahab.stream.laut.fm/radioshahab', ['MP3', 128]],
        ['https://radioviens.lv/live', ['MP3', 256]],
        ['https://rs202-krk.rmfstream.pl/RMFFM48', ['AAC', 48]],
        ['https://s3.radio.co/s216811754/listen', ['MP3', 192]],
        ['https://silverrain.hostingradio.ru/silver128.mp3', ['MP3', 128]],
        ['https://starfm.live.advailo.com/audio/mp3/icecast.audio', ['MP3', 128]],
        ['https://stream.ehrhiti.lv:8000/Stream_78.mp3', ['MP3', 112]],
        ['https://stream.gradio.lv/gradio-one.mp4a', ['AAC', 129]],
        ['https://stream.gradio.lv/gradio.mp3', ['MP3', 320]],
        ['https://stream.newdanceradio.lv/mp3_192', ['MP3', 192]],
        ['https://stream.pmr.lt/pmr.mp3', ['MP3', 192]],
        ['https://stream.radiojar.com/hcrb063nn3quv', ['MP3', 128]],
        ['https://stream.radioliepaja.lv/live/playlist.m3u8', ['AAC', 128]],
        ['https://stream.radionemiers.com/nmrs/playlist.m3u8', ['AAC', 128]],
        ['https://stream.radioskonto.lv:8443/stereo', ['AAC', 127]],
        ['https://stream.radioskontoplus.lv:8443/st128', ['AAC', 129]],
        ['https://stream.radiotev.lv:8443/radiov', ['AAC', 129]],
        ['https://stream.rcs.revma.com/f31w7e0fveuvv', ['AAC', 89]],
        ['https://streaming.live365.com/b05055_128mp3', ['MP3', 192]],
        ['https://streamssl.chilltrax.com/;', ['MP3', 128]],
        ['https://topradio.live.advailo.com/topradio/mp3/icecast.audio', ['MP3', 128]],
        ['https://www.radio1.lv:8000/stream.aac', ['AAC', 193]],
        // the rest of Latvia (2026-12-23)
        ['https://kurzemesradio.lv:8443/?type=http', ['MP3', 192]],
        ['https://streams.chillaxfm.lv/chillaxfm', ['AAC', 193]],
        ['https://live.dkradio.lv/02', ['AAC', 178]],
        ['https://dreamsiteradiocp2.com/proxy/rmlatvia?mp=/stream', ['MP3', 192]],
        ['https://streams.radioskonto.lv:8443/skonto-hiti', ['AAC', 192]],
        ['https://streams.radioskonto.lv:8443/skonto-70-80-90', ['AAC', 191]],
        ['https://streams.radioskonto.lv:8443/radioskontolv', ['AAC', 192]],
        ['https://streams.radioskonto.lv:8443/skonto-chill', ['AAC', 129]],
        ['https://streams.radioskonto.lv:8443/skontons', ['AAC', 128]],
        ['https://streams.radioskonto.lv:8443/lounge-private', ['AAC', 129]],
        ['https://streams.radiotev.lv:8443/lv', ['AAC', 192]],
        ['https://streams.radiotev.lv:8443/dance', ['AAC', 192]],
        ['https://radioenergy.lv:8000/;stream.mp3', ['MP3', 192]],
        ['https://radioenergy.lv:9000/;stream.mp3', ['MP3', 192]],
        ['https://stream.ehrhiti.lv:8000/Stream_89.mp3', ['MP3', 96]],
        ['https://live.njoyradio.lv/01', ['AAC', 192]],
        ['https://stream.lustigsradio.lv/live', ['AAC', 128]],
        ['https://radio.xradio.vip/stream', ['MP3', 128]],
        ['https://dunaburgfm.s02.radio-tochka.com:1345/stream', ['MP3', 128]],
        ['https://myradio24.org/97045', ['MP3', 256]],
        ['https://myradio24.org/65462', ['MP3', 128]],
        ['https://stream.zeno.fm/geuwghjjyjjtv', ['MP3', 128]],
        ['https://listen.radioking.com/radio/672094/stream/736492', ['MP3', 192]],
        ['https://s10.webradio-hosting.com/proxy/fredradiolv/stream', ['MP3', 128]],
        ['https://stream.tligradio.org/listen/latvian/radio.mp3', ['MP3', 128]],
    ]);

    function describe(url, station, level) {
        const path = url.split(/[?#]/)[0].toLowerCase();
        const hls = isHls(url) || station?.stream_hls === url;
        const id = String(level?.audioCodec || '').toLowerCase();
        let codec = '';
        if (/^mp4a\.40\.(2|5|29)$/.test(id)) codec = 'AAC';
        else if (/^(mp3|mp4a\.(69|6b))$/.test(id)) codec = 'MP3';
        else if (/^(flac|opus|vorbis)$/.test(id)) codec = id.toUpperCase();
        else if (!hls) {
            if (/\.aacp?$/.test(path)) codec = 'AAC';
            else if (/\.mp3$/.test(path)) codec = 'MP3';
            else if (/\.flac$/.test(path)) codec = 'FLAC';
            else if (/\.opus$/.test(path)) codec = 'OPUS';
            else if (/\.ogg$/.test(path)) codec = 'OGG';
            else if (/\.m4a$/.test(path)) codec = 'M4A';
        }
        // Directory data belongs only to its own address. Do not copy its
        // advertised rate onto another URL when switching to a fallback.
        const primary = url === (station?.stream_320 || station?.stream_128);
        const advertised = primary && !hls ? String(station?.codec || '').toUpperCase() : '';
        if (!codec && /^(AAC\+?|MP3|OPUS|FLAC|VORBIS|OGG)$/.test(advertised)) codec = advertised;
        const sample = samples.get(url);
        if (!codec && sample) codec = sample[0];
        const bits = level?.averageBitrate || level?.bitrate;
        const rate = bits ? Math.round(bits / 1000) : primary && !hls ? Number(station?.bitrate) : 0;
        const quality = rate > 0 && rate < 10000 ? rate + ' KBPS'
            : sample && sample[0] === codec ? '~' + sample[1] + ' KBPS' : hls ? 'HLS' : 'LIVE';
        return {codec:codec || (hls ? 'HLS' : 'AUDIO'), quality};
    }

    // A session owns all attempts for one user selection. One-shot deadlines
    // are armed only while connecting or buffering, never during stable play.
    function session(station, status) {
        const urls = plan(station, status);
        let index = 0, reconnects = 0, connected = false, startedAt = 0;
        let timer = 0, closed = false, paused = false;
        function clear() { clearTimeout(timer); timer = 0; }
        function deadline(ms, fn) {
            clear();
            if (closed || paused) return;
            timer = setTimeout(() => {
                timer = 0;
                if (!closed && !paused) fn();
            }, ms);
        }
        return {
            station, urls, failed:false,
            get url() { return urls[index]; },
            get paused() { return paused; },
            clear,
            watch(fn) { if (!timer) deadline(15000, fn); },
            playing() {
                clear();
                connected = true;
                startedAt = Date.now();
            },
            pause() { paused = true; clear(); },
            resume() { paused = false; },
            close() { closed = true; clear(); },
            // Never play a lower tier in parallel to measure it.
            recover(reopen) {
                if (closed || paused) return false;
                clear();
                if (startedAt && Date.now() - startedAt > 30000) reconnects = 0;
                startedAt = 0;
                if (index + 1 < urls.length) {
                    index++;
                    deadline(250, reopen);
                } else if (connected && !station.gta && reconnects < 3) {
                    deadline(1000 * (2 ** reconnects++), reopen);
                } else return false;
                return true;
            }
        };
    }
    window.RGStationEngine = {plan, describe, session, isHls};
})();
