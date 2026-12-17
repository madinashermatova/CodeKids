import { plainToInstance } from 'class-transformer';
import { IsIn, IsInt, IsString, IsUrl, Matches, Max, Min, MinLength, validateSync } from 'class-validator';

export const NODE_ENVS = ['development', 'test', 'production'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

/** Every environment variable the API reads. The app refuses to start if any is invalid. */
// Explicit property types are required: decorator metadata drives string → number conversion.
export class EnvironmentVariables {
  @IsIn(NODE_ENVS)
  NODE_ENV: NodeEnv = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] })
  FRONTEND_ORIGIN: string = 'http://localhost:4200';

  /** postgresql://user:password@host:port/db — required, no default (contains a secret). */
  @Matches(/^postgres(ql)?:\/\/[^\s]+$/, { message: 'DATABASE_URL must be a postgresql:// URL' })
  DATABASE_URL!: string;

  /** HS256 signing key for access tokens — required, ≥ 32 characters of random data. */
  @IsString()
  @MinLength(32, { message: 'JWT_ACCESS_SECRET must be at least 32 characters' })
  JWT_ACCESS_SECRET!: string;

  /** Access-token lifetime (default 15 minutes). */
  @IsInt()
  @Min(60)
  @Max(3600)
  ACCESS_TOKEN_TTL_SECONDS: number = 900;

  /** Absolute refresh-session lifetime; rotation does not extend it (default 7 days). */
  @IsInt()
  @Min(1)
  @Max(30)
  REFRESH_TOKEN_TTL_DAYS: number = 7;

  /**
   * Number of reverse proxies in front of the API (Express "trust proxy"). 0 = use the socket
   * address. Must match the deployment, otherwise rate limits key on the proxy's IP (too strict)
   * or on a client-supplied X-Forwarded-For (bypassable).
   */
  @IsInt()
  @Min(0)
  @Max(5)
  TRUST_PROXY: number = 0;
}

export function validateEnv(raw: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, raw, { enableImplicitConversion: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const list = errors
      .map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('; ');
    // Values are never printed — only which variable is wrong.
    throw new Error(`Invalid environment configuration — ${list}`);
  }
  const production = productionProblems(env);
  if (production.length > 0) {
    throw new Error(`Invalid production configuration — ${production.join('; ')}`);
  }
  return env;
}

const PLACEHOLDER = /change[_-]?me|changeit|replace[_-]?me|your[_-]|example|password|secret|placeholder|todo/i;

/**
 * Extra rules that only apply when NODE_ENV=production (task 10.4). They describe the problem
 * without ever printing the offending value.
 */
export function productionProblems(env: EnvironmentVariables): string[] {
  if (env.NODE_ENV !== 'production') return [];
  const problems: string[] = [];

  let origin: URL | null = null;
  try {
    origin = new URL(env.FRONTEND_ORIGIN);
  } catch {
    /* already reported by the field validator */
  }
  if (origin) {
    if (origin.protocol !== 'https:') {
      problems.push('FRONTEND_ORIGIN must use https:// in production (the refresh cookie is Secure)');
    }
    if (origin.origin !== env.FRONTEND_ORIGIN) {
      problems.push('FRONTEND_ORIGIN must be a bare origin such as https://codekids.example (no path, no trailing slash)');
    }
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(origin.hostname)) {
      problems.push('FRONTEND_ORIGIN must not point at localhost in production');
    }
  }

  const secret = env.JWT_ACCESS_SECRET;
  if (new Set(secret).size < 12 || PLACEHOLDER.test(secret)) {
    problems.push('JWT_ACCESS_SECRET looks like a placeholder or has too little variety; generate random data');
  }
  if (PLACEHOLDER.test(env.DATABASE_URL)) {
    problems.push('DATABASE_URL still contains a placeholder value');
  }
  if (env.TRUST_PROXY < 1) {
    problems.push('TRUST_PROXY must be at least 1 behind the reverse proxy, otherwise every client shares the proxy address in rate limits');
  }
  return problems;
}
