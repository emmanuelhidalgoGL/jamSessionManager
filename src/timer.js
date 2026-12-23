export const SET_DURATION_MS = 12 * 60 * 1000

// Play or Resume can happen long after Save. Reserve room for the largest JS Date timestamp.
const MAX_DURATION_MS = Number.MAX_SAFE_INTEGER - 8_640_000_000_000_000

export function validDuration(durationMs, nowMs) {
  return durationMs > 0 && durationMs <= MAX_DURATION_MS && durationMs % 1000 === 0 &&
    Number.isSafeInteger(durationMs) && Number.isSafeInteger(nowMs + durationMs)
}

export function parseDuration({ minutes, seconds }, nowMs) {
  if (!/^\d+$/.test(minutes)) {
    return { field: 'minutes', error: 'Enter whole minutes using digits only, starting at 0.' }
  }
  if (!/^\d+$/.test(seconds) || Number(seconds) > 59) {
    return { field: 'seconds', error: 'Enter whole seconds from 0 to 59 using digits only.' }
  }
  const durationMs = (Number(minutes) * 60 + Number(seconds)) * 1000
  if (!durationMs) return { field: 'seconds', error: 'Enter at least 1 second in total.' }
  if (!validDuration(durationMs, nowMs)) {
    return { field: 'minutes', error: 'This duration is too long. Enter fewer minutes.' }
  }
  return { durationMs }
}

export function createTimer(remainingMs = SET_DURATION_MS) {
  return { status: 'stopped', remainingMs }
}

// Supply timestamps from the same clock and carry the returned timer into each update.
export function updateTimer(timer, action, nowMs, durationMs) {
  if (timer.status === 'running') {
    // Even a control arriving before the next tick must resolve expiry first.
    const remainingMs = Math.max(0, Math.min(timer.remainingMs, timer.deadlineMs - nowMs))
    if (remainingMs === 0) {
      return { timer: { status: 'expired', remainingMs: 0 }, expiredNow: true }
    }
    timer = action === 'pause'
      ? { status: 'paused', remainingMs }
      : { ...timer, remainingMs }
  } else if (
    (timer.status === 'stopped' && action === 'start') ||
    (timer.status === 'paused' && action === 'resume')
  ) {
    timer = { status: 'running', remainingMs: timer.remainingMs, deadlineMs: nowMs + timer.remainingMs }
  }
  if (action === 'adjust' && validDuration(durationMs, nowMs)) {
    if (timer.status === 'running') {
      timer = { status: 'running', remainingMs: durationMs, deadlineMs: nowMs + durationMs }
    } else if (timer.status === 'paused') {
      timer = { status: 'paused', remainingMs: durationMs }
    }
  }
  return { timer, expiredNow: false }
}

export function formatTimer({ remainingMs }) {
  const seconds = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
