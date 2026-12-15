import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../common/app-exception';
import type { VideoProvider } from '../generated/prisma/enums';

/**
 * How a browser plays a video:
 *  - `file`  → a native <video src> (MP4 over https)
 *  - `embed` → an <iframe src> to the provider's privacy-friendly player
 */
export interface Playback {
  readonly kind: 'file' | 'embed';
  readonly src: string;
}

/**
 * One adapter per video host (docs/ARCHITECTURE.md §7, decision P3-1). Adapters never call the
 * provider: the admin enters the duration, and nothing is downloaded or stored by us.
 */
export interface VideoProviderAdapter {
  readonly provider: VideoProvider;
  /** Turns what the admin pasted into the canonical `providerRef`, or explains why not. */
  normalize(input: string): string;
  playback(ref: string): Playback;
}

const invalid = (issue: string) =>
  new AppException('VALIDATION_ERROR', 'The video address is not valid.', HttpStatus.BAD_REQUEST, [{ field: 'url', issue }]);

function parseUrl(input: string): URL | null {
  try {
    return new URL(input.trim());
  } catch {
    return null;
  }
}

/** A direct https link to an .mp4 file (any host the school controls or trusts). */
export class Mp4UrlProvider implements VideoProviderAdapter {
  readonly provider = 'MP4_URL' as const;

  normalize(input: string): string {
    const url = parseUrl(input);
    if (!url) throw invalid('must be a full https:// address of an .mp4 file');
    if (url.protocol !== 'https:') throw invalid('must use https://');
    if (url.username || url.password) throw invalid('must not contain a user name or password');
    if (!/\.mp4$/i.test(url.pathname)) throw invalid('must point to an .mp4 file');
    url.hash = '';
    const ref = url.toString();
    if (ref.length > 500 || /\s/.test(ref)) throw invalid('is too long (500 characters at most)');
    return ref;
  }

  playback(ref: string): Playback {
    return { kind: 'file', src: ref };
  }
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

/**
 * YouTube (unlisted videos), played through youtube-nocookie.com so no tracking cookies are
 * set before the student presses play. `enablejsapi=1` lets the Phase 4 player read the
 * position for server-side progress tracking.
 */
export class YoutubeProvider implements VideoProviderAdapter {
  readonly provider = 'YOUTUBE' as const;

  normalize(input: string): string {
    const raw = input.trim();
    if (YOUTUBE_ID.test(raw)) return raw;
    const url = parseUrl(raw);
    if (!url || !['https:', 'http:'].includes(url.protocol)) throw invalid('must be a YouTube link or an 11-character video id');
    const host = url.hostname.toLowerCase();
    let id: string | null = null;
    if (host === 'youtu.be') {
      id = url.pathname.split('/')[1] ?? null;
    } else if (YOUTUBE_HOSTS.has(host)) {
      const [first, second] = url.pathname.split('/').filter(Boolean);
      if (first === 'watch') id = url.searchParams.get('v');
      else if (['embed', 'shorts', 'live', 'v'].includes(first ?? '')) id = second ?? null;
    }
    if (!id || !YOUTUBE_ID.test(id)) throw invalid('must be a YouTube video link (not a channel or playlist)');
    return id;
  }

  playback(ref: string): Playback {
    return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${ref}?rel=0&enablejsapi=1` };
  }
}

/** Looks up the adapter for a stored `provider` value. */
@Injectable()
export class VideoProviders {
  private readonly adapters: ReadonlyMap<VideoProvider, VideoProviderAdapter> = new Map<VideoProvider, VideoProviderAdapter>([
    ['MP4_URL', new Mp4UrlProvider()],
    ['YOUTUBE', new YoutubeProvider()],
  ]);

  get(provider: VideoProvider): VideoProviderAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter) throw new Error(`No adapter for video provider ${provider}`);
    return adapter;
  }
}
