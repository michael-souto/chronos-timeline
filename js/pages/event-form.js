/* ============================================
   CHRONOS TIMELINE — Event Form Page
   ============================================ */

import * as Storage from '../services/storage.js';
import {
  generateId, decomposeYear, parseYearInput, Icons, showToast,
  COLORS, compressImage, readFileAsBase64
} from '../services/utils.js';

export function render(timelineId, eventId) {
  const isEdit = !!eventId;
  const event = isEdit ? Storage.getEvent(eventId) : null;
  const timeline = Storage.getTimeline(timelineId);

  if (!timeline) {
    return `<div class="page"><div class="empty-state"><h3>Linha do tempo não encontrada</h3></div></div>`;
  }

  let title = '', description = '', startVal = '', startEra = 'ac', endVal = '', endEra = 'ac', color = COLORS[0].value, coverImage = '';

  if (event) {
    title = event.title;
    description = event.description || '';
    const s = decomposeYear(event.startYear);
    const e = decomposeYear(event.endYear);
    startVal = s.value;
    startEra = s.era;
    endVal = e.value;
    endEra = e.era;
    color = event.color || COLORS[0].value;
    coverImage = event.coverImage || '';
  }

  const colorSwatches = COLORS.map(c =>
    `<div class="color-swatch ${color === c.value ? 'selected' : ''}" data-color="${c.value}" style="background:${c.value}" title="${c.name}"></div>`
  ).join('');

  const imagePreview = coverImage
    ? `<img src="${coverImage}" class="preview-img" alt="Preview"><button type="button" class="remove-image" data-action="remove-image">✕</button>`
    : `${Icons.image}<span>Arraste ou clique para enviar</span>`;

  return `
    <div class="page" id="event-form-page">
      <div class="page-header">
        <h1>${isEdit ? 'Editar' : 'Novo'} Evento</h1>
        <p>Linha do tempo: <strong>${timeline.name}</strong></p>
      </div>

      <div class="card" style="max-width: 640px; animation: none;">
        <form id="event-form">
          <div class="form-group">
            <label class="form-label">Título <span class="required">*</span></label>
            <input type="text" class="form-input" id="evt-title" value="${title}" placeholder="Ex: Êxodo do Egito" required>
          </div>

          <div class="form-group">
            <label class="form-label">Descrição</label>
            <textarea class="form-textarea" id="evt-description" placeholder="Descreva o evento...">${description}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Ano de Início <span class="required">*</span></label>
            <div class="year-input-row">
              <input type="number" class="form-input" id="evt-start-year" value="${startVal}" placeholder="Ano" min="1" required>
              <select class="form-select" id="evt-start-era">
                <option value="ac" ${startEra === 'ac' ? 'selected' : ''}>a.C.</option>
                <option value="dc" ${startEra === 'dc' ? 'selected' : ''}>d.C.</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Ano de Término <span class="required">*</span></label>
            <div class="year-input-row">
              <input type="number" class="form-input" id="evt-end-year" value="${endVal}" placeholder="Ano" min="1" required>
              <select class="form-select" id="evt-end-era">
                <option value="ac" ${endEra === 'ac' ? 'selected' : ''}>a.C.</option>
                <option value="dc" ${endEra === 'dc' ? 'selected' : ''}>d.C.</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Cor <span class="required">*</span></label>
            <div class="color-picker" id="evt-color-picker">
              ${colorSwatches}
            </div>
            <input type="hidden" id="evt-color" value="${color}">
          </div>

          <div class="form-group">
            <label class="form-label">Imagem de Capa <span class="text-muted">(opcional)</span></label>
            <div class="image-upload ${coverImage ? 'has-image' : ''}" id="evt-image-upload">
              ${imagePreview}
              <input type="file" accept="image/*" id="evt-image-input">
            </div>
            <span class="form-hint">Máximo recomendado: 2MB. A imagem será comprimida automaticamente.</span>
          </div>

          <input type="hidden" id="evt-cover-image" value="">

          <div class="form-actions-mobile">
            <button type="submit" class="btn btn-primary btn-lg">
              ${isEdit ? Icons.edit + ' Salvar' : Icons.plus + ' Criar Evento'}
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

export function init(timelineId, eventId) {
  const isEdit = !!eventId;
  const page = document.getElementById('event-form-page');
  if (!page) return;

  // Preserve existing image on edit
  const existingEvent = isEdit ? Storage.getEvent(eventId) : null;
  let currentImage = existingEvent?.coverImage || '';

  // Color picker
  const colorPicker = document.getElementById('evt-color-picker');
  const colorInput = document.getElementById('evt-color');
  colorPicker.addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    colorInput.value = swatch.dataset.color;
  });

  // Image upload
  const imageUpload = document.getElementById('evt-image-upload');
  const imageInput = document.getElementById('evt-image-input');

  imageInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const base64 = await readFileAsBase64(file);
      const compressed = await compressImage(base64);
      currentImage = compressed;
      imageUpload.classList.add('has-image');
      imageUpload.innerHTML = `
        <img src="${compressed}" class="preview-img" alt="Preview">
        <button type="button" class="remove-image" data-action="remove-image">✕</button>
        <input type="file" accept="image/*" id="evt-image-input">
      `;
      // Re-attach listener to new input
      document.getElementById('evt-image-input').addEventListener('change', arguments.callee);
    } catch (err) {
      showToast('Erro ao processar a imagem', 'error');
    }
  });

  // Remove image
  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="remove-image"]')) {
      e.preventDefault();
      e.stopPropagation();
      currentImage = '';
      imageUpload.classList.remove('has-image');
      imageUpload.innerHTML = `
        ${Icons.image}<span>Arraste ou clique para enviar</span>
        <input type="file" accept="image/*" id="evt-image-input">
      `;
      setupImageInput();
    }
  });

  function setupImageInput() {
    const newInput = document.getElementById('evt-image-input');
    if (newInput) {
      newInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const base64 = await readFileAsBase64(file);
        const compressed = await compressImage(base64);
        currentImage = compressed;
        imageUpload.classList.add('has-image');
        imageUpload.innerHTML = `
          <img src="${compressed}" class="preview-img" alt="Preview">
          <button type="button" class="remove-image" data-action="remove-image">✕</button>
          <input type="file" accept="image/*" id="evt-image-input">
        `;
        setupImageInput();
      });
    }
  }

  // Cancel
  page.querySelector('[data-action="cancel"]').addEventListener('click', () => {
    window.location.hash = `#/view/${timelineId}`;
  });

  // Submit
  document.getElementById('event-form').addEventListener('submit', (e) => {
    e.preventDefault();

    const title = document.getElementById('evt-title').value.trim();
    const description = document.getElementById('evt-description').value.trim();
    const startYear = parseYearInput(
      document.getElementById('evt-start-year').value,
      document.getElementById('evt-start-era').value
    );
    const endYear = parseYearInput(
      document.getElementById('evt-end-year').value,
      document.getElementById('evt-end-era').value
    );
    const color = colorInput.value;

    if (!title) { showToast('Informe o título do evento', 'error'); return; }
    if (startYear === null || endYear === null) { showToast('Informe anos válidos', 'error'); return; }
    if (startYear > endYear) { showToast('O ano de início deve ser anterior ou igual ao ano de término', 'error'); return; }

    const eventData = {
      id: isEdit ? eventId : generateId(),
      timelineId,
      title,
      description,
      startYear,
      endYear,
      color,
      coverImage: currentImage,
    };

    Storage.saveEvent(eventData);
    showToast(isEdit ? 'Evento atualizado!' : 'Evento criado!');
    window.location.hash = `#/view/${timelineId}`;
  });
}
