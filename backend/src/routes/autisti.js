import { listDrivers } from '../services/vaultService.js';

export async function handleDrivers(request, response) {
  if (request.method !== 'GET') {
    return response.json({ error: 'Metodo non supportato' }, 405);
  }

  return response.json({ data: await listDrivers() });
}
