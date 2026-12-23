import { validDuration } from './timer'

export const JAM_KEY = 'jam-manager.current'
const VERSION = 1

const positiveInteger = value => Number.isSafeInteger(value) && value > 0
const label = value => typeof value === 'string' && value.trim().length > 0

function validMusician(person, nextId) {
  return positiveInteger(person?.id) && person.id < nextId && label(person.name) &&
    typeof person.available === 'boolean' && Array.isArray(person.instruments) &&
    person.instruments.length > 0 && person.instruments.every(label) &&
    new Set(person.instruments).size === person.instruments.length
}

function validStage(stage, nextId) {
  return Array.isArray(stage) && stage.length > 0 && stage.every(slot =>
    positiveInteger(slot?.id) && slot.id < nextId && label(slot.name) &&
    typeof slot.required === 'boolean' && (slot.extra === undefined || slot.extra === true)
  ) && new Set(stage.map(slot => slot.id)).size === stage.length
}

function validSet(set, number, session) {
  if (set?.number !== number || !validDuration(set.durationMs, 0) ||
    !validStage(set.stage, session.nextSlotId) || !Array.isArray(set.lineup)) return false

  // Captured players and slots may since have been edited or removed.
  const slots = new Map(set.stage.map(slot => [slot.id, slot]))
  const played = new Set()
  const instruments = new Set()
  let guests = false
  for (const item of set.lineup) {
    const { musician, instrument, slotId } = item ?? {}
    if (!validMusician(musician, session.nextMusicianId) || !musician.available ||
      played.has(musician.id) || !musician.instruments.includes(instrument)) return false
    const key = instrument.trim().toLowerCase()
    if (slotId === undefined) {
      // Guests join after Play and can't take an instrument already in use.
      if (!played.size || instruments.has(key)) return false
      guests = true
    } else {
      if (guests || slots.get(slotId)?.name !== instrument) return false
      slots.delete(slotId)
    }
    instruments.add(key)
    played.add(musician.id)
  }
  return played.size > 0 && !Array.from(slots.values()).some(slot => slot.required)
}

function validSession(session) {
  if (!positiveInteger(session?.nextSlotId) || !positiveInteger(session.nextMusicianId) ||
    !validDuration(session.durationMs, 0) || !validStage(session.stage, session.nextSlotId)) return false

  const { roster, queue, history, activeSet } = session
  if (!Array.isArray(roster) || !Array.isArray(queue) || !Array.isArray(history)) return false
  const available = new Set()
  for (const [index, person] of roster.entries()) {
    if (!validMusician(person, session.nextMusicianId) ||
      (index && person.id <= roster[index - 1].id)) return false
    if (person.available) available.add(person.id)
  }
  return queue.length === available.size && queue.every(id => available.delete(id)) &&
    history.every((set, index) => validSet(set, history.length - index, session)) &&
    (activeSet === null || (validSet(activeSet, history.length + 1, session) &&
      activeSet.durationMs === session.durationMs))
}

function validSnapshot({ session, timer, completion }) {
  if (!validSession(session) || !positiveInteger(timer?.remainingMs)) return false
  if (!session.activeSet) {
    return timer.status === 'stopped' && timer.deadlineMs === undefined &&
      timer.remainingMs === session.durationMs &&
      (session.history.length ? ['early', 'expired'].includes(completion) : completion === undefined)
  }
  // Adjustments can exceed the default and pausing can leave a fraction of a second.
  if (completion !== undefined) return false
  return timer.status === 'paused' ? timer.deadlineMs === undefined :
    timer.status === 'running' && Number.isSafeInteger(timer.deadlineMs)
}

export function loadJam() {
  let raw
  try {
    raw = window.localStorage.getItem(JAM_KEY)
  } catch {
    return { error: 'unavailable' }
  }
  if (raw === null) return {}
  try {
    const { version, session, timer, completion } = JSON.parse(raw)
    if (version !== VERSION) return { error: 'unsupported' }
    const snapshot = { session, timer, completion }
    if (validSnapshot(snapshot)) return { snapshot }
  } catch {
    // Never remove unreadable data on startup.
  }
  return { error: 'invalid' }
}

export function saveJam({ session, timer, completion }) {
  try {
    window.localStorage.setItem(JAM_KEY, JSON.stringify({ version: VERSION, session, timer, completion }))
  } catch {
    return 'save'
  }
}

export function clearJam() {
  try {
    window.localStorage.removeItem(JAM_KEY)
  } catch {
    return 'clear'
  }
}
