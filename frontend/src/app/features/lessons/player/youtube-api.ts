/**
 * Minimal typing and loader for the YouTube IFrame Player API (P4-5). Loaded only when a
 * lesson with a YouTube video opens; no npm dependency. https://developers.google.com/youtube/iframe_api_reference
 */
export interface YtPlayer {
  getCurrentTime(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  destroy(): void;
}

export interface YtStateEvent {
  readonly data: number;
}

export interface YtNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      host: string;
      videoId: string;
      width?: string;
      height?: string;
      playerVars: Record<string, string | number>;
      events: { onReady?: () => void; onStateChange?: (e: YtStateEvent) => void; onError?: () => void };
    },
  ) => YtPlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
}

declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YT_SCRIPT = 'https://www.youtube.com/iframe_api';
let loading: Promise<YtNamespace> | null = null;

export function loadYoutubeApi(doc: Document = document): Promise<YtNamespace> {
  const win = doc.defaultView as Window;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  loading ??= new Promise<YtNamespace>((resolve, reject) => {
    const previous = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (win.YT) resolve(win.YT);
    };
    const script = doc.createElement('script');
    script.src = YT_SCRIPT;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('YouTube player could not be loaded'));
    };
    doc.head.appendChild(script);
  });
  return loading;
}

/** "https://www.youtube-nocookie.com/embed/<id>?…" → id (the server builds this URL). */
export function youtubeIdFrom(src: string): string | null {
  return /\/embed\/([A-Za-z0-9_-]{11})(?:[?#]|$)/.exec(src)?.[1] ?? null;
}
