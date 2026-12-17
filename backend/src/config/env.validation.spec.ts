import { validateEnv } from './env.validation';

const DB = {
  DATABASE_URL: 'postgresql://user:pw@localhost:5432/test',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('applies defaults and converts numbers', () => {
    const env = validateEnv({ ...DB, PORT: '4000' });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.FRONTEND_ORIGIN).toBe('http://localhost:4200');
  });

  it('rejects invalid values without echoing them', () => {
    expect(() => validateEnv({ ...DB, NODE_ENV: 'staging-secret-value', PORT: '99999' })).toThrow(
      /NODE_ENV.*PORT|PORT.*NODE_ENV/,
    );
    try {
      validateEnv({ ...DB, NODE_ENV: 'staging-secret-value' });
    } catch (e) {
      expect((e as Error).message).not.toContain('staging-secret-value');
    }
  });

  it('requires FRONTEND_ORIGIN to be an http(s) URL', () => {
    expect(() => validateEnv({ ...DB, FRONTEND_ORIGIN: 'not a url' })).toThrow(/FRONTEND_ORIGIN/);
    expect(validateEnv({ ...DB, FRONTEND_ORIGIN: 'https://codekids.example' }).FRONTEND_ORIGIN).toBe(
      'https://codekids.example',
    );
  });

  it('requires a postgresql DATABASE_URL and never echoes it', () => {
    expect(() => validateEnv({ JWT_ACCESS_SECRET: 'x'.repeat(32) })).toThrow(/DATABASE_URL/);
    try {
      validateEnv({ ...DB, DATABASE_URL: 'mysql://u:hunter2@x/db' });
      throw new Error('should have thrown');
    } catch (e) {
      expect((e as Error).message).toMatch(/DATABASE_URL/);
      expect((e as Error).message).not.toContain('hunter2');
    }
  });

  it('requires a long JWT secret and never echoes it', () => {
    try {
      validateEnv({ ...DB, JWT_ACCESS_SECRET: 'tooshort-secret' });
      throw new Error('should have thrown');
    } catch (e) {
      expect((e as Error).message).toMatch(/JWT_ACCESS_SECRET must be at least 32/);
      expect((e as Error).message).not.toContain('tooshort-secret');
    }
    expect(validateEnv(DB).ACCESS_TOKEN_TTL_SECONDS).toBe(900);
    expect(validateEnv(DB).REFRESH_TOKEN_TTL_DAYS).toBe(7);
  });

  it('defaults TRUST_PROXY to 0 and bounds it', () => {
    expect(validateEnv(DB).TRUST_PROXY).toBe(0);
    expect(validateEnv({ ...DB, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
    expect(() => validateEnv({ ...DB, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });

  describe('production rules', () => {
    const PROD = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://codekids:q7Zr2mXk9vLw@db.internal:5432/codekids',
      JWT_ACCESS_SECRET: 'Zk3vQ8mXr2LwT7yB1nHc5dFg9aSj4eUo6pIx0RtVb',
      FRONTEND_ORIGIN: 'https://codekids.school',
      TRUST_PROXY: '1',
    };

    it('accepts a sound production configuration', () => {
      expect(validateEnv(PROD).NODE_ENV).toBe('production');
    });

    it('does not apply to development or test', () => {
      expect(() => validateEnv({ ...DB, NODE_ENV: 'test' })).not.toThrow();
      expect(() => validateEnv(DB)).not.toThrow();
    });

    it.each([
      ['http origin', { FRONTEND_ORIGIN: 'http://codekids.school' }, /FRONTEND_ORIGIN must use https/],
      ['origin with a path', { FRONTEND_ORIGIN: 'https://codekids.school/app' }, /bare origin/],
      ['trailing slash', { FRONTEND_ORIGIN: 'https://codekids.school/' }, /bare origin/],
      ['localhost origin', { FRONTEND_ORIGIN: 'https://localhost' }, /localhost/],
      ['repeated-character secret', { JWT_ACCESS_SECRET: 'a'.repeat(40) }, /JWT_ACCESS_SECRET looks like a placeholder/],
      ['placeholder secret', { JWT_ACCESS_SECRET: 'please-change-me-to-a-long-random-value' }, /JWT_ACCESS_SECRET looks like a placeholder/],
      ['placeholder database password', { DATABASE_URL: 'postgresql://codekids:CHANGE_ME@db:5432/codekids' }, /DATABASE_URL still contains/],
      ['no proxy configured', { TRUST_PROXY: '0' }, /TRUST_PROXY must be at least 1/],
    ])('rejects %s without echoing secrets', (_name, override, message) => {
      try {
        validateEnv({ ...PROD, ...override });
        throw new Error('should have thrown');
      } catch (e) {
        const text = (e as Error).message;
        expect(text).toMatch(message);
        expect(text).not.toContain(PROD.DATABASE_URL);
        expect(text).not.toContain(PROD.JWT_ACCESS_SECRET);
        expect(text).not.toContain('CHANGE_ME');
        expect(text).not.toContain('please-change-me');
      }
    });
  });
});
