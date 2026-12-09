export function getAllowedOrigins(fallbackOrigins: string[]): string[] {
  const configuredOrigins = process.env.CORS_ORIGIN
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const allowedOrigins = configuredOrigins?.length ? configuredOrigins : fallbackOrigins;

  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.push('http://localhost:3001', 'http://localhost:3002');
  }

  return [...new Set(allowedOrigins)];
}
