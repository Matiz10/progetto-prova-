import { getStatistics } from '../services/vaultService.js';

export async function handleStatistics(request, response, url) {
  if (request.method !== 'GET') {
    return response.json({ error: 'Metodo non supportato' }, 405);
  }

  return response.json({
    data: await getStatistics(url.searchParams.get('data') || '')
  });
}
