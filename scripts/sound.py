#!/usr/bin/env python3
"""Survival Audio Mixer for Anh Áo Vàng Sinh Tồn.

CLI:
  python3 scripts/sound.py <scene.json> <vo.wav> <mix.wav>
      [--bed-db -20.0] [--amb-db -29.0] [--mix-json mix.json]

Features:
- Preserves raw Adam vocal (gentle highpass=f=55 rumble filter only; no harsh EQ/compression).
- 3-state procedural survival score (prep / tension / alert) with smooth crossfades.
- Voice-carve EQ (230–1450 Hz, -4.5 dB) on music bed + sidechain ducking under vocal.
- Set-matched ambience (corridor_blackout, rooftop_storm, basement_b2, flooded_street,
  forest_camp, supermarket_dark, plus clean subtle room tone fallback for unknown sets).
- 9 survival + HUD SFX triggers mapped to CC0 Kenney assets or clean deterministic synthesis.
- Two-pass FFmpeg EBU R128 loudnorm mastering to -14 LUFS (true peak <= -1.0 dBTP) + mix.json.
"""

import argparse
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import wave

import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KENNEY_DIR = os.path.join(ROOT, 'assets', 'sfx', 'kenney')

SR = 48000
VALID_MOODS = ('prep', 'tension', 'alert')

KENNEY_SFX_MAP = {
    'flashlight': [
        'rpg-audio/Audio/metalClick.ogg',
        'ui-audio/Audio/switch2.ogg',
    ],
    'step': [
        'impact-sounds/Audio/footstep_concrete_000.ogg',
        'impact-sounds/Audio/footstep_concrete_001.ogg',
        'impact-sounds/Audio/footstep_concrete_002.ogg',
        'impact-sounds/Audio/footstep_concrete_003.ogg',
        'impact-sounds/Audio/footstep_concrete_004.ogg',
    ],
    'creak': [
        'rpg-audio/Audio/creak1.ogg',
        'rpg-audio/Audio/creak2.ogg',
        'rpg-audio/Audio/creak3.ogg',
    ],
    'choice_pop': [
        'interface-sounds/Audio/confirmation_001.ogg',
        'interface-sounds/Audio/select_002.ogg',
    ],
    'item_get': [
        'rpg-audio/Audio/handleSmallLeather.ogg',
        'interface-sounds/Audio/open_001.ogg',
    ],
    'knock': [
        'impact-sounds/Audio/impactWood_heavy_000.ogg',
        'impact-sounds/Audio/impactWood_heavy_001.ogg',
        'impact-sounds/Audio/impactWood_heavy_002.ogg',
        'impact-sounds/Audio/impactWood_heavy_003.ogg',
        'impact-sounds/Audio/impactWood_heavy_004.ogg',
    ],
    'boom': [
        'sci-fi-sounds/Audio/lowFrequency_explosion_000.ogg',
        'sci-fi-sounds/Audio/lowFrequency_explosion_001.ogg',
    ],
}

SFX_DEFAULT_GAIN_DB = {
    'flashlight': -10.0,
    'step': -13.0,
    'creak': -11.0,
    'radio': -11.5,
    'hud_warn': -12.0,
    'choice_pop': -11.0,
    'item_get': -11.5,
    'knock': -9.0,
    'boom': -6.5,
}


def stable_seed(label: str) -> int:
    digest = hashlib.sha256(label.encode('utf-8')).digest()
    return int.from_bytes(digest[:4], 'little')


def db_to_lin(db: float) -> float:
    return float(10.0 ** (db / 20.0))


def safe_rms(x: np.ndarray) -> float:
    if x.size == 0:
        return 0.0
    val = float(np.sqrt(np.mean(np.square(x, dtype=np.float64))))
    return val if math.isfinite(val) else 0.0


def normalize_rms(x: np.ndarray, target_rms: float) -> np.ndarray:
    cur = safe_rms(x)
    if cur < 1e-8 or target_rms <= 0.0:
        return np.zeros_like(x, dtype=np.float32)
    return (x * (target_rms / cur)).astype(np.float32)


def bandpass(x: np.ndarray, low_hz: float, high_hz: float, order: int = 2) -> np.ndarray:
    nyq = SR * 0.5
    lo = max(10.0, min(low_hz, nyq - 200.0)) / nyq
    hi = max(lo * nyq + 20.0, min(high_hz, nyq - 50.0)) / nyq
    sos = butter(order, [lo, hi], btype='bandpass', output='sos')
    return sosfilt(sos, x, axis=0).astype(np.float32)


def lowpass(x: np.ndarray, cutoff_hz: float, order: int = 2) -> np.ndarray:
    nyq = SR * 0.5
    wn = max(15.0, min(cutoff_hz, nyq - 50.0)) / nyq
    sos = butter(order, wn, btype='lowpass', output='sos')
    return sosfilt(sos, x, axis=0).astype(np.float32)


def highpass(x: np.ndarray, cutoff_hz: float, order: int = 2) -> np.ndarray:
    nyq = SR * 0.5
    wn = max(10.0, min(cutoff_hz, nyq - 50.0)) / nyq
    sos = butter(order, wn, btype='highpass', output='sos')
    return sosfilt(sos, x, axis=0).astype(np.float32)


def decode_audio_ffmpeg(path: str, af: str = None, channels: int = 2) -> np.ndarray:
    """Decode any audio file via FFmpeg to float32 PCM at SR."""
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path]
    if af:
        cmd += ['-af', af]
    cmd += ['-ar', str(SR), '-ac', str(channels), '-f', 'f32le', 'pipe:1']
    proc = subprocess.run(cmd, capture_output=True)
    if proc.returncode != 0:
        err = proc.stderr.decode('utf-8', errors='replace')
        raise RuntimeError(f'FFmpeg decode failed for {path}: {err}')
    raw = np.frombuffer(proc.stdout, dtype=np.float32)
    if raw.size == 0:
        return np.zeros((0, channels), dtype=np.float32)
    n_frames = raw.size // channels
    arr = raw[: n_frames * channels].reshape(n_frames, channels).copy()
    return np.nan_to_num(arr, nan=0.0, posinf=0.0, neginf=0.0)


