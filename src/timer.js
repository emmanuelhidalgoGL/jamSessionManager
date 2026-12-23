import { SET_DURATION_MS } from './session'

export function createTimer() {
  return { status: 'stopped', remainingMs: SET_DURATION_MS }
}

// Supply timestamps from the same clock and carry the returned timer into each update.
export function updateTimer(timer, action, nowMs) {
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
  return { timer, expiredNow: false }
}

export function formatTimer({ remainingMs }) {
  const seconds = Math.ceil(remainingMs / 1000)
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
