import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..', '..');

export const config = {
  port: Number(process.env.PORT || 3001),
  projectRoot,
  frontendPath: resolve(projectRoot, 'frontend'),
  vaultPath: resolve(process.env.VAULT_PATH || join(projectRoot, 'vault-template'))
};
