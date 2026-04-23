/* ============================================
   CHRONOS TIMELINE — Storage Service
   ============================================ */

const STORAGE_KEYS = {
  TIMELINES: 'chronos_timelines',
  EVENTS: 'chronos_events',
  PERSONS: 'chronos_persons',
};

// ---- Helpers ----
function getCollection(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch { return []; }
}

function saveCollection(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// ============================================
// TIMELINES
// ============================================
export function getTimelines() {
  return getCollection(STORAGE_KEYS.TIMELINES);
}

export function getTimeline(id) {
  return getTimelines().find(t => t.id === id) || null;
}

export function saveTimeline(timeline) {
  const list = getTimelines();
  const idx = list.findIndex(t => t.id === timeline.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...timeline };
  } else {
    list.push(timeline);
  }
  saveCollection(STORAGE_KEYS.TIMELINES, list);
  return timeline;
}

export function deleteTimeline(id) {
  // Also delete associated events and persons
  const events = getEvents().filter(e => e.timelineId !== id);
  const persons = getPersons().filter(p => p.timelineId !== id);
  saveCollection(STORAGE_KEYS.EVENTS, events);
  saveCollection(STORAGE_KEYS.PERSONS, persons);

  const list = getTimelines().filter(t => t.id !== id);
  saveCollection(STORAGE_KEYS.TIMELINES, list);
}

// ============================================
// EVENTS
// ============================================
export function getEvents(timelineId = null) {
  const all = getCollection(STORAGE_KEYS.EVENTS);
  if (timelineId) return all.filter(e => e.timelineId === timelineId);
  return all;
}

export function getEvent(id) {
  return getCollection(STORAGE_KEYS.EVENTS).find(e => e.id === id) || null;
}

export function saveEvent(event) {
  const list = getCollection(STORAGE_KEYS.EVENTS);
  const idx = list.findIndex(e => e.id === event.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...event };
  } else {
    list.push(event);
  }
  saveCollection(STORAGE_KEYS.EVENTS, list);
  return event;
}

export function deleteEvent(id) {
  const list = getCollection(STORAGE_KEYS.EVENTS).filter(e => e.id !== id);
  saveCollection(STORAGE_KEYS.EVENTS, list);
}

// ============================================
// PERSONS
// ============================================
export function getPersons(timelineId = null) {
  const all = getCollection(STORAGE_KEYS.PERSONS);
  if (timelineId) return all.filter(p => p.timelineId === timelineId);
  return all;
}

export function getPerson(id) {
  return getCollection(STORAGE_KEYS.PERSONS).find(p => p.id === id) || null;
}

export function savePerson(person) {
  const list = getCollection(STORAGE_KEYS.PERSONS);
  const idx = list.findIndex(p => p.id === person.id);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...person };
  } else {
    list.push(person);
  }
  saveCollection(STORAGE_KEYS.PERSONS, list);
  return person;
}

export function deletePerson(id) {
  const list = getCollection(STORAGE_KEYS.PERSONS).filter(p => p.id !== id);
  saveCollection(STORAGE_KEYS.PERSONS, list);
}

// ============================================
// EXPORT / IMPORT
// ============================================

/**
 * Exporta uma timeline com todos os eventos e pessoas como JSON.
 * Gera um download de arquivo.
 */
export function exportTimeline(timelineId) {
  const timeline = getTimeline(timelineId);
  if (!timeline) return;

  const events = getEvents(timelineId);
  const persons = getPersons(timelineId);

  const data = {
    version: 1,
    exportDate: new Date().toISOString(),
    timeline,
    events,
    persons,
  };

  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `chronos_${timeline.name.replace(/\s+/g, '_').toLowerCase()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Importa uma timeline de um arquivo JSON.
 * Retorna a timeline importada ou null se inválido.
 */
export function importTimeline(jsonString) {
  try {
    const data = JSON.parse(jsonString);

    if (!data.timeline || !data.timeline.name || data.timeline.startYear === undefined) {
      throw new Error('Formato inválido');
    }

    // Gerar novos IDs para evitar conflito
    const { generateId } = window.__chronosUtils;
    const oldTimelineId = data.timeline.id;
    const newTimelineId = generateId();

    const timeline = { ...data.timeline, id: newTimelineId };
    saveTimeline(timeline);

    if (data.events && Array.isArray(data.events)) {
      data.events.forEach(event => {
        saveEvent({
          ...event,
          id: generateId(),
          timelineId: newTimelineId,
        });
      });
    }

    if (data.persons && Array.isArray(data.persons)) {
      data.persons.forEach(person => {
        savePerson({
          ...person,
          id: generateId(),
          timelineId: newTimelineId,
        });
      });
    }

    return timeline;
  } catch (e) {
    console.error('Import error:', e);
    return null;
  }
}
