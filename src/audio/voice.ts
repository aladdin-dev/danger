export type VoiceClip =
  | 'lava-warning'
  | 'rocks-warning'
  | 'danger'
  | 'clear-lava'
  | 'clear-rocks'
  | 'clear-both';

export interface VoiceClipInfo {
  file: string;
  text: string;
}

/**
 * Все реплики синтезированы локально голосом из пресета «Алиса» (XTTS-v2).
 * Файлы лежат рядом со статикой, поэтому игра не обращается к внешним API.
 */
export const VOICE_CLIPS: Record<VoiceClip, VoiceClipInfo> = {
  'lava-warning': {
    file: 'lava-warning.wav',
    text: 'Пол — это лава! Через пять, четыре, три, два, один.',
  },
  'rocks-warning': {
    file: 'rocks-warning.wav',
    text: 'С неба сыпятся камни! Через пять, четыре, три, два, один.',
  },
  danger: {
    file: 'danger.wav',
    text: 'Опасность!',
  },
  'clear-lava': {
    file: 'clear-lava.wav',
    text: 'Опасность миновала. Пол больше не лава.',
  },
  'clear-rocks': {
    file: 'clear-rocks.wav',
    text: 'Опасность миновала.',
  },
  'clear-both': {
    file: 'clear-both.wav',
    text: 'Опасность миновала. Пол больше не лава. Камни больше не падают.',
  },
};

export const VOICE_CLIP_NAMES = Object.keys(VOICE_CLIPS) as VoiceClip[];

/** Выбранный вариант 2 — «Игрушечный зумер» (см. sound-options/). */
export const SIGNAL_FILE = 'toy-buzzer.wav';
export const SIGNAL_PATH = `audio/sfx/${SIGNAL_FILE}`;

/** Во время речи Алисы сигнал приглушается на 6 дБ, чтобы не мешать словам. */
export const SIGNAL_DUCK_GAIN = 0.5;
export const SIGNAL_FADE_IN_S = 0.06;
export const SIGNAL_FADE_OUT_S = 0.08;

export interface VoiceServiceOptions {
  baseUrl?: string;
  onSpeakingChange?: (speaking: boolean) => void;
}

type AudioContextConstructor = new (options?: AudioContextOptions) => AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? w.webkitAudioContext ?? null;
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}

/**
 * Загружает WAV-реплики и сигнал, проигрывает их через Web Audio API.
 *
 * Web Audio выбран намеренно: он позволяет разблокировать звук одним нажатием
 * «Начать игру», не создавать десятки <audio>-элементов и немедленно обрывать
 * предыдущую реплику, когда Алиса начинает новую. Сигнал живёт на отдельной
 * петле и отдельной шине громкости: он не перезапускается при наложении
 * опасностей, а голос Алисы плавно приглушает его, но не останавливает.
 */
export class VoiceService {
  private readonly baseUrl: string;
  private readonly onSpeakingChange?: (speaking: boolean) => void;

  private context: AudioContext | null = null;
  private readonly buffers = new Map<VoiceClip, AudioBuffer>();
  private readonly rawBuffers = new Map<VoiceClip, ArrayBuffer>();
  private readonly rawRequests = new Map<VoiceClip, Promise<ArrayBuffer>>();
  private loadPromise: Promise<void> | null = null;

  private currentSource: AudioBufferSourceNode | null = null;
  private playToken = 0;
  private speakingValue = false;

  private signalBuffer: AudioBuffer | null = null;
  private signalRawBuffer: ArrayBuffer | null = null;
  private signalRawRequest: Promise<ArrayBuffer> | null = null;
  private signalSource: AudioBufferSourceNode | null = null;
  private signalDuckGain: GainNode | null = null;
  private signalMasterGain: GainNode | null = null;
  private signalCommandToken = 0;