def write_wav_stereo(path: str, data: np.ndarray, sr: int = SR) -> None:
    arr = np.nan_to_num(data, nan=0.0, posinf=0.0, neginf=0.0)
    if arr.ndim == 1:
        arr = np.stack([arr, arr], axis=1)
    arr = np.clip(arr, -0.999, 0.999)
    pcm = (arr * 32767.0).astype('<i2')
    with wave.open(path, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def load_voice_raw_adam(vo_path: str) -> np.ndarray:
    """Load Adam vocal preserving raw timbre: gentle highpass=f=55 rumble filter only."""
    return decode_audio_ffmpeg(vo_path, af='highpass=f=55', channels=2)


def compute_voice_envelope(vo: np.ndarray) -> tuple[np.ndarray, float]:
    """Compute smooth speech envelope [0..1] for sidechain ducking and active speech RMS."""
    n = vo.shape[0]
    if n == 0:
        return np.zeros(0, dtype=np.float32), 0.08
    mono = 0.5 * (vo[:, 0] + vo[:, 1])
    hop = int(SR * 0.01)  # 10ms frames
    n_blocks = max(1, math.ceil(n / hop))
    pad = n_blocks * hop - n
    padded = np.pad(mono, (0, pad))
    frames = padded.reshape(n_blocks, hop)
    block_rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)

    peak_rms = float(np.max(block_rms)) if block_rms.size else 0.0
    if peak_rms < 1e-4:
        return np.zeros(n, dtype=np.float32), 0.08

    # Active frames: above -24 dB relative to peak speech frame
    active_mask = block_rms >= max(1e-4, peak_rms * 0.12)
    active_rms = float(np.sqrt(np.mean(np.square(block_rms[active_mask])))) if np.any(active_mask) else peak_rms
    active_rms = max(active_rms, 1e-4)

    # Smooth attack (30ms) / release (240ms) envelope
    attack_c = math.exp(-0.01 / 0.03)
    release_c = math.exp(-0.01 / 0.24)
    env_blocks = np.zeros(n_blocks, dtype=np.float32)
    cur = 0.0
    for i, val in enumerate(block_rms):
        target = min(1.0, max(0.0, (float(val) - active_rms * 0.12) / (active_rms * 0.88 + 1e-9)))
        coeff = attack_c if target > cur else release_c
        cur = coeff * cur + (1.0 - coeff) * target
        env_blocks[i] = cur

    x_blocks = np.linspace(0, n - 1, n_blocks)
    env = np.interp(np.arange(n, dtype=np.float32), x_blocks, env_blocks).astype(np.float32)
    return env, active_rms


def build_state_masks(shots: list, n_samples: int, key_fn, default_val: str, fade_s: float = 0.35) -> dict[str, np.ndarray]:
    """Build smooth crossfaded sample weight masks for per-shot mood or ambience states."""
    if not shots:
        return {default_val: np.ones(n_samples, dtype=np.float32)}

    # Collect ordered segments covering [0, n_samples)
    segs = []
    for sh in shots:
        s0 = max(0, min(n_samples, int(round(float(sh.get('start', 0.0)) * SR))))
        s1 = max(s0, min(n_samples, int(round(float(sh.get('end', 0.0)) * SR))))
        state = key_fn(sh) or default_val
        if s1 > s0:
            segs.append((s0, s1, state))

    if not segs:
        return {default_val: np.ones(n_samples, dtype=np.float32)}

    # Ensure full coverage from 0 to n_samples
    if segs[0][0] > 0:
        segs[0] = (0, segs[0][1], segs[0][2])
    if segs[-1][1] < n_samples:
        segs[-1] = (segs[-1][0], n_samples, segs[-1][2])

    # Merge adjacent identical states
    merged = []
    for s0, s1, st in segs:
        if merged and merged[-1][2] == st:
            merged[-1] = (merged[-1][0], max(merged[-1][1], s1), st)
        else:
            if merged and s0 > merged[-1][1]:
                # Bridge any small gap seamlessly with previous state
                merged[-1] = (merged[-1][0], s0, merged[-1][2])
            merged.append((s0, s1, st))

    states = sorted({st for _, _, st in merged})
    masks = {st: np.zeros(n_samples, dtype=np.float32) for st in states}
    for s0, s1, st in merged:
        masks[st][s0:s1] = 1.0

    # Smooth transitions at boundaries with cosine crossfade
    half_fade = int(SR * fade_s * 0.5)
    for idx in range(len(merged) - 1):
        _, boundary, prev_st = merged[idx]
        _, next_end, next_st = merged[idx + 1]
        if prev_st == next_st:
            continue
        prev_len = boundary - merged[idx][0]
        next_len = next_end - boundary
        hf = min(half_fade, prev_len // 2, next_len // 2)
        if hf <= 4:
            continue
        a = boundary - hf
        b = boundary + hf
        ramp = 0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, b - a, dtype=np.float32))
        masks[prev_st][a:b] = 1.0 - ramp
        masks[next_st][a:b] = ramp

    # Normalize sum of weights to 1.0 everywhere
    total = np.zeros(n_samples, dtype=np.float32)
    for m in masks.values():
        total += m
    zero_mask = total < 1e-6
    if np.any(zero_mask):
        first_st = merged[0][2]
        masks[first_st][zero_mask] = 1.0
        total[zero_mask] = 1.0
    for st in states:
        masks[st] /= total
    return masks


