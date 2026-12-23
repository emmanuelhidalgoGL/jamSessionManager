function priorityOrder(roster, history) {
  const lastPlayed = new Map()
  for (const { number, lineup } of history) {
    for (const { musician } of lineup) {
      lastPlayed.set(musician.id, Math.max(number, lastPlayed.get(musician.id) ?? 0))
    }
  }

  // Set zero means no turns yet. Stable sorting preserves registration order on ties.
  return roster.filter(person => person.available).sort((a, b) =>
    (lastPlayed.get(a.id) ?? 0) - (lastPlayed.get(b.id) ?? 0))
}

export function waitingByPriority(session) {
  const lineup = session.activeSet?.lineup ?? proposeLineup(session).lineup
  const selected = new Set(lineup.map(({ musician }) => musician.id))
  return priorityOrder(session.roster, session.history).filter(person => !selected.has(person.id))
}

// Find a path to an open slot. Only move an earlier pick if they can stay in the lineup.
function place(musician, slots, assigned, visited = new Set()) {
  const compatible = slots.filter(slot => musician.instruments.includes(slot.name))
  const open = compatible.find(slot => !assigned.has(slot.id))
  if (open) {
    assigned.set(open.id, musician)
    return true
  }
  for (const { id } of compatible) {
    if (visited.has(id)) continue
    visited.add(id)
    if (place(assigned.get(id), slots, assigned, visited)) {
      assigned.set(id, musician)
      return true
    }
  }
  return false
}

export function proposeLineup({ stage, roster, history, activeSet }) {
  const required = stage.filter(slot => slot.required)
  const assigned = new Map()
  for (const musician of priorityOrder(roster, history)) {
    if (assigned.size === stage.length) break
    // Maximize required coverage at each turn. A path through optional slots
    // can then admit another musician without emptying any filled slot.
    if (!place(musician, required, assigned) && required.length < stage.length) {
      place(musician, stage, assigned)
    }
  }

  const lineup = []
  const missing = []
  for (const slot of stage) {
    const musician = assigned.get(slot.id)
    if (musician) lineup.push({ musician, instrument: slot.name, slotId: slot.id })
    else if (slot.required) missing.push(slot.name)
  }
  return {
    number: history.length + 1,
    lineup,
    missing,
    canPlay: !activeSet && lineup.length > 0 && missing.length === 0,
  }
}
