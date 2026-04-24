/* ============================================
   CHRONOS TIMELINE — Timeline View Page (Mobile-First)
   ============================================ */

import * as Storage from '../services/storage.js';
import { formatYear, Icons, showToast, confirmDialog } from '../services/utils.js';

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 8;
const PIXELS_PER_YEAR_BASE = 3;
const ITEM_GAP = 4;
const LONG_PRESS_MS = 500;
const DRAG_DELAY_MS = 150;
const SAVE_DEBOUNCE_MS = 300;
const MIN_ITEM_DURATION = 1; // Minimum 1 year span
const COMPACT_ITEM_WIDTH = 36; // Width in compact mode
const HORIZONTAL_ITEM_HEIGHT = 36; // Height of items in horizontal mode
const HORIZONTAL_ITEM_HEIGHT_EXPANDED = 60; // Height of items in horizontal expanded mode

// Responsive item width (vertical mode) / item height (horizontal mode)
function getItemWidth(compact = false) {
  if (compact) return COMPACT_ITEM_WIDTH;
  return window.innerWidth < 769 ? Math.min(140, window.innerWidth - 80) : 150;
}

function getItemHeight(compact = false) {
  return compact ? HORIZONTAL_ITEM_HEIGHT : HORIZONTAL_ITEM_HEIGHT_EXPANDED;
}

let state = {
  zoom: 1,
  offsetY: 0,
  dragging: false,
  dragStartY: 0,
  dragStartOffset: 0,
  dragStartX: 0,
  dragStartOffsetX: 0,
  popup: null,
  sidebarOpen: false,
  compactMode: false,
  horizontalMode: false,
  // Pinch state
  pinching: false,
  pinchStartDist: 0,
  pinchStartZoom: 1,
  touchStartTime: 0,
  touchStartPos: null,
  touchTarget: null,
  touchMoved: false,
  // Item drag/resize state
  itemInteracting: false,
  itemInteractMode: null, // 'drag' | 'resize-top' | 'resize-bottom'
  itemInteractEl: null,
  itemInteractType: null, // 'event' | 'person'
  itemInteractId: null,
  itemStartY: 0, // mouse/touch Y at start
  itemOrigTop: 0,
  itemOrigHeight: 0,
  itemOrigStartYear: 0,
  itemOrigEndYear: 0,
  dragTooltipEl: null,
  longPressTimer: null,
  dragActivated: false, // mobile long-press flag
};

