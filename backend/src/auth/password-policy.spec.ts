import { passwordProblems } from './password-policy';

describe('passwordProblems', () => {
  it('accepts reasonable passwords', () => {
    expect(passwordProblems('river-blue-42', 'aziza', 'STUDENT')).toEqual([]);
    expect(passwordProblems('correct-horse-staple', 'admin', 'SUPER_ADMIN')).toEqual([]);
  });

  it('requires 12 characters for the admin and 8 for students', () => {
    expect(passwordProblems('short-pw1', 'admin', 'SUPER_ADMIN')).toContain('must be at least 12 characters');
    expect(passwordProblems('abc12', 'aziza', 'STUDENT')).toContain('must be at least 8 characters');
  });

  it('rejects passwords containing the username or one repeated character', () => {
    expect(passwordProblems('Aziza2026!', 'aziza', 'STUDENT')).toContain('must not contain the username');
    expect(passwordProblems('aaaaaaaa', 'kid', 'STUDENT')).toContain('must not be one repeated character');
  });

  it('caps the length', () => {
    expect(passwordProblems('x1'.repeat(65), 'kid', 'STUDENT')).toContain('must be at most 128 characters');
  });
});
