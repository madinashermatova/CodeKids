import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

/**
 * Argon2id parameters (≥ OWASP minimum m=19 MiB, t=2, p=1). Stored inside each hash, so they
 * can be raised later; `needsRehash` tells the login flow to upgrade old hashes.
 */
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65_536, // KiB = 64 MiB
  timeCost: 3,
  parallelism: 1,
} as const;

@Injectable()
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  /** Constant-time verify. Returns false (never throws) for malformed hashes. */
  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, ARGON2_OPTIONS);
  }
}