export function render(timelineId) {
  const timeline = Storage.getTimeline(timelineId);
  if (!timeline) {
    return `<div class="page"><div class="empty-state"><h3>Linha do tempo não encontrada</h3></div></div>`;
  }

  const events = Storage.getEvents(timelineId);
  const persons = Storage.getPersons(timelineId);

  return `
    <div class="timeline-view-page" id="timeline-view-page" data-timeline-id="${timelineId}">
      <!-- Toolbar -->
      <div class="timeline-toolbar">
        <div class="timeline-toolbar-info">
          <div class="timeline-toolbar-title">${timeline.name}</div>
          <div class="timeline-toolbar-period">${formatYear(timeline.startYear)} — ${formatYear(timeline.endYear)}</div>
        </div>
        <div class="timeline-toolbar-actions">
          <div class="zoom-controls">
            <button class="zoom-btn" data-action="zoom-out" title="Diminuir zoom" aria-label="Diminuir zoom">−</button>
            <span class="zoom-level" id="zoom-level">100%</span>
            <button class="zoom-btn" data-action="zoom-in" title="Aumentar zoom" aria-label="Aumentar zoom">+</button>
            <button class="zoom-btn desktop-only-btn" data-action="zoom-fit" title="Ajustar à tela" aria-label="Ajustar à tela">${Icons.fitScreen}</button>
            <button class="zoom-btn" data-action="zoom-reset" title="Resetar zoom" aria-label="Resetar zoom">⟳</button>
          </div>
          <button class="btn btn-ghost btn-icon btn-sm view-toggle-btn" data-action="toggle-compact" title="Alternar visualização compacta" aria-label="Alternar visualização compacta" id="toggle-compact-btn">
            ${Icons.viewCompact}
          </button>
          <button class="btn btn-ghost btn-icon btn-sm view-toggle-btn" data-action="toggle-horizontal" title="Visualização horizontal" aria-label="Alternar visualização horizontal" id="toggle-horizontal-btn">
            ${Icons.viewHorizontal}
          </button>
          <div class="toolbar-desktop-btns">
            <button class="btn btn-secondary btn-sm" data-action="add-event">
              ${Icons.calendar} Evento
            </button>
            <button class="btn btn-secondary btn-sm" data-action="add-person">
              ${Icons.user} Pessoa
            </button>
          </div>
          <button class="btn btn-ghost btn-icon btn-sm" data-action="toggle-sidebar" title="Itens" aria-label="Menu de itens">
            ${Icons.menu}
          </button>
        </div>
      </div>

      <!-- Main Canvas -->
      <div class="timeline-container" id="timeline-container">
        <div class="timeline-canvas" id="timeline-canvas">
          <div class="ruler"></div>
          <div class="timeline-events-area" id="events-area"></div>
          <div class="timeline-persons-area" id="persons-area"></div>
        </div>
      </div>

      <!-- Mobile FABs -->
      <div class="mobile-fab-row">
        <button class="fab-btn fab-btn-secondary" data-action="add-person" title="Adicionar pessoa" aria-label="Adicionar pessoa">
          ${Icons.user}
        </button>
        <button class="fab-btn fab-btn-primary" data-action="add-event" title="Adicionar evento" aria-label="Adicionar evento">
          ${Icons.plus}
        </button>
      </div>

      <!-- Legend -->
      <div class="timeline-legend">
        <div class="legend-item">
          <div class="legend-icon" style="background: var(--color-accent-secondary);"></div>
          <span>Eventos</span>
        </div>
        <div class="legend-item">
          <div class="legend-icon" style="background: var(--color-success);"></div>
          <span>Pessoas</span>
        </div>
      </div>

      <!-- Pinch hint (mobile only, auto-hides) -->
      <div class="pinch-hint" id="pinch-hint">👆👆 Aperte para dar zoom</div>

      <!-- Sidebar -->
      <div class="timeline-sidebar" id="timeline-sidebar">
        <div class="sidebar-header">
          <h3>Itens</h3>
          <button class="btn btn-ghost btn-icon btn-sm" data-action="close-sidebar" aria-label="Fechar">${Icons.close}</button>
        </div>
        <div class="sidebar-content">
          <div class="sidebar-section">
            <div class="sidebar-section-title">
              <span>${Icons.calendar} Eventos (${events.length})</span>
              <button class="btn btn-ghost btn-sm" data-action="add-event" aria-label="Adicionar evento">${Icons.plus}</button>
            </div>
            <div class="item-list" id="sidebar-events">
              ${events.length === 0 ? '<p class="text-muted text-sm" style="padding:8px;">Nenhum evento cadastrado</p>' :
                events.sort((a, b) => a.startYear - b.startYear).map(ev => `
                  <div class="item-row" data-item-type="event" data-item-id="${ev.id}">
                    <div class="item-color" style="background:${ev.color}"></div>
                    ${ev.coverImage ? `<img src="${ev.coverImage}" class="item-thumb" alt="">` : ''}
                    <div class="item-info">
                      <div class="item-name">${ev.title}</div>
                      <div class="item-period">${formatYear(ev.startYear)} — ${formatYear(ev.endYear)}</div>
                    </div>
                    <div class="item-actions">
                      <button class="btn btn-ghost btn-icon btn-sm" data-action="edit-event" data-id="${ev.id}" title="Editar" aria-label="Editar evento">${Icons.edit}</button>
                      <button class="btn btn-ghost btn-icon btn-sm" data-action="delete-event" data-id="${ev.id}" title="Excluir" aria-label="Excluir evento">${Icons.trash}</button>
                    </div>
                  </div>
                `).join('')
              }
            </div>
          </div>
          <div class="sidebar-section">
            <div class="sidebar-section-title">
              <span>${Icons.user} Pessoas (${persons.length})</span>
              <button class="btn btn-ghost btn-sm" data-action="add-person" aria-label="Adicionar pessoa">${Icons.plus}</button>
            </div>
            <div class="item-list" id="sidebar-persons">
              ${persons.length === 0 ? '<p class="text-muted text-sm" style="padding:8px;">Nenhuma pessoa cadastrada</p>' :
                persons.sort((a, b) => a.birthYear - b.birthYear).map(p => `
                  <div class="item-row" data-item-type="person" data-item-id="${p.id}">
                    <div class="item-color" style="background:${p.color}"></div>
                    ${p.image ? `<img src="${p.image}" class="item-thumb" alt="">` : ''}
                    <div class="item-info">
                      <div class="item-name">${p.name}</div>
                      <div class="item-period">${formatYear(p.birthYear)} — ${formatYear(p.deathYear)}</div>
                    </div>
                    <div class="item-actions">
                      <button class="btn btn-ghost btn-icon btn-sm" data-action="edit-person" data-id="${p.id}" title="Editar" aria-label="Editar pessoa">${Icons.edit}</button>
                      <button class="btn btn-ghost btn-icon btn-sm" data-action="delete-person" data-id="${p.id}" title="Excluir" aria-label="Excluir pessoa">${Icons.trash}</button>
                    </div>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function init(timelineId) {
  const page = document.getElementById('timeline-view-page');
  if (!page) return;

  const timeline = Storage.getTimeline(timelineId);
  if (!timeline) return;

  // Reset state (preserve compactMode and horizontalMode across re-inits)
  const preservedCompact = state.compactMode || false;
  const preservedHorizontal = state.horizontalMode || false;
  state = {
    zoom: 1, offsetY: 0, offsetX: 0, dragging: false, dragStartY: 0, dragStartOffset: 0,
    dragStartX: 0, dragStartOffsetX: 0,
    popup: null, sidebarOpen: false, compactMode: preservedCompact, horizontalMode: preservedHorizontal,
    pinching: false, pinchStartDist: 0, pinchStartZoom: 1,
    touchStartTime: 0, touchStartPos: null, touchTarget: null, touchMoved: false,
    // Item drag/resize
    itemInteracting: false, itemInteractMode: null, itemInteractEl: null,
    itemInteractType: null, itemInteractId: null,
    itemStartY: 0, itemOrigTop: 0, itemOrigHeight: 0,
    itemOrigStartYear: 0, itemOrigEndYear: 0,
    dragTooltipEl: null, longPressTimer: null, dragActivated: false,
  };

  const container = document.getElementById('timeline-container');
  const canvas = document.getElementById('timeline-canvas');

  // Set container height
  container.style.height = `calc(100vh - var(--navbar-height) - 48px)`;
  container.style.height = `calc(100dvh - var(--navbar-height) - 48px)`;

  // Apply background if set
  if (timeline.backgroundColor) {
    container.style.background = `linear-gradient(135deg, ${timeline.backgroundColor}22 0%, var(--color-bg-primary) 50%, ${timeline.backgroundColor}11 100%)`;
  }

  renderTimeline(timelineId);

  // Auto-hide pinch hint after first interaction
  let hintRemoved = false;
  function removePinchHint() {
    if (hintRemoved) return;
    hintRemoved = true;
    const hint = document.getElementById('pinch-hint');
    if (hint) hint.style.display = 'none';
  }

  // --- Event Listeners ---

  // Button actions
  page.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;

    switch (action) {
      case 'zoom-in': setZoom(state.zoom * 1.4, timelineId); removePinchHint(); break;
      case 'zoom-out': setZoom(state.zoom / 1.4, timelineId); removePinchHint(); break;
      case 'zoom-fit': zoomFit(timelineId); removePinchHint(); break;
      case 'zoom-reset': state.zoom = 1; state.offsetY = 0; state.offsetX = 0; renderTimeline(timelineId); break;
      case 'toggle-compact': toggleCompactMode(timelineId); break;
      case 'toggle-horizontal': toggleHorizontalMode(timelineId); break;
      case 'add-event': window.location.hash = `#/event/${timelineId}/new`; break;
      case 'add-person': window.location.hash = `#/person/${timelineId}/new`; break;
      case 'edit-event': window.location.hash = `#/event/${timelineId}/${id}`; break;
      case 'edit-person': window.location.hash = `#/person/${timelineId}/${id}`; break;
      case 'delete-event': {
        const ok = await confirmDialog('Excluir Evento', 'Tem certeza que deseja excluir este evento?');
        if (ok) {
          Storage.deleteEvent(id);
          showToast('Evento excluído');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
        break;
      }
      case 'delete-person': {
        const ok = await confirmDialog('Excluir Pessoa', 'Tem certeza que deseja excluir esta pessoa?');
        if (ok) {
          Storage.deletePerson(id);
          showToast('Pessoa excluída');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
        break;
      }
      case 'toggle-sidebar':
        state.sidebarOpen = !state.sidebarOpen;
        document.getElementById('timeline-sidebar').classList.toggle('open', state.sidebarOpen);
        break;
      case 'close-sidebar':
        state.sidebarOpen = false;
        document.getElementById('timeline-sidebar').classList.remove('open');
        break;
      case 'close-popup':
        closePopup();
        break;
    }
  });

  // ===== ITEM INTERACTIONS (drag/resize) =====
  initItemInteractions(timelineId);

  // ===== TOUCH: Pan + Pinch-to-Zoom =====
  container.addEventListener('touchstart', (e) => {
    if (e.target.closest('[data-action]') || e.target.closest('.tl-popup') || state.itemInteracting) return;

    removePinchHint();

    if (e.touches.length === 2) {
      // Pinch start
      state.pinching = true;
      state.dragging = false;
      state.pinchStartDist = getTouchDist(e.touches);
      state.pinchStartZoom = state.zoom;
      e.preventDefault();
    } else if (e.touches.length === 1) {
      // Single touch = pan or tap
      const touch = e.touches[0];
      state.dragging = true;
      state.pinching = false;
      state.dragStartY = touch.clientY;
      state.dragStartOffset = state.offsetY;
      state.dragStartX = touch.clientX;
      state.dragStartOffsetX = state.offsetX;
      state.touchStartTime = Date.now();
      state.touchStartPos = { x: touch.clientX, y: touch.clientY };
      state.touchTarget = e.target;
      state.touchMoved = false;
    }
  }, { passive: false });

  container.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && state.pinching) {
      // Pinch zoom
      e.preventDefault();
      const dist = getTouchDist(e.touches);
      const scale = dist / state.pinchStartDist;
      setZoom(state.pinchStartZoom * scale, timelineId);
    } else if (e.touches.length === 1 && state.dragging && !state.pinching) {
      // Pan
      const touch = e.touches[0];
      const dy = touch.clientY - state.dragStartY;
      const dx = touch.clientX - state.dragStartX;
      if (Math.abs(dy) > 5 || Math.abs(dx) > 5) state.touchMoved = true;
      state.offsetY = state.dragStartOffset + dy;
      state.offsetX = state.dragStartOffsetX + dx;
      if (state.offsetX > 0) state.offsetX = 0;
      canvas.style.transform = `translate(${state.offsetX}px, ${state.offsetY}px)`;
    }
  }, { passive: false });

  container.addEventListener('touchend', (e) => {
    if (state.pinching && e.touches.length < 2) {
      state.pinching = false;
    }
    if (e.touches.length === 0) {
      // Check for tap (not drag)
      if (!state.touchMoved && state.touchStartPos) {
        const elapsed = Date.now() - state.touchStartTime;
        if (elapsed < 300) {
          // Simulate tap on the original target
          const target = state.touchTarget;
          const item = target?.closest('.tl-item');
          if (item) {
            showPopup(item.dataset.type, item.dataset.id, state.touchStartPos.x, state.touchStartPos.y);
          } else {
            closePopup();
          }
        }
      }
      state.dragging = false;
      state.touchMoved = false;
      state.touchStartPos = null;
      state.touchTarget = null;
    }
  });

  // ===== MOUSE: Drag (desktop) =====
  container.addEventListener('mousedown', (e) => {
    if (e.target.closest('.tl-item') || e.target.closest('.tl-popup') || e.target.closest('[data-action]') || state.itemInteracting) return;
    state.dragging = true;
    state.dragStartY = e.clientY;
    state.dragStartOffset = state.offsetY;
    state.dragStartX = e.clientX;
    state.dragStartOffsetX = state.offsetX;
    container.classList.add('grabbing');
  });

  window.addEventListener('mousemove', (e) => {
    if (!state.dragging || state.pinching || state.itemInteracting) return;
    const dy = e.clientY - state.dragStartY;
    const dx = e.clientX - state.dragStartX;
    state.offsetY = state.dragStartOffset + dy;
    state.offsetX = state.dragStartOffsetX + dx;
    if (state.offsetX > 0) state.offsetX = 0;
    canvas.style.transform = `translate(${state.offsetX}px, ${state.offsetY}px)`;
  });

  window.addEventListener('mouseup', () => {
    state.dragging = false;
    container.classList.remove('grabbing');
  });

  // ===== WHEEL: Scroll (desktop) =====
  container.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.offsetY -= e.deltaY;
    state.offsetX -= e.deltaX;
    if (state.offsetX > 0) state.offsetX = 0;
    canvas.style.transform = `translate(${state.offsetX}px, ${state.offsetY}px)`;
  }, { passive: false });

  // ===== CLICK: Show popup (desktop) =====
  canvas.addEventListener('click', (e) => {
    const item = e.target.closest('.tl-item');
    if (!item) {
      closePopup();
      return;
    }
    showPopup(item.dataset.type, item.dataset.id, e.clientX, e.clientY);
  });
}

