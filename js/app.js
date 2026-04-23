/* ============================================
   CHRONOS TIMELINE — SPA Router
   ============================================ */

import { generateId, Icons } from './services/utils.js';
import * as Home from './pages/home.js';
import * as TimelineForm from './pages/timeline-form.js';
import * as EventForm from './pages/event-form.js';
import * as PersonForm from './pages/person-form.js';
import * as TimelineView from './pages/timeline-view.js';

// Expose generateId globally for import feature
window.__chronosUtils = { generateId };

const app = document.getElementById('app');

// ---- Routes ----
function router() {
  const hash = window.location.hash || '#/';
  const parts = hash.replace('#/', '').split('/');

  // Determine route
  let html = '';
  let initFn = null;
  let showBack = false;
  let backHash = '#/';
  let isFullPage = false;

  if (parts[0] === '' || parts[0] === undefined) {
    // Home
    html = Home.render();
    initFn = () => Home.init();

  } else if (parts[0] === 'timeline') {
    // Timeline form: #/timeline/new or #/timeline/:id
    const id = parts[1] || 'new';
    html = TimelineForm.render(id);
    initFn = () => TimelineForm.init(id);
    showBack = true;

  } else if (parts[0] === 'event') {
    // Event form: #/event/:timelineId/new or #/event/:timelineId/:eventId
    const timelineId = parts[1];
    const eventId = parts[2] !== 'new' ? parts[2] : null;
    html = EventForm.render(timelineId, eventId);
    initFn = () => EventForm.init(timelineId, eventId);
    showBack = true;
    backHash = `#/view/${timelineId}`;

  } else if (parts[0] === 'person') {
    // Person form: #/person/:timelineId/new or #/person/:timelineId/:personId
    const timelineId = parts[1];
    const personId = parts[2] !== 'new' ? parts[2] : null;
    html = PersonForm.render(timelineId, personId);
    initFn = () => PersonForm.init(timelineId, personId);
    showBack = true;
    backHash = `#/view/${timelineId}`;

  } else if (parts[0] === 'view') {
    // Timeline view: #/view/:id
    const id = parts[1];
    html = TimelineView.render(id);
    initFn = () => TimelineView.init(id);
    showBack = true;
    isFullPage = true;

  } else {
    html = `<div class="page"><div class="empty-state"><h3>Página não encontrada</h3><p>Use o menu para navegar.</p></div></div>`;
  }

  // Build navbar
  const navbar = `
    <nav class="navbar" id="main-navbar">
      <div class="flex items-center gap-sm">
        ${showBack ? `
          <button class="navbar-back" onclick="window.location.hash='${backHash}'">
            ${Icons.arrowLeft}
            <span>Voltar</span>
          </button>
        ` : ''}
        <a class="navbar-brand" href="#/">
          ${Icons.clock}
          <span>Chronos<span class="brand-accent">Timeline</span></span>
        </a>
      </div>
      <div class="navbar-actions">
        ${!showBack ? '' : ''}
      </div>
    </nav>
  `;

  app.innerHTML = navbar + html;

  if (initFn) {
    requestAnimationFrame(() => initFn());
  }
}

// ---- Init ----
window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);
