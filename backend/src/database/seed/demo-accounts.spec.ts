import { DEMO_ACCOUNTS, assertDemoAllowed } from './demo-accounts';
import { passwordProblems } from '../../auth/password-policy';

const LOCAL = { NODE_ENV: 'development', DATABASE_URL: 'postgresql://u:p@localhost:5432/codekids' };

describe('assertDemoAllowed', () => {
  it('allows development on this machine', () => {
    expect(() => assertDemoAllowed(LOCAL)).not.toThrow();
    expect(() => assertDemoAllowed({ ...LOCAL, DATABASE_URL: 'postgresql://u:p@127.0.0.1/db' })).not.toThrow();
    expect(() => assertDemoAllowed({ DATABASE_URL: LOCAL.DATABASE_URL })).not.toThrow(); // NODE_ENV defaults to development
  });

  it('refuses production, even on localhost', () => {
    expect(() => assertDemoAllowed({ ...LOCAL, NODE_ENV: 'production' })).toThrow(/production/);
  });

  it('refuses a database on another machine and never echoes the connection string', () => {
    try {
      assertDemoAllowed({ ...LOCAL, DATABASE_URL: 'postgresql://secretuser:secretpass@db.example.com/prod' });
      throw new Error('should have thrown');
    } catch (e) {
      const message = (e as Error).message;
      expect(message).toMatch(/this machine/);
      expect(message).not.toMatch(/secretpass|secretuser|db\.example/);
    }
  });

  it('refuses a missing or broken DATABASE_URL', () => {
    expect(() => assertDemoAllowed({ NODE_ENV: 'development' })).toThrow(/DATABASE_URL/);
    expect(() => assertDemoAllowed({ DATABASE_URL: 'not a url' })).toThrow(/DATABASE_URL/);
  });
});

describe('DEMO_ACCOUNTS', () => {
  it('pass the real password policy, so the app accepts the logins', () => {
    expect(passwordProblems(DEMO_ACCOUNTS.admin.password, DEMO_ACCOUNTS.admin.username, 'SUPER_ADMIN')).toEqual([]);
    expect(passwordProblems(DEMO_ACCOUNTS.student.password, DEMO_ACCOUNTS.student.username, 'STUDENT')).toEqual([]);
  });
});