function getTouchDist(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

function setZoom(newZoom, timelineId) {
  state.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
  document.getElementById('zoom-level').textContent = `${Math.round(state.zoom * 100)}%`;
  renderTimeline(timelineId);
}

function zoomFit(timelineId) {
  const timeline = Storage.getTimeline(timelineId);
  if (!timeline) return;

  const totalYears = timeline.endYear - timeline.startYear;
  if (totalYears <= 0) return;

  const container = document.getElementById('timeline-container');
  if (!container) return;

  const padding = 60; // Same padding used in renderTimeline

  let targetZoom;
  if (state.horizontalMode) {
    const availableWidth = container.clientWidth;
    // zoom calculation: (totalYears * PIXELS_PER_YEAR_BASE * zoom) + (padding * 2) = availableWidth
    targetZoom = (availableWidth - padding * 2) / (totalYears * PIXELS_PER_YEAR_BASE);
  } else {
    // Vertical mode
    const availableHeight = container.clientHeight;
    targetZoom = (availableHeight - padding * 2) / (totalYears * PIXELS_PER_YEAR_BASE);
  }

  // Use a smaller MIN_ZOOM limit for fit-to-screen to accommodate huge timelines
  state.zoom = Math.max(0.001, Math.min(MAX_ZOOM, targetZoom));
  state.offsetX = 0;
  state.offsetY = 0;

  document.getElementById('zoom-level').textContent = `${Math.round(state.zoom * 100)}%`;
  renderTimeline(timelineId);
}

function toggleCompactMode(timelineId) {
  state.compactMode = !state.compactMode;

  // Update toggle button icon
  const btn = document.getElementById('toggle-compact-btn');
  if (btn) {
    btn.innerHTML = state.compactMode ? Icons.viewExpanded : Icons.viewCompact;
    btn.title = state.compactMode ? 'Visualização expandida' : 'Visualização compacta';
    btn.classList.toggle('active', state.compactMode);
  }

  // Toggle class on canvas for CSS transitions
  const canvas = document.getElementById('timeline-canvas');
  if (canvas) {
    canvas.classList.toggle('compact-mode', state.compactMode);
  }

  renderTimeline(timelineId);
}

function toggleHorizontalMode(timelineId) {
  state.horizontalMode = !state.horizontalMode;
  state.offsetX = 0;
  state.offsetY = 0;

  // Update toggle button icon
  const btn = document.getElementById('toggle-horizontal-btn');
  if (btn) {
    btn.innerHTML = state.horizontalMode ? Icons.viewVertical : Icons.viewHorizontal;
    btn.title = state.horizontalMode ? 'Visualização vertical' : 'Visualização horizontal';
    btn.classList.toggle('active', state.horizontalMode);
  }

  // Toggle class on container and canvas for CSS
  const container = document.getElementById('timeline-container');
  const canvas = document.getElementById('timeline-canvas');
  if (container) container.classList.toggle('horizontal', state.horizontalMode);
  if (canvas) canvas.classList.toggle('horizontal-mode', state.horizontalMode);

  renderTimeline(timelineId);
}

function renderTimeline(timelineId) {
  const timeline = Storage.getTimeline(timelineId);
  if (!timeline) return;

  const events = Storage.getEvents(timelineId);
  const persons = Storage.getPersons(timelineId);
  const canvas = document.getElementById('timeline-canvas');
  const isMobile = window.innerWidth < 769;

  const totalYears = timeline.endYear - timeline.startYear;
  const pxPerYear = PIXELS_PER_YEAR_BASE * state.zoom;
  const totalSpan = totalYears * pxPerYear; // totalHeight (vertical) or totalWidth (horizontal)
  const padding = 60;

  // Update zoom level display
  const zoomEl = document.getElementById('zoom-level');
  if (zoomEl) zoomEl.textContent = `${Math.round(state.zoom * 100)}%`;

  // Clear previous items
  document.getElementById('events-area').innerHTML = '';
  document.getElementById('persons-area').innerHTML = '';

  if (state.horizontalMode) {
    // ===== HORIZONTAL MODE =====
    canvas.style.width = `${totalSpan + padding * 2}px`;
    canvas.style.height = '100%';
    canvas.style.transform = `translate(${state.offsetX}px, ${state.offsetY}px)`;

    renderYearMarksH(timeline, totalSpan, padding, pxPerYear);

    if (isMobile) {
      // Mobile horizontal: all items below ruler
      const allItems = [
        ...events.map(e => ({ ...e, _type: 'event', _start: e.startYear, _end: e.endYear, _title: e.title })),
        ...persons.map(p => ({ ...p, _type: 'person', _start: p.birthYear, _end: p.deathYear, _title: p.name })),
      ];
      renderItemsH(allItems, 'mixed', timeline, totalSpan, padding, pxPerYear, 'events-area');
    } else {
      // Desktop: events above, persons below
      renderItemsH(events, 'event', timeline, totalSpan, padding, pxPerYear, 'events-area');
      renderItemsH(persons, 'person', timeline, totalSpan, padding, pxPerYear, 'persons-area');
    }
  } else {
    // ===== VERTICAL MODE (original) =====
    canvas.style.height = `${totalSpan + padding * 2}px`;
    canvas.style.width = '';
    canvas.style.transform = `translate(${state.offsetX}px, ${state.offsetY}px)`;

    renderYearMarks(timeline, totalSpan, padding, pxPerYear, isMobile);

    if (isMobile) {
      const allItems = [
        ...events.map(e => ({ ...e, _type: 'event', _start: e.startYear, _end: e.endYear, _title: e.title })),
        ...persons.map(p => ({ ...p, _type: 'person', _start: p.birthYear, _end: p.deathYear, _title: p.name })),
      ];
      renderItems(allItems, 'mixed', timeline, totalSpan, padding, pxPerYear, 'events-area');
    } else {
      renderItems(events, 'event', timeline, totalSpan, padding, pxPerYear, 'events-area');
      renderItems(persons, 'person', timeline, totalSpan, padding, pxPerYear, 'persons-area');
    }
  }
}

function renderYearMarks(timeline, totalHeight, padding, pxPerYear, isMobile) {
  document.querySelectorAll('.year-mark').forEach(el => el.remove());

  const canvas = document.getElementById('timeline-canvas');
  const totalYears = timeline.endYear - timeline.startYear;

  let step;
  if (pxPerYear > 10) step = 10;
  else if (pxPerYear > 3) step = 50;
  else if (pxPerYear > 1) step = 100;
  else if (pxPerYear > 0.3) step = 500;
  else step = 1000;

  const startMark = Math.ceil(timeline.startYear / step) * step;

  for (let year = startMark; year <= timeline.endYear; year += step) {
    const pos = ((year - timeline.startYear) / totalYears) * totalHeight + padding;
    const isMajor = year % (step * 5) === 0 || year === startMark;

    const mark = document.createElement('div');
    mark.className = `year-mark ${isMajor ? 'major' : 'minor'}`;
    mark.style.top = `${pos}px`;

    mark.innerHTML = `
      <div class="year-mark-dot"></div>
      <div class="year-mark-line"></div>
      <div class="year-mark-label">${formatYear(year)}</div>
    `;

    if (!isMobile) {
      mark.style.left = '50%';
      mark.style.transform = 'translateX(-50%)';
      mark.style.flexDirection = 'column';
      mark.style.alignItems = 'center';
    }

    canvas.appendChild(mark);
  }
}

function renderItems(items, type, timeline, totalHeight, padding, pxPerYear, areaId) {
  const area = document.getElementById(areaId);
  if (!area) return;

  const totalYears = timeline.endYear - timeline.startYear;
  const isCompact = state.compactMode;
  const ITEM_WIDTH = getItemWidth(isCompact);
  const isMixed = type === 'mixed';
  const itemGap = isCompact ? 2 : ITEM_GAP;

  const sorted = [...items].sort((a, b) => {
    const aStart = isMixed ? a._start : (type === 'event' ? a.startYear : a.birthYear);
    const bStart = isMixed ? b._start : (type === 'event' ? b.startYear : b.birthYear);
    return aStart - bStart;
  });

  // Column tracking for stacking
  const columns = [];

  // Use DocumentFragment for performance with 4000+ items
  const fragment = document.createDocumentFragment();

  sorted.forEach(item => {
    const itemType = isMixed ? item._type : type;
    const start = isMixed ? item._start : (type === 'event' ? item.startYear : item.birthYear);
    const end = isMixed ? item._end : (type === 'event' ? item.endYear : item.deathYear);
    const title = isMixed ? item._title : (type === 'event' ? item.title : item.name);

    // Get image: coverImage for events, image for persons (works in both direct & mixed mode)
    const itemImage = itemType === 'event' ? item.coverImage : item.image;

    const topPx = ((start - timeline.startYear) / totalYears) * totalHeight + padding;
    const bottomPx = ((end - timeline.startYear) / totalYears) * totalHeight + padding;
    let height = bottomPx - topPx;
    const minHeight = isCompact ? 50 : 28;
    if (height < minHeight) height = minHeight;

    // Find column without overlap
    let col = 0;
    for (let i = 0; i < columns.length; i++) {
      if (topPx >= columns[i]) {
        col = i;
        break;
      }
      col = i + 1;
    }
    columns[col] = topPx + height + itemGap;

    const leftOffset = col * (ITEM_WIDTH + itemGap);
    const bgColor = item.color || '#6c5ce7';
    const periodStr = `${formatYear(start)} — ${formatYear(end)}`;

    const el = document.createElement('div');
    el.className = `tl-item tl-item-${itemType}${isCompact ? ' tl-item-compact' : ''}`;
    el.dataset.type = itemType;
    el.dataset.id = item.id;
    el.dataset.startYear = start;
    el.dataset.endYear = end;
    el.style.top = `${topPx}px`;
    el.style.height = `${height}px`;
    el.style.width = `${ITEM_WIDTH}px`;
    el.style.background = `${bgColor}33`;
    el.style.borderColor = bgColor;
    el.style.zIndex = col + 10;

    const isMobile = window.innerWidth < 769;

    if (isMobile || isMixed) {
      // Mobile: all items left-aligned from ruler
      el.style.left = `${leftOffset}px`;
    } else if (itemType === 'event') {
      el.style.right = `${leftOffset}px`;
    } else {
      el.style.left = `${leftOffset}px`;
    }

    // ---- COMPACT MODE RENDERING ----
    if (isCompact) {
      // Compact: thin bar with avatar at top + rotated text
      let compactImageHtml = '';
      if (itemImage) {
        compactImageHtml = `<img class="tl-item-compact-avatar" src="${itemImage}" alt="${title}" loading="lazy">`;
      }

      el.innerHTML = `
        ${compactImageHtml}
        <div class="tl-item-compact-text">
          <span class="tl-item-compact-title" title="${title}">${title}</span>
          <span class="tl-item-compact-period">${periodStr}</span>
        </div>
      `;

      fragment.appendChild(el);
      return;
    }

    // ---- NORMAL MODE RENDERING ----

    // Type indicator for mixed mode
    const typeBadge = isMixed
      ? `<span class="tl-item-type-badge" title="${itemType === 'event' ? 'Evento' : 'Pessoa'}">${itemType === 'event' ? '📅' : '👤'}</span>`
      : '';

    // Image rendering: events get a cover banner, persons get a circular avatar
    let imageHtml = '';
    if (itemImage) {
      if (itemType === 'event' && height >= 80) {
        // Event cover image: banner at the top, proportional to item height
        const imgHeight = Math.min(Math.round(height * 0.45), 120);
        imageHtml = `<div class="tl-item-cover" style="height:${imgHeight}px"><img src="${itemImage}" alt="${title}" loading="lazy"></div>`;
      } else if (itemType === 'person') {
        // Person avatar: circular, next to name — handled via a wrapper
        imageHtml = `<img class="tl-item-avatar" src="${itemImage}" alt="${title}" loading="lazy">`;
      }
    }

    // Build inner content based on type
    if (itemType === 'person' && itemImage) {
      // Person with avatar: use a flex row for avatar + text
      el.innerHTML = `
        <div class="tl-item-handle tl-item-handle-top" data-handle="top"></div>
        ${typeBadge}
        <div class="tl-item-person-row">
          ${imageHtml}
          <div class="tl-item-text">
            <div class="tl-item-title" title="${title}">${title}</div>
            ${height > 36 ? `<div class="tl-item-period">${periodStr}</div>` : ''}
          </div>
        </div>
        <div class="tl-item-handle tl-item-handle-bottom" data-handle="bottom"></div>
      `;
    } else {
      // Event (with or without cover) or person without image
      el.innerHTML = `
        <div class="tl-item-handle tl-item-handle-top" data-handle="top"></div>
        ${typeBadge}
        ${itemType === 'event' && imageHtml ? imageHtml : ''}
        <div class="tl-item-title" title="${title}">${title}</div>
        ${height > 36 ? `<div class="tl-item-period">${periodStr}</div>` : ''}
        <div class="tl-item-handle tl-item-handle-bottom" data-handle="bottom"></div>
      `;
    }

    fragment.appendChild(el);
  });

  area.appendChild(fragment);
}

// =============================================
// HORIZONTAL MODE — Rendering Functions
// =============================================

function renderYearMarksH(timeline, totalWidth, padding, pxPerYear) {
  document.querySelectorAll('.year-mark').forEach(el => el.remove());

  const canvas = document.getElementById('timeline-canvas');
  const totalYears = timeline.endYear - timeline.startYear;

  let step;
  if (pxPerYear > 10) step = 10;
  else if (pxPerYear > 3) step = 50;
  else if (pxPerYear > 1) step = 100;
  else if (pxPerYear > 0.3) step = 500;
  else step = 1000;

  const startMark = Math.ceil(timeline.startYear / step) * step;
  const fragment = document.createDocumentFragment();

  for (let year = startMark; year <= timeline.endYear; year += step) {
    const pos = ((year - timeline.startYear) / totalYears) * totalWidth + padding;
    const isMajor = year % (step * 5) === 0 || year === startMark;

    const mark = document.createElement('div');
    mark.className = `year-mark year-mark-h ${isMajor ? 'major' : 'minor'}`;
    mark.style.left = `${pos}px`;

    mark.innerHTML = `
      <div class="year-mark-dot"></div>
      <div class="year-mark-line"></div>
      <div class="year-mark-label">${formatYear(year)}</div>
    `;

    fragment.appendChild(mark);
  }

  canvas.appendChild(fragment);
}

function renderItemsH(items, type, timeline, totalWidth, padding, pxPerYear, areaId) {
  const area = document.getElementById(areaId);
  if (!area) return;

  const totalYears = timeline.endYear - timeline.startYear;
  const isCompact = state.compactMode;
  const ITEM_H = getItemHeight(isCompact);
  const isMixed = type === 'mixed';
  const itemGap = isCompact ? 2 : ITEM_GAP;

  const sorted = [...items].sort((a, b) => {
    const aStart = isMixed ? a._start : (type === 'event' ? a.startYear : a.birthYear);
    const bStart = isMixed ? b._start : (type === 'event' ? b.startYear : b.birthYear);
    return aStart - bStart;
  });

  // Row tracking for stacking (each row has the max right-edge so far)
  const rows = [];

  const fragment = document.createDocumentFragment();

  sorted.forEach(item => {
    const itemType = isMixed ? item._type : type;
    const start = isMixed ? item._start : (type === 'event' ? item.startYear : item.birthYear);
    const end = isMixed ? item._end : (type === 'event' ? item.endYear : item.deathYear);
    const title = isMixed ? item._title : (type === 'event' ? item.title : item.name);
    const itemImage = itemType === 'event' ? item.coverImage : item.image;

    const leftPx = ((start - timeline.startYear) / totalYears) * totalWidth + padding;
    const rightPx = ((end - timeline.startYear) / totalYears) * totalWidth + padding;
    let width = rightPx - leftPx;
    const minWidth = isCompact ? 30 : 60;
    if (width < minWidth) width = minWidth;

    // Find row without overlap
    let row = 0;
    for (let i = 0; i < rows.length; i++) {
      if (leftPx >= rows[i]) {
        row = i;
        break;
      }
      row = i + 1;
    }
    rows[row] = leftPx + width + itemGap;

    const topOffset = row * (ITEM_H + itemGap);
    const bgColor = item.color || '#6c5ce7';
    const periodStr = `${formatYear(start)} — ${formatYear(end)}`;

    const el = document.createElement('div');
    el.className = `tl-item tl-item-${itemType} tl-item-h${isCompact ? ' tl-item-compact-h' : ''}`;
    el.dataset.type = itemType;
    el.dataset.id = item.id;
    el.dataset.startYear = start;
    el.dataset.endYear = end;
    el.style.left = `${leftPx}px`;
    el.style.width = `${width}px`;
    el.style.height = `${ITEM_H}px`;
    el.style.background = `${bgColor}33`;
    el.style.borderColor = bgColor;
    el.style.zIndex = row + 10;

    // Position in the area
    if (isMixed) {
      // Mixed: stack from top
      el.style.top = `${topOffset}px`;
    } else if (itemType === 'event') {
      // Events: stack from bottom (above ruler) — use bottom offset
      el.style.bottom = `${topOffset}px`;
    } else {
      // Persons: stack from top (below ruler)
      el.style.top = `${topOffset}px`;
    }

    // Image rendering
    let imageHtml = '';
    if (itemImage) {
      imageHtml = `<img class="tl-item-avatar-h" src="${itemImage}" alt="${title}" loading="lazy">`;
    }

    // Type badge for mixed mode
    const typeBadge = isMixed
      ? `<span class="tl-item-type-badge" title="${itemType === 'event' ? 'Evento' : 'Pessoa'}">${itemType === 'event' ? '📅' : '👤'}</span>`
      : '';

    el.innerHTML = `
      ${typeBadge}
      ${imageHtml}
      <div class="tl-item-h-text">
        <div class="tl-item-title" title="${title}">${title}</div>
        ${!isCompact ? `<div class="tl-item-period">${periodStr}</div>` : ''}
      </div>
    `;

    fragment.appendChild(el);
  });

  area.appendChild(fragment);
}

function showPopup(type, itemId, x, y) {
  closePopup();

  let item, title, periodStr, description, image;

  if (type === 'event') {
    item = Storage.getEvent(itemId);
    if (!item) return;
    title = item.title;
    periodStr = `${formatYear(item.startYear)} — ${formatYear(item.endYear)}`;
    description = item.description || '';
    image = item.coverImage;
  } else {
    item = Storage.getPerson(itemId);
    if (!item) return;
    title = item.name;
    periodStr = `${formatYear(item.birthYear)} — ${formatYear(item.deathYear)}`;
    description = '';
    image = item.image;
  }

  const isMobile = window.innerWidth < 769;

  // Create overlay for mobile
  if (isMobile) {
    const overlay = document.createElement('div');
    overlay.className = 'tl-popup-overlay';
    overlay.addEventListener('click', closePopup);
    document.body.appendChild(overlay);
  }

  const popup = document.createElement('div');
  popup.className = 'tl-popup';

  // Desktop positioning
  if (!isMobile) {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    let left = x + 16;
    let top = y - 20;
    if (left + 360 > viewW) left = x - 376;
    if (top + 300 > viewH) top = viewH - 310;
    if (top < 70) top = 70;
    if (left < 10) left = 10;
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
  }

  const typeLabel = type === 'event' ? 'Evento' : 'Pessoa';
  const typeBg = type === 'event' ? 'rgba(108,92,231,0.2)' : 'rgba(0,206,201,0.2)';
  const typeColor = type === 'event' ? 'var(--color-accent-secondary)' : 'var(--color-success)';

  popup.innerHTML = `
    <div class="tl-popup-handle"></div>
    <button class="tl-popup-close" data-action="close-popup" aria-label="Fechar">✕</button>
    ${image ? `<img src="${image}" class="tl-popup-image" alt="${title}">` : ''}
    <div class="tl-popup-content">
      <span class="tl-popup-type" style="background:${typeBg};color:${typeColor}">${typeLabel}</span>
      <div class="tl-popup-title">${title}</div>
      <div class="tl-popup-period">
        <span class="dot" style="background:${item.color}"></span>
        ${periodStr}
      </div>
      ${description ? `<div class="tl-popup-description">${description}</div>` : ''}
    </div>
  `;

  document.body.appendChild(popup);
  state.popup = popup;

  popup.querySelector('[data-action="close-popup"]').addEventListener('click', closePopup);
}

function closePopup() {
  if (state.popup) {
    state.popup.remove();
    state.popup = null;
  }
  // Remove overlay
  document.querySelector('.tl-popup-overlay')?.remove();
}

// =============================================
// ITEM DRAG & RESIZE INTERACTIONS
// =============================================

function yearToPx(year, timeline, totalHeight, padding) {
  const totalYears = timeline.endYear - timeline.startYear;
  return ((year - timeline.startYear) / totalYears) * totalHeight + padding;
}

function pxToYear(px, timeline, totalHeight, padding) {
  const totalYears = timeline.endYear - timeline.startYear;
  return ((px - padding) / totalHeight) * totalYears + timeline.startYear;
}

function snapYear(year, zoom) {
  let step;
  if (zoom < 0.5) step = 100;
  else if (zoom < 2) step = 10;
  else if (zoom < 5) step = 5;
  else step = 1;
  return Math.round(year / step) * step;
}

function clampYear(year, timeline) {
  return Math.max(timeline.startYear, Math.min(timeline.endYear, year));
}

function updateItemInStorage(type, id, newStart, newEnd) {
  if (type === 'event') {
    const ev = Storage.getEvent(id);
    if (ev) {
      ev.startYear = newStart;
      ev.endYear = newEnd;
      Storage.saveEvent(ev);
    }
  } else {
    const p = Storage.getPerson(id);
    if (p) {
      p.birthYear = newStart;
      p.deathYear = newEnd;
      Storage.savePerson(p);
    }
  }
}

function showDragTooltip(clientX, clientY, startYear, endYear, label) {
  let tt = state.dragTooltipEl;
  if (!tt) {
    tt = document.createElement('div');
    tt.className = 'tl-drag-tooltip';
    document.body.appendChild(tt);
    state.dragTooltipEl = tt;
  }
  tt.innerHTML = `
    <div class="tooltip-label">${label || 'Período'}</div>
    <div class="tooltip-period">${formatYear(startYear)} — ${formatYear(endYear)}</div>
  `;
  // Position: offset from cursor
  const offsetX = 20;
  const offsetY = -40;
  let left = clientX + offsetX;
  let top = clientY + offsetY;
  // Keep on screen
  if (left + 200 > window.innerWidth) left = clientX - 200;
  if (top < 10) top = clientY + 20;
  tt.style.left = `${left}px`;
  tt.style.top = `${top}px`;
}

function removeDragTooltip() {
  if (state.dragTooltipEl) {
    state.dragTooltipEl.remove();
    state.dragTooltipEl = null;
  }
}

let _saveTimer = null;
function debouncedSave(type, id, startY, endY) {
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    updateItemInStorage(type, id, startY, endY);
  }, SAVE_DEBOUNCE_MS);
}

