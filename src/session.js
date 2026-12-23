import { proposeLineup } from './rotation.js'
import { SET_DURATION_MS, validDuration } from './timer.js'

export { SET_DURATION_MS }

function createSession() {
  return {
    durationMs: SET_DURATION_MS,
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
export function captureSet(stage, durationMs = SET_DURATION_MS) {
  return { durationMs, stage: stage.map(slot => ({ ...slot })) }
}

function captureMusician(musician) {
  return { ...musician, instruments: [...musician.instruments] }
}

function play(session, proposal) {
  if (!session || session.activeSet || !proposal?.canPlay) return session
  const { number, lineup, canPlay } = proposeLineup(session)
  if (!canPlay || proposal.number !== number || proposal.lineup?.length !== lineup.length) return session
  const matches = lineup.every(({ musician, slotId, instrument }, index) => {
    const proposed = proposal.lineup[index]
    return proposed?.musician?.id === musician.id &&
      proposed.slotId === slotId && proposed.instrument === instrument
  })
  if (!matches) return session

  const activeSet = {
    ...captureSet(session.stage, session.durationMs),
    number,
    lineup: lineup.map(({ musician, ...slot }) => ({
      ...slot,
      musician: captureMusician(musician),
    })),
  }
  return { ...session, activeSet }
}

const instrumentKey = name => name.trim().toLowerCase()

export function joinOptions(lineup, musician) {
  if (!musician?.available || lineup.some(item => item.musician.id === musician.id)) return []
  const occupied = new Set(lineup.map(item => instrumentKey(item.instrument)))
  return musician.instruments.filter(name => !occupied.has(instrumentKey(name)))
}

function joinSet(session, { activeSet, id, instrument }) {
  if (!activeSet || activeSet !== session?.activeSet) return session
  const musician = session.roster.find(person => person.id === id)
  if (!joinOptions(activeSet.lineup, musician).includes(instrument)) return session

  // A guest performs just this once without creating a stage slot.
  const guest = { musician: captureMusician(musician), instrument }
  return { ...session, activeSet: { ...activeSet, lineup: [...activeSet.lineup, guest] } }
}

function completeSet(session, number) {
  if (!session?.activeSet || session.activeSet.number !== number) return session
  const played = new Set(session.activeSet.lineup.map(({ musician }) => musician.id))
  const waiting = session.queue.filter(id => !played.has(id))
  const returning = session.queue.filter(id => played.has(id))
  return {
    ...session,
    queue: [...waiting, ...returning],
    history: [session.activeSet, ...session.history],
    activeSet: null,
  }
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
    case 'setDuration':
      if (!session || session.activeSet || !validDuration(action.durationMs, action.now)) return session
      return { ...session, durationMs: action.durationMs }
    case 'play':
      return play(session, action.proposal)
    case 'joinSet':
      return joinSet(session, action)
    case 'completeSet':
      return completeSet(session, action.number)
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
