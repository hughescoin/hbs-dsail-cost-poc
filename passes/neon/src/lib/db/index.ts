import { FileSimulationRepository } from './file-store';
import { PostgresSimulationRepository } from './postgres';
import type { SimulationRepository } from './repository';

let cachedRepo: SimulationRepository | null = null;
let cachedRepoKey = '';

export function getRepository(): SimulationRepository {
  const vercelEnv = process.env.VERCEL_ENV?.trim();
  const isVercelDeploy = vercelEnv === 'production' || vercelEnv === 'preview';

  if (isVercelDeploy) {
    if (!process.env.DATABASE_URL?.trim()) {
      throw new Error(
        'DATABASE_URL is required on Vercel production and preview deployments.',
      );
    }
    const key = `postgres:${process.env.DATABASE_URL.slice(0, 24)}`;
    if (!cachedRepo || cachedRepoKey !== key) {
      cachedRepo = new PostgresSimulationRepository();
      cachedRepoKey = key;
    }
    return cachedRepo;
  }

  // Local / CI: honor explicit SIMULATION_STORAGE=file override (C4: keeps E2E isolated from Neon!)
  const forceFile = process.env.SIMULATION_STORAGE?.trim() === 'file';
  const hasDb = Boolean(process.env.DATABASE_URL?.trim());

  if (!forceFile && hasDb) {
    const key = `postgres:${process.env.DATABASE_URL!.slice(0, 24)}`;
    if (!cachedRepo || cachedRepoKey !== key) {
      cachedRepo = new PostgresSimulationRepository();
      cachedRepoKey = key;
    }
    return cachedRepo;
  }

  const filePath = process.env.SIMULATION_FILE_PATH || '.data/sim-store.json';
  const key = `file:${filePath}`;
  if (!cachedRepo || cachedRepoKey !== key) {
    cachedRepo = new FileSimulationRepository();
    cachedRepoKey = key;
  }
  return cachedRepo;
}
