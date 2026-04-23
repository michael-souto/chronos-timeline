/* ============================================
   CHRONOS TIMELINE — Timeline Form Page
   ============================================ */

import * as Storage from '../services/storage.js';
import { generateId, decomposeYear, parseYearInput, Icons, showToast, COLORS } from '../services/utils.js';

export function render(timelineId) {
  const isEdit = timelineId && timelineId !== 'new';
  const timeline = isEdit ? Storage.getTimeline(timelineId) : null;

  let startVal = '', startEra = 'ac', endVal = '', endEra = 'dc', name = '', bgColor = '';

  if (timeline) {
    name = timeline.name;
    const s = decomposeYear(timeline.startYear);
    const e = decomposeYear(timeline.endYear);
    startVal = s.value;
    startEra = s.era;
    endVal = e.value;
    endEra = e.era;
    bgColor = timeline.backgroundColor || '';
  }

  // Generate color swatches for background (optional)
  const bgColorSwatches = COLORS.map(c =>
    `<div class="color-swatch ${bgColor === c.value ? 'selected' : ''}" data-color="${c.value}" style="background:${c.value}" title="${c.name}"></div>`
  ).join('');

  return `
    <div class="page" id="timeline-form-page">
      <div class="page-header">
        <h1>${isEdit ? 'Editar' : 'Nova'} Linha do Tempo</h1>
        <p>${isEdit ? 'Atualize as informações da linha do tempo' : 'Configure os parâmetros da sua linha do tempo'}</p>
      </div>

      <div class="card" style="max-width: 640px; animation: none;">
        <form id="timeline-form">
          <div class="form-group">
            <label class="form-label">Nome <span class="required">*</span></label>
            <input type="text" class="form-input" id="tl-name" value="${name}" placeholder="Ex: Linha do Tempo Bíblica" required>
          </div>

          <div class="form-group">
            <label class="form-label">Ano de Início <span class="required">*</span></label>
            <div class="year-input-row">
              <input type="number" class="form-input" id="tl-start-year" value="${startVal}" placeholder="Ex: 4000" min="1" required>
              <select class="form-select" id="tl-start-era">
                <option value="ac" ${startEra === 'ac' ? 'selected' : ''}>a.C.</option>
                <option value="dc" ${startEra === 'dc' ? 'selected' : ''}>d.C.</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Ano de Término <span class="required">*</span></label>
            <div class="year-input-row">
              <input type="number" class="form-input" id="tl-end-year" value="${endVal}" placeholder="Ex: 100" min="1" required>
              <select class="form-select" id="tl-end-era">
                <option value="ac" ${endEra === 'ac' ? 'selected' : ''}>a.C.</option>
                <option value="dc" ${endEra === 'dc' ? 'selected' : ''}>d.C.</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Cor de Fundo <span class="text-muted">(opcional)</span></label>
            <div class="color-picker" id="bg-color-picker">
              <div class="color-swatch ${bgColor === '' ? 'selected' : ''}" data-color="" style="background: var(--color-bg-primary); border: 1px dashed var(--color-border);" title="Padrão"></div>
              ${bgColorSwatches}
            </div>
            <input type="hidden" id="tl-bg-color" value="${bgColor}">
          </div>

          <div class="form-actions-mobile">
            <button type="submit" class="btn btn-primary btn-lg">
              ${isEdit ? Icons.edit + ' Salvar' : Icons.plus + ' Criar'}
            </button>
            <button type="button" class="btn btn-secondary btn-lg" data-action="cancel">
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

export function init(timelineId) {
  const isEdit = timelineId && timelineId !== 'new';
  const page = document.getElementById('timeline-form-page');
  if (!page) return;

  // Color picker
  const colorPicker = document.getElementById('bg-color-picker');
  const colorInput = document.getElementById('tl-bg-color');
  colorPicker.addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    colorInput.value = swatch.dataset.color;
  });

  // Cancel
  page.querySelector('[data-action="cancel"]').addEventListener('click', () => {
    window.location.hash = '#/';
  });

  // Submit
  document.getElementById('timeline-form').addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('tl-name').value.trim();
    const startYear = parseYearInput(
      document.getElementById('tl-start-year').value,
      document.getElementById('tl-start-era').value
    );
    const endYear = parseYearInput(
      document.getElementById('tl-end-year').value,
      document.getElementById('tl-end-era').value
    );

    if (!name) { showToast('Informe o nome da linha do tempo', 'error'); return; }
    if (startYear === null || endYear === null) { showToast('Informe anos válidos', 'error'); return; }
    if (startYear >= endYear) { showToast('O ano de início deve ser anterior ao ano de término', 'error'); return; }

    const timeline = {
      id: isEdit ? timelineId : generateId(),
      name,
      startYear,
      endYear,
      backgroundColor: colorInput.value || '',
      createdAt: isEdit ? (Storage.getTimeline(timelineId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
    };

    Storage.saveTimeline(timeline);
    showToast(isEdit ? 'Linha do tempo atualizada!' : 'Linha do tempo criada!');
    window.location.hash = '#/';
  });
}
