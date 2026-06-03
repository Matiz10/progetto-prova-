const api = {
  health: '/api/health',
  shipments: '/api/spedizioni',
  customers: '/api/clienti',
  drivers: '/api/autisti',
  vehicles: '/api/mezzi',
  statistics: '/api/statistiche',
  warehouse: '/api/magazzino',
  report: '/api/ai/report'
};

const els = {
  topbar: document.querySelector('.topbar'),
  status: document.querySelector('#system-status'),
  form: document.querySelector('#shipment-form'),
  submit: document.querySelector('#submit-button'),
  result: document.querySelector('#result-box'),
  refresh: document.querySelector('#refresh-button'),
  shipments: document.querySelector('#shipments-list'),
  customers: document.querySelector('#customers-list'),
  drivers: document.querySelector('#drivers-list'),
  vehicles: document.querySelector('#tractors-list'),
  activeFilter: document.querySelector('#active-filter'),
  warehouseSummary: document.querySelector('#warehouse-summary'),
  warehouseRefresh: document.querySelector('#warehouse-refresh-button'),
  warehouseMetrics: document.querySelector('#warehouse-metrics'),
  warehouseSections: document.querySelector('#warehouse-sections'),
  warehouseList: document.querySelector('#warehouse-list'),
  warehouseDetail: document.querySelector('#warehouse-detail'),
  reportForm: document.querySelector('#ai-report-form'),
  reportButton: document.querySelector('#ai-report-button'),
  reportMeta: document.querySelector('#ai-report-meta'),
  reportOutput: document.querySelector('#ai-report-output'),
  statsForm: document.querySelector('#stats-form'),
  statsUpdated: document.querySelector('#stats-updated'),
  metricTotal: document.querySelector('#metric-total'),
  metricCompleted: document.querySelector('#metric-completed'),
  metricTravel: document.querySelector('#metric-travel'),
  metricKm: document.querySelector('#metric-km'),
  statusChart: document.querySelector('#status-chart'),
  punctualityChart: document.querySelector('#punctuality-chart'),
  statsInsight: document.querySelector('#ai-stats-insight')
};

let warehouseState = {
  data: null,
  activeSection: 'spedizioni'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error || 'Errore API');
  }

  return payload.data ?? payload;
}

function setStatus(online, detail = '') {
  els.status.classList.toggle('status-online', online);
  els.status.classList.toggle('status-offline', !online);
  els.topbar.classList.toggle('backend-offline', !online);
  els.status.innerHTML = `<span class="status-dot" aria-hidden="true"></span>${online ? 'Backend collegato' : 'Backend non collegato'}${detail ? ` · ${escapeHtml(detail)}` : ''}`;
}

