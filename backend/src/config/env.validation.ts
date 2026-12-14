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
  return env;
}
