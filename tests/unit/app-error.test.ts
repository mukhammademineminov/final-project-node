import { AppError } from '../../src/utils/app-error';

describe('AppError', () => {
  it('retains the HTTP status, message, details, and Error identity', () => {
    const error = new AppError(409, 'Conflict', { field: 'email' });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe('AppError');
    expect(error.statusCode).toBe(409);
    expect(error.message).toBe('Conflict');
    expect(error.details).toEqual({ field: 'email' });
  });
});
