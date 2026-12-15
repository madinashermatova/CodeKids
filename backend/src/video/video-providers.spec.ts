import { AppException } from '../common/app-exception';
import { Mp4UrlProvider, VideoProviders, YoutubeProvider } from './video-providers';

const issueOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof AppException) return e.details[0].issue;
    throw e;
  }
  throw new Error('expected a validation error');
};

describe('YoutubeProvider', () => {
  const yt = new YoutubeProvider();

  it.each([
    ['dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=PL123'],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ'],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0'],
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ'],
    ['  https://www.youtube.com/live/dQw4w9WgXcQ  '],
  ])('reads the id from %s', (input) => {
    expect(yt.normalize(input)).toBe('dQw4w9WgXcQ');
  });

  it.each([
    ['https://www.youtube.com/@codekids'],
    ['https://www.youtube.com/playlist?list=PL123'],
    ['https://www.youtube.com/watch?v=short'],
    ['https://vimeo.com/123456'],
    ['https://evil.example/watch?v=dQw4w9WgXcQ'],
    ['https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'],
    ['javascript:alert(1)'],
    ['not a link'],
  ])('rejects %s', (input) => {
    expect(() => yt.normalize(input)).toThrow(AppException);
  });

  it('plays through youtube-nocookie with the JS API enabled', () => {
    expect(yt.playback('dQw4w9WgXcQ')).toEqual({ kind: 'embed', src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&enablejsapi=1' });
  });
});

describe('Mp4UrlProvider', () => {
  const mp4 = new Mp4UrlProvider();

  it('accepts https .mp4 links and drops the fragment', () => {
    expect(mp4.normalize(' https://cdn.example.org/videos/lesson-1.MP4?v=2#t=10 ')).toBe('https://cdn.example.org/videos/lesson-1.MP4?v=2');
    expect(mp4.playback('https://cdn.example.org/a.mp4')).toEqual({ kind: 'file', src: 'https://cdn.example.org/a.mp4' });
  });

  it('explains what is wrong', () => {
    expect(issueOf(() => mp4.normalize('http://cdn.example.org/a.mp4'))).toBe('must use https://');
    expect(issueOf(() => mp4.normalize('https://cdn.example.org/a.mov'))).toBe('must point to an .mp4 file');
    expect(issueOf(() => mp4.normalize('https://user:pw@cdn.example.org/a.mp4'))).toBe('must not contain a user name or password');
    expect(issueOf(() => mp4.normalize('cdn.example.org/a.mp4'))).toBe('must be a full https:// address of an .mp4 file');
    expect(issueOf(() => mp4.normalize(`https://cdn.example.org/${'a'.repeat(500)}.mp4`))).toBe('is too long (500 characters at most)');
  });
});

describe('VideoProviders', () => {
  it('has an adapter for every provider in the schema', () => {
    const registry = new VideoProviders();
    expect(registry.get('MP4_URL')).toBeInstanceOf(Mp4UrlProvider);
    expect(registry.get('YOUTUBE')).toBeInstanceOf(YoutubeProvider);
  });
});
