import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  nodeEnv: string;
  port: number;
  logLevel: string;
  corsOrigin: string;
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
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const postgresUrl = requiredEnv(
  nodeEnv === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL',
);
const mongoUri = requiredEnv('MONGODB_URI');
const jwtSecret = requiredEnv('JWT_SECRET');
const sslMode = new URL(postgresUrl).searchParams.get('sslmode');
const borrowDays = Number(process.env.BORROW_DAYS || 14);
if (!Number.isInteger(borrowDays) || borrowDays < 1) {
  throw new Error('BORROW_DAYS must be a positive integer');
}

export const config: AppConfig = {
  nodeEnv,
  port: Number(process.env.PORT || 3000),
  logLevel: process.env.LOG_LEVEL || 'info',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  postgres: {
    url: postgresUrl,
    ssl: sslMode?.toLowerCase() === 'require',
  },
  dbSync: process.env.DB_SYNC === 'true',
  admin: {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
  mongoUri,
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 12),
  borrowDays,
  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 900000),
    max: Number(process.env.RATE_LIMIT_MAX || 100),
  },
};
