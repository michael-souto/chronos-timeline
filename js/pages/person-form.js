/* ============================================
   CHRONOS TIMELINE — Person Form Page
   ============================================ */

import * as Storage from '../services/storage.js';
import {
  generateId, decomposeYear, parseYearInput, Icons, showToast,
  COLORS, compressImage, readFileAsBase64
} from '../services/utils.js';

export function render(timelineId, personId) {
  const isEdit = !!personId;
  const person = isEdit ? Storage.getPerson(personId) : null;
  const timeline = Storage.getTimeline(timelineId);

  if (!timeline) {
    return `<div class="page"><div class="empty-state"><h3>Linha do tempo não encontrada</h3></div></div>`;
  }

  let name = '', birthVal = '', birthEra = 'ac', deathVal = '', deathEra = 'ac', color = COLORS[4].value, personImage = '';

  if (person) {
    name = person.name;
    const b = decomposeYear(person.birthYear);
    const d = decomposeYear(person.deathYear);
    birthVal = b.value;
    birthEra = b.era;
    deathVal = d.value;
    deathEra = d.era;
    color = person.color || COLORS[4].value;
    personImage = person.image || '';
  }

  const colorSwatches = COLORS.map(c =>
    `<div class="color-swatch ${color === c.value ? 'selected' : ''}" data-color="${c.value}" style="background:${c.value}" title="${c.name}"></div>`
  ).join('');

  const imagePreview = personImage
    ? `<img src="${personImage}" class="preview-img" alt="Preview"><button type="button" class="remove-image" data-action="remove-image">✕</button>`
    : `${Icons.user}<span>Arraste ou clique para enviar</span>`;

  return `
    <div class="page" id="person-form-page">
      <div class="page-header">
        <h1>${isEdit ? 'Editar' : 'Nova'} Pessoa</h1>
        <p>Linha do tempo: <strong>${timeline.name}</strong></p>
      </div>

      <div class="card" style="max-width: 640px; animation: none;">
        <form id="person-form">
          <div class="form-group">
            <label class="form-label">Nome <span class="required">*</span></label>
            <input type="text" class="form-input" id="per-name" value="${name}" placeholder="Ex: Moisés" required>
          </div>

          <div class="form-group">
            <label class="form-label">Ano de Nascimento <span class="required">*</span></label>
            <div class="year-input-row">
              <input type="number" class="form-input" id="per-birth-year" value="${birthVal}" placeholder="Ano" min="1" required>
              <select class="form-select" id="per-birth-era">
                <option value="ac" ${birthEra === 'ac' ? 'selected' : ''}>a.C.</option>
                <option value="dc" ${birthEra === 'dc' ? 'selected' : ''}>d.C.</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Ano de Morte <span class="required">*</span></label>
            <div class="year-input-row">
              <input type="number" class="form-input" id="per-death-year" value="${deathVal}" placeholder="Ano" min="1" required>
              <select class="form-select" id="per-death-era">
                <option value="ac" ${deathEra === 'ac' ? 'selected' : ''}>a.C.</option>
                <option value="dc" ${deathEra === 'dc' ? 'selected' : ''}>d.C.</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Cor <span class="required">*</span></label>
            <div class="color-picker" id="per-color-picker">
              ${colorSwatches}
            </div>
            <input type="hidden" id="per-color" value="${color}">
          </div>

          <div class="form-group">
            <label class="form-label">Imagem <span class="text-muted">(opcional)</span></label>
            <div class="image-upload ${personImage ? 'has-image' : ''}" id="per-image-upload">
              ${imagePreview}
              <input type="file" accept="image/*" id="per-image-input">
            </div>
            <span class="form-hint">Máximo recomendado: 2MB. A imagem será comprimida automaticamente.</span>
          </div>

          <div class="form-actions-mobile">
            <button type="submit" class="btn btn-primary btn-lg">
              ${isEdit ? Icons.edit + ' Salvar' : Icons.plus + ' Criar Pessoa'}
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

export function init(timelineId, personId) {
  const isEdit = !!personId;
  const page = document.getElementById('person-form-page');
  if (!page) return;

  const existingPerson = isEdit ? Storage.getPerson(personId) : null;
  let currentImage = existingPerson?.image || '';

  // Color picker
  const colorPicker = document.getElementById('per-color-picker');
  const colorInput = document.getElementById('per-color');
  colorPicker.addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    colorInput.value = swatch.dataset.color;
  });

  // Image upload
  const imageUpload = document.getElementById('per-image-upload');

  function setupImageInput() {
    const input = document.getElementById('per-image-input');
    if (!input) return;
    input.addEventListener('change', async (e) => {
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
          <input type="file" accept="image/*" id="per-image-input">
        `;
        setupImageInput();
      } catch (err) {
        showToast('Erro ao processar a imagem', 'error');
      }
    });
  }
  setupImageInput();

  // Remove image
  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="remove-image"]')) {
      e.preventDefault();
      e.stopPropagation();
      currentImage = '';
      imageUpload.classList.remove('has-image');
      imageUpload.innerHTML = `
        ${Icons.user}<span>Arraste ou clique para enviar</span>
        <input type="file" accept="image/*" id="per-image-input">
      `;
      setupImageInput();
    }
  });

  // Cancel
  page.querySelector('[data-action="cancel"]').addEventListener('click', () => {
    window.location.hash = `#/view/${timelineId}`;
  });

  // Submit
  document.getElementById('person-form').addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('per-name').value.trim();
    const birthYear = parseYearInput(
      document.getElementById('per-birth-year').value,
      document.getElementById('per-birth-era').value
    );
    const deathYear = parseYearInput(
      document.getElementById('per-death-year').value,
      document.getElementById('per-death-era').value
    );
    const color = colorInput.value;

    if (!name) { showToast('Informe o nome da pessoa', 'error'); return; }
    if (birthYear === null || deathYear === null) { showToast('Informe anos válidos', 'error'); return; }
    if (birthYear > deathYear) { showToast('O nascimento deve ser anterior ou igual à morte', 'error'); return; }

    const personData = {
      id: isEdit ? personId : generateId(),
      timelineId,
      name,
      birthYear,
      deathYear,
      color,
      image: currentImage,
    };

    Storage.savePerson(personData);
    showToast(isEdit ? 'Pessoa atualizada!' : 'Pessoa criada!');
    window.location.hash = `#/view/${timelineId}`;
  });
}