function formDataToJson(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function renderResult(shipment) {
  els.result.className = 'result-box success';
  els.result.innerHTML = `
    <dl>
      <div><dt>ID</dt><dd>${escapeHtml(shipment.id)}</dd></div>
      <div><dt>File</dt><dd>${escapeHtml(shipment.file)}</dd></div>
      <div><dt>Cliente</dt><dd>${escapeHtml(shipment.cliente_nome)}</dd></div>
      <div><dt>Tratta</dt><dd>${escapeHtml(shipment.origine)} -> ${escapeHtml(shipment.destinazione)}</dd></div>
      <div><dt>Stato</dt><dd>${escapeHtml(shipment.stato)}</dd></div>
    </dl>
  `;
}

function renderError(element, message) {
  element.className = element.className.replace(/\bmuted\b|\bsuccess\b/g, '').trim();
  element.classList.add('error');
  element.textContent = message;
}

function renderShipments(shipments) {
  if (!shipments.length) {
    els.shipments.className = 'list-box muted';
    els.shipments.textContent = 'Nessuna spedizione trovata.';
    return;
  }

  els.shipments.className = 'list-box';
  els.shipments.innerHTML = shipments.map((shipment) => `
    <article class="shipment-item">
      <div>
        <strong>${escapeHtml(shipment.id)}</strong>
        <span>${escapeHtml(shipment.cliente_nome)}</span>
      </div>
      <dl>
        <div><dt>Data</dt><dd>${escapeHtml(shipment.data_operativa)}</dd></div>
        <div><dt>Merce</dt><dd>${escapeHtml(shipment.merce)}</dd></div>
        <div><dt>Origine</dt><dd>${escapeHtml(shipment.origine)}</dd></div>
        <div><dt>Destinazione</dt><dd>${escapeHtml(shipment.destinazione)}</dd></div>
        <div><dt>Stato</dt><dd>${escapeHtml(shipment.stato)}</dd></div>
      </dl>
      <small>${escapeHtml(shipment.file)}</small>
    </article>
  `).join('');
}

function renderEntities(element, items, emptyText) {
  if (!items.length) {
    element.className = 'entity-list muted';
    element.textContent = emptyText;
    return;
  }

  element.className = 'entity-list';
  element.innerHTML = items.map((item) => `
    <button type="button" class="entity-button" data-id="${escapeHtml(item.id)}">
      <span>${escapeHtml(item.nome || item.id)}</span>
      <strong>${escapeHtml(item.n_spedizioni || 0)}</strong>
    </button>
  `).join('');
}

function renderWarehouseMetrics(summary) {
  const metrics = [
    ['Spedizioni', summary.shipments],
    ['Attive', summary.active_shipments],
    ['Clienti', summary.customers],
    ['Autisti', summary.drivers],
    ['Motrici', summary.vehicles]
  ];

  els.warehouseMetrics.innerHTML = metrics.map(([label, value]) => `
    <div class="warehouse-metric">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </div>
  `).join('');
}

function renderWarehouseDetail(item) {
  if (!item) {
    els.warehouseDetail.className = 'warehouse-detail muted';
    els.warehouseDetail.textContent = 'Seleziona un elemento.';
    return;
  }

  const details = Object.entries(item.detail || {}).filter(([, value]) => String(value ?? '').trim() !== '');

  els.warehouseDetail.className = 'warehouse-detail';
  els.warehouseDetail.innerHTML = `
    <header class="warehouse-detail-header">
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.id)}</span>
      </div>
      <small>${escapeHtml(item.status)}</small>
    </header>
    <dl class="warehouse-detail-grid">
      ${details.map(([key, value]) => `
        <div>
          <dt>${escapeHtml(key)}</dt>
          <dd>${escapeHtml(value)}</dd>
        </div>
      `).join('')}
    </dl>
  `;
}

function renderWarehouse() {
  const warehouse = warehouseState.data;
  if (!warehouse) return;

  els.warehouseSummary.textContent = `Dati aggiornati ${new Date(warehouse.generated_at).toLocaleString('it-IT')}`;
  renderWarehouseMetrics(warehouse.summary);

  els.warehouseSections.innerHTML = warehouse.sections.map((section) => `
    <button type="button" class="warehouse-tab${section.id === warehouseState.activeSection ? ' active' : ''}" data-section="${escapeHtml(section.id)}">
      <span>${escapeHtml(section.title)}</span>
      <strong>${escapeHtml(section.total)}</strong>
    </button>
  `).join('');

  const section = warehouse.sections.find((item) => item.id === warehouseState.activeSection) || warehouse.sections[0];
  warehouseState.activeSection = section?.id || 'spedizioni';

  if (!section || !section.items.length) {
    els.warehouseList.className = 'warehouse-list muted';
    els.warehouseList.textContent = 'Nessun dato disponibile in questa sezione.';
    renderWarehouseDetail(null);
    return;
  }

  els.warehouseList.className = 'warehouse-list';
  els.warehouseList.innerHTML = section.items.map((item, index) => `
    <button type="button" class="warehouse-item${index === 0 ? ' active' : ''}" data-id="${escapeHtml(item.id)}">
      <span>${escapeHtml(item.title)}</span>
      <strong>${escapeHtml(item.status)}</strong>
      <small>${escapeHtml((item.meta || []).join(' · '))}</small>
    </button>
  `).join('');

  renderWarehouseDetail(section.items[0]);
}

function renderStatusChart(counts) {
  const rows = Object.entries(counts || {});
  const max = Math.max(1, ...rows.map(([, count]) => count));

  if (!rows.length) {
    els.statusChart.className = 'bar-chart muted';
    els.statusChart.textContent = 'Nessun dato giornaliero.';
    return;
  }

  els.statusChart.className = 'bar-chart';
  els.statusChart.innerHTML = rows.map(([status, count]) => `
    <div class="bar-row">
      <span title="${escapeHtml(status)}">${escapeHtml(status)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${(count / max) * 100}%"></div></div>
      <strong>${escapeHtml(count)}</strong>
    </div>
  `).join('');
}

function renderPunctualityChart(months) {
  const width = 640;
  const height = 220;
  const pad = 34;
  const data = months || [];

  if (!data.length) {
    els.punctualityChart.innerHTML = `<text x="24" y="110" class="chart-label">Nessun dato mensile disponibile</text>`;
    return;
  }

  const points = data.map((row, index) => {
    const x = data.length === 1 ? width / 2 : pad + (index * (width - pad * 2)) / (data.length - 1);
    const y = height - pad - ((row.punctuality_rate || 0) / 100) * (height - pad * 2);
    return { x, y, label: row.month, value: row.punctuality_rate || 0 };
  });

  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');

  els.punctualityChart.innerHTML = `
    <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" class="chart-axis"/>
    <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${height - pad}" class="chart-axis"/>
    <text x="6" y="${pad + 4}" class="chart-label">100%</text>
    <text x="12" y="${height - pad}" class="chart-label">0%</text>
    <path d="${path}" class="chart-line"/>
    ${points.map((point) => `
      <circle cx="${point.x}" cy="${point.y}" r="4" class="chart-dot"/>
      <text x="${point.x - 22}" y="${height - 8}" class="chart-label">${escapeHtml(point.label)}</text>
      <text x="${point.x - 16}" y="${point.y - 10}" class="chart-label">${point.value.toFixed(0)}%</text>
    `).join('')}
  `;
}

function renderStatistics(stats) {
  els.metricTotal.textContent = stats.daily.total;
  els.metricCompleted.textContent = stats.daily.completed;
  els.metricTravel.textContent = stats.daily.in_travel;
  els.metricKm.textContent = stats.daily.total_km;
  els.statsUpdated.textContent = `Aggiornato ${new Date(stats.generated_at).toLocaleString('it-IT')} · data ${stats.selected_date}`;

  renderStatusChart(stats.daily.status_counts);
  renderPunctualityChart(stats.monthly_punctuality);

  els.statsInsight.innerHTML = (stats.ai_insight || [])
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join('');
}

async function loadStatistics(date = '') {
  const url = new URL(api.statistics, window.location.origin);
  if (date) url.searchParams.set('data', date);
  const stats = await request(url);
  renderStatistics(stats);
}

async function loadAll() {
  try {
    const [shipments, customers, drivers, vehicles] = await Promise.all([
      request(api.shipments),
      request(api.customers),
      request(api.drivers),
      request(api.vehicles)
    ]);

    renderShipments(shipments);
    renderEntities(els.customers, customers, 'Nessun cliente trovato.');
    renderEntities(els.drivers, drivers, 'Nessun autista assegnato.');
    renderEntities(els.vehicles, vehicles, 'Nessuna motrice assegnata.');
    els.activeFilter.textContent = `${shipments.length} spedizioni archiviate`;
  } catch (error) {
    renderError(els.shipments, error.message);
    renderError(els.customers, error.message);
    renderError(els.drivers, error.message);
    renderError(els.vehicles, error.message);
  }
}

async function loadWarehouse() {
  try {
    warehouseState.data = await request(api.warehouse);
    if (
      warehouseState.activeSection &&
      !warehouseState.data.sections.some((section) => section.id === warehouseState.activeSection)
    ) {
      warehouseState.activeSection = warehouseState.data.sections[0]?.id || 'spedizioni';
    }
    renderWarehouse();
  } catch (error) {
    els.warehouseSummary.textContent = 'Errore caricamento dati.';
    renderError(els.warehouseList, error.message);
    renderWarehouseDetail(null);
  }
}

async function checkHealth() {
  try {
    const health = await request(api.health);
    setStatus(true, health.version);
  } catch {
    setStatus(false);
  }
}

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.submit.disabled = true;

  try {
    const shipment = await request(api.shipments, {
      method: 'POST',
      body: JSON.stringify(formDataToJson(els.form))
    });

    renderResult(shipment);
    await loadAll();
    await loadStatistics(els.statsForm.data.value);
  } catch (error) {
    els.result.className = 'result-box error';
    els.result.textContent = error.message;
  } finally {
    els.submit.disabled = false;
  }
});

