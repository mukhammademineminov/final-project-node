process.env.NODE_ENV = 'test';
process.env.TEST_DATABASE_URL ||= 'postgres://test:test@127.0.0.1:5432/library_test';
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/library_test';
process.env.JWT_SECRET ||= 'test-only-secret';
