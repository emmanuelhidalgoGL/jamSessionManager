import { useEffect } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const button = name => screen.getByRole('button', { name })
const start = () => button(/start jam session/i)
const end = () => button(/end session/i)
const slots = () => within(screen.getByRole('region', { name: /instrument slots/i })).getAllByRole('switch')
const instrument = () => screen.getByRole('textbox', { name: /instrument name/i })

function addMusician() {
  fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Sam' } })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Guitar' }))
  fireEvent.click(button(/add musician/i))
  expect(screen.getByText('Sam')).toBeTruthy()
}

it('starts empty, shows fixed defaults, toggles one slot both ways and resets on remount', async () => {
  const user = userEvent.setup()
  const view = render(<App />)
  expect(screen.queryByRole('switch')).toBeNull()
  await user.click(start())
  expect(screen.getByText('12:00')).toBeTruthy()
  const flags = () => slots().map(control => control.checked)
  expect(flags()).toEqual([true, true, true, false])
  const guitar = screen.getByRole('switch', { name: /guitar/i })
  await user.click(guitar)
  expect(flags()).toEqual([true, false, true, false])
  await user.click(guitar)
  expect(flags()).toEqual([true, true, true, false])
  await user.click(guitar)
  addMusician()
  view.unmount()
  render(<App />)
  await user.click(start())
  expect(screen.queryByText('Sam')).toBeNull()
  expect(flags()).toEqual([true, true, true, false])
})

it('adds distinguishable extra slots and preserves the remaining one on removal', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(start())
  const field = instrument()
  await user.type(field, '   {Enter}')
  expect(slots()).toHaveLength(4)
  await user.clear(field)
  await user.type(field, '  Saxophone  {Enter}')
  await user.type(field, 'Saxophone')
  await user.click(button(/add slot/i))
  const extras = screen.getAllByRole('switch', { name: /saxophone/i })
  expect(extras.map(item => item.checked)).toEqual([false, false])
  await user.click(extras[1])
  const remove = screen.getAllByRole('button', { name: /remove saxophone/i })
  expect(remove[0].getAttribute('aria-label')).not.toBe(remove[1].getAttribute('aria-label'))
  await user.click(remove[0])
  expect(screen.getByRole('switch', { name: /saxophone/i }).checked).toBe(true)
  expect(slots()).toHaveLength(5)
})

it('can add a required slot and restores the optional default for the next addition', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(start())
  const required = screen.getByRole('checkbox', { name: /required for every set/i })
  await user.click(required)
  await user.type(instrument(), 'Trumpet{Enter}')
  expect(screen.getByRole('switch', { name: /trumpet/i }).checked).toBe(true)
  expect(required.checked).toBe(false)
})

it('keeps edits on cancellation and tears down session effects on confirmed end', () => {
  vi.useFakeTimers()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const tick = vi.fn()
  function Clock() {
    useEffect(() => {
      const timer = setInterval(tick, 1000)
      return () => clearInterval(timer)
    }, [])
    return null
  }
  const view = render(<App><Clock /></App>)
  fireEvent.click(start())
  fireEvent.click(slots()[0])
  addMusician()
  vi.advanceTimersByTime(1000)
  expect(tick).toHaveBeenCalledTimes(1)
  fireEvent.click(end())
  expect(confirm).toHaveBeenCalledOnce()
  expect(screen.getByText('Sam')).toBeTruthy()
  expect(slots()[0].checked).toBe(false)
  vi.advanceTimersByTime(1000)
  expect(tick).toHaveBeenCalledTimes(2)
  fireEvent.click(end())
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('switch')).toBeNull()
  vi.advanceTimersByTime(1000)
  view.rerender(<App />)
  fireEvent.click(start())
  expect(slots()[0].checked).toBe(true)
  expect(screen.queryByText('Sam')).toBeNull()
  vi.advanceTimersByTime(1000)
  expect(tick).toHaveBeenCalledTimes(2)
})
