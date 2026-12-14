import { randomInt } from 'node:crypto';
import { passwordProblems } from '../../auth/password-policy';

/**
 * Child-friendly temporary passwords (P3-3): two easy words and a 3-digit number, e.g.
 * "tiger-river-472". With 256 words that is 256² × 900 ≈ 59 million combinations (~26 bits) —
 * enough together with the login rate limits (10 tries / 15 min per username) and Argon2id.
 * The admin hands it to the student; it is shown once and stored only as a hash.
 */
export const PASSWORD_WORDS: readonly string[] = [
  'apple', 'arrow', 'badge', 'baker', 'bamboo', 'banana', 'beach', 'bear', 'bell', 'berry',
  'bird', 'blue', 'boat', 'bolt', 'book', 'brave', 'bread', 'brick', 'bridge', 'bright',
  'brook', 'brush', 'bubble', 'bunny', 'butter', 'cabin', 'cactus', 'cake', 'camel', 'camp',
  'candle', 'candy', 'canoe', 'card', 'carrot', 'castle', 'cedar', 'chalk', 'cherry', 'chess',
  'circle', 'cloud', 'clover', 'coach', 'coast', 'cocoa', 'comet', 'coral', 'cotton', 'crane',
  'crayon', 'cricket', 'crown', 'cub', 'cup', 'daisy', 'dance', 'delta', 'desert', 'dolphin',
  'dot', 'dove', 'dragon', 'dream', 'drum', 'duck', 'eagle', 'earth', 'echo', 'elm',
  'ember', 'falcon', 'fern', 'field', 'fig', 'finch', 'flag', 'flame', 'flute', 'foam',
  'forest', 'fox', 'frog', 'frost', 'fruit', 'gecko', 'gem', 'giant', 'ginger', 'glade',
  'globe', 'glow', 'goat', 'gold', 'grape', 'grass', 'green', 'guitar', 'harbor', 'hawk',
  'hazel', 'heart', 'hedge', 'hero', 'hill', 'honey', 'hoop', 'horse', 'iris', 'island',
  'ivory', 'jade', 'jaguar', 'jam', 'jelly', 'jet', 'juice', 'jungle', 'kayak', 'kettle',
  'kite', 'kiwi', 'koala', 'lake', 'lamp', 'lark', 'lava', 'leaf', 'lemon', 'lily',
  'lime', 'lion', 'llama', 'lotus', 'lucky', 'lunar', 'mango', 'maple', 'marble', 'meadow',
  'melon', 'mint', 'mirror', 'moon', 'moose', 'moss', 'mountain', 'music', 'nest', 'noble',
  'north', 'nova', 'oak', 'oasis', 'ocean', 'olive', 'orange', 'orbit', 'otter', 'owl',
  'palm', 'panda', 'paper', 'parrot', 'peach', 'pear', 'pebble', 'pencil', 'pepper', 'piano',
  'pilot', 'pine', 'pixel', 'planet', 'plum', 'polar', 'pony', 'puffin', 'puzzle', 'quartz',
  'quest', 'quiet', 'rabbit', 'radar', 'rain', 'rainbow', 'raven', 'reef', 'river', 'robin',
  'robot', 'rocket', 'rose', 'ruby', 'sail', 'salmon', 'sand', 'saturn', 'seal', 'shell',
  'silver', 'sky', 'sleepy', 'smile', 'snow', 'solar', 'spark', 'spring', 'squid', 'star',
  'stone', 'storm', 'sugar', 'summer', 'sunny', 'swan', 'swift', 'tango', 'teal', 'thunder',
  'tiger', 'toast', 'topaz', 'torch', 'tower', 'train', 'tulip', 'turtle', 'umbrella', 'valley',
  'velvet', 'violet', 'wave', 'whale', 'willow', 'wind', 'winter', 'wolf', 'wonder', 'yak',
  'yellow', 'yoga', 'zebra', 'zero', 'zigzag', 'zinc', 'acorn', 'amber', 'anchor', 'aqua',
  'atlas', 'autumn', 'basil', 'beacon', 'birch', 'blossom',
];

const pick = (): string => PASSWORD_WORDS[randomInt(PASSWORD_WORDS.length)];

/** A new temporary password that satisfies the student password policy for this username. */
export function generateTemporaryPassword(username: string): string {
  for (;;) {
    const candidate = `${pick()}-${pick()}-${randomInt(100, 1000)}`;
    if (passwordProblems(candidate, username, 'STUDENT').length === 0) return candidate;
  }
}
