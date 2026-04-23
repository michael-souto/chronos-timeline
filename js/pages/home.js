/* ============================================
   CHRONOS TIMELINE — Home Page (Mobile-First)
   ============================================ */

import * as Storage from '../services/storage.js';
import { formatYear, Icons, showToast, confirmDialog } from '../services/utils.js';

export function render() {
  const timelines = Storage.getTimelines();

  let cardsHtml = '';
  if (timelines.length === 0) {
    cardsHtml = `
      <div class="empty-state">
        ${Icons.timeline}
        <h3>Nenhuma linha do tempo</h3>
        <p>Crie sua primeira linha do tempo para começar a registrar eventos e pessoas históricas.</p>
        <button class="btn btn-primary btn-lg mt-lg" data-action="new-timeline">
          ${Icons.plus} Criar Linha do Tempo
        </button>
      </div>
    `;
  } else {
    cardsHtml = `<div class="card-grid">`;
    timelines.forEach((tl, i) => {
      const events = Storage.getEvents(tl.id);
      const persons = Storage.getPersons(tl.id);
      const bgStyle = tl.backgroundColor
        ? `border-left: 4px solid ${tl.backgroundColor};`
        : `border-left: 4px solid var(--color-accent-primary);`;

      cardsHtml += `
        <div class="card" style="${bgStyle} animation-delay: ${i * 0.08}s;">
          <div class="card-header">
            <div>
              <div class="card-title">${tl.name}</div>
              <div class="card-subtitle">${formatYear(tl.startYear)} — ${formatYear(tl.endYear)}</div>
            </div>
          </div>
          <div class="card-stats">
            <div class="card-stat">
              ${Icons.calendar}
              <span>${events.length} evento${events.length !== 1 ? 's' : ''}</span>
            </div>
            <div class="card-stat">
              ${Icons.user}
              <span>${persons.length} pessoa${persons.length !== 1 ? 's' : ''}</span>
            </div>
          </div>
          <div class="card-footer">
            <button class="btn btn-primary btn-sm" data-action="view" data-id="${tl.id}" style="flex:1;">
              ${Icons.eye} Visualizar
            </button>
            <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${tl.id}">
              ${Icons.edit}
            </button>
            <button class="btn btn-ghost btn-sm" data-action="export" data-id="${tl.id}" title="Exportar" aria-label="Exportar">
              ${Icons.download}
            </button>
            <button class="btn btn-ghost btn-sm" data-action="delete" data-id="${tl.id}" title="Excluir" aria-label="Excluir">
              ${Icons.trash}
            </button>
          </div>
        </div>
      `;
    });
    cardsHtml += `</div>`;
  }

  return `
    <div class="page" id="home-page">
      <div class="page-header flex justify-between items-center">
        <div>
          <h1>Minhas Linhas do Tempo</h1>
          <p>Visualize e gerencie suas linhas do tempo</p>
        </div>
        <div class="flex gap-sm" style="flex-wrap:wrap;">
          <button class="btn btn-secondary" data-action="import" id="btn-import">
            ${Icons.upload} Importar
          </button>
          <button class="btn btn-primary" data-action="new-timeline">
            ${Icons.plus} Nova
          </button>
        </div>
      </div>
      ${cardsHtml}
      <input type="file" id="import-file-input" accept=".json" class="hidden">
    </div>
  `;
}

export function init() {
  const page = document.getElementById('home-page');
  if (!page) return;

  page.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;

    switch (action) {
      case 'new-timeline':
        window.location.hash = '#/timeline/new';
        break;

      case 'view':
        window.location.hash = `#/view/${id}`;
        break;

      case 'edit':
        window.location.hash = `#/timeline/${id}`;
        break;

      case 'export':
        Storage.exportTimeline(id);
        showToast('Linha do tempo exportada com sucesso!');
        break;

      case 'delete':
        const confirmed = await confirmDialog(
          'Excluir Linha do Tempo',
          'Tem certeza que deseja excluir esta linha do tempo? Todos os eventos e pessoas associados também serão removidos. Esta ação não pode ser desfeita.'
        );
        if (confirmed) {
          Storage.deleteTimeline(id);
          showToast('Linha do tempo excluída');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
        break;

      case 'import':
        document.getElementById('import-file-input').click();
        break;
    }
  });

  // Import file handler
  const fileInput = document.getElementById('import-file-input');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const result = Storage.importTimeline(reader.result);
        if (result) {
          showToast(`"${result.name}" importada com sucesso!`);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } else {
          showToast('Erro ao importar. Verifique o arquivo.', 'error');
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });
  }
}
