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
    default:
      throw new Error(`Unknown session action: ${action.type}`)
  }
}
