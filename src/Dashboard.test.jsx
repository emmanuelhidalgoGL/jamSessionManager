import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Dashboard from './Dashboard'
import { SET_DURATION_MS } from './session'

afterEach(cleanup)

const drums = { id: 1, name: 'Zoe', instruments: ['Drums', 'Guitar'], available: true }
const waiting = [
  { id: 2, name: 'Sam', instruments: ['Keys', 'Vocals'], available: true },
  { id: 3, name: 'Alex', instruments: ['Guitar'], available: true },
]
const unavailable = [{ id: 4, name: 'Sam', instruments: ['Bass'], available: false }]
const props = {
  setNumber: 3,
  status: 'Ready',
  lineup: [{ musician: drums, instrument: 'Drums' }],
  waiting,
  unavailable,
  history: [{ number: 2, lineup: [{ musician: waiting[0], instrument: 'Vocals' }] }],
}

const region = name => within(screen.getByRole('region', { name }))
const button = name => screen.getByRole('button', { name })

function expectDrummer(section) {
  const row = within(region(section).getByRole('listitem'))
  expect(row.getByText('Zoe')).toBeTruthy()
  expect(row.getByText('Drums')).toBeTruthy()
  expect(row.queryByText(/Guitar/)).toBeNull()
}

it('shows the prepared instrument assignment and clock, then forwards Play, Pause and Resume', async () => {
  const user = userEvent.setup()
  const onPlay = vi.fn()
  const onPause = vi.fn()
  const onResume = vi.fn()
  const view = render(<Dashboard {...props} onPlay={onPlay} />)
  expect(screen.getByRole('heading', { name: /Set 3/ })).toBeTruthy()
  expect(screen.getByRole('timer').textContent).toBe(`${SET_DURATION_MS / 60000}:00`)
  expect(screen.getByText('Ready')).toBeTruthy()
  expectDrummer('Prepared lineup')
  await user.click(button('Play'))
  expect(onPlay).toHaveBeenCalledOnce()

  for (const [status, action, callback] of [['Playing', 'Pause', onPause], ['Paused', 'Resume', onResume]]) {
    view.rerender(<Dashboard {...props} status={status} remainingMs={62500} onPause={onPause} onResume={onResume} />)
    expect(screen.getByText(status)).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('01:03')
    expectDrummer('On stage')
    await user.click(button(action))
    expect(callback).toHaveBeenCalledOnce()
  }
})

it('offers End set by keyboard only for an active set with a handler', async () => {
  const user = userEvent.setup()
  const onEndSetDecision = vi.fn()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const view = render(<Dashboard {...props} onEndSetDecision={onEndSetDecision} />)
  expect(screen.queryByRole('button', { name: 'End set' })).toBeNull()
  view.rerender(<Dashboard {...props} status="Playing" />)
  expect(screen.queryByRole('button', { name: 'End set' })).toBeNull()
  view.rerender(<Dashboard {...props} status="Playing" onEndSetDecision={onEndSetDecision} />)
  button('Pause').focus()
  await user.tab()
  expect(document.activeElement).toBe(button('End set'))
  await user.keyboard('{Enter}')
  expect(document.activeElement).toBe(button('End set'))
  view.rerender(<Dashboard {...props} status="Paused" onEndSetDecision={onEndSetDecision} />)
  await user.keyboard(' ')
  expect(onEndSetDecision.mock.calls).toEqual([[false], [true]])
  confirm.mockRestore()
})

it('edits the session length by keyboard with field guidance and restores focus', async () => {
  const user = userEvent.setup()
  const onEditTime = vi.fn()
  render(<Dashboard {...props} onEditTime={onEditTime} />)
  const edit = button('Edit set length')
  edit.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByText(/all later sets in this session/)).toBeTruthy()
  const minutes = screen.getByLabelText('Minutes')
  const seconds = screen.getByLabelText('Seconds')
  expect(document.activeElement).toBe(minutes)
  await user.clear(minutes)
  await user.keyboard('{Enter}')
  expect(screen.getByRole('alert').textContent).toMatch(/whole minutes/)
  expect(minutes.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
  await user.keyboard('0{Tab}')
  expect(document.activeElement).toBe(seconds)
  await user.keyboard('{Enter}')
  expect(screen.getByRole('alert').textContent).toMatch(/at least 1 second/)
  await user.clear(seconds)
  await user.keyboard('60{Enter}')
  expect(screen.getByRole('alert').textContent).toMatch(/0 to 59/)
  expect(seconds.getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByRole('timer').textContent).toBe('12:00')
  expect(onEditTime).not.toHaveBeenCalled()
  await user.clear(seconds)
  await user.keyboard('30{Enter}')
  expect(onEditTime).toHaveBeenCalledWith(30_000, expect.any(Number))
  expect(document.activeElement).toBe(edit)
  await user.keyboard('{Enter}{Escape}')
  expect(document.activeElement).toBe(edit)
  expect(onEditTime).toHaveBeenCalledOnce()
})

