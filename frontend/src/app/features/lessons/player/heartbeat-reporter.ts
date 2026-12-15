import { PlayerEvent } from './player-events';

export const HEARTBEAT_MS = 10_000;

/**
 * Sends a heartbeat every 10 s while the video plays and at once on play, pause, seek and end
 * (docs/ARCHITECTURE.md §6). Not Angular-specific so it can be tested with fake timers.
 */
export class HeartbeatReporter {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly position: () => number,
    private readonly send: (position: number) => void,
  ) {}

  handle(e: PlayerEvent): void {
    this.send(e.position);
    if (e.type === 'play') this.start();
    else if (e.type === 'pause' || e.type === 'ended') this.stop();
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private start(): void {
    this.stop();
    this.timer = setInterval(() => this.send(this.position()), HEARTBEAT_MS);
  }
}