  constructor(options: VoiceServiceOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? '/');
    this.onSpeakingChange = options.onSpeakingChange;
  }

  get speaking(): boolean {
    return this.speakingValue;
  }

  get isLoaded(): boolean {
    return (
      this.buffers.size === VOICE_CLIP_NAMES.length && this.signalBuffer !== null
    );
  }

  /** Звучит ли сейчас петля сигнала (без учёта короткого затухания). */
  get signalPlaying(): boolean {
    return this.signalSource !== null;
  }

  /** Заранее скачивает голос и сигнал в фоне. Ошибки сети не фатальны. */
  prewarm(): void {
    for (const name of VOICE_CLIP_NAMES) {
      void this.fetchRaw(name).catch(() => undefined);
    }
    void this.fetchSignalRaw().catch(() => undefined);
  }

  /**
   * Создаёт/возобновляет AudioContext и декодирует все реплики и сигнал.
   * Вызывать из обработчика жеста пользователя (клик по «Начать игру»).
   */
  async unlockAndLoad(): Promise<void> {
    await this.ensureContext();

    if (this.isLoaded) return;
    if (!this.loadPromise) {
      this.loadPromise = this.loadAll().catch((error: unknown) => {
        this.loadPromise = null;
        throw error;
      });
    }
    await this.loadPromise;
  }

  async play(clip: VoiceClip): Promise<void> {
    const token = ++this.playToken;

    try {
      await this.unlockAndLoad();
    } catch {
      if (token === this.playToken) this.setSpeaking(false);
      return;
    }

    if (token !== this.playToken) return;

    const context = this.context;
    const buffer = this.buffers.get(clip);
    if (!context || !buffer) return;

    if (context.state === 'suspended') {
      try {
        await context.resume();
      } catch {
        // Если браузер не дал возобновить звук, просто не ломаем таймеры игры.
      }
    }
    if (token !== this.playToken) return;

    this.stopCurrentSource();

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);

    this.currentSource = source;
    this.setSpeaking(true);

    source.onended = () => {
      if (this.currentSource !== source) return;
      this.currentSource = null;
      source.disconnect();
      this.setSpeaking(false);
    };

    try {
      source.start();
    } catch {
      if (this.currentSource === source) this.currentSource = null;
      source.disconnect();
      this.setSpeaking(false);
    }
  }

  /**
   * Включает бесшовную петлю выбранного сигнала. Идемпотентно: повторный
   * вызов во время уже звучащей петли ничего не перезапускает — это важно
   * для наложения опасностей и для второго предупреждения.
   */
  startSignal(): void {
    const token = ++this.signalCommandToken;

    void (async () => {
      try {
        await this.unlockAndLoad();
        if (token !== this.signalCommandToken || this.signalSource) return;

        const context = this.context;
        const buffer = this.signalBuffer;
        if (!context || !buffer) return;

        if (context.state === 'suspended') {
          try {
            await context.resume();
          } catch {
            // Ниже source.start всё равно попробует запуститься.
          }
        }
        if (token !== this.signalCommandToken || this.signalSource) return;

        this.startSignalSource(context, buffer);
      } catch {
        // Ошибка звука не должна ломать таймеры игры.
      }
    })();
  }

  /** Плавно выключает сигнал. Повторный вызов безопасен. */
  stopSignal(fadeSeconds: number = SIGNAL_FADE_OUT_S): void {
    this.signalCommandToken += 1;
    this.stopSignalSource(fadeSeconds);
  }

  /** Мгновенно обрывает текущую реплику и останавливает сигнал. */
  stopAll(): void {
    this.playToken += 1;
    this.stopCurrentSource();
    this.setSpeaking(false);
    this.stopSignal();
  }

  private async ensureContext(): Promise<void> {
    if (!this.context) {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) {
        throw new Error('Браузер не поддерживает воспроизведение звука.');
      }
      this.context = new Ctor({ latencyHint: 'interactive' });
    }

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }

  private async loadAll(): Promise<void> {
    await this.ensureContext();
    const context = this.context;
    if (!context) throw new Error('Звук недоступен.');

    const [decoded, signal] = await Promise.all([
      Promise.all(
        VOICE_CLIP_NAMES.map(async (name) => {
          const raw = await this.fetchRaw(name);
          // decodeAudioData отсоединяет переданный ArrayBuffer, поэтому копируем:
          // исходный буфер может пригодиться при повторной попытке.
          const buffer = await context.decodeAudioData(raw.slice(0));
          return [name, buffer] as const;
        }),
      ),
      this.decodeSignal(context),
    ]);

    for (const [name, buffer] of decoded) this.buffers.set(name, buffer);
    this.signalBuffer = signal;
  }

  private async decodeSignal(context: AudioContext): Promise<AudioBuffer> {
    const raw = await this.fetchSignalRaw();
    return context.decodeAudioData(raw.slice(0));
  }

  private fetchRaw(name: VoiceClip): Promise<ArrayBuffer> {
    const cached = this.rawBuffers.get(name);
    if (cached) return Promise.resolve(cached);

    const inFlight = this.rawRequests.get(name);
    if (inFlight) return inFlight;

    const request = fetch(`${this.baseUrl}audio/alisa/${VOICE_CLIPS[name].file}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Не удалось загрузить реплику: ${response.status}`);
        }
        const buffer = await response.arrayBuffer();
        this.rawBuffers.set(name, buffer);
        return buffer;
      })
      .finally(() => {
        this.rawRequests.delete(name);
      });

    this.rawRequests.set(name, request);
    return request;
  }

  private fetchSignalRaw(): Promise<ArrayBuffer> {
    if (this.signalRawBuffer) return Promise.resolve(this.signalRawBuffer);
    if (this.signalRawRequest) return this.signalRawRequest;

    const request = fetch(`${this.baseUrl}${SIGNAL_PATH}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Не удалось загрузить звуковой сигнал: ${response.status}`);
        }
        const buffer = await response.arrayBuffer();
        this.signalRawBuffer = buffer;
        return buffer;
      })
      .finally(() => {
        this.signalRawRequest = null;
      });

    this.signalRawRequest = request;
    return request;
  }

  private startSignalSource(context: AudioContext, buffer: AudioBuffer): void {
    let source: AudioBufferSourceNode | null = null;
    let duckGain: GainNode | null = null;
    let masterGain: GainNode | null = null;

    try {
      source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = buffer.duration;

      duckGain = context.createGain();
      duckGain.gain.value = this.speakingValue ? SIGNAL_DUCK_GAIN : 1;

      masterGain = context.createGain();
      masterGain.gain.value = 0;

      source.connect(duckGain);
      duckGain.connect(masterGain);
      masterGain.connect(context.destination);

      const now = context.currentTime;
      masterGain.gain.setValueAtTime(0, now);
      masterGain.gain.linearRampToValueAtTime(1, now + SIGNAL_FADE_IN_S);

      this.signalSource = source;
      this.signalDuckGain = duckGain;
      this.signalMasterGain = masterGain;

      source.onended = () => {
        if (this.signalSource === source) {
          this.signalSource = null;
          this.signalDuckGain = null;
          this.signalMasterGain = null;
        }
        try {
          source?.disconnect();
          duckGain?.disconnect();
          masterGain?.disconnect();
        } catch {
          // Узлы могли быть уже отключены при остановке.
        }
      };

      source.start(now);
    } catch {
      if (this.signalSource === source) {
        this.signalSource = null;
        this.signalDuckGain = null;
        this.signalMasterGain = null;
      }
      try {
        source?.disconnect();
        duckGain?.disconnect();
        masterGain?.disconnect();
      } catch {
        // Ничего не делаем: звук недоступен, таймеры игры продолжат работу.
      }
    }
  }

  private stopSignalSource(fadeSeconds: number): void {
    const source = this.signalSource;
    const masterGain = this.signalMasterGain;
    const duckGain = this.signalDuckGain;
    if (!source || !masterGain) return;

    this.signalSource = null;
    this.signalMasterGain = null;
    this.signalDuckGain = null;

    source.onended = () => {
      try {
        source.disconnect();
        duckGain?.disconnect();
        masterGain.disconnect();
      } catch {
        // Узлы уже могли быть отключены.
      }
    };

    const context = this.context;
    if (!context) {
      try {
        source.stop();
      } catch {
        // Источник уже остановлен.
      }
      return;
    }

    try {
      const now = context.currentTime;
      const fade = Math.max(0.005, Math.min(fadeSeconds, 1));
      const end = now + fade;
      const gain = masterGain.gain;
      // cancelAndHoldAtTime сохраняет текущую громкость, если сигнал ещё
      // плавно нарастал или уже приглушался под голосом.
      const holdable = gain as AudioParam & {
        cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
      };
      if (typeof holdable.cancelAndHoldAtTime === 'function') {
        holdable.cancelAndHoldAtTime(now);
      } else {
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
      }
      gain.linearRampToValueAtTime(0, end);
      source.stop(end + 0.02);
    } catch {
      try {
        source.stop();
      } catch {
        // Источник уже остановлен.
      }
    }
  }

  private updateSignalDucking(): void {
    const context = this.context;
    const duckGain = this.signalDuckGain;
    if (!context || !duckGain) return;

    try {
      const now = context.currentTime;
      const target = this.speakingValue ? SIGNAL_DUCK_GAIN : 1;
      const timeConstant = this.speakingValue ? 0.035 : 0.12;
      duckGain.gain.setTargetAtTime(target, now, timeConstant);
    } catch {
      // Не критично: сигнал продолжит звучать с текущей громкостью.
    }
  }

  private stopCurrentSource(): void {
    const source = this.currentSource;
    if (!source) return;
    this.currentSource = null;
    source.onended = null;
    try {
      source.stop();
    } catch {
      // Источник мог уже закончиться.
    }
    source.disconnect();
  }

  private setSpeaking(speaking: boolean): void {
    if (this.speakingValue === speaking) return;
    this.speakingValue = speaking;
    this.updateSignalDucking();
    this.onSpeakingChange?.(speaking);
  }
}
