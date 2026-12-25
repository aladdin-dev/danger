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
 * Загружает WAV-реплики и проигрывает их через Web Audio API.
 *
 * Web Audio выбран намеренно: он позволяет разблокировать звук одним нажатием
 * «Начать игру», не создавать десятки <audio>-элементов и немедленно обрывать
 * предыдущую реплику, когда Алиса начинает новую.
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

  constructor(options: VoiceServiceOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? '/');
    this.onSpeakingChange = options.onSpeakingChange;
  }

  get speaking(): boolean {
    return this.speakingValue;
  }

  get isLoaded(): boolean {
    return this.buffers.size === VOICE_CLIP_NAMES.length;
  }

  /** Заранее скачивает файлы в фоне. Ошибки сети не считаются фатальными. */
  prewarm(): void {
    for (const name of VOICE_CLIP_NAMES) {
      void this.fetchRaw(name).catch(() => undefined);
    }
  }

  /**
   * Создаёт/возобновляет AudioContext и декодирует все реплики.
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

  /** Мгновенно обрывает текущую реплику (стоп игры, проверка голоса и т. п.). */
  stopAll(): void {
    this.playToken += 1;
    this.stopCurrentSource();
    this.setSpeaking(false);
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

    const decoded = await Promise.all(
      VOICE_CLIP_NAMES.map(async (name) => {
        const raw = await this.fetchRaw(name);
        // decodeAudioData отсоединяет переданный ArrayBuffer, поэтому копируем:
        // исходный буфер может пригодиться при повторной попытке.
        const buffer = await context.decodeAudioData(raw.slice(0));
        return [name, buffer] as const;
      }),
    );

    for (const [name, buffer] of decoded) this.buffers.set(name, buffer);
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
    this.onSpeakingChange?.(speaking);
  }
}
