# Konfektes: writes the candidate patches (4 per event) next to this file; render with the game-sfx skill's sfx.py.
# Palette (sfx/SOUND_STYLE.md): soft and sweet, C major pentatonic, recorded pops and felt, dark kalimba/marimba plucks,
# sine bubbles; no square, saw or bright clicks; one small warm room; low-pass every layer at 6.5 kHz.
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
S = '../../sources/'
LP = [{"type": "lowpass", "cutoff": 6500}]

def pl(note, at=0.0, decay=0.5, gain=0, bright=0.3):
    return {"wave": "pluck", "freq": note, "at": [at], "pluck": {"decay": decay, "brightness": bright, "position": 0.2}, "gain_db": gain, "filters": LP}
def smp(f, gain=0, at=0.0, hp=120, lp=3500, rate=None):
    l = {"wave": "sample", "file": S + f, "at": [at], "gain_db": gain, "filters": [{"type": "highpass", "cutoff": hp}, {"type": "lowpass", "cutoff": lp}]}
    return l
NOTES = [130.8 * 2 ** (o + s / 12) for o in range(-2, 4) for s in (0, 2, 4, 7, 9)]
def snap(f): return round(min(NOTES, key=lambda n: abs(n - f) / n), 1)   # every glide starts and ends on a note of the key
def bub(f0, f1, dur=0.06, gain=0, at=0.0):
    f0, f1 = snap(f0), snap(f1)
    return {"wave": "sine", "freq": [[0, f0], [dur, f1]], "at": [at], "env": {"attack": 0.002, "hold": 0.01, "release": dur + 0.02, "curve": 2.5}, "partials": [[1, 0, 1], [2, -16, 0.5]], "gain_db": gain}
def puff(gain=-14, lp=1800, rel=0.04, at=0.0):
    return {"wave": "noise", "at": [at], "env": {"attack": 0.001, "release": rel, "curve": 2}, "filters": [{"type": "highpass", "cutoff": 300}, {"type": "lowpass", "cutoff": lp}], "gain_db": gain}
def mode(mat, f, gain=0, at=0.0, hard=0.3):
    return {"modes": mat, "freq": f, "at": [at], "strike": {"hardness": hard, "position": 0.3}, "damping": 1.2, "gain_db": gain, "filters": LP}
def tri(note, at=0.0, hold=0.2, rel=0.6, gain=-12):
    return {"wave": "triangle", "freq": note, "at": [at], "env": {"attack": 0.06, "hold": hold, "release": rel}, "filters": [{"type": "lowpass", "cutoff": 1400}], "gain_db": gain}

TIER = {'moment': -18, 'game': -21, 'soft': -23, 'ui': -25, 'tiny': -27}
P = {}
def add(name, desc, layers, tier, dur, verb=0.08):
    P[name] = {"name": name, "description": desc, "layers": layers,
               "master": {"lufs": TIER[tier], "peak_db": -1, "highpass": 60, "reverb": {"mix": verb, "decay": 0.45 if verb < 0.11 else 0.7}},
               "key": "C major pentatonic", "expect": {"duration": [dur[0], dur[1] + 0.2 if dur[1] < 2 else 6]}}

