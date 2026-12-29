"""Cut the ElevenLabs takes in source/takes into dist/assets/voice-*.mp3.

Usage: python3 source/cut_voices.py [target folder]. Needs NumPy and ffmpeg.
Times are the first and last word of every line, in seconds.
"""
import subprocess as sp
import sys
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist/assets'
sr = 44100
takes = {
    'voice-1': [('start', .08, 2.68), ('guide', 3.6, 5.86), ('guard', 7.12, 10.04), ('star', 11.25, 13.14),
                ('rainbow', 14, 14.98), ('troll', 16.21, 18.44), ('oak', 19.6, 21.38), ('crystal', 22.6, 24.8),
                ('chimes', 25.41, 26.91)],
    'voice-2': [('goblin', .08, 1.96), ('dragon', 2.88, 4.76), ('bridge', 5.91, 8.93), ('home', 9.68, 11.96),
                ('tickle', 12.64, 14.5), ('crown', 15.28, 16.99), ('meadow', 17.89, 18.84), ('forest', 19.76, 21),
                ('lake', 21.92, 23.06), ('hills', 23.92, 25.24), ('castle', 26.08, 27.46)],
    'voice-3': [('call', .16, 8.56), ('seeds', 9.28, 15.04), ('grown', 15.68, 20.48), ('forest12', 21.11, 28.96),
                ('guide12', 29.65, 33.68), ('notes', 34.24, 40.82), ('song', 41.44, 45.55)],
    'voice-4': [('stair', .08, 6.08), ('princess', 6.93, 12.72), ('key', 13.52, 19.12), ('book', 19.68, 25.6),
                ('ice', 26.38, 31.44), ('sea', 32.14, 37.44), ('cross', 38, 44.48), ('firstFlight', 44.8, 50)],
    'voice-5': [('callEcho', .21, 4.83), ('finale', 6.42, 13.39), ('wish', 14.55, 19.15), ('bells', 20.24, 24.99),
                ('secret', 26.24, 30.04), ('race', 31.2, 35.06), ('icewin', 36.16, 40.44), ('seawin', 41.12, 44.44)],
}
for take, lines in takes.items():
    raw = sp.check_output(['ffmpeg', '-v', 'error', '-i', str(root / 'source/takes' / (take + '.mp3')),
                           '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'])
    x = np.frombuffer(raw, '<f4').astype(float)
    n = sr // 100
    level = np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same'))
    # Cut at the quietest moment between two lines, then trim the silence.
    cuts = [0]
    for (_, _, end), (_, start, _) in zip(lines, lines[1:]):
        a, b = int(end * sr), int(start * sr)
        cuts.append(a + int(np.argmin(level[a:b])))
    cuts.append(len(x))
    for (name, _, _), a, b in zip(lines, cuts, cuts[1:]):
        loud = np.flatnonzero(level[a:b] > level[a:b].max() * .012)
        y = x[max(a, a + loud[0] - int(.04 * sr)):min(b, a + loud[-1] + int(.16 * sr))].copy()
        for part, seconds in ((y, .02), (y[::-1], .09)):
            k = int(seconds * sr)
            part[:k] *= np.linspace(0, 1, k)
        # Match the loudness of the other sounds and round off the peaks.
        y = .95 * np.tanh(y * .25 / np.sqrt(np.mean(y[np.abs(y) > .01] ** 2)))
        sp.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-',
                '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '80k', str(out / f'voice-{name}.mp3')],
               input=y.astype('<f4').tobytes(), check=True)
        print(f'{name:12s} {len(y) / sr:5.2f} s  edges {level[a]:.4f} {level[min(b, len(x) - 1)]:.4f}')
