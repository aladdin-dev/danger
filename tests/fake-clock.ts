interface Task {
  at: number;
  order: number;
  callback: () => void;
}

/** Управляемые часы для проверки точных таймингов без ожидания в реальном времени. */
export class FakeClock {
  private current = 0;
  private nextId = 1;
  private nextOrder = 0;
  private tasks = new Map<number, Task>();

  now = (): number => this.current;

  setTimer = (callback: () => void, delayMs: number): number => {
    const id = this.nextId++;
    this.tasks.set(id, {
      at: this.current + Math.max(0, delayMs),
      order: this.nextOrder++,
      callback,
    });
    return id;
  };

  clearTimer = (id: number): void => {
    this.tasks.delete(id);
  };

  pendingCount(): number {
    return this.tasks.size;
  }

  /** Перемещает время вперёд, выполняя все наступившие таймеры по порядку. */
  advance(ms: number): void {
    const target = this.current + ms;
    for (;;) {
      let chosenId: number | null = null;
      let chosen: Task | null = null;

      for (const [id, task] of this.tasks) {
        if (task.at > target) continue;
        if (
          chosen === null ||
          task.at < chosen.at ||
          (task.at === chosen.at && task.order < chosen.order)
        ) {
          chosen = task;
          chosenId = id;
        }
      }

      if (chosenId === null || chosen === null) break;

      this.tasks.delete(chosenId);
      this.current = chosen.at;
      chosen.callback();
    }

    this.current = target;
  }
}

export function randomSequence(
  values: number[],
  fallback = 0.5,
): { next: () => number; calls: () => number } {
  let index = 0;
  return {
    next: () => {
      const value = index < values.length ? values[index] : fallback;
      index += 1;
      return value;
    },
    calls: () => index,
  };
}
