import { listVehicles } from '../services/vaultService.js';

export async function handleVehicles(request, response) {
  if (request.method !== 'GET') {
    return response.json({ error: 'Metodo non supportato' }, 405);
  }

  return response.json({ data: await listVehicles() });
}