def synth_mood_prep(n_samples: int) -> np.ndarray:
    """Warm plucked acoustic/synth pulse (~84 BPM) + gentle warm harmonic pad."""
    t = np.arange(n_samples, dtype=np.float64) / SR
    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)

    # Warm pad (D3, A3, F4) with slow breathing LFO
    lfo = 0.85 + 0.15 * np.sin(2.0 * math.pi * 0.16 * t)
    pad_l = (
        0.22 * np.sin(2.0 * math.pi * 146.83 * t)
        + 0.16 * np.sin(2.0 * math.pi * 220.00 * t + 0.4)
        + 0.08 * np.sin(2.0 * math.pi * 349.23 * t + 1.1)
    ) * lfo
    pad_r = (
        0.22 * np.sin(2.0 * math.pi * 147.20 * t + 0.3)
        + 0.16 * np.sin(2.0 * math.pi * 219.65 * t + 0.8)
        + 0.08 * np.sin(2.0 * math.pi * 349.60 * t + 0.5)
    ) * lfo
    left += pad_l
    right += pad_r

    # Plucked arpeggio notes at 84 BPM eighth notes
    step_s = 60.0 / 84.0 / 2.0
    notes = [293.66, 349.23, 440.00, 392.00, 329.63, 293.66, 220.00, 261.63]
    note_len = int(SR * 0.55)
    nt = np.arange(note_len, dtype=np.float64) / SR
    env = np.exp(-nt * 6.5) * np.minimum(1.0, nt / 0.008)

    n_steps = int(math.ceil((n_samples / SR) / step_s))
    for i in range(n_steps):
        start = int(round(i * step_s * SR))
        if start >= n_samples:
            break
        end = min(n_samples, start + note_len)
        ln = end - start
        f = notes[i % len(notes)]
        pluck = (
            0.55 * np.sin(2.0 * math.pi * f * nt[:ln])
            + 0.25 * np.sin(2.0 * math.pi * 2.0 * f * nt[:ln]) * np.exp(-nt[:ln] * 5.0)
            + 0.10 * np.sin(2.0 * math.pi * 3.0 * f * nt[:ln]) * np.exp(-nt[:ln] * 9.0)
        ) * env[:ln]
        pan = 0.35 + 0.30 * ((i % 3) / 2.0)
        left[start:end] += pluck * (1.0 - pan) * 0.45
        right[start:end] += pluck * pan * 0.45

    stereo = np.stack([left, right], axis=1).astype(np.float32)
    return lowpass(stereo, 3800.0, order=2)


