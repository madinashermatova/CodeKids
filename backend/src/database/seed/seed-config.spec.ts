import { SeedConfigError, readSeedConfig } from './seed-config';

const BASE = { SEED_ADMIN_USERNAME: 'admin', SEED_ADMIN_PASSWORD: 'correct-horse-staple' };
const DEMO = {
  SEED_DEMO_STUDENT: 'true',
  SEED_DEMO_STUDENT_USERNAME: 'demo.student',
  SEED_DEMO_STUDENT_PASSWORD: 'river-blue-42',
};

describe('readSeedConfig', () => {
  it('reads the admin and leaves the demo student off by default', () => {
    const c = readSeedConfig(BASE);
    expect(c.admin.username).toBe('admin');
    expect(c.demoStudent).toBeNull();
  });

  it('enables the demo student only when SEED_DEMO_STUDENT=true', () => {
    expect(readSeedConfig({ ...BASE, ...DEMO }).demoStudent?.username).toBe('demo.student');
    expect(readSeedConfig({ ...BASE, ...DEMO, SEED_DEMO_STUDENT: 'yes' }).demoStudent).toBeNull();
  });

  it('refuses the demo student in production', () => {
    expect(() => readSeedConfig({ ...BASE, ...DEMO, NODE_ENV: 'production' })).toThrow(/production/);
  });

  it('reports every problem without echoing secret values', () => {
    try {
      readSeedConfig({ SEED_ADMIN_USERNAME: 'a b', SEED_ADMIN_PASSWORD: 'hunter2' });
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(SeedConfigError);
      const msg = (e as Error).message;
      expect(msg).toMatch(/SEED_ADMIN_USERNAME/);
      expect(msg).toMatch(/SEED_ADMIN_PASSWORD must be at least 12 characters/);
      expect(msg).not.toContain('hunter2');
    }
  });

  it('rejects a demo username equal to the admin username', () => {
    expect(() =>
      readSeedConfig({ ...BASE, ...DEMO, SEED_DEMO_STUDENT_USERNAME: 'ADMIN' }),
    ).toThrow(/must differ/);
  });
});