it('keeps a live draft across ticks and discards it on mode or set changes', async () => {
  const user = userEvent.setup()
  const onEditTime = vi.fn()
  const dashboard = (status, remainingMs, setNumber = 3) =>
    <Dashboard {...props} status={status} setNumber={setNumber} durationMs={300_000}
      remainingMs={remainingMs} onEditTime={onEditTime} />
  const view = render(dashboard('Playing', 62_500))
  await user.click(button('Edit time remaining'))
  expect(screen.getByText(/This set only.*05:00/)).toBeTruthy()
  const seconds = screen.getByLabelText('Seconds')
  expect(seconds.value).toBe('03')
  await user.clear(seconds)
  await user.type(seconds, '45')
  view.rerender(dashboard('Playing', 59_000))
  expect(screen.getByRole('timer').textContent).toBe('00:59')
  expect(screen.getByLabelText('Minutes').value).toBe('01')
  expect(seconds.value).toBe('45')
  view.rerender(dashboard('Paused', 59_000))
  expect(screen.queryByLabelText('Seconds')).toBeNull()
  await user.click(button('Edit time remaining'))
  expect(screen.getByLabelText('Seconds').value).toBe('59')
  view.rerender(dashboard('Paused', 300_000, 4))
  expect(screen.queryByLabelText('Seconds')).toBeNull()
  expect(onEditTime).not.toHaveBeenCalled()
})

it('preserves supplied queue priority and targets availability changes by ID even for namesakes', async () => {
  const user = userEvent.setup()
  const onAvailability = vi.fn()
  render(<Dashboard {...props} onAvailability={onAvailability} />)
  const rows = region('Waiting queue').getAllByRole('listitem')
  expect(within(rows[0]).getByText('Sam')).toBeTruthy()
  expect(within(rows[0]).getByText('#2')).toBeTruthy()
  expect(within(rows[0]).getByText(/Keys.*Vocals/)).toBeTruthy()
  expect(within(rows[1]).getByText('Alex')).toBeTruthy()
  expect(within(rows[1]).getByText('Guitar')).toBeTruthy()
  expect(region('Unavailable').getByText('Bass')).toBeTruthy()
  expect(region('Unavailable').getByText('#4')).toBeTruthy()
  await user.click(button(/Mark Sam unavailable/))
  await user.click(button(/Mark Sam available/))
  await user.click(button(/Mark Zoe unavailable/))
  expect(onAvailability.mock.calls).toEqual([[2, false], [4, true], [1, false]])
})

it('uses live eligibility and suppresses actions for removed IDs even with an empty roster', () => {
  const view = render(<Dashboard {...props} roster={[drums]} canPlay={false} />)
  expect(button('Play').disabled).toBe(true)
  view.rerender(<Dashboard {...props} roster={[]} status="Paused" onAvailability={vi.fn()} />)
  expectDrummer('On stage')
  expect(region('On stage').queryByRole('button')).toBeNull()
  expect(region('On stage').getByText('Removed from roster')).toBeTruthy()
})

it('keeps registration available when the session is empty', () => {
  render(<Dashboard {...props} lineup={[]} waiting={[]} unavailable={[]} history={[]} />)
  expect(button('Play').disabled).toBe(true)
  expect(button('Register').disabled).toBe(false)
  expect(region('Waiting queue').getByText('No one is waiting.')).toBeTruthy()
  expect(region('Set history').getByText('No completed sets yet.')).toBeTruthy()
})

it('blocks an incomplete proposal and offers both remedies', async () => {
  const user = userEvent.setup()
  const onPlay = vi.fn()
  const onRegister = vi.fn()
  const onEditStage = vi.fn()
  render(<Dashboard {...props} missing={['Bass', 'Guitar']}
    onPlay={onPlay} onRegister={onRegister} onEditStage={onEditStage} />)
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toMatch(/missing required instruments.*Bass, Guitar/i)
  expect(alert.textContent).toMatch(/add a compatible musician or change the stage setup/i)
  expect(button('Play').disabled).toBe(true)
  await user.click(button('Play'))
  expect(onPlay).not.toHaveBeenCalled()
  await user.click(button('Register'))
  await user.click(button('Stage setup'))
  expect(onRegister).toHaveBeenCalledOnce()
  expect(onEditStage).toHaveBeenCalledOnce()
})

it('announces time up without starting the next group and displays supplied historical assignments across edits', () => {
  const onPlay = vi.fn()
  const view = render(<Dashboard {...props} timeUp onPlay={onPlay} />)
  expect(screen.getByRole('status').textContent).toMatch(/time’s up.*next group is waiting to start/i)
  expect(onPlay).not.toHaveBeenCalled()
  const history = () => within(region('Set history').getByRole('listitem'))
  expect(region('Set history').getByRole('heading', { name: 'Set 2' })).toBeTruthy()
  expect(history().getByText('Sam')).toBeTruthy()
  expect(history().getByText('#2')).toBeTruthy()
  expect(history().getByText('Vocals')).toBeTruthy()
  view.rerender(<Dashboard {...props} waiting={[{ ...waiting[0], name: 'Lee', instruments: ['Keys'] }]} />)
  expect(region('Waiting queue').getByText('Lee')).toBeTruthy()
  expect(history().getByText('Sam')).toBeTruthy()
  expect(history().getByText('#2')).toBeTruthy()
  expect(history().getByText('Vocals')).toBeTruthy()
  expect(screen.queryByRole('status')).toBeNull()
})
