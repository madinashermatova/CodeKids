import { passwordProblems } from '../../auth/password-policy';
import { PASSWORD_WORDS, generateTemporaryPassword } from './temporary-password';

describe('generateTemporaryPassword', () => {
  it('uses 256 distinct simple lower-case words', () => {
    expect(new Set(PASSWORD_WORDS).size).toBe(256);
    for (const w of PASSWORD_WORDS) expect(w).toMatch(/^[a-z]{2,8}$/);
  });

  it('produces word-word-number passwords that pass the student policy', () => {
    for (let i = 0; i < 200; i++) {
      const p = generateTemporaryPassword('aziza.k');
      expect(p).toMatch(/^[a-z]+-[a-z]+-[1-9]\d{2}$/);
      expect(passwordProblems(p, 'aziza.k', 'STUDENT')).toEqual([]);
    }
  });

  it('never contains the username', () => {
    for (let i = 0; i < 200; i++) expect(generateTemporaryPassword('fox')).not.toContain('fox');
  });

  it('is not repetitive', () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateTemporaryPassword('aziza.k')));
    expect(seen.size).toBeGreaterThan(195);
  });
});