els.refresh.addEventListener('click', loadAll);
els.warehouseRefresh.addEventListener('click', loadWarehouse);

els.warehouseSections.addEventListener('click', (event) => {
  const button = event.target.closest('.warehouse-tab');
  if (!button) return;
  warehouseState.activeSection = button.dataset.section;
  renderWarehouse();
});

els.warehouseList.addEventListener('click', (event) => {
  const button = event.target.closest('.warehouse-item');
  if (!button || !warehouseState.data) return;

  const section = warehouseState.data.sections.find((item) => item.id === warehouseState.activeSection);
  const selected = section?.items.find((item) => item.id === button.dataset.id);

  els.warehouseList.querySelectorAll('.warehouse-item').forEach((item) => item.classList.remove('active'));
  button.classList.add('active');
  renderWarehouseDetail(selected);
});

els.statsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  await loadStatistics(els.statsForm.data.value);
});

els.reportForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.reportButton.disabled = true;

  try {
    const report = await request(api.report, {
      method: 'POST',
      body: JSON.stringify(formDataToJson(els.reportForm))
    });

    els.reportMeta.className = 'report-meta success';
    els.reportMeta.textContent = `${report.provider} · ${report.shipments_count} spedizioni · ${report.generated_at}`;
    els.reportOutput.className = 'report-output';
    els.reportOutput.textContent = report.report;
  } catch (error) {
    els.reportMeta.className = 'report-meta error';
    els.reportMeta.textContent = 'Errore report';
    els.reportOutput.className = 'report-output error';
    els.reportOutput.textContent = error.message;
  } finally {
    els.reportButton.disabled = false;
  }
});

checkHealth();
loadAll();
loadWarehouse();
loadStatistics(els.statsForm.data.value);
setInterval(() => loadStatistics(els.statsForm.data.value).catch(() => {}), 30000);
