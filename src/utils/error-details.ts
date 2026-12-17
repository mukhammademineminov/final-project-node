export interface ErrorDetails {
  errorName: string;
  errorCode?: string | number;
}

export function getErrorDetails(error: unknown): ErrorDetails {
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;

  return {
    errorName,
    ...(typeof code === 'string' || typeof code === 'number'
      ? { errorCode: code }
      : {}),
  };
}