def synth_mood_tension(n_samples: int) -> np.ndarray:
    """Deep 72 BPM bass pulse + atmospheric dark pad + subtle survival clock tick."""
    t = np.arange(n_samples, dtype=np.float64) / SR
    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)

    # Dark atmospheric minor pad (A1, E2, C3, B3 subtle)
    lfo = 0.78 + 0.22 * np.sin(2.0 * math.pi * 0.11 * t)
    pad_l = (
        0.26 * np.sin(2.0 * math.pi * 55.0 * t)
        + 0.18 * np.sin(2.0 * math.pi * 110.0 * t + 0.2)
        + 0.10 * np.sin(2.0 * math.pi * 164.81 * t + 0.7)
        + 0.05 * np.sin(2.0 * math.pi * 246.94 * t)
    ) * lfo
    pad_r = (
        0.26 * np.sin(2.0 * math.pi * 55.25 * t + 0.5)
        + 0.18 * np.sin(2.0 * math.pi * 109.7 * t + 0.9)
        + 0.10 * np.sin(2.0 * math.pi * 165.1 * t + 0.1)
        + 0.05 * np.sin(2.0 * math.pi * 247.3 * t + 0.4)
    ) * lfo
    left += pad_l
    right += pad_r

    # Deep 72 BPM bass pulse + subtle survival clock tick
    beat_s = 60.0 / 72.0
    bass_notes = [55.0, 55.0, 49.0, 51.91]
    pulse_len = int(SR * 0.55)
    pt = np.arange(pulse_len, dtype=np.float64) / SR
    p_env = np.exp(-pt * 5.2) * np.minimum(1.0, pt / 0.015)

    tick_len = int(SR * 0.035)
    tt = np.arange(tick_len, dtype=np.float64) / SR
    tick_sig = np.sin(2.0 * math.pi * 1650.0 * tt) * np.exp(-tt * 110.0) * 0.08

    n_beats = int(math.ceil((n_samples / SR) / beat_s))
    for i in range(n_beats):
        start = int(round(i * beat_s * SR))
        if start >= n_samples:
            break
        end = min(n_samples, start + pulse_len)
        ln = end - start
        bf = bass_notes[(i // 2) % len(bass_notes)]
        pulse = (
            0.70 * np.sin(2.0 * math.pi * bf * pt[:ln])
            + 0.25 * np.sin(2.0 * math.pi * 2.0 * bf * pt[:ln])
        ) * p_env[:ln] * 0.50
        left[start:end] += pulse
        right[start:end] += pulse

        # Soft survival clock tick on off-beat
        t_start = int(round((i + 0.5) * beat_s * SR))
        if t_start < n_samples:
            t_end = min(n_samples, t_start + tick_len)
            t_ln = t_end - t_start
            if i % 2 == 0:
                left[t_start:t_end] += tick_sig[:t_ln] * 0.8
                right[t_start:t_end] += tick_sig[:t_ln] * 0.5
            else:
                left[t_start:t_end] += tick_sig[:t_ln] * 0.5
                right[t_start:t_end] += tick_sig[:t_ln] * 0.8

    stereo = np.stack([left, right], axis=1).astype(np.float32)
    return lowpass(stereo, 2800.0, order=2)


def synth_mood_alert(n_samples: int) -> np.ndarray:
    """Urgent 108 BPM heartbeat + tension pulse + subtle high riser."""
    t = np.arange(n_samples, dtype=np.float64) / SR
    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)

    # Tense drone + slow riser shimmer (smooth ~0.2s fade-down tail to avoid 6.0s cycle reset click)
    dur_s = max(0.5, n_samples / SR)
    cycle_t = t % 6.0
    riser_prog = np.clip(cycle_t / 6.0, 0.0, 1.0)
    riser_freq = 220.0 + 180.0 * riser_prog
    riser_phase = np.cumsum(2.0 * math.pi * riser_freq / SR)
    tail_env = np.clip((6.0 - cycle_t) / 0.2, 0.0, 1.0)
    head_env = np.clip(cycle_t / 0.05, 0.0, 1.0)
    riser = np.sin(riser_phase) * (0.04 + 0.06 * riser_prog) * tail_env * head_env

    drone_l = 0.22 * np.sin(2.0 * math.pi * 65.41 * t) + 0.12 * np.sin(2.0 * math.pi * 92.50 * t) + riser
    drone_r = 0.22 * np.sin(2.0 * math.pi * 65.70 * t + 0.3) + 0.12 * np.sin(2.0 * math.pi * 92.20 * t) + riser * 0.9
    left += drone_l
    right += drone_r

    # 108 BPM lub-dub heartbeat + urgent muted pulse
    beat_s = 60.0 / 108.0
    thump_len = int(SR * 0.22)
    ht = np.arange(thump_len, dtype=np.float64) / SR
    # Pitch drop 80 Hz -> 38 Hz
    hb_freq = 38.0 + 42.0 * np.exp(-ht * 24.0)
    hb_phase = np.cumsum(2.0 * math.pi * hb_freq / SR)
    thump = np.sin(hb_phase) * np.exp(-ht * 13.0) * np.minimum(1.0, ht / 0.006)

    n_beats = int(math.ceil(dur_s / beat_s))
    for i in range(n_beats):
        # Lub
        s1 = int(round(i * beat_s * SR))
        if s1 >= n_samples:
            break
        e1 = min(n_samples, s1 + thump_len)
        left[s1:e1] += thump[: e1 - s1] * 0.72
        right[s1:e1] += thump[: e1 - s1] * 0.72

        # Dub (~0.19s later)
        s2 = int(round((i * beat_s + 0.19) * SR))
        if s2 < n_samples:
            e2 = min(n_samples, s2 + thump_len)
            left[s2:e2] += thump[: e2 - s2] * 0.48
            right[s2:e2] += thump[: e2 - s2] * 0.48

    stereo = np.stack([left, right], axis=1).astype(np.float32)
    return lowpass(stereo, 3200.0, order=2)


def apply_silence_drops(bed: np.ndarray, shots: list) -> np.ndarray:
    """Support optional shot.silenceDrop to briefly drop music right before a reveal/choice."""
    n = bed.shape[0]
    gain = np.ones(n, dtype=np.float32)
    for sh in shots:
        drop = sh.get('silenceDrop')
        if not drop:
            continue
        sh_start = float(sh.get('start', 0.0))
        sh_end = float(sh.get('end', sh_start))
        sh_dur = max(0.0, sh_end - sh_start)
        if isinstance(drop, bool):
            d_start = sh_start + max(0.0, sh_dur - 0.55)
            d_end = sh_start + max(0.0, sh_dur - 0.15)
        elif isinstance(drop, (list, tuple)) and len(drop) >= 2:
            d_start = sh_start + float(drop[0])
            d_end = sh_start + float(drop[1])
        elif isinstance(drop, dict):
            at = float(drop.get('at', max(0.0, sh_dur - 0.5)))
            dur = float(drop.get('dur', 0.35))
            d_start = sh_start + at
            d_end = d_start + dur
        else:
            continue
        i0 = max(0, min(n, int(round(d_start * SR))))
        i1 = max(i0, min(n, int(round(d_end * SR))))
        if i1 - i0 > 10:
            fade = min(int(SR * 0.04), (i1 - i0) // 3)
            gain[i0:i1] = 0.08
            if fade > 0:
                gain[i0 : i0 + fade] = np.linspace(1.0, 0.08, fade, dtype=np.float32)
                gain[i1 - fade : i1] = np.linspace(0.08, 1.0, fade, dtype=np.float32)
    return (bed * gain[:, None]).astype(np.float32)


def apply_voice_carve_eq(bed: np.ndarray, carve_db: float = -4.5) -> np.ndarray:
    """Carve 230–1450 Hz by -4.5 dB on the music bed using zero-phase sosfiltfilt."""
    if bed.shape[0] <= 64:
        return bed
    nyq = SR * 0.5
    sos = butter(2, [230.0 / nyq, 1450.0 / nyq], btype='bandpass', output='sos')
    band = sosfiltfilt(sos, bed, axis=0).astype(np.float32)
    atten = 1.0 - db_to_lin(carve_db)
    return (bed - atten * band).astype(np.float32)


def synth_ambience_set(set_name: str, n_samples: int) -> np.ndarray:
    """Synthesize deterministic set-matched survival ambience with clean room-tone fallback."""
    rng = np.random.default_rng(stable_seed(f'amb:{set_name}'))
    t = np.arange(n_samples, dtype=np.float32) / SR
    noise_l = rng.standard_normal(n_samples).astype(np.float32)
    noise_r = rng.standard_normal(n_samples).astype(np.float32)
    stereo_noise = np.stack([noise_l, noise_r], axis=1)

    name = (set_name or '').strip().lower()

    if name == 'corridor_blackout':
        # Dark electrical/building 60Hz+120Hz hum + filtered hollow air
        air = bandpass(stereo_noise, 85.0, 380.0, order=2) * 0.6
        hum = (
            0.22 * np.sin(2.0 * math.pi * 60.0 * t)
            + 0.10 * np.sin(2.0 * math.pi * 120.0 * t + 0.5)
        ).astype(np.float32)[:, None]
        return (air + hum).astype(np.float32)

    if name == 'rooftop_storm':
        # Howling wind gusts + rain patter
        wind_lfo_l = (0.55 + 0.45 * np.sin(2.0 * math.pi * 0.23 * t + 0.4)).astype(np.float32)
        wind_lfo_r = (0.55 + 0.45 * np.sin(2.0 * math.pi * 0.19 * t + 1.7)).astype(np.float32)
        wind = bandpass(stereo_noise, 210.0, 880.0, order=2)
        wind[:, 0] *= wind_lfo_l
        wind[:, 1] *= wind_lfo_r
        rain = bandpass(stereo_noise, 1800.0, 6200.0, order=2) * 0.42
        return (wind * 0.85 + rain).astype(np.float32)

    if name == 'basement_b2':
        # Deep concrete rumble + subtle distant ventilation + occasional soft water drip
        rumble = bandpass(stereo_noise, 45.0, 190.0, order=2) * 0.85
        vent = (0.14 * np.sin(2.0 * math.pi * 92.0 * t)).astype(np.float32)[:, None]
        out = (rumble + vent).astype(np.float32)
        # Soft periodic water drips every ~2.4s
        drip_len = int(SR * 0.09)
        dt = np.arange(drip_len, dtype=np.float32) / SR
        drip = np.sin(2.0 * math.pi * (1450.0 + 380.0 * dt / 0.09) * dt) * np.exp(-dt * 42.0) * 0.16
        step = int(SR * 2.35)
        for pos in range(int(SR * 0.9), max(0, n_samples - drip_len), step):
            out[pos : pos + drip_len, 0] += drip * 0.8
            out[pos : pos + drip_len, 1] += drip * 0.5
        return out

    if name == 'flooded_street':
        # Steady rain + flowing water rush
        water = bandpass(stereo_noise, 320.0, 1150.0, order=2)
        mod = (0.80 + 0.20 * np.sin(2.0 * math.pi * 0.31 * t)).astype(np.float32)[:, None]
        rain = bandpass(stereo_noise, 1400.0, 5600.0, order=2) * 0.48
        return (water * mod * 0.8 + rain).astype(np.float32)

    if name == 'forest_camp':
        # Gentle breeze through leaves + faint night air texture
        breeze_lfo = (0.65 + 0.35 * np.sin(2.0 * math.pi * 0.15 * t + 0.9)).astype(np.float32)[:, None]
        leaves = bandpass(stereo_noise, 380.0, 1450.0, order=2) * breeze_lfo * 0.7
        chirp_mod = np.maximum(0.0, np.sin(2.0 * math.pi * 3.2 * t)) ** 4
        night = (np.sin(2.0 * math.pi * 4100.0 * t) * chirp_mod * 0.03).astype(np.float32)[:, None]
        return (leaves + night).astype(np.float32)

    if name == 'supermarket_dark':
        # Wide hollow room tone + faint distant refrigeration hum
        hollow = bandpass(stereo_noise, 110.0, 520.0, order=2) * 0.65
        fridge = (
            0.16 * np.sin(2.0 * math.pi * 100.0 * t)
            + 0.07 * np.sin(2.0 * math.pi * 200.0 * t + 0.3)
        ).astype(np.float32)[:, None]
        return (hollow + fridge).astype(np.float32)

    # Clean fallback: subtle room tone for any unknown set (e.g., unknown_cave)
    return (bandpass(stereo_noise, 120.0, 560.0, order=2) * 0.55).astype(np.float32)


def synth_procedural_sfx(kind: str, variant: int = 0) -> np.ndarray:
    """Deterministic procedural SFX for survival/HUD cues or fallback."""
    rng = np.random.default_rng(stable_seed(f'sfx:{kind}:{variant}'))

    if kind == 'radio':
        # Band-limited static squelch burst + crisp short roger-beep
        dur = 0.26
        n = int(SR * dur)
        t = np.arange(n, dtype=np.float32) / SR
        static = rng.standard_normal((n, 2)).astype(np.float32)
        static = bandpass(static, 850.0, 2900.0, order=3)
        env = np.minimum(1.0, t / 0.012) * np.exp(-np.maximum(0.0, t - 0.05) * 14.0)
        beep = np.where((t >= 0.02) & (t <= 0.095), np.sin(2.0 * math.pi * 1120.0 * t), 0.0).astype(np.float32)
        out = static * env[:, None] * 0.55 + beep[:, None] * 0.28
        return out.astype(np.float32)

    if kind == 'hud_warn':
        # Crisp survival HUD dual-beep (1320 Hz -> 1760 Hz)
        dur = 0.28
        n = int(SR * dur)
        t = np.arange(n, dtype=np.float32) / SR
        b1 = np.where((t >= 0.0) & (t < 0.08), np.sin(2.0 * math.pi * 1320.0 * t) * np.exp(-t * 18.0), 0.0)
        b2 = np.where((t >= 0.11) & (t < 0.21), np.sin(2.0 * math.pi * 1760.0 * (t - 0.11)) * np.exp(-(t - 0.11) * 16.0), 0.0)
        sig = (0.45 * (b1 + b2)).astype(np.float32)
        return np.stack([sig, sig], axis=1)

    if kind == 'flashlight':
        dur = 0.09
        n = int(SR * dur)
        t = np.arange(n, dtype=np.float32) / SR
        click = (np.sin(2.0 * math.pi * 2400.0 * t) + 0.5 * rng.standard_normal(n)) * np.exp(-t * 95.0)
        sig = (0.5 * click).astype(np.float32)
        return np.stack([sig, sig], axis=1)

    if kind == 'choice_pop':
        dur = 0.20
        n = int(SR * dur)
        t = np.arange(n, dtype=np.float32) / SR
        freq = 520.0 + 360.0 * np.minimum(1.0, t / 0.07)
        phase = np.cumsum(2.0 * math.pi * freq / SR)
        sig = (np.sin(phase) * np.exp(-t * 22.0) * 0.45).astype(np.float32)
        return np.stack([sig, sig], axis=1)

    if kind == 'boom':
        dur = 0.65
        n = int(SR * dur)
        t = np.arange(n, dtype=np.float32) / SR
        freq = 36.0 + 70.0 * np.exp(-t * 16.0)
        phase = np.cumsum(2.0 * math.pi * freq / SR)
        sub = np.sin(phase) * np.exp(-t * 5.5)
        noise = lowpass(rng.standard_normal((n, 2)).astype(np.float32), 450.0) * np.exp(-t * 7.0)[:, None]
        return (0.6 * sub[:, None] + 0.35 * noise).astype(np.float32)

    # Generic tactile click/thud fallback for any other or unknown kind
    dur = 0.14
    n = int(SR * dur)
    t = np.arange(n, dtype=np.float32) / SR
    sig = (np.sin(2.0 * math.pi * 320.0 * t) * np.exp(-t * 38.0) * 0.4).astype(np.float32)
    return np.stack([sig, sig], axis=1)


def load_sfx_clip(kind: str, variant: int, cache: dict) -> np.ndarray:
    norm_kind = (kind or '').strip().lower()
    candidates = KENNEY_SFX_MAP.get(norm_kind, [])
    if candidates:
        rel = candidates[variant % len(candidates)]
        key = ('kenney', rel)
        if key not in cache:
            full = os.path.join(KENNEY_DIR, rel)
            if os.path.isfile(full):
                try:
                    cache[key] = decode_audio_ffmpeg(full, channels=2)
                except Exception:
                    cache[key] = synth_procedural_sfx(norm_kind, variant)
            else:
                cache[key] = synth_procedural_sfx(norm_kind, variant)
        return cache[key]

    key = ('proc', norm_kind, variant % 3)
    if key not in cache:
        cache[key] = synth_procedural_sfx(norm_kind, variant)
    return cache[key]


def collect_sfx_events(scene: dict) -> list[dict]:
    """Collect explicit SFX triggers from shots[i].sfx and scene.sfx, plus subtle HUD/choice cues."""
    events = []
    shots = scene.get('shots') or []

    def add_spec(spec, base_t: float, shot_dur: float | None = None):
        if isinstance(spec, str):
            kind = spec.strip().lower()
            if kind:
                events.append({'kind': kind, 't': base_t + 0.05, 'gain_db': None})
        elif isinstance(spec, dict):
            kind = str(spec.get('kind') or spec.get('type') or spec.get('name') or '').strip().lower()
            if not kind:
                return
            if 't' in spec and spec['t'] is not None:
                t_val = float(spec['t'])
                if shot_dur is None:
                    t_abs = t_val
                elif base_t <= t_val <= base_t + shot_dur:
                    t_abs = t_val
                else:
                    t_abs = base_t + t_val
            else:
                offset = float(spec.get('at', spec.get('t0', 0.05)))
                t_abs = base_t + offset
            gain_db = spec.get('gain', spec.get('gain_db', spec.get('db')))
            events.append({
                'kind': kind,
                't': max(0.0, t_abs),
                'gain_db': float(gain_db) if gain_db is not None else None,
            })
        elif isinstance(spec, list):
            for item in spec:
                add_spec(item, base_t, shot_dur)

    # Top-level scene.sfx if present
    if scene.get('sfx'):
        add_spec(scene['sfx'], 0.0, None)

    # Per-shot sfx triggers
    for sh in shots:
        sh_start = float(sh.get('start', 0.0))
        sh_end = float(sh.get('end', sh_start))
        if sh.get('sfx') is not None:
            add_spec(sh['sfx'], sh_start, max(0.0, sh_end - sh_start))

    # Subtle auto-cues for survival overlays if not already explicitly triggered nearby
    def has_nearby(kind: str, t_abs: float, window: float = 0.6) -> bool:
        return any(ev['kind'] == kind and abs(ev['t'] - t_abs) <= window for ev in events)

    for sh in shots:
        sh_start = float(sh.get('start', 0.0))
        for el in sh.get('els') or []:
            etype = el.get('type')
            t_el = sh_start + float(el.get('t0') or 0.0)
            if etype == 'choice_ab' and not has_nearby('choice_pop', t_el):
                events.append({'kind': 'choice_pop', 't': t_el, 'gain_db': -15.0})
            elif etype == 'inventory_popup' and not has_nearby('item_get', t_el):
                events.append({'kind': 'item_get', 't': t_el, 'gain_db': -15.0})
            elif etype == 'hud_panel':
                stats = el.get('stats') or []
                low_alert = False
                for st in stats:
                    val = st.get('val')
                    if isinstance(val, (int, float)) and val < 25:
                        low_alert = True
                    elif isinstance(val, list) and any(isinstance(v, (int, float)) and v < 25 for v in val):
                        low_alert = True
                if low_alert and not has_nearby('hud_warn', t_el):
                    events.append({'kind': 'hud_warn', 't': t_el, 'gain_db': -16.0})

    events.sort(key=lambda e: e['t'])
    return events


def measure_loudnorm(wav_path: str) -> dict:
    """Run FFmpeg EBU R128 loudnorm analysis pass and return parsed JSON measurements."""
    cmd = [
        'ffmpeg', '-hide_banner', '-i', wav_path,
        '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json',
        '-f', 'null', '-',
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f'FFmpeg loudnorm measurement failed:\n{proc.stderr}')
    matches = re.findall(r'\{[^{}]*"input_i"[^{}]*\}', proc.stderr, flags=re.DOTALL)
    if not matches:
        raise RuntimeError(f'Could not parse loudnorm JSON from FFmpeg output:\n{proc.stderr}')
    return json.loads(matches[-1])


def parse_float_safe(val, fallback: float) -> float:
    try:
        f = float(val)
        return f if math.isfinite(f) else fallback
    except (TypeError, ValueError):
        return fallback


def master_to_lufs(raw_wav: str, out_wav: str, target_lufs: float = -14.0, max_tp: float = -1.0) -> tuple[float, float]:
    """Two-pass FFmpeg EBU R128 loudnorm mastering targeting -14 LUFS and TP <= -1.0 dBTP."""
    out_dir = os.path.dirname(os.path.abspath(out_wav))
    os.makedirs(out_dir, exist_ok=True)
    m1 = measure_loudnorm(raw_wav)
    in_i = parse_float_safe(m1.get('input_i'), -99.0)
    in_tp = parse_float_safe(m1.get('input_tp'), -99.0)
    in_lra = parse_float_safe(m1.get('input_lra'), 0.0)
    in_thresh = parse_float_safe(m1.get('input_thresh'), -99.0)
    offset = parse_float_safe(m1.get('target_offset'), 0.0)

    if in_i <= -70.0:
        # Pure silence guard — copy cleanly without NaN/Inf
        subprocess.run(
            ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', raw_wav,
             '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', out_wav],
            check=True, capture_output=True, text=True,
        )
        return -70.0, -70.0

    # Pass 2: linear two-pass loudnorm
    af_pass2 = (
        f'loudnorm=I={target_lufs}:TP={max_tp}:LRA=11:'
        f'measured_I={in_i:.2f}:measured_TP={in_tp:.2f}:'
        f'measured_LRA={in_lra:.2f}:measured_thresh={in_thresh:.2f}:'
        f'offset={offset:.2f}:linear=true:print_format=json'
    )
    subprocess.run(
        ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', raw_wav,
         '-af', af_pass2, '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', out_wav],
        check=True, capture_output=True, text=True,
    )

    # Verify exact integrated LUFS & true peak on output (guards short 3–6s clips)
    m_final = measure_loudnorm(out_wav)
    final_i = parse_float_safe(m_final.get('input_i'), target_lufs)
    final_tp = parse_float_safe(m_final.get('input_tp'), max_tp)

    for _ in range(2):
        if (-15.0 <= final_i <= -13.0) and (final_tp <= max_tp):
            break
        trim_db = max(-18.0, min(18.0, target_lufs - final_i))
        with tempfile.NamedTemporaryFile(suffix='.wav', dir=out_dir, delete=False) as tf:
            tmp_trim = tf.name
        try:
            # Apply exact gain trim + brickwall limiter at -1.5 dBFS to keep true peak <= -1.0 dBTP
            limit_lin = db_to_lin(-1.5)
            af_trim = f'volume={trim_db:.2f}dB,alimiter=limit={limit_lin:.4f}:level=false:attack=5:release=50'
            subprocess.run(
                ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', out_wav,
                 '-af', af_trim, '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s16le', tmp_trim],
                check=True, capture_output=True, text=True,
            )
            os.replace(tmp_trim, out_wav)
            m_final = measure_loudnorm(out_wav)
            final_i = parse_float_safe(m_final.get('input_i'), target_lufs)
            final_tp = parse_float_safe(m_final.get('input_tp'), max_tp)
        finally:
            if os.path.exists(tmp_trim):
                os.remove(tmp_trim)

    return round(final_i, 2), round(final_tp, 2)


