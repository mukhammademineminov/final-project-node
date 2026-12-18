process.env.NODE_ENV = 'test';
process.env.TEST_DATABASE_URL =
  'postgres://test:test@127.0.0.1:5432/library_test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/library_test';
process.env.JWT_SECRET = 'test-only-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.BORROW_DAYS = '14';
process.env.CORS_ORIGIN = '*';
process.env.RATE_LIMIT_WINDOW_MS = '900000';
process.env.RATE_LIMIT_MAX = '100';
process.env.AUTH_RATE_LIMIT_WINDOW_MS = '900000';
process.env.AUTH_RATE_LIMIT_MAX = '5';
process.env.SHUTDOWN_TIMEOUT_MS = '10000';
