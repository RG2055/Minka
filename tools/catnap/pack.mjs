// Kaķu miegs: rendered WAVs (sfx/preview/catnap, from sfx/patches/catnap via the game-sfx skill) -> mono Opus for the game.
// A loop is written with PAD seconds of itself on each side (its tail before, its head after): Opus smears the first
// and last frame, so the game loops only the inner part (AudioBufferSourceNode loopStart = PAD, loopEnd = duration - PAD).
// node tools/catnap/pack.mjs SRC.wav OUT.opus [loop]
import { execFileSync } from 'node:child_process';
const [src, out, loop] = process.argv.slice(2), PAD = 0.25;
const L = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]).toString();
const cut = loop ? ['-stream_loop', '2', '-i', src, '-ss', String(L - PAD), '-t', String(L + 2 * PAD)] : ['-i', src];
execFileSync('ffmpeg', ['-v', 'error', '-y', ...cut, '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', loop ? '32k' : '48k', '-application', 'audio', out]);
console.log(out, loop ? 'loop ' + L.toFixed(2) + ' s + 2 x ' + PAD + ' s pad' : L.toFixed(2) + ' s');
