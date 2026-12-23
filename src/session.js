export const SET_DURATION_MS = 12 * 60 * 1000

function createSession() {
  return {
    stage: [
      { id: 1, name: 'Drums', required: true },
      { id: 2, name: 'Guitar', required: true },
      { id: 3, name: 'Bass', required: true },
      { id: 4, name: 'Vocals', required: false },
    ],
    nextSlotId: 5,
    nextMusicianId: 1,
    roster: [],
    queue: [],
    history: [],
    activeSet: null,
  }
}

// Capture values at Play so later edits only affect upcoming sets.
export function captureSet(stage) {
  return { durationMs: SET_DURATION_MS, stage: stage.map(slot => ({ ...slot })) }
}

export function musicianDetails({ name = '', instruments = [] }) {
  return {
    name: name.trim(),
    instruments: [...new Set(instruments.map(item => item.trim()).filter(Boolean))],
  }
}

export function waitingMusicians({ roster, queue }) {
  const byId = new Map(roster.map(person => [person.id, person]))
  return queue.map(id => byId.get(id)).filter(person => person?.available)
}

export function sessionReducer(session, action) {
  switch (action.type) {
    case 'start':
      return createSession()
    case 'end':
      return null
    case 'toggle':
      return {
        ...session,
        stage: session.stage.map(slot => slot.id === action.id
          ? { ...slot, required: !slot.required }
          : slot),
      }
    case 'add': {
      const name = action.name.trim()
      if (!name) return session
      const id = session.nextSlotId
      const slot = { id, name, required: action.required, extra: true }
      return { ...session, stage: [...session.stage, slot], nextSlotId: id + 1 }
    }
    case 'remove':
      return {
        ...session,
        stage: session.stage.filter(slot => !slot.extra || slot.id !== action.id),
      }
    case 'registerMusician':
    case 'editMusician': {
      const details = musicianDetails(action)
      if (!details.name || !details.instruments.length) return session
      if (action.type === 'editMusician') {
        return {
          ...session,
          roster: session.roster.map(person => person.id === action.id
            ? { ...person, ...details }
            : person),
        }
      }
      const id = session.nextMusicianId
      return {
        ...session,
        nextMusicianId: id + 1,
        roster: [...session.roster, { id, ...details, available: true }],
        queue: [...session.queue, id],
      }
    }
    case 'setAvailability': {
      const { id, available } = action
      const musician = session.roster.find(person => person.id === id)
      if (!musician || musician.available === available) return session
      return {
        ...session,
        roster: session.roster.map(person => person.id === id ? { ...person, available } : person),
        queue: available ? [...session.queue, id] : session.queue.filter(item => item !== id),
      }
    }
    case 'removeMusician':
      return {
        ...session,
        roster: session.roster.filter(person => person.id !== action.id),
        queue: session.queue.filter(id => id !== action.id),
      }
    default:
      throw new Error(`Unknown session action: ${action.type}`)
  }
}