# select: a candy is touched (very often)
add('select_a', 'OGA pop2 a step lower, felt-soft', [smp('pop2.wav', lp=3000)], 'ui', [0.03, 0.4])
add('select_b', 'Tiny sine bubble 500->700 Hz', [bub(500, 700, 0.04)], 'ui', [0.03, 0.3])
add('select_c', 'Kenney uiclick2, low-passed', [smp('uiclick2.wav', lp=2500)], 'ui', [0.03, 0.3])
add('select_d', 'Soft marimba tap G5', [mode('wood_bar', 784, hard=0.2)], 'ui', [0.03, 0.4])
# no: a swap that is not allowed
add('no_a', 'Cushion bonk: sine 200->120 Hz with a cloth slap', [{"wave": "sine", "freq": [[0, 200], [0.1, 120]], "env": {"attack": 0.003, "release": 0.13, "curve": 2.5}}, puff(-10, 900)], 'soft', [0.06, 0.4])
add('no_b', 'Kenney soft impact, low', [smp('soft_1.wav', lp=2000)], 'soft', [0.05, 0.5])
add('no_c', 'Two soft marimba notes falling E5 -> C5', [mode('wood_bar', 659, hard=0.2), mode('wood_bar', 523, -2, at=0.08, hard=0.2)], 'soft', [0.1, 0.6])
add('no_d', 'Dull wooden box knock A3', [mode('wood_plate', 220, hard=0.25)], 'soft', [0.05, 0.5])
# match: candies pop (the game pitches it by the chain)
add('match_a', 'OGA pop4 + a sugar crunch of carpet', [smp('pop4.wav'), smp('carpet_1.wav', -12, lp=2500)], 'game', [0.05, 0.5])
add('match_b', 'Bubble pop 380->620 Hz + felt puff', [bub(380, 620, 0.06), puff()], 'game', [0.05, 0.4])
add('match_c', 'Kalimba C5 + a soft pop', [pl('C5', decay=0.35), smp('pop6.wav', -6)], 'game', [0.1, 0.8])
add('match_d', 'Two bubbles a fifth apart (C5, G5), 30 ms', [bub(523, 700, 0.05), bub(784, 1000, 0.05, -4, 0.03)], 'game', [0.05, 0.4])
# special: a big striped / bomb candy goes off
add('special_a', 'Low soft whoomp (sine 140->70) + pop + carpet swish', [{"wave": "sine", "freq": [[0, 140], [0.25, 70]], "env": {"attack": 0.005, "release": 0.3}}, smp('pop4.wav', -4), smp('carpet_2.wav', -8, lp=2500)], 'game', [0.2, 0.9])
add('special_b', 'Kalimba chord C5 E5 G5 strummed + low whoomp', [pl('C5', 0, 0.6), pl('E5', 0.03, 0.6, -1), pl('G5', 0.06, 0.6, -2), {"wave": "sine", "freq": [[0, 120], [0.2, 70]], "env": {"attack": 0.005, "release": 0.25}, "gain_db": -6}], 'game', [0.3, 1.2], 0.12)
add('special_c', 'Three bubbles rising C5 E5 G5', [bub(523, 650, 0.05), bub(659, 820, 0.05, -2, 0.05), bub(784, 980, 0.05, -3, 0.1)], 'game', [0.15, 0.6])
add('special_d', 'Kenney soft heavy thud + kalimba G5', [smp('softheavy_2.wav', lp=2500), pl('G5', 0.02, 0.5, -4)], 'game', [0.2, 0.9])
# land: candies settle (often, quiet)
add('land_a', 'Felt tap: Kenney soft impact, very short', [smp('soft_3.wav', lp=1800)], 'tiny', [0.03, 0.4])
add('land_b', 'Tiny low bubble 260->200', [bub(260, 200, 0.04)], 'tiny', [0.03, 0.3])
add('land_c', 'Carpet brush, short', [smp('carpet_4.wav', lp=2000)], 'tiny', [0.03, 0.4])
add('land_d', 'Soft wood tap C4', [mode('wood_plate', 262, hard=0.15)], 'tiny', [0.03, 0.4])
# star: a star earned
add('star_a', 'Kalimba E6 + G6, dark', [pl('E6', 0, 0.6), pl('G6', 0.07, 0.7, -2)], 'game', [0.3, 1.2], 0.12)
add('star_b', 'Glass tap C6, soft', [mode('glass', 1046, hard=0.15)], 'game', [0.3, 1.6], 0.12)
add('star_c', 'Marimba G5 -> C6', [mode('wood_bar', 784, hard=0.2), mode('wood_bar', 1046, -1, 0.08, 0.2)], 'game', [0.15, 0.8])
add('star_d', 'Ceramic bell C6 over a kalimba G5', [mode('ceramic', 1046, -2, hard=0.2), pl('G5', 0, 0.5, -3)], 'game', [0.2, 1.2], 0.12)
# goal: a goal done, jelly cleared, beans out
add('goal_a', 'Kalimba C5 E5 G5 C6 rising, 70 ms', [pl('C5', 0, 0.6), pl('E5', 0.07, 0.6, -1), pl('G5', 0.14, 0.6, -2), pl('C6', 0.21, 0.8, -2)], 'game', [0.4, 1.6], 0.12)
add('goal_b', 'Marimba G5 C6 + bubble', [mode('wood_bar', 784, hard=0.2), mode('wood_bar', 1046, 0, 0.1, 0.2), bub(600, 900, 0.05, -6)], 'game', [0.2, 0.9])
add('goal_c', 'Two bubbles and a kalimba C6', [bub(523, 700, 0.05), bub(659, 880, 0.05, -2, 0.06), pl('C6', 0.12, 0.6, -2)], 'game', [0.3, 1.2])
add('goal_d', 'Kenney maximize8, low-passed + kalimba G5', [smp('maximize8.wav', -4, lp=3000), pl('G5', 0.1, 0.6, -2)], 'game', [0.3, 1.2])
# gold: extra moves found
add('gold_a', 'Kalimba A5 -> E6', [pl('A5', 0, 0.5), pl('E6', 0.08, 0.6, -2)], 'game', [0.2, 1.2])
add('gold_b', 'Soft glass pair G5 C6', [mode('glass', 784, -2, hard=0.15), mode('glass', 1046, -3, 0.08, 0.15)], 'game', [0.3, 1.6], 0.12)
add('gold_c', 'Marimba roll C6 x3 quiet', [mode('wood_bar', 1046, 0, 0, 0.2), mode('wood_bar', 1046, -3, 0.06, 0.2), mode('wood_bar', 1046, -6, 0.12, 0.2)], 'game', [0.15, 0.8])
add('gold_d', 'Pop + kalimba E6', [smp('pop7.wav', -2), pl('E6', 0.03, 0.6, -2)], 'game', [0.2, 1.2])
# win: level done
add('win_a', 'OGA cozy clear jingle (as in the cat game)', [smp('cozy_clear_jingle.wav', hp=60, lp=7000)], 'moment', [1, 4], 0.1)
add('win_b', 'Harp arpeggio C5 E5 G5 C6 over a soft C3 pad', [pl('C5', 0, 1.1), pl('E5', 0.09, 1.1, -1), pl('G5', 0.18, 1.1, -2), pl('C6', 0.27, 1.2, -3), tri('C3', 0, 0.3, 0.8)], 'moment', [1, 2.5], 0.12)
add('win_c', 'Marimba tune G5 A5 C6 E6 C6, 110 ms', [mode('wood_bar', 784, 0, 0, 0.2), mode('wood_bar', 880, 0, 0.11, 0.2), mode('wood_bar', 1046, 0, 0.22, 0.2), mode('wood_bar', 1318, -1, 0.33, 0.2), mode('wood_bar', 1046, 0, 0.5, 0.2), tri('C4', 0, 0.3, 0.6, -14)], 'moment', [0.6, 2], 0.1)
add('win_d', 'Kalimba C5 G5 E6 then C6 + C4, and bubbles', [pl('C5', 0, 0.8), pl('G5', 0.1, 0.8, -1), pl('E6', 0.2, 0.8, -2), pl('C6', 0.36, 1.2, -1), pl('C4', 0.36, 1.2, -6), bub(700, 1000, 0.05, -8, 0.36)], 'moment', [0.8, 2.5], 0.12)
# rush: leftover moves turn into points (one per move, the game pitches it up)
add('rush_a', 'Kalimba C5, short', [pl('C5', 0, 0.25)], 'soft', [0.08, 0.6])
add('rush_b', 'Bubble 520->680', [bub(520, 680, 0.04)], 'soft', [0.03, 0.3])
add('rush_c', 'Marimba C5', [mode('wood_bar', 523, hard=0.2)], 'soft', [0.05, 0.5])
add('rush_d', 'Pop + quiet kalimba C5', [smp('pop9.wav', -2), pl('C5', 0, 0.25, -6)], 'soft', [0.05, 0.6])
# lose: out of moves
add('lose_a', 'Kalimba falling G4 -> E4 -> C4, slow', [pl('G4', 0, 0.7), pl('E4', 0.18, 0.7, -1), pl('C4', 0.36, 1.0, -2)], 'soft', [0.6, 2])
add('lose_b', 'Marimba E4 -> C4, soft', [mode('wood_bar', 330, hard=0.15), mode('wood_bar', 262, -1, 0.2, 0.15)], 'soft', [0.3, 1])
add('lose_c', 'Low sine sigh 300->220 Hz', [{"wave": "sine", "freq": [[0, 300], [0.4, 220]], "env": {"attack": 0.02, "hold": 0.15, "release": 0.35}}], 'soft', [0.3, 1])
add('lose_d', 'Soft thud + kalimba C4', [smp('softheavy_1.wav', -4, lp=2000), pl('C4', 0.05, 0.9, -2)], 'soft', [0.3, 1.5])
# close: so close (a near miss, +5 moves offered)
add('close_a', 'Kalimba E5 -> G5, gentle question', [pl('E5', 0, 0.6), pl('G5', 0.15, 0.7, -1)], 'soft', [0.3, 1.3])
add('close_b', 'Marimba C5 E5 G5 quick', [mode('wood_bar', 523, 0, 0, 0.2), mode('wood_bar', 659, 0, 0.07, 0.2), mode('wood_bar', 784, 0, 0.14, 0.2)], 'soft', [0.2, 0.9])
add('close_c', 'Bubble pair rising', [bub(440, 560, 0.05), bub(587, 760, 0.05, -2, 0.09)], 'soft', [0.1, 0.5])
add('close_d', 'Kalimba A4 -> D5 over a C3 pad', [pl('A4', 0, 0.6), pl('D5', 0.16, 0.8, -1), tri('C3', 0, 0.2, 0.5, -14)], 'soft', [0.4, 1.5])
# bomb: the timer bomb went off (a fail)
add('bomb_a', 'Low soft boom: sine 90->45 + carpet whoosh', [{"wave": "sine", "freq": [[0, 90], [0.35, 45]], "env": {"attack": 0.005, "release": 0.45}, "drive": 0.4}, smp('carpet_0.wav', -6, lp=1500)], 'soft', [0.3, 1])
add('bomb_b', 'Kenney soft heavy, dark', [smp('softheavy_4.wav', lp=1500)], 'soft', [0.2, 1])
add('bomb_c', 'Pillow thump + falling kalimba C4', [{"wave": "sine", "freq": [[0, 120], [0.2, 60]], "env": {"attack": 0.004, "release": 0.25}}, pl('C4', 0.1, 0.8, -4)], 'soft', [0.3, 1.2])
add('bomb_d', 'Wood box knock A2 + noise puff', [mode('wood_plate', 110, hard=0.3), puff(-8, 1200, 0.15)], 'soft', [0.2, 0.9])
# lock: a lock (wrapper) breaks
add('lock_a', 'Kenney light wood, short', [smp('woodlight_1.wav', lp=3000)], 'soft', [0.03, 0.4])
add('lock_b', 'Ceramic tick E5', [mode('ceramic', 659, hard=0.2)], 'soft', [0.05, 0.6])
add('lock_c', 'Plank tap + small pop', [smp('plank_2.wav', -2, lp=2500), smp('pop3.wav', -6)], 'soft', [0.05, 0.6])
add('lock_d', 'Marimba E5 dead short', [mode('wood_bar', 659, hard=0.3)], 'soft', [0.03, 0.4])
# choc: chocolate breaks or spreads
add('choc_a', 'Soft crunch: two carpet brushes 30 ms apart', [smp('carpet_3.wav', lp=2200), smp('carpet_1.wav', -3, 0.03, lp=2200)], 'soft', [0.05, 0.6])
add('choc_b', 'Kenney generic soft, dull', [smp('generic_2.wav', lp=1800)], 'soft', [0.05, 0.6])
add('choc_c', 'Squish: sine 220->160 + felt puff', [{"wave": "sine", "freq": [[0, 220], [0.08, 160]], "env": {"attack": 0.003, "release": 0.1}}, puff(-8, 1400, 0.06)], 'soft', [0.05, 0.4])
add('choc_d', 'Wood plank snap, low', [smp('plank_4.wav', lp=2000)], 'soft', [0.05, 0.6])
# ice: ice cracks (or goes)
add('ice_a', 'Glass tap E6, very soft', [mode('glass', 1318, hard=0.1)], 'soft', [0.2, 1.4], 0.1)
add('ice_b', 'Ceramic G5 + carpet crunch', [mode('ceramic', 784, -2, hard=0.2), smp('carpet_2.wav', -8, lp=3000)], 'soft', [0.05, 0.8])
add('ice_c', 'Kalimba E6 short + a pop', [pl('E6', 0, 0.3), smp('pop8.wav', -6)], 'soft', [0.1, 0.8])
add('ice_d', 'Kenney light wood + glass G6 quiet', [smp('woodlight_3.wav', lp=3000), mode('glass', 1568, -10, hard=0.1)], 'soft', [0.05, 1.2])
# crumb: a block's edge chips off
add('crumb_a', 'Tiny carpet brush', [smp('carpet_0.wav', lp=2000)], 'tiny', [0.03, 0.4])
add('crumb_b', 'Tiny pop', [smp('pop1.wav', lp=2500)], 'tiny', [0.03, 0.4])
add('crumb_c', 'Soft wood tick G4', [mode('wood_bar', 392, hard=0.2)], 'tiny', [0.03, 0.4])
add('crumb_d', 'Felt puff', [puff(0, 1500, 0.05)], 'tiny', [0.03, 0.3])
# sticker: a word sticker lands over the board
add('sticker_a', 'Carpet swish + kalimba G5', [smp('carpet_1.wav', lp=2500), pl('G5', 0.05, 0.5, -3)], 'soft', [0.2, 0.9])
add('sticker_b', 'Bubble 400->700 + pop', [bub(400, 700, 0.07), smp('pop6.wav', -6, 0.03)], 'soft', [0.05, 0.5])
add('sticker_c', 'Kenney rollover6, low-passed', [smp('rollover6.wav', lp=3000)], 'soft', [0.05, 0.5])
add('sticker_d', 'Marimba G5 C6 quick', [mode('wood_bar', 784, 0, 0, 0.2), mode('wood_bar', 1046, -1, 0.06, 0.2)], 'soft', [0.1, 0.6])

