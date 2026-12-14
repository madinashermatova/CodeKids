import { PasswordHasher } from './password-hasher';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('produces salted argon2id hashes that verify', async () => {
    const a = await hasher.hash('river-blue-42');
    const b = await hasher.hash('river-blue-42');
    expect(a).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(a).not.toBe(b); // unique salt
    expect(await hasher.verify(a, 'river-blue-42')).toBe(true);
    expect(await hasher.verify(a, 'river-blue-43')).toBe(false);
    expect(hasher.needsRehash(a)).toBe(false);
  });

  it('returns false instead of throwing for malformed hashes', async () => {
    expect(await hasher.verify('not-a-hash', 'x')).toBe(false);
  });
});
