import { listShipments } from './vaultService.js';
import { buildDailyReport } from './mockAiProvider.js';

export async function createDailyReport(date) {
  const shipments = await listShipments({ data: date });

  return {
    date,
    provider: 'mock',
    generated_at: new Date().toISOString(),
    shipments_count: shipments.length,
    report: buildDailyReport(date, shipments)
  };
}
