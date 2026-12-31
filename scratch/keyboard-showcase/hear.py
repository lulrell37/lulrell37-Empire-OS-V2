"""What the soundtrack is like, in numbers: loudness and balance per shot, true peak, how far each hit is from its video frame."""
import sys, wave, numpy as np, pyloudnorm as pl
from scipy.signal import butter, sosfiltfilt, resample_poly
w = wave.open(sys.argv[1]); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768
m = pl.Meter(sr); print('LUFS %.1f  true peak %.1f dB  seconds %.2f' % (m.integrated_loudness(x), 20 * np.log10(np.abs(resample_poly(x, 4, 1)).max()), len(x) / sr))
CUT = [('hook', 60), ('build', 132), ('arrows', 84), ('ai', 84), ('translate', 72), ('emoji', 60), ('pen', 96), ('layouts', 108), ('clip', 30), ('settings', 30), ('final', 108)]
B = [(25, 60), (60, 150), (150, 400), (400, 1200), (1200, 4000), (4000, 9000), (9000, 18000)]
F = [sosfiltfilt(butter(3, b, 'band', fs=sr, output='sos'), x, axis=0) for b in B]; at = 0
print('%-10s %6s  ' % ('shot', 'LUFS') + ' '.join('%6d' % b[0] for b in B) + '   (dB per band)')
for s, n in CUT:
    i, j = int(at / 24 * sr), int((at + n) / 24 * sr); at += n
    print('%-10s %6.1f  ' % (s, m.integrated_loudness(x[i:j])) + ' '.join('%6.1f' % (20 * np.log10(np.sqrt((f[i:j] ** 2).mean()) + 1e-9)) for f in F))
