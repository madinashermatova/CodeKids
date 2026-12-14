import { USERNAME_PATTERN, passwordProblems } from '../../auth/password-policy';

/** What the identity seed creates. Read only by the seed script, never by the running API. */
export interface SeedConfig {
  readonly nodeEnv: string;
  readonly admin: { readonly username: string; readonly password: string };
  /** Dev-only demo student (decision P2-4); null when disabled. */
  readonly demoStudent: { readonly username: string; readonly password: string } | null;
}

export class SeedConfigError extends Error {}

/**
 * Builds the seed configuration from environment variables. Error messages name the variable
 * and the rule, never the value.
 */
export function readSeedConfig(env: Record<string, string | undefined>): SeedConfig {
  const problems: string[] = [];
  const nodeEnv = env['NODE_ENV'] ?? 'development';

  const adminUsername = env['SEED_ADMIN_USERNAME'] ?? '';
  const adminPassword = env['SEED_ADMIN_PASSWORD'] ?? '';
  if (!USERNAME_PATTERN.test(adminUsername)) {
    problems.push('SEED_ADMIN_USERNAME must be 3–32 characters: letters, digits, . _ -');
  }
  for (const p of passwordProblems(adminPassword, adminUsername, 'SUPER_ADMIN')) {
    problems.push(`SEED_ADMIN_PASSWORD ${p}`);
  }

  let demoStudent: SeedConfig['demoStudent'] = null;
  if (env['SEED_DEMO_STUDENT'] === 'true') {
    if (nodeEnv === 'production') {
      problems.push('SEED_DEMO_STUDENT must not be enabled when NODE_ENV=production');
    }
    const username = env['SEED_DEMO_STUDENT_USERNAME'] ?? '';
    const password = env['SEED_DEMO_STUDENT_PASSWORD'] ?? '';
    if (!USERNAME_PATTERN.test(username)) {
      problems.push('SEED_DEMO_STUDENT_USERNAME must be 3–32 characters: letters, digits, . _ -');
    }
    if (username.toLowerCase() === adminUsername.toLowerCase()) {
      problems.push('SEED_DEMO_STUDENT_USERNAME must differ from SEED_ADMIN_USERNAME');
    }
    for (const p of passwordProblems(password, username, 'STUDENT')) {
      problems.push(`SEED_DEMO_STUDENT_PASSWORD ${p}`);
    }
    demoStudent = { username, password };
  }

  if (problems.length > 0) {
    throw new SeedConfigError(`Seed configuration is invalid:\n  - ${problems.join('\n  - ')}`);
  }
  return { nodeEnv, admin: { username: adminUsername, password: adminPassword }, demoStudent };
}
