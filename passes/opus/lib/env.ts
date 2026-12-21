/** development locally, preview or production on Vercel. */
export function appEnv(): string {
  return process.env.VERCEL_ENV ?? 'development';
}

export const RUN_ID_RE = /^(dev-|preview-)?\d+$/;
