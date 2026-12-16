import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * P8-2: the browser and the server must run the SAME rules. The engine and the levels are
 * kept as identical copies in the frontend (no shared package needed); this test fails as soon
 * as one copy changes without the other. Line endings are normalised (git may convert them).
 */
describe('maze engine copies', () => {
  const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const frontend = join(__dirname, '..', '..', '..', 'frontend', 'src', 'app', 'features', 'games', 'engine');

  it.each(['maze-engine.ts', 'maze-levels.ts'])('%s is identical in backend and frontend', (file) => {
    expect(read(join(frontend, file))).toBe(read(join(__dirname, file)));
  });
});
