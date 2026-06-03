import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { config } from '../config.js';

const STATUS_VALUES = new Set(['richiesta', 'programmata', 'in_viaggio', 'completata', 'annullata']);

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  return match[1].split(/\r?\n/).reduce((data, line) => {
    const separator = line.indexOf(':');
    if (separator === -1) return data;

    const key = line.slice(0, separator).trim();
    const rawValue = line.slice(separator + 1).trim();
    data[key] = rawValue;
    return data;
  }, {});
}

function toFrontmatter(data) {
  const keys = [
    'ID',
    'Data_operativa',
    'Cliente',
    'Cliente_id',
    'Merce',
    'Tipo_carico',
    'Origine',
    'Destinazione',
    'Autista',
    'Motrice',
    'Stato',
    'Distanza_km',
    'Note',
    'created_at',
    'updated_at'
  ];

  const lines = keys.map((key) => `${key}: ${data[key] ?? ''}`);
  return `---\n${lines.join('\n')}\n---\n`;
}

function normalizeShipment(data, filePath = '') {
  const delayMinutes = Number(data.Ritardo_minuti || 0);
  const punctualValue = String(data.Puntuale || '').toLowerCase();
  const isPunctual = punctualValue
    ? ['si', 'sì', 'true', '1', 'yes'].includes(punctualValue)
    : data.Stato === 'completata' && delayMinutes <= 0;

  return {
    id: data.ID || basename(filePath, extname(filePath)),
    data_operativa: data.Data_operativa || data.Data_di_partenza || '',
    cliente_nome: data.Cliente || data.Cliente_nome || '',
    cliente_id: data.Cliente_id || slugify(data.Cliente),
    merce: data.Merce || '',
    tipo_carico: data.Tipo_carico || '',
    origine: data.Origine || data.Sede_mittente || '',
    destinazione: data.Destinazione || data.Sede_destinatario || '',
    autista_id: data.Autista || '',
    motrice_id: data.Motrice || '',
    stato: data.Stato || '',
    distanza_km: Number(data.Distanza_km || data.Chilometri_da_percorrere || 0),
    puntuale: isPunctual,
    ritardo_minuti: delayMinutes,
    arrivo_previsto: data.Arrivo_previsto || '',
    arrivo_effettivo: data.Arrivo_effettivo || '',
    note: data.Note || '',
    file: filePath
  };
}

async function listMarkdownFiles(root) {
  if (!existsSync(root)) return [];

  const entries = await readdir(root, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const entryPath = join(root, entry.name);
    if (entry.isDirectory()) return listMarkdownFiles(entryPath);
    if (entry.isFile() && entry.name.endsWith('.md')) return [entryPath];
    return [];
  }));

  return nested.flat();
}

export async function getWarehouse() {
  const shipments = await listShipments();
  const customers = await listCustomers();
  const drivers = await listDrivers();
  const vehicles = await listVehicles();
  const activeShipments = shipments.filter((shipment) => ['richiesta', 'programmata', 'in_viaggio'].includes(shipment.stato));

  return {
    generated_at: new Date().toISOString(),
    summary: {
      shipments: shipments.length,
      active_shipments: activeShipments.length,
      customers: customers.length,
      drivers: drivers.length,
      vehicles: vehicles.length
    },
    sections: [
      {
        id: 'spedizioni',
        title: 'Spedizioni',
        subtitle: 'Carichi registrati e stato operativo',
        total: shipments.length,
        items: shipments.map((shipment) => ({
          id: shipment.id,
          title: shipment.cliente_nome || shipment.id,
          status: shipment.stato || 'non_definito',
          meta: [
            shipment.data_operativa,
            shipment.merce,
            `${shipment.origine || 'Origine n/d'} -> ${shipment.destinazione || 'Destinazione n/d'}`
          ].filter(Boolean),
          detail: {
            Cliente: shipment.cliente_nome,
            Data: shipment.data_operativa,
            Merce: shipment.merce,
            Tratta: `${shipment.origine || ''} -> ${shipment.destinazione || ''}`,
            Autista: shipment.autista_id || 'Non assegnato',
            Motrice: shipment.motrice_id || 'Non assegnata',
            Km: shipment.distanza_km || 0,
            Note: shipment.note || ''
          }
        }))
      },
      {
        id: 'clienti',
        title: 'Clienti',
        subtitle: 'Aziende presenti nei dati operativi',
        total: customers.length,
        items: customers.map((customer) => ({
          id: customer.id,
          title: customer.nome || customer.id,
          status: `${customer.n_spedizioni} spedizioni`,
          meta: [`ID ${customer.id}`, `${customer.n_spedizioni} carichi collegati`],
          detail: {
            Nome: customer.nome || customer.id,
            ID: customer.id,
            Spedizioni: customer.n_spedizioni
          }
        }))
      },
      {
        id: 'autisti',
        title: 'Autisti',
        subtitle: 'Personale assegnato alle spedizioni',
        total: drivers.length,
        items: drivers.map((driver) => ({
          id: driver.id,
          title: driver.nome || driver.id,
          status: 'Disponibile nei dati',
          meta: [`ID ${driver.id}`, `${driver.n_spedizioni} spedizioni assegnate`],
          detail: {
            Nome: driver.nome || driver.id,
            ID: driver.id,
            Spedizioni: driver.n_spedizioni
          }
        }))
      },
      {
        id: 'mezzi',
        title: 'Motrici',
        subtitle: 'Mezzi presenti nella pianificazione',
        total: vehicles.length,
        items: vehicles.map((vehicle) => ({
          id: vehicle.id,
          title: vehicle.nome || vehicle.id,
          status: 'Disponibile nei dati',
          meta: [`Targa ${vehicle.id}`, `${vehicle.n_spedizioni} spedizioni collegate`],
          detail: {
            Motrice: vehicle.nome || vehicle.id,
            Targa: vehicle.id,
            Spedizioni: vehicle.n_spedizioni
          }
        }))
      }
    ]
  };
}