def mix_audio(
    scene_path: str,
    vo_path: str,
    out_wav: str,
    bed_db: float = -20.0,
    amb_db: float = -29.0,
    mix_json_path: str = None,
) -> dict:
    with open(scene_path, encoding='utf-8') as f:
        scene = json.load(f)
    shots = scene.get('shots') or []

    # 1. Load raw Adam vocal (highpass=f=55 ONLY)
    vo = load_voice_raw_adam(vo_path)
    vo_dur = vo.shape[0] / SR
    scene_dur = max((float(sh.get('end', 0.0)) for sh in shots), default=0.0)
    total_dur = max(0.5, vo_dur, scene_dur)
    n_samples = int(round(total_dur * SR))

    if vo.shape[0] < n_samples:
        vo = np.pad(vo, ((0, n_samples - vo.shape[0]), (0, 0)), mode='constant')
    else:
        vo = vo[:n_samples]

    vo_env, vo_active_rms = compute_voice_envelope(vo)

    # 2. 3-state procedural survival score (prep / tension / alert)
    def get_mood(sh: dict) -> str:
        m = str(sh.get('mood') or '').strip().lower()
        return m if m in VALID_MOODS else 'tension'

    mood_masks = build_state_masks(shots, n_samples, get_mood, default_val='tension', fade_s=0.35)
    bed = np.zeros((n_samples, 2), dtype=np.float32)
    synth_map = {
        'prep': synth_mood_prep,
        'tension': synth_mood_tension,
        'alert': synth_mood_alert,
    }
    for mood_name, mask in mood_masks.items():
        if float(np.max(mask)) > 1e-4:
            track = synth_map[mood_name](n_samples)
            track = normalize_rms(track, 0.12)
            bed += track * mask[:, None]

    # Silence drops + voice-carve EQ (230–1450 Hz, -4.5 dB) + sidechain ducking
    bed = apply_silence_drops(bed, shots)
    bed = apply_voice_carve_eq(bed, carve_db=-4.5)
    bed = normalize_rms(bed, vo_active_rms * db_to_lin(bed_db))
    bed_duck_gain = (1.0 - 0.50 * vo_env).astype(np.float32)  # up to -6 dB under vocal
    bed *= bed_duck_gain[:, None]

    # 3. Set-based ambience with graceful room-tone fallback
    def get_set(sh: dict) -> str:
        bg = sh.get('bg')
        if isinstance(bg, dict):
            return str(bg.get('set') or 'room_tone').strip().lower()
        return 'room_tone'

    amb_masks = build_state_masks(shots, n_samples, get_set, default_val='room_tone', fade_s=0.40)
    amb = np.zeros((n_samples, 2), dtype=np.float32)
    for set_name, mask in amb_masks.items():
        if float(np.max(mask)) > 1e-4:
            track = synth_ambience_set(set_name, n_samples)
            track = normalize_rms(track, 0.08)
            amb += track * mask[:, None]

    amb = normalize_rms(amb, vo_active_rms * db_to_lin(amb_db))
    amb_duck_gain = (1.0 - 0.21 * vo_env).astype(np.float32)  # gentle -2 dB under vocal
    amb *= amb_duck_gain[:, None]

    # 4. 9 Survival + HUD SFX triggers
    sfx_events = collect_sfx_events(scene)
    sfx_bus = np.zeros((n_samples, 2), dtype=np.float32)
    sfx_cache = {}
    kind_counts = {}
    placed_count = 0
    for ev in sfx_events:
        kind = ev['kind']
        v_idx = kind_counts.get(kind, 0)
        kind_counts[kind] = v_idx + 1
        clip = load_sfx_clip(kind, v_idx, sfx_cache)
        if clip.shape[0] == 0:
            continue
        pos = int(round(ev['t'] * SR))
        if pos >= n_samples:
            continue
        gain_db = ev['gain_db'] if ev['gain_db'] is not None else SFX_DEFAULT_GAIN_DB.get(kind, -11.0)
        clip_norm = normalize_rms(clip, vo_active_rms * db_to_lin(gain_db))
        # Soft peak limit per SFX clip so crisp clicks don't dominate peak ceiling
        max_clip = float(np.max(np.abs(clip_norm)))
        if max_clip > 0.65:
            clip_norm = clip_norm * (0.65 / max_clip)
        end = min(n_samples, pos + clip_norm.shape[0])
        sfx_bus[pos:end] += clip_norm[: end - pos]
        placed_count += 1

    # 5. Sum buses cleanly and master via FFmpeg two-pass loudnorm (-14 LUFS)
    raw_mix = vo + bed + amb + sfx_bus
    raw_mix = np.nan_to_num(raw_mix, nan=0.0, posinf=0.0, neginf=0.0)
    peak = float(np.max(np.abs(raw_mix))) if raw_mix.size else 0.0
    if peak > 0.92:
        raw_mix = raw_mix * (0.92 / peak)

    out_dir = os.path.dirname(os.path.abspath(out_wav))
    os.makedirs(out_dir, exist_ok=True)

    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf:
        raw_tmp = tf.name
    try:
        write_wav_stereo(raw_tmp, raw_mix, SR)
        integrated_lufs, true_peak_db = master_to_lufs(raw_tmp, out_wav, target_lufs=-14.0, max_tp=-1.0)
    finally:
        if os.path.exists(raw_tmp):
            os.remove(raw_tmp)

    telemetry = {
        'integrated_lufs': integrated_lufs,
        'true_peak_db': true_peak_db,
        'bed_db': float(bed_db),
        'amb_db': float(amb_db),
        'sfx_count': placed_count,
        'duration_s': round(n_samples / SR, 3),
    }

    if mix_json_path is None:
        mix_json_path = os.path.join(out_dir, 'mix.json')
    os.makedirs(os.path.dirname(os.path.abspath(mix_json_path)), exist_ok=True)
    with open(mix_json_path, 'w', encoding='utf-8') as f:
        json.dump(telemetry, f, ensure_ascii=False, indent=2)

    return telemetry


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description='Trộn âm thanh sinh tồn 3 trạng thái (-14 LUFS) cho Anh Áo Vàng Sinh Tồn.'
    )
    parser.add_argument('scene', help='Đường dẫn scene.json')
    parser.add_argument('vo', help='Đường dẫn giọng đọc Adam (vo.wav)')
    parser.add_argument('out', help='Đường dẫn file xuất mix.wav')
    parser.add_argument('--bed-db', type=float, default=-20.0, help='Mức nhạc nền so với giọng (mặc định: -20.0 dB)')
    parser.add_argument('--amb-db', type=float, default=-29.0, help='Mức ambience so với giọng (mặc định: -29.0 dB)')
    parser.add_argument('--mix-json', default=None, help='Đường dẫn file thông số mix.json (mặc định cùng thư mục out)')
    args = parser.parse_args(argv)

    telemetry = mix_audio(
        scene_path=args.scene,
        vo_path=args.vo,
        out_wav=args.out,
        bed_db=args.bed_db,
        amb_db=args.amb_db,
        mix_json_path=args.mix_json,
    )
    print(
        f"Đã trộn âm {args.out}: {telemetry['integrated_lufs']:.2f} LUFS, "
        f"TP {telemetry['true_peak_db']:.2f} dBTP, SFX={telemetry['sfx_count']}, "
        f"thời lượng={telemetry['duration_s']:.2f}s"
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())