# v2 (2026-12-07, after the first listen): noise, carpet and low sweeps read as farts; the liked ones are bubbles
# (match_d, special_c, close_c, rush_b), marimba (win_c, goal_b, no_c, lose_b) and glass/ceramic (star_b, lock_b, ice_d)
add('bomb_e', 'Marimba falling G5 E5 C5, quick, a soft "oh no"', [mode('wood_bar', 784, 0, 0, 0.2), mode('wood_bar', 659, -1, 0.07, 0.2), mode('wood_bar', 523, -2, 0.14, 0.2)], 'soft', [0.2, 0.9])
add('bomb_f', 'Bubbles falling G5 E5 C5', [bub(784, 659, 0.05), bub(659, 523, 0.05, -2, 0.07), bub(523, 440, 0.06, -3, 0.14)], 'soft', [0.15, 0.6])
add('bomb_g', 'Glass pair C6 + G5 together, then marimba C5', [mode('glass', 1046, -4, 0, 0.15), mode('glass', 784, -4, 0, 0.15), mode('wood_bar', 523, 0, 0.1, 0.2)], 'soft', [0.2, 1.6], 0.1)
add('bomb_h', 'Ceramic E5 + bubble burst rising (a pop, not a boom)', [mode('ceramic', 659, -2, 0, 0.2), bub(523, 784, 0.05, -2, 0.02), bub(659, 1046, 0.05, -5, 0.06)], 'soft', [0.15, 0.9])
add('choc_e', 'Marimba D5, dead short (a snap of a bar)', [dict(mode('wood_bar', 587, 0, 0, 0.3), damping=3)], 'soft', [0.03, 0.5])
add('choc_f', 'Ceramic A4 tick + small bubble', [mode('ceramic', 440, 0, 0, 0.2), bub(392, 523, 0.04, -6, 0.01)], 'soft', [0.05, 0.8])
add('choc_g', 'Wood box knock G4', [mode('wood_plate', 392, 0, 0, 0.2)], 'soft', [0.03, 0.5])
add('choc_h', 'Ceramic C5 tick, darker sister of lock_b', [mode('ceramic', 523, 0, 0, 0.2)], 'soft', [0.05, 0.8])
add('sticker_e', 'Two bubbles rising E5 G5', [bub(523, 659, 0.05), bub(659, 784, 0.05, -2, 0.06)], 'soft', [0.1, 0.5])
add('sticker_f', 'Glass G5 soft tap', [mode('glass', 784, 0, 0, 0.12)], 'soft', [0.2, 1.6], 0.1)
add('sticker_g', 'Marimba C6 + bubble', [mode('wood_bar', 1046, 0, 0, 0.2), bub(659, 880, 0.05, -4, 0.03)], 'soft', [0.1, 0.6])
add('sticker_h', 'Bubble + glass C6 sparkle, quiet', [bub(587, 784, 0.05), mode('glass', 1046, -8, 0.04, 0.12)], 'soft', [0.1, 1.6], 0.1)

for n, p in P.items():
    for l in p["layers"]:   # sine sweeps too
        if l.get("wave") == "sine" and isinstance(l.get("freq"), list): l["freq"] = [[t, snap(f)] for t, f in l["freq"]]
    json.dump(p, open(os.path.join(HERE, n + '.json'), 'w'), indent=1)
print(len(P), 'patches')