function getTimelineMetrics(timelineId) {
  const timeline = Storage.getTimeline(timelineId);
  if (!timeline) return null;
  const pxPerYear = PIXELS_PER_YEAR_BASE * state.zoom;
  const totalYears = timeline.endYear - timeline.startYear;
  const totalHeight = totalYears * pxPerYear;
  const padding = 60;
  return { timeline, pxPerYear, totalYears, totalHeight, padding };
}

function initItemInteractions(timelineId) {
  const canvas = document.getElementById('timeline-canvas');
  if (!canvas) return;

  // === MOUSE: Desktop drag/resize ===
  canvas.addEventListener('mousedown', (e) => {
    const handle = e.target.closest('.tl-item-handle');
    const item = e.target.closest('.tl-item');
    if (!item) return;

    // Only start if on a handle
    if (handle) {
      e.preventDefault();
      e.stopPropagation();
      startItemInteraction(item, handle.dataset.handle === 'top' ? 'resize-top' : 'resize-bottom', e.clientY, timelineId);
      return;
    }

    // Body drag: use a delay to distinguish from click
    const startY = e.clientY;
    const moveThreshold = 5;
    let moved = false;

    const onMouseMove = (me) => {
      if (!moved && Math.abs(me.clientY - startY) > moveThreshold) {
        moved = true;
        startItemInteraction(item, 'drag', startY, timelineId);
      }
      if (moved && state.itemInteracting) {
        handleItemMove(me.clientY, me.clientX, timelineId);
      }
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (moved && state.itemInteracting) {
        finishItemInteraction(timelineId);
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  });

  // For handle-initiated interactions, we still need global move/up
  window.addEventListener('mousemove', (e) => {
    if (state.itemInteracting && (state.itemInteractMode === 'resize-top' || state.itemInteractMode === 'resize-bottom')) {
      handleItemMove(e.clientY, e.clientX, timelineId);
    }
  });

  window.addEventListener('mouseup', () => {
    if (state.itemInteracting && (state.itemInteractMode === 'resize-top' || state.itemInteractMode === 'resize-bottom')) {
      finishItemInteraction(timelineId);
    }
  });

  // === TOUCH: Mobile long-press → drag/resize ===
  canvas.addEventListener('touchstart', (e) => {
    if (state.pinching) return;
    const handle = e.target.closest('.tl-item-handle');
    const item = e.target.closest('.tl-item');
    if (!item) return;

    // If item is already drag-active (long-press activated), handle touch on handles directly
    if (item.classList.contains('drag-active') && handle) {
      e.preventDefault();
      e.stopPropagation();
      const touch = e.touches[0];
      startItemInteraction(item, handle.dataset.handle === 'top' ? 'resize-top' : 'resize-bottom', touch.clientY, timelineId);
      return;
    }

    // Start long-press timer
    const touch = e.touches[0];
    const startTouchY = touch.clientY;
    let longPressFired = false;

    clearTimeout(state.longPressTimer);
    state.longPressTimer = setTimeout(() => {
      longPressFired = true;
      // Vibrate if available
      if (navigator.vibrate) navigator.vibrate(30);

      // Activate drag mode
      item.classList.add('drag-active');
      state.dragActivated = true;
      startItemInteraction(item, 'drag', startTouchY, timelineId);
    }, LONG_PRESS_MS);

    const onTouchMove = (te) => {
      const t = te.touches[0];
      if (Math.abs(t.clientY - startTouchY) > 10 && !longPressFired) {
        // Moved before long-press → cancel, it's a pan
        clearTimeout(state.longPressTimer);
        canvas.removeEventListener('touchmove', onTouchMove);
        canvas.removeEventListener('touchend', onTouchEnd);
        return;
      }
      if (longPressFired && state.itemInteracting) {
        te.preventDefault();
        handleItemMove(t.clientY, t.clientX, timelineId);
      }
    };

    const onTouchEnd = () => {
      clearTimeout(state.longPressTimer);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      if (longPressFired && state.itemInteracting) {
        finishItemInteraction(timelineId);
      }
      // Remove drag-active after a short delay so user can interact with handles
      if (state.dragActivated && !state.itemInteracting) {
        setTimeout(() => {
          document.querySelectorAll('.tl-item.drag-active').forEach(el => el.classList.remove('drag-active'));
          state.dragActivated = false;
        }, 2000);
      }
    };

    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd);
  }, { passive: false });
}

function startItemInteraction(itemEl, mode, clientY, timelineId) {
  const metrics = getTimelineMetrics(timelineId);
  if (!metrics) return;

  closePopup();

  state.itemInteracting = true;
  state.itemInteractMode = mode;
  state.itemInteractEl = itemEl;
  state.itemInteractType = itemEl.dataset.type;
  state.itemInteractId = itemEl.dataset.id;
  state.itemStartY = clientY;
  state.itemOrigTop = parseFloat(itemEl.style.top);
  state.itemOrigHeight = parseFloat(itemEl.style.height);
  state.itemOrigStartYear = parseFloat(itemEl.dataset.startYear);
  state.itemOrigEndYear = parseFloat(itemEl.dataset.endYear);

  // Visual feedback
  itemEl.classList.add(mode === 'drag' ? 'dragging' : 'resizing');
  const canvas = document.getElementById('timeline-canvas');
  if (canvas) canvas.classList.add('item-interacting');
}

function handleItemMove(clientY, clientX, timelineId) {
  if (!state.itemInteracting || !state.itemInteractEl) return;

  const metrics = getTimelineMetrics(timelineId);
  if (!metrics) return;
  const { timeline, totalHeight, padding } = metrics;

  const deltaY = clientY - state.itemStartY;
  const el = state.itemInteractEl;
  const mode = state.itemInteractMode;

  let newStartYear = state.itemOrigStartYear;
  let newEndYear = state.itemOrigEndYear;

  if (mode === 'drag') {
    // Move both start and end by the same delta
    const yearDelta = pxToYear(state.itemOrigTop + deltaY, timeline, totalHeight, padding) - pxToYear(state.itemOrigTop, timeline, totalHeight, padding);
    newStartYear = snapYear(state.itemOrigStartYear + yearDelta, state.zoom);
    newEndYear = snapYear(state.itemOrigEndYear + yearDelta, state.zoom);

    // Clamp to timeline bounds
    const duration = state.itemOrigEndYear - state.itemOrigStartYear;
    if (newStartYear < timeline.startYear) {
      newStartYear = timeline.startYear;
      newEndYear = newStartYear + duration;
    }
    if (newEndYear > timeline.endYear) {
      newEndYear = timeline.endYear;
      newStartYear = newEndYear - duration;
    }

    // Update visual position
    const newTop = yearToPx(newStartYear, timeline, totalHeight, padding);
    const newBottom = yearToPx(newEndYear, timeline, totalHeight, padding);
    el.style.top = `${newTop}px`;
    el.style.height = `${Math.max(28, newBottom - newTop)}px`;

  } else if (mode === 'resize-top') {
    // Change start year only
    const rawYear = pxToYear(state.itemOrigTop + deltaY, timeline, totalHeight, padding);
    newStartYear = snapYear(rawYear, state.zoom);
    newStartYear = clampYear(newStartYear, timeline);
    // Ensure minimum duration
    if (newStartYear >= newEndYear - MIN_ITEM_DURATION) {
      newStartYear = newEndYear - MIN_ITEM_DURATION;
    }

    const newTop = yearToPx(newStartYear, timeline, totalHeight, padding);
    const origBottom = state.itemOrigTop + state.itemOrigHeight;
    const newBottom = yearToPx(newEndYear, timeline, totalHeight, padding);
    el.style.top = `${newTop}px`;
    el.style.height = `${Math.max(28, newBottom - newTop)}px`;

  } else if (mode === 'resize-bottom') {
    // Change end year only
    const origBottom = state.itemOrigTop + state.itemOrigHeight;
    const rawYear = pxToYear(origBottom + deltaY, timeline, totalHeight, padding);
    newEndYear = snapYear(rawYear, state.zoom);
    newEndYear = clampYear(newEndYear, timeline);
    // Ensure minimum duration
    if (newEndYear <= newStartYear + MIN_ITEM_DURATION) {
      newEndYear = newStartYear + MIN_ITEM_DURATION;
    }

    const origTop = state.itemOrigTop;
    const newBottom = yearToPx(newEndYear, timeline, totalHeight, padding);
    el.style.height = `${Math.max(28, newBottom - origTop)}px`;
  }

  // Update data attributes for potential re-interactions
  el.dataset.startYear = newStartYear;
  el.dataset.endYear = newEndYear;

  // Update visible period text
  const periodEl = el.querySelector('.tl-item-period');
  if (periodEl) {
    periodEl.textContent = `${formatYear(newStartYear)} — ${formatYear(newEndYear)}`;
  }

  // Show tooltip
  const label = mode === 'drag' ? 'Movendo' : 'Redimensionando';
  showDragTooltip(clientX, clientY, newStartYear, newEndYear, label);

  // Debounced save
  debouncedSave(state.itemInteractType, state.itemInteractId, newStartYear, newEndYear);
}

function finishItemInteraction(timelineId) {
  if (!state.itemInteracting) return;

  const el = state.itemInteractEl;
  const type = state.itemInteractType;
  const id = state.itemInteractId;
  const newStart = parseFloat(el.dataset.startYear);
  const newEnd = parseFloat(el.dataset.endYear);

  // Final save (immediate, not debounced)
  clearTimeout(_saveTimer);
  updateItemInStorage(type, id, newStart, newEnd);

  // Clean up visual states
  el.classList.remove('dragging', 'resizing');
  const canvas = document.getElementById('timeline-canvas');
  if (canvas) canvas.classList.remove('item-interacting');
  removeDragTooltip();

  // Toast
  showToast('Período atualizado');

  // Reset state
  state.itemInteracting = false;
  state.itemInteractMode = null;
  state.itemInteractEl = null;
  state.itemInteractType = null;
  state.itemInteractId = null;

  // Re-render to fix column stacking
  renderTimeline(timelineId);
}
