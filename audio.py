import numpy as np
from scipy.io import wavfile

SR = 48000
DUR = 41.00
N = int(round(DUR * SR))
t_arr = np.arange(N) / SR

music = np.zeros((N, 2), dtype=np.float32)
sfx = np.zeros((N, 2), dtype=np.float32)

def add_sig(buf, t0, sig, gain=1.0, pan=0.0):
    i0 = int(round(t0 * SR))
    if i0 >= N: return
    L = min(len(sig), N - i0)
    if L <= 0: return
    gl = gain * np.sqrt(0.5 * (1.0 - pan))
    gr = gain * np.sqrt(0.5 * (1.0 + pan))
    buf[i0:i0+L, 0] += sig[:L] * gl
    buf[i0:i0+L, 1] += sig[:L] * gr

def pluck(freq, dur=0.45):
    n = int(SR * dur)
    tt = np.arange(n) / SR
    env = np.exp(-tt * 7.5) * (1 - np.exp(-tt * 220))
    return ((np.sin(2*np.pi*freq*tt) + 0.35*np.sin(4*np.pi*freq*tt) + 0.12*np.sin(6*np.pi*freq*tt)) * env).astype(np.float32)

def pad_chord(freqs, dur, atk=0.35, rel=0.45):
    n = int(SR * dur)
    tt = np.arange(n) / SR
    sig = np.zeros(n, dtype=np.float32)
    for f in freqs:
        sig += np.sin(2*np.pi*f*tt) + 0.25*np.sin(2*np.pi*f*1.003*tt)
    env = np.minimum(1.0, tt / max(atk, 0.01)) * np.minimum(1.0, (dur - tt) / max(rel, 0.01))
    return (sig / max(1, len(freqs)) * env).astype(np.float32)

# Cold-War minor suspense pizzicato bass & moody strings (0.0 - 37.2s)
# Shifts to bright ironic major mall-muzak bell chord at 37.45s ("A shopping center takes its place. Hessco's.")!
bass_notes = [110.0, 110.0, 130.81, 123.47, 98.0, 98.0, 110.0, 146.83] # A2 minor
t = 0.0
step = 0
while t < 37.0:
    if not (26.7 <= t <= 28.2): # quiet solemn pause on "Then he dies,"
        f = bass_notes[step % len(bass_notes)]
        g = 0.26 if t < 26.7 else 0.34
        add_sig(music, t, pluck(f, 0.42), g, pan=-0.15 if step % 2 == 0 else 0.15)
        if step % 4 == 0:
            add_sig(music, t, pluck(f * 2.0, 0.30), g * 0.45, pan=0.25)
    t += 0.46
    step += 1

# Atmospheric Cold-War pads
add_sig(music, 0.0,  pad_chord([110.0, 164.81, 220.0], 14.8), 0.22)
add_sig(music, 14.8, pad_chord([98.0, 146.83, 196.0],  12.0), 0.24)
add_sig(music, 28.2, pad_chord([110.0, 130.81, 164.81], 9.0), 0.28)
# Bright cheerful major mall chord + supermarket intercom ding at 37.45s!
add_sig(music, 37.45, pad_chord([261.63, 329.63, 392.0, 523.25], 3.55, atk=0.15, rel=0.6), 0.34)
add_sig(music, 37.55, pluck(783.99, 0.9), 0.35, pan=-0.2)
add_sig(music, 37.85, pluck(1046.5, 1.2), 0.38, pan=0.2)

# Story-synced foley SFX (leveled against voice per inkbeat-shorts!)
rng = np.random.default_rng(42)
# 1. Heavy iron prison door clang at 4.00s ("but one.")
tt = np.arange(int(SR*0.55))/SR
clang = (np.sin(2*np.pi*165*tt)*np.exp(-tt*8) + 0.5*np.sin(2*np.pi*412*tt)*np.exp(-tt*14) + 0.3*rng.standard_normal(len(tt))*np.exp(-tt*22)).astype(np.float32)
add_sig(sfx, 4.00, clang, 0.65)
# 2. Silver tray clink at 10.6s ("cooks")
tt = np.arange(int(SR*0.25))/SR
clink = (np.sin(2*np.pi*2400*tt)*np.exp(-tt*26) + 0.6*np.sin(2*np.pi*3850*tt)*np.exp(-tt*32)).astype(np.float32)
add_sig(sfx, 10.60, clink, 0.40, pan=0.2)
# 3. Soviet desk slam on "no." (20.55s)
tt = np.arange(int(SR*0.35))/SR
slam = (np.sin(2*np.pi*75*tt*np.exp(-tt*4))*np.exp(-tt*12) + 0.5*rng.standard_normal(len(tt))*np.exp(-tt*28)).astype(np.float32)
add_sig(sfx, 20.55, slam, 0.75)
# 4. Metallic keys jingle at 23.6s ("keys.")
for k in range(4):
    tt = np.arange(int(SR*0.18))/SR
    jing = (np.sin(2*np.pi*(3200+k*450)*tt)*np.exp(-tt*28)).astype(np.float32)
    add_sig(sfx, 23.45 + k*0.07, jing, 0.30)
# 5. Wrecking ball impact boom & rubble crumble at 32.50s ("torn down,")
tt = np.arange(int(SR*1.4))/SR
boom = (np.sin(2*np.pi*52*tt*np.exp(-tt*2))*np.exp(-tt*4.5) + 0.45*rng.standard_normal(len(tt))*np.exp(-tt*3.2)).astype(np.float32)
add_sig(sfx, 32.50, boom, 0.85)
# 6. Ocean wind & waves whoosh at 35.35s ("scattered at sea")
tt = np.arange(int(SR*2.0))/SR
noise = rng.standard_normal(len(tt))
waves = np.convolve(noise, np.ones(45)/45.0, mode='same') * np.sin(np.pi * tt / 2.0)
add_sig(sfx, 35.35, waves.astype(np.float32), 0.35)

# Mix with voice.wav (music ~ -13.5 dB under voice per inkbeat-shorts, SFX cleanly balanced!)
sr_v, v_raw = wavfile.read('voice.wav')
vf = v_raw.astype(np.float32) / 32768.0
vf = vf[:N] if len(vf) >= N else np.pad(vf, (0, N - len(vf)))
v_stereo = np.stack([vf, vf], axis=1)

active = np.abs(vf) > 0.015
v_rms = np.sqrt(np.mean(vf[active]**2)) if active.any() else 0.12
m_rms = np.sqrt(np.mean(music**2)) + 1e-9
s_rms = np.sqrt(np.mean(sfx**2)) + 1e-9

music *= (v_rms * 10**(-12.5/20.0)) / m_rms
sfx   *= (v_rms * 10**(-8.0/20.0)) / s_rms

mix = v_stereo + music + sfx
peak = np.max(np.abs(mix))
if peak > 0.94: mix *= 0.94 / peak

wavfile.write('work/mix_raw.wav', SR, (mix * 32767.0).astype(np.int16))
print(f"Wrote work/mix_raw.wav ({DUR:.2f}s), voice_rms={v_rms:.4f}")
