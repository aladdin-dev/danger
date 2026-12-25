"""Материалы выбора звукового сигнала. Вариант 2 выбран и встроен в игру.

Запуск (Python с numpy/scipy/soundfile):
    python generate_previews.py

Скрипт создаёт:
  signals/*_signal.mp3      — 10-секундное превью самого сигнала;
  previews/*_with_alisa.mp3 — демо-таймлайн с предупреждением и отбоем Алисы;
  options.json              — метаданные и замеры громкости.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

BASE = Path(__file__).resolve().parent
REPO = BASE.parent
VOICE_DIR = REPO / "public" / "audio" / "alisa"
SR = 44_100
TAU = 2.0 * np.pi
TARGET_A_RMS_DB = -20.5
PEAK_CEILING = 0.78

rng = np.random.default_rng(20261225)


# ─────────────────────────────── Общие помощники ───────────────────────────────

def db(value: float) -> float:
    return 20.0 * np.log10(max(float(value), 1e-12))


def raised_cos(n: int) -> np.ndarray:
    if n <= 0:
        return np.zeros(0)
    return 0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, n))


def fade_edges(x: np.ndarray, fade_in_s: float = 0.05, fade_out_s: float = 0.25) -> np.ndarray:
    y = x.copy()
    a = min(len(y), int(round(fade_in_s * SR)))
    r = min(len(y), int(round(fade_out_s * SR)))
    if a:
        y[:a] *= raised_cos(a)
    if r:
        y[-r:] *= raised_cos(r)[::-1]
    return y


def add_at(dest: np.ndarray, source: np.ndarray, at_s: float, gain: float = 1.0) -> None:
    start = int(round(at_s * SR))
    if start >= len(dest):
        return
    end = min(len(dest), start + len(source))
    if end > start:
        dest[start:end] += gain * source[: end - start]


def a_weight_curve(freqs: np.ndarray) -> np.ndarray:
    f2 = freqs * freqs
    numerator = (12194.0**2) * f2 * f2
    denominator = (
        (f2 + 20.6**2)
        * np.sqrt((f2 + 107.7**2) * (f2 + 737.9**2))
        * (f2 + 12194.0**2)
    )
    curve = np.zeros_like(freqs)
    nz = freqs > 0
    curve[nz] = numerator[nz] / denominator[nz]
    # Нормируем так, чтобы на 1 кГц вес был равен единице.
    curve *= 10.0 ** (2.0 / 20.0)
    return curve


def a_weighted_rms(x: np.ndarray) -> float:
    spectrum = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1.0 / SR)
    weighted = np.fft.irfft(spectrum * a_weight_curve(freqs), n=len(x))
    return float(np.sqrt(np.mean(weighted * weighted)))


def normalize_to_target(x: np.ndarray, target_db: float = TARGET_A_RMS_DB) -> tuple[np.ndarray, dict]:
    """Нормирует по A-взвешенной громкости, не позволяя пику выйти за потолок."""
    target = 10.0 ** (target_db / 20.0)
    gain = target / max(a_weighted_rms(x), 1e-12)
    peak = float(np.max(np.abs(x))) * gain
    if peak > PEAK_CEILING:
        # Мягкое ограничение для «пиковых» колокольчиков: сохраняет характер,
        # но снижает перепад громкости между вариантами.
        compressed = np.tanh(x * (gain / max(peak, 1e-12)) * 1.25) / np.tanh(1.25)
        x = compressed
        gain = target / max(a_weighted_rms(x), 1e-12)
        peak = float(np.max(np.abs(x))) * gain
        if peak > PEAK_CEILING:
            gain *= PEAK_CEILING / peak
    y = x * gain
    metrics = {
        "aWeightedRmsDb": round(float(db(a_weighted_rms(y))), 2),
        "rmsDb": round(float(db(float(np.sqrt(np.mean(y * y))))), 2),
        "peakDb": round(float(db(float(np.max(np.abs(y))))), 2),
    }
    return y, metrics


def loop_to_seconds(loop: np.ndarray, seconds: float) -> np.ndarray:
    wanted = int(round(seconds * SR))
    repeats = int(np.ceil(wanted / len(loop)))
    return np.tile(loop, repeats)[:wanted]


def smooth_gate(gate: np.ndarray, attack_s: float = 0.07, release_s: float = 0.22) -> np.ndarray:
    """Сглаживает ступеньку 0/1 для плавного приглушения под голосом."""
    a = max(1, int(round(attack_s * SR)))
    r = max(1, int(round(release_s * SR)))
    kernel_attack = raised_cos(a)
    kernel_attack /= kernel_attack.sum()
    attack_env = np.convolve(gate, kernel_attack, mode="same")

    # Для релиза используем одностороннее экспоненциальное сглаживание.
    out = np.empty_like(gate)
    coef = np.exp(-1.0 / (release_s * SR))
    state = 0.0
    for i, value in enumerate(attack_env):
        state = max(float(value), coef * state)
        out[i] = state
    # Атаку оставляем короткой и симметричной; релиз — плавным.
    return np.minimum(1.0, out * 1.0)


# ─────────────────────────────── Вариант 1: колокольчики ───────────────────────────────

def warm_bell(freq: float, dur: float = 0.46, gain: float = 1.0) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    y = np.zeros(n)

    # Мягкий маримба-колокольчик: основной тон + лёгкие верхние обертоны.
    partials = [
        (1.0, 1.00, 0.27, 0.00),
        (2.0, 0.16, 0.13, 0.15),
        (2.756, 0.050, 0.060, 0.35),
        (4.0, 0.020, 0.045, 0.20),
    ]
    for ratio, amp, tau, phase in partials:
        y += amp * np.exp(-t / tau) * np.sin(TAU * freq * ratio * t + phase)

    # Тёплый нижний «корпус» на октаву ниже.
    y += 0.10 * np.exp(-t / 0.30) * np.sin(TAU * (freq / 2.0) * t + 0.05)

    # Мягкая атака молоточка, без щелчка.
    y *= 1.0 - np.exp(-t / 0.0035)
    r = int(round(0.055 * SR))
    y[-r:] *= raised_cos(r)[::-1]
    return gain * y


def make_warm_chimes() -> tuple[np.ndarray, dict]:
    loop_seconds = 2.0
    n = int(round(loop_seconds * SR))
    loop = np.zeros(n)
    notes = [659.25, 783.99, 659.25, 783.99]  # E5, G5 — тёплая большая терция
    for index, freq in enumerate(notes):
        add_at(loop, warm_bell(freq, 0.46, 0.95 if index % 2 else 1.0), index * 0.5)
    normalized, metrics = normalize_to_target(loop)
    return normalized, {
        "loopSeconds": loop_seconds,
        "notesHz": notes,
        "metrics": metrics,
        "formula": "мягкие колокольчики/маримба, E5–G5, 2 удара в секунду",
    }


# ─────────────────────────────── Вариант 2: игрушечный зумер ───────────────────────────────

def toy_buzz(freq: float, dur: float = 0.34, gain: float = 1.0) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n) / SR

    # Лёгкий «разгон» игрушечного моторчика в начале каждой ноты.
    bend = 1.0 - 0.032 * np.exp(-t / 0.018)
    vibrato = 1.0 + 0.0022 * np.sin(TAU * 5.6 * t)
    phase = TAU * freq * np.cumsum(bend * vibrato) / SR

    # Мягкий пилообразный тембр: гармоники быстро спадают, высокие срезаны.
    harmonics = [1.0, 0.42, 0.25, 0.14, 0.08, 0.048, 0.026, 0.014]
    y = np.zeros(n)
    for h, amp in enumerate(harmonics, start=1):
        y += amp * np.sin(h * phase + 0.10 * h)

    y = np.tanh(1.12 * y)
    env = np.ones(n)
    attack = int(round(0.016 * SR))
    env[:attack] = raised_cos(attack)
    env *= 0.86 + 0.14 * np.exp(-t / 0.075)
    env *= 1.0 + 0.025 * np.sin(TAU * 8.2 * t + 0.3)
    release = int(round(0.052 * SR))
    env[-release:] *= raised_cos(release)[::-1]
    return gain * y * env


def make_toy_buzzer() -> tuple[np.ndarray, dict]:
    loop_seconds = 1.6
    n = int(round(loop_seconds * SR))
    loop = np.zeros(n)
    notes = [392.0, 587.33, 392.0, 587.33]  # G4–D5 — бодрая чистая квинта
    for index, freq in enumerate(notes):
        add_at(loop, toy_buzz(freq, 0.34, 0.94 if freq > 500 else 1.0), index * 0.4)
    normalized, metrics = normalize_to_target(loop)
    return normalized, {
        "loopSeconds": loop_seconds,
        "notesHz": notes,
        "metrics": metrics,
        "formula": "игрушечный зумер, G4–D5, мягкий тембр с гармониками, 2,5 ноты в секунду",
    }


# ─────────────────────────────── Вариант 3: космический радар ───────────────────────────────

def radar_ping(freq: float, dur: float = 0.62, gain: float = 1.0, brightness: float = 1.0) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n) / SR
    env = (1.0 - np.exp(-t / 0.014)) * np.exp(-t / 0.22)
    y = (
        np.sin(TAU * freq * t)
        + 0.13 * brightness * np.sin(TAU * 2.0 * freq * t + 0.45)
        + 0.035 * brightness * np.sin(TAU * 3.0 * freq * t + 0.9)
    )
    y *= env
    r = int(round(0.09 * SR))
    y[-r:] *= raised_cos(r)[::-1]
    return gain * y


def make_space_radar() -> tuple[np.ndarray, dict]:
    loop_seconds = 2.4
    n = int(round(loop_seconds * SR))
    loop = np.zeros(n)
    notes = [523.25, 783.99]  # C5–G5 — светлая квинта
    starts = [0.0, 0.80]
    # Два «пинга» с мягким затухающим эхом; хвосты успевают стихнуть до конца петли.
    echo_taps = [
        (0.00, 0.34, 0.64),
        (0.22, 0.125, 0.42),
        (0.44, 0.045, 0.26),
        (0.66, 0.016, 0.16),
    ]
    for freq, start in zip(notes, starts):
        for delay, tap_gain, brightness in echo_taps:
            add_at(
                loop,
                radar_ping(freq, 0.62, tap_gain * (0.94 if freq > 700 else 1.0), brightness),
                start + delay,
            )
    normalized, metrics = normalize_to_target(loop)
    return normalized, {
        "loopSeconds": loop_seconds,
        "notesHz": notes,
        "metrics": metrics,
        "formula": "два сонарных пинга C5–G5 с затухающим эхом, без резких атак",
    }


# ─────────────────────────────── Вариант 4: плавный двухтоновый зумер ───────────────────────────────

def make_smooth_buzzer() -> tuple[np.ndarray, dict]:
    loop_seconds = 1.6
    n = int(round(loop_seconds * SR))
    t = np.arange(n) / SR

    # Частоты слегка скорректированы, чтобы за 1,6 с уложилось целое число
    # периодов обеих нот: петля получается бесшовной без щелчка на стыке.
    f_low = 260.0   # ≈ C4 (261.63 Гц)
    f_high = 392.5  # ≈ G4 (392.00 Гц)

    vib_phase = TAU * 5.0 * t  # 8 полных циклов вибрато за петлю
    phase_low = TAU * f_low * t + 0.06 * np.sin(vib_phase)
    phase_high = TAU * f_high * t + 0.05 * np.sin(vib_phase + 0.6)

    def warm_wave(phase: np.ndarray, base_freq: float, max_h: int) -> np.ndarray:
        wave = np.zeros_like(phase)
        for h in range(1, max_h + 1):
            f = base_freq * h
            lp = 1.0 / np.sqrt(1.0 + (f / 1300.0) ** 4)
            amp = (1.0 / (h**1.25)) * lp
            wave += amp * np.sin(h * phase + 0.10 * h)
        return wave

    low = warm_wave(phase_low, f_low, 9)
    high = warm_wave(phase_high, f_high, 7)

    # Плавные переходы: 0,72–0,80 с — вверх, 1,52–1,60 с — обратно вниз.
    high_gain = np.zeros(n)
    a0, a1 = int(round(0.72 * SR)), int(round(0.80 * SR))
    high_gain[a0:a1] = raised_cos(a1 - a0)
    high_gain[a1:int(round(1.52 * SR))] = 1.0
    b0, b1 = int(round(1.52 * SR)), n
    high_gain[b0:b1] = raised_cos(b1 - b0)[::-1]
    low_gain = 1.0 - high_gain

    y = low_gain * low + high_gain * high
    # Едва заметное «дыхание» и лёгкая пульсация; всё периодично за 1,6 с.
    y *= 0.92 + 0.045 * np.cos(TAU * (t / loop_seconds) * 2.0)
    y *= 1.0 + 0.02 * np.sin(TAU * 6.25 * t)
    y = np.tanh(1.15 * y / np.max(np.abs(y)))
    normalized, metrics = normalize_to_target(y)
    return normalized, {
        "loopSeconds": loop_seconds,
        "notesHz": [f_low, f_high],
        "metrics": metrics,
        "formula": "плавный непрерывный двухтоновый зумер C4–G4 с мягкими переходами",
    }


# ─────────────────────────────── Сборка превью с Алисой ───────────────────────────────

def load_voice(name: str) -> np.ndarray:
    x, sr = sf.read(VOICE_DIR / name, dtype="float64")
    if x.ndim > 1:
        x = x.mean(axis=1)
    if sr != SR:
        x = resample_poly(x, SR, sr)
    return x


def speech_end_seconds(x: np.ndarray, threshold: float = 0.008) -> float:
    win = int(round(0.01 * SR))
    rms = np.array(
        [
            np.sqrt(np.mean(x[i : i + win] ** 2))
            for i in range(0, max(1, len(x) - win + 1), win)
        ]
    )
    active = np.where(rms > threshold)[0]
    if len(active) == 0:
        return len(x) / SR
    return min(len(x) / SR, (active[-1] + 1) * win / SR)


def build_with_alisa_preview(loop: np.ndarray) -> tuple[np.ndarray, dict]:
    warning = load_voice("lava-warning.wav")
    danger = load_voice("danger.wav")
    clear = load_voice("clear-lava.wav")

    warn_start = 2.0
    danger_start = 7.0
    danger_repeat = 10.0
    clear_start = 13.0
    total_seconds = clear_start + len(clear) / SR + 0.18
    total = int(round(total_seconds * SR))

    voice = np.zeros(total)
    events = [
        (warn_start, warning),
        (danger_start, danger),
        (danger_repeat, danger),
        (clear_start, clear),
    ]
    duck_gate = np.zeros(total)
    for start_s, clip in events:
        add_at(voice, clip, start_s)
        start = int(round(start_s * SR))
        speech_end = speech_end_seconds(clip)
        end = min(total, int(round((start_s + speech_end + 0.03) * SR)))
        if end > start:
            duck_gate[max(0, start - int(0.015 * SR)) : end] = 1.0

    # Плавное приглушение сигнала под речью; вне речи сигнал звучит в полную силу.
    duck_env = smooth_gate(duck_gate, 0.06, 0.24)
    signal_gain = 1.0 - 0.50 * np.clip(duck_env, 0.0, 1.0)

    # Сигнал заканчивается ровно в момент начала отбоя (с коротким спадом до нуля).
    signal_end = int(round(clear_start * SR))
    signal = np.zeros(total)
    base_signal = loop_to_seconds(loop, clear_start + 0.01)
    signal[: min(total, len(base_signal))] = base_signal[: min(total, len(base_signal))]
    signal = signal * signal_gain
    signal[signal_end:] = 0.0
    fade_in = int(round(0.06 * SR))
    signal[:fade_in] *= raised_cos(fade_in)
    fade_out = int(round(0.09 * SR))
    signal[signal_end - fade_out : signal_end] *= raised_cos(fade_out)[::-1]

    mix = voice + signal
    peak = float(np.max(np.abs(mix)))
    # Голос уже нормализован почти до 0 dBFS, поэтому общий микс слегка
    # опускаем по пику, не искажая форму волны.
    if peak > 0.94:
        mix = mix * (0.94 / peak)
    # Голос в предпросмотре не должен звучать громче, чем в игре, — оставляем
    # исходный уровень голоса, а хвост после отбоя мягко затухает.
    tail_fade = int(round(0.06 * SR))
    mix[-tail_fade:] *= raised_cos(tail_fade)[::-1]
    return mix, {
        "seconds": round(total_seconds, 3),
        "timeline": {
            "signalStarts": 0.0,
            "warningStarts": warn_start,
            "dangerActiveStarts": danger_start,
            "clearStarts": clear_start,
            "signalStops": clear_start,
            "dangerCuesAt": [danger_start, danger_repeat],
        },
        "duckDepthDb": 6.0,
        "mixedPeakDb": round(float(db(float(np.max(np.abs(mix))))), 2),
    }


def write_mp3(path: Path, x: np.ndarray) -> None:
    x = np.clip(x, -0.999, 0.999).astype(np.float64)
    sf.write(str(path), x, SR, format="MP3", subtype="MPEG_LAYER_III")


# ─────────────────────────────── Главный сценарий ───────────────────────────────

def main() -> None:
    candidates = [
        {
            "id": "warm_chimes",
            "number": 1,
            "nameRu": "Тёплые колокольчики",
            "tagline": "Самый дружелюбный и «детский»",
            "description": "Мягкие колокольчики-маримба чередуют две ноты E5–G5. Похоже на добрый будильник или музыкальную шкатулку: заметно, но не тревожно.",
            "character": "музыкальный · тёплый · спокойный",
            "file": "01_warm_chimes",
            "make": make_warm_chimes,
        },
        {
            "id": "toy_buzzer",
            "number": 2,
            "nameRu": "Игрушечный зумер",
            "tagline": "Бодрый «би-бип» из детской игрушки",
            "description": "Мягкий двухтоновый зумер G4–D5 с чуть заметным «разгоном» в начале ноты, как у заводной игрушки. Слышно, что пора прятаться, но звук не злой и не резкий.",
            "character": "игровой · бодрый · слегка механический",
            "file": "02_toy_buzzer",
            "make": make_toy_buzzer,
        },
        {
            "id": "space_radar",
            "number": 3,
            "nameRu": "Космический радар",
            "tagline": "Светлые «пинги» с эхом",
            "description": "Два чистых сонарных сигнала C5–G5 с мягким затухающим эхом. Звучит как дружелюбный космический прибор: любопытно, а не страшно.",
            "character": "воздушный · фантастический · спокойный",
            "file": "03_space_radar",
            "make": make_space_radar,
        },
        {
            "id": "smooth_buzzer",
            "number": 4,
            "nameRu": "Плавный зумер «Волна»",
            "tagline": "Непрерывное тёплое «у-уИ-у-уИ»",
            "description": "Две низкие ноты C4–G4 плавно перетекают друг в друга без пауз. Мягкий, бархатный тембр и почти сирена, но в игрушечном регистре.",
            "character": "непрерывный · тёплый · более настойчивый",
            "file": "04_smooth_buzzer",
            "make": make_smooth_buzzer,
        },
    ]

    output = []
    for candidate in candidates:
        print("Генерирую:", candidate["nameRu"])
        loop, info = candidate["make"]()
        signal_seconds = 10.0
        signal_preview = fade_edges(loop_to_seconds(loop, signal_seconds), 0.06, 0.28)
        signal_path = BASE / "signals" / f"{candidate['file']}_signal.mp3"
        write_mp3(signal_path, signal_preview)

        with_alisa, mix_info = build_with_alisa_preview(loop)
        preview_path = BASE / "previews" / f"{candidate['file']}_with_alisa.mp3"
        write_mp3(preview_path, with_alisa)

        # Замеры именно 10-секундного превью (они совпадают с петлёй по громкости).
        output.append(
            {
                "number": candidate["number"],
                "id": candidate["id"],
                "nameRu": candidate["nameRu"],
                "tagline": candidate["tagline"],
                "description": candidate["description"],
                "character": candidate["character"],
                "signalFile": f"signals/{signal_path.name}",
                "previewFile": f"previews/{preview_path.name}",
                "signalSeconds": signal_seconds,
                "previewSeconds": mix_info["seconds"],
                "loopSeconds": info["loopSeconds"],
                "notesHz": info["notesHz"],
                "formula": info["formula"],
                "metrics": {
                    **info["metrics"],
                    "aWeightedRmsPreviewDb": round(db(a_weighted_rms(signal_preview)), 2),
                    "withAlisaPeakDb": mix_info["mixedPeakDb"],
                },
                "mix": mix_info,
            }
        )
        print("  ", info["metrics"], "| с голосом:", mix_info["mixedPeakDb"], "dB peak")

    (BASE / "options.json").write_text(
        json.dumps(
            {
                "note": "Архив выбора. Выбран вариант 2 «Игрушечный зумер»; он встроен в игру.",
                "targetAWeightedRmsDb": TARGET_A_RMS_DB,
                "signalPreviewSeconds": 10.0,
                "options": output,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print("Готово:", BASE)


if __name__ == "__main__":
    main()
