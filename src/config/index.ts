import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  nodeEnv: string;
  port: number;
  logLevel: string;
  corsOrigin: string;
  trustProxy: boolean | number | string;
  postgres: {
    url: string;
    ssl: boolean;
  };
  mongoUri: string;
  dbSync: boolean;
  admin: {
    email?: string;
    password?: string;
  };
  jwt: {
    secret: string;
    expiresIn: string;
  };
  bcryptSaltRounds: number;
  borrowDays: number;
  rateLimit: {
    windowMs: number;
    max: number;
  };
  authRateLimit: {
    windowMs: number;
    max: number;
  };
  shutdownTimeoutMs: number;
}

type Environment = NodeJS.ProcessEnv;

function requiredEnv(name: string, env: Environment): string {
  const value = env[name];
  if (!value?.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parseTrustProxy(value: string | undefined): boolean | number | string {
  if (!value || value.toLowerCase() === 'false') {
    return false;
  }
  if (value.toLowerCase() === 'true') {
    return true;
  }
  const hops = Number(value);
  return Number.isInteger(hops) && hops >= 0 ? hops : value;
}

function positiveInteger(
  env: Environment,
  name: string,
  fallback: number,
): number {
  const value = Number(env[name] || fallback);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

export function loadConfig(env: Environment = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV || 'development';
  const postgresUrl = requiredEnv(
    nodeEnv === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL',
    env,
  );
  const mongoUri = requiredEnv('MONGODB_URI', env);
  const jwtSecret = requiredEnv('JWT_SECRET', env);
  if (
    nodeEnv === 'production' &&
    (jwtSecret.length < 32 ||
      /placeholder|replace[-_ ]?with|change[-_ ]?me|your[-_ ]/i.test(jwtSecret))
  ) {
    throw new Error(
      'JWT_SECRET must be at least 32 characters and not a placeholder in production',
    );
  }

  const corsOrigin = env.CORS_ORIGIN || '*';
  const corsOrigins = corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (nodeEnv === 'production' && corsOrigins.includes('*')) {
    throw new Error('CORS_ORIGIN cannot contain * in production');
  }

  const sslMode = new URL(postgresUrl).searchParams.get('sslmode');
  return {
    nodeEnv,
    port: positiveInteger(env, 'PORT', 3000),
    logLevel: env.LOG_LEVEL || 'info',
    corsOrigin,
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    postgres: {
      url: postgresUrl,
      ssl: sslMode?.toLowerCase() === 'require',
    },
    dbSync: env.DB_SYNC === 'true',
    admin: {
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    },
    mongoUri,
    jwt: {
      secret: jwtSecret,
      expiresIn: env.JWT_EXPIRES_IN || '1d',
    },
    bcryptSaltRounds: positiveInteger(env, 'BCRYPT_SALT_ROUNDS', 12),
    borrowDays: positiveInteger(env, 'BORROW_DAYS', 14),
    rateLimit: {
      windowMs: positiveInteger(env, 'RATE_LIMIT_WINDOW_MS', 900000),
      max: positiveInteger(env, 'RATE_LIMIT_MAX', 100),
    },
    authRateLimit: {
      windowMs: positiveInteger(env, 'AUTH_RATE_LIMIT_WINDOW_MS', 900000),
      max: positiveInteger(env, 'AUTH_RATE_LIMIT_MAX', 5),
    },
    shutdownTimeoutMs: positiveInteger(env, 'SHUTDOWN_TIMEOUT_MS', 10000),
  };
}

export const config = loadConfig();