export async function listShipments(filters = {}) {
  const archivePath = join(config.vaultPath, '02 Archivio');
  const files = await listMarkdownFiles(archivePath);
  const shipments = await Promise.all(files.map(async (filePath) => {
    const content = await readFile(filePath, 'utf8');
    return normalizeShipment(parseFrontmatter(content), filePath);
  }));

  return shipments
    .filter((shipment) => !filters.data || shipment.data_operativa === filters.data)
    .filter((shipment) => !filters.cliente_id || shipment.cliente_id === filters.cliente_id)
    .filter((shipment) => !filters.autista_id || shipment.autista_id === filters.autista_id)
    .filter((shipment) => !filters.motrice_id || shipment.motrice_id === filters.motrice_id)
    .sort((a, b) => `${b.data_operativa}-${b.id}`.localeCompare(`${a.data_operativa}-${a.id}`));
}

export async function createShipment(payload) {
  const required = ['data_operativa', 'cliente_nome', 'cliente_id', 'merce', 'tipo_carico', 'origine', 'destinazione'];
  const missing = required.filter((field) => !String(payload[field] || '').trim());
  if (missing.length) {
    const error = new Error(`Campi obbligatori mancanti: ${missing.join(', ')}`);
    error.status = 400;
    throw error;
  }

  const stato = payload.stato || 'richiesta';
  if (!STATUS_VALUES.has(stato)) {
    const error = new Error(`Stato non valido: ${stato}`);
    error.status = 400;
    throw error;
  }

  const now = new Date().toISOString();
  const date = payload.data_operativa;
  const [year, month, day] = date.split('-');
  const existing = await listShipments({ data: date });
  const sequence = String(existing.length + 1).padStart(5, '0');
  const id = `${date.replaceAll('-', '')}-${sequence}`;
  const fileName = `${sequence}_${slugify(payload.cliente_nome)}_${slugify(payload.tipo_carico || 'gen')}.md`;
  const filePath = join(config.vaultPath, '02 Archivio', year, month, day, fileName);

  const data = {
    ID: id,
    Data_operativa: date,
    Cliente: payload.cliente_nome,
    Cliente_id: payload.cliente_id,
    Merce: payload.merce,
    Tipo_carico: payload.tipo_carico,
    Origine: payload.origine,
    Destinazione: payload.destinazione,
    Autista: payload.autista_id || '',
    Motrice: payload.motrice_id || '',
    Stato: stato,
    Distanza_km: Number(payload.distanza_km || 0),
    Puntuale: payload.puntuale || '',
    Ritardo_minuti: payload.ritardo_minuti || '',
    Arrivo_previsto: payload.arrivo_previsto || '',
    Arrivo_effettivo: payload.arrivo_effettivo || '',
    Note: payload.note || '',
    created_at: now,
    updated_at: now
  };

  const body = [
    `# Spedizione ${id}`,
    '',
    `- Cliente: ${data.Cliente}`,
    `- Tratta: ${data.Origine} -> ${data.Destinazione}`,
    `- Merce: ${data.Merce}`,
    `- Stato: ${data.Stato}`,
    data.Note ? `- Note: ${data.Note}` : ''
  ].filter(Boolean).join('\n');

  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${toFrontmatter(data)}\n${body}\n`, 'utf8');

  return normalizeShipment(data, filePath);
}

function countBy(items, field) {
  return items.reduce((map, item) => {
    const key = item[field];
    if (!key) return map;
    if (!map.has(key)) {
      map.set(key, { id: key, nome: key, n_spedizioni: 0 });
    }
    map.get(key).n_spedizioni += 1;
    return map;
  }, new Map());
}

export async function listCustomers() {
  const shipments = await listShipments();
  const byCustomer = shipments.reduce((map, shipment) => {
    if (!shipment.cliente_id) return map;
    if (!map.has(shipment.cliente_id)) {
      map.set(shipment.cliente_id, {
        id: shipment.cliente_id,
        nome: shipment.cliente_nome || shipment.cliente_id,
        n_spedizioni: 0
      });
    }
    map.get(shipment.cliente_id).n_spedizioni += 1;
    return map;
  }, new Map());

  return [...byCustomer.values()].sort((a, b) => a.nome.localeCompare(b.nome));
}

export async function listDrivers() {
  return [...countBy(await listShipments(), 'autista_id').values()].sort((a, b) => a.id.localeCompare(b.id));
}

export async function listVehicles() {
  return [...countBy(await listShipments(), 'motrice_id').values()].sort((a, b) => a.id.localeCompare(b.id));
}

function monthKey(date) {
  return String(date || '').slice(0, 7);
}

function makeAiInsight(stats) {
  const daily = stats.daily;
  const currentMonth = stats.monthly_punctuality.at(-1);
  const previousMonth = stats.monthly_punctuality.at(-2);
  const notes = [];

  if (!daily.total) {
    notes.push('Nessuna spedizione registrata per la data selezionata.');
  } else {
    notes.push(`Nella giornata selezionata risultano ${daily.total} spedizioni, di cui ${daily.completed} completate.`);
  }

  if (currentMonth && previousMonth) {
    const delta = currentMonth.punctuality_rate - previousMonth.punctuality_rate;
    const direction = delta >= 0 ? 'in crescita' : 'in calo';
    notes.push(`La puntualita mensile e ${direction} di ${Math.abs(delta).toFixed(1)} punti rispetto al mese precedente.`);
  } else if (currentMonth) {
    notes.push(`Puntualita mensile disponibile per ${currentMonth.month}: ${currentMonth.punctuality_rate.toFixed(1)}%.`);
  }

  const delayed = stats.top_delays.filter((shipment) => shipment.ritardo_minuti > 0);
  if (delayed.length) {
    notes.push(`Controllare ${delayed.length} spedizioni con ritardo registrato, partendo da ${delayed[0].id}.`);
  } else {
    notes.push('Non risultano ritardi espliciti nei dati disponibili.');
  }

  return notes;
}

export async function getStatistics(date = '') {
  const shipments = await listShipments();
  const selectedDate = date || new Date().toISOString().slice(0, 10);
  const dailyShipments = shipments.filter((shipment) => shipment.data_operativa === selectedDate);
  const statusCounts = dailyShipments.reduce((counts, shipment) => {
    const key = shipment.stato || 'non_definito';
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});

  const byMonth = shipments.reduce((map, shipment) => {
    const key = monthKey(shipment.data_operativa);
    if (!key) return map;
    if (!map.has(key)) {
      map.set(key, { month: key, total: 0, completed: 0, punctual: 0, delayed: 0 });
    }
    const row = map.get(key);
    row.total += 1;
    if (shipment.stato === 'completata') {
      row.completed += 1;
      if (shipment.puntuale) row.punctual += 1;
      if (shipment.ritardo_minuti > 0) row.delayed += 1;
    }
    return map;
  }, new Map());

  const monthlyPunctuality = [...byMonth.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => ({
      ...row,
      punctuality_rate: row.completed ? (row.punctual / row.completed) * 100 : 0
    }));

  const stats = {
    generated_at: new Date().toISOString(),
    selected_date: selectedDate,
    daily: {
      total: dailyShipments.length,
      completed: dailyShipments.filter((shipment) => shipment.stato === 'completata').length,
      planned: dailyShipments.filter((shipment) => shipment.stato === 'programmata').length,
      in_travel: dailyShipments.filter((shipment) => shipment.stato === 'in_viaggio').length,
      total_km: dailyShipments.reduce((sum, shipment) => sum + shipment.distanza_km, 0),
      status_counts: statusCounts
    },
    monthly_punctuality: monthlyPunctuality,
    top_delays: shipments
      .filter((shipment) => shipment.ritardo_minuti > 0)
      .sort((a, b) => b.ritardo_minuti - a.ritardo_minuti)
      .slice(0, 5)
      .map((shipment) => ({
        id: shipment.id,
        cliente_nome: shipment.cliente_nome,
        data_operativa: shipment.data_operativa,
        ritardo_minuti: shipment.ritardo_minuti
      }))
  };

  return {
    ...stats,
    ai_insight: makeAiInsight(stats)
  };
}
