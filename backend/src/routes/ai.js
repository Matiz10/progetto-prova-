import { createDailyReport } from '../services/aiService.js';

export async function handleAi(request, response, url, body) {
  if (url.pathname !== '/api/ai/report') {
    return response.json({ error: 'Endpoint AI non trovato' }, 404);
  }

  if (request.method !== 'GET' && request.method !== 'POST') {
    return response.json({ error: 'Metodo non supportato' }, 405);
  }

  const date = body?.data || url.searchParams.get('data');
  if (!date) {
    return response.json({ error: 'Parametro data obbligatorio' }, 400);
  }

  return response.json({ data: await createDailyReport(date) });
}
