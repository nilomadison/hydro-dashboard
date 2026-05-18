'use strict';

const STORAGE_KEY = 'hydro-garden-state';

const BIN_CONFIGS = [
  { id: 1, label: 'Bin 1', columns: 2, rows: 4 },
  { id: 2, label: 'Bin 2', columns: 2, rows: 3 }
];

const STATUS_CONFIG = {
  growing: {
    label: 'Growing',
    cardClass: 'growing',
    dotColor: '#22c55e',
    pillBg: '#dcfce7',
    pillBorder: '#16a34a',
    pillText: '#14532d',
    pillDot: '#22c55e'
  },
  partially_harvested: {
    label: 'Partially Harvested',
    cardClass: 'partially_harvested',
    dotColor: '#eab308',
    pillBg: '#fef9c3',
    pillBorder: '#ca8a04',
    pillText: '#713f12',
    pillDot: '#eab308'
  },
  fully_harvested: {
    label: 'Fully Harvested',
    cardClass: 'fully_harvested',
    dotColor: '#9ca3af',
    pillBg: '#f3f4f6',
    pillBorder: '#6b7280',
    pillText: '#374151',
    pillDot: '#9ca3af'
  }
};

// ── State ─────────────────────────────────────────

function createInitialState() {
  return {
    bins: BIN_CONFIGS.map(cfg => ({
      id: cfg.id,
      label: cfg.label,
      columns: cfg.columns,
      rows: cfg.rows,
      ports: Array.from({ length: cfg.columns * cfg.rows }, (_, i) => ({
        id: `bin${cfg.id}-port${i + 1}`,
        portNumber: i + 1,
        plant: null
      }))
    }))
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.bins)) return parsed;
    }
  } catch (e) {
    console.warn('Could not load saved state, starting fresh.', e);
  }
  return createInitialState();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getPort(portId) {
  for (const bin of state.bins) {
    const port = bin.ports.find(p => p.id === portId);
    if (port) return { port, bin };
  }
  return null;
}

// ── Utilities ─────────────────────────────────────

function daysGrowing(plantedDate) {
  // Use noon local time to avoid UTC midnight off-by-one across timezones
  const planted = new Date(plantedDate + 'T12:00:00');
  return Math.max(0, Math.floor((Date.now() - planted.getTime()) / 86400000));
}

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Rendering ─────────────────────────────────────

const PLANT_ICON = `<svg class="plant-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"
  fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
  <line x1="12" y1="22" x2="12" y2="11"/>
  <path d="M12 15C12 15 16.5 13 18 9C13.5 8 9.5 12 12 15"/>
  <path d="M12 19C12 19 7.5 17 6 13C10.5 12 14.5 16 12 19"/>
</svg>`;

function renderPort(port) {
  if (!port.plant) {
    return `<button class="port-cell" data-port-id="${port.id}">
      <span class="port-number">Port ${port.portNumber}</span>
      ${PLANT_ICON}
      <span class="empty-label">Empty</span>
    </button>`;
  }

  const cfg = STATUS_CONFIG[port.plant.status];
  const days = daysGrowing(port.plant.plantedDate);

  return `<button class="port-cell ${cfg.cardClass}" data-port-id="${port.id}">
    <span class="status-dot" style="background:${cfg.dotColor}"></span>
    <span class="port-number">Port ${port.portNumber}</span>
    <span class="plant-name">${escapeHtml(port.plant.plantType)}</span>
    <span class="days-label">Day ${days}</span>
  </button>`;
}

function renderBin(bin) {
  const grid = document.getElementById(`grid-${bin.id}`);
  grid.style.gridTemplateColumns = `repeat(${bin.columns}, 1fr)`;
  grid.innerHTML = bin.ports.map(renderPort).join('');
}

function renderAll() {
  for (const bin of state.bins) {
    renderBin(bin);
  }
}

// ── Modal ─────────────────────────────────────────

let currentPortId = null;
let selectedStatus = 'growing';

const backdrop = document.getElementById('modal-backdrop');
const modalTitle = document.getElementById('modal-title');
const plantTypeInput = document.getElementById('plant-type-input');
const plantedDateInput = document.getElementById('planted-date-input');
const saveBtn = document.getElementById('save-btn');
const clearBtn = document.getElementById('clear-btn');
const closeBtn = document.getElementById('close-btn');
const pills = document.querySelectorAll('.pill');

function openModal(portId) {
  const result = getPort(portId);
  if (!result) return;
  const { port, bin } = result;

  currentPortId = portId;
  modalTitle.textContent = `${bin.label} – Port ${port.portNumber}`;
  plantTypeInput.value = port.plant ? port.plant.plantType : '';
  plantTypeInput.classList.remove('error');
  plantedDateInput.value = port.plant ? port.plant.plantedDate : todayString();
  plantedDateInput.max = todayString();

  selectedStatus = port.plant ? port.plant.status : 'growing';
  updatePillStyles();

  clearBtn.classList.toggle('hidden', !port.plant);
  backdrop.classList.add('visible');

  setTimeout(() => plantTypeInput.focus(), 280);
}

function closeModal() {
  backdrop.classList.remove('visible');
  currentPortId = null;
}

function updatePillStyles() {
  pills.forEach(pill => {
    const status = pill.dataset.status;
    const cfg = STATUS_CONFIG[status];
    const dot = pill.querySelector('.pill-dot');
    const isSelected = status === selectedStatus;

    if (isSelected) {
      pill.style.background = cfg.pillBg;
      pill.style.borderColor = cfg.pillBorder;
      pill.style.color = cfg.pillText;
      pill.style.fontWeight = '600';
      if (dot) dot.style.background = cfg.pillDot;
    } else {
      pill.style.background = '';
      pill.style.borderColor = '#e5e7eb';
      pill.style.color = '#6b7280';
      pill.style.fontWeight = '';
      if (dot) dot.style.background = '#d1d5db';
    }
  });
}

function savePlant() {
  const plantType = plantTypeInput.value.trim();

  if (!plantType) {
    plantTypeInput.classList.add('error');
    plantTypeInput.focus();
    return;
  }

  const plantedDate = plantedDateInput.value || todayString();
  const result = getPort(currentPortId);

  if (result) {
    result.port.plant = { plantType, plantedDate, status: selectedStatus };
    saveState();
    renderAll();
  }

  closeModal();
}

function clearPort() {
  if (!window.confirm('Remove this plant from the port?')) return;

  const result = getPort(currentPortId);
  if (result) {
    result.port.plant = null;
    saveState();
    renderAll();
  }

  closeModal();
}

// ── Events ────────────────────────────────────────

// Port tap — event delegation handles dynamically rendered buttons
document.addEventListener('click', e => {
  const cell = e.target.closest('[data-port-id]');
  if (cell) openModal(cell.dataset.portId);
});

backdrop.addEventListener('click', closeModal);
document.getElementById('modal-panel').addEventListener('click', e => e.stopPropagation());
closeBtn.addEventListener('click', closeModal);
saveBtn.addEventListener('click', savePlant);
clearBtn.addEventListener('click', clearPort);

pills.forEach(pill => {
  pill.addEventListener('click', () => {
    selectedStatus = pill.dataset.status;
    updatePillStyles();
  });
});

plantTypeInput.addEventListener('input', () => {
  plantTypeInput.classList.remove('error');
});

document.addEventListener('keydown', e => {
  if (!backdrop.classList.contains('visible')) return;
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Enter' && document.activeElement !== clearBtn) savePlant();
});

// ── Init ──────────────────────────────────────────

let state = loadState();
renderAll();
