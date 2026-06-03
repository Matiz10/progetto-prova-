export function buildDailyReport(date, shipments) {
  const total = shipments.length;
  const completed = shipments.filter((shipment) => shipment.stato === 'completata').length;
  const inTravel = shipments.filter((shipment) => shipment.stato === 'in_viaggio').length;
  const planned = shipments.filter((shipment) => shipment.stato === 'programmata').length;
  const totalKm = shipments.reduce((sum, shipment) => sum + Number(shipment.distanza_km || 0), 0);
  const missingAssignments = shipments.filter((shipment) => !shipment.autista_id || !shipment.motrice_id);

  const lines = [
    `Report operativo ${date}`,
    '',
    `Spedizioni totali: ${total}`,
    `Completate: ${completed}`,
    `In viaggio: ${inTravel}`,
    `Programmate: ${planned}`,
    `Km pianificati: ${totalKm}`,
    '',
    'Criticita:',
    missingAssignments.length
      ? `- ${missingAssignments.length} spedizioni senza autista o motrice assegnati.`
      : '- Nessuna criticita di assegnazione rilevata.',
    '',
    'Suggerimenti:',
    total === 0
      ? '- Nessuna spedizione presente per la data selezionata.'
      : '- Verificare le tratte con stato richiesta e completare le assegnazioni prima della partenza.',
    totalKm > 600
      ? '- Giornata ad alto chilometraggio: controllare disponibilita autisti e finestre di scarico.'
      : '- Carico chilometrico nella norma.'
  ];

  return lines.join('\n');
}
