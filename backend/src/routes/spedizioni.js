import { createShipment, listShipments } from '../services/vaultService.js';

export async function handleShipments(request, response, url, body) {
  if (request.method === 'GET') {
    const filters = {
      data: url.searchParams.get('data') || '',
      cliente_id: url.searchParams.get('cliente_id') || '',
      autista_id: url.searchParams.get('autista_id') || '',
      motrice_id: url.searchParams.get('motrice_id') || ''
    };

    return response.json({ data: await listShipments(filters) });
  }

  if (request.method === 'POST') {
    return response.json({ data: await createShipment(body) }, 201);
  }

  return response.json({ error: 'Metodo non supportato' }, 405);
}
