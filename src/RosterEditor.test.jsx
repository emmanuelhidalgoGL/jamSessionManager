import { useReducer } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RosterEditor from './RosterEditor'
import StageEditor from './StageEditor'
import { sessionReducer } from './session'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Editor({ includeStage = false }) {
  const [session, dispatch] = useReducer(sessionReducer, null, () => sessionReducer(null, { type: 'start' }))
  return (
    <>
      {includeStage && <StageEditor stage={session.stage} dispatch={dispatch} />}
      <RosterEditor session={session} dispatch={dispatch} />
    </>
  )
}

const button = name => screen.getByRole('button', { name })
const checkbox = name => screen.getByRole('checkbox', { name })
const nameInput = () => screen.getByLabelText('Display name')
const customInput = () => screen.getByLabelText('Other instruments')
const roster = () => within(screen.getByRole('list', { name: /manage musicians/i }))
const availability = name => screen.getByRole('switch', { name })

async function register(user, name, instrument) {
  await user.type(nameInput(), name)
  await user.click(checkbox(instrument))
  await user.click(button('Add musician'))
}

it('explains both invalid fields and registers multiple instruments only after correction', async () => {
  const user = userEvent.setup()
  render(<Editor />)
  await user.type(nameInput(), '   ')
  await user.type(customInput(), ' , ')
  await user.click(button('Add musician'))
  expect(screen.getByText('Enter a display name.')).toBeTruthy()
  expect(screen.getByText(/at least one instrument/)).toBeTruthy()
  expect(screen.queryByRole('list')).toBeNull()
  await user.type(nameInput(), 'Sam ')
  await user.click(button('Add musician'))
  expect(screen.getAllByRole('alert')).toHaveLength(1)
  expect(document.activeElement).toBe(customInput())
  await user.click(checkbox('Bass'))
  await user.click(checkbox('Guitar'))
  await user.type(customInput(), 'Piano, Guitar, Flute{Enter}')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(roster().getByText('Sam')).toBeTruthy()
  expect(roster().getByText('Bass · Guitar · Piano · Flute')).toBeTruthy()
  expect(availability(/Sam/).checked).toBe(true)
  expect(checkbox('Bass').checked).toBe(false)
  expect(nameInput().value).toBe('')
  expect(customInput().value).toBe('')
})

it('edits the intended musician, validates updates and keeps duplicate names in registration order', async () => {
  const user = userEvent.setup()
  render(<Editor />)
  await register(user, 'Sam', 'Bass')
  await register(user, 'Sam', 'Bass')
  await user.click(button('Edit Sam #2'))
  await user.clear(nameInput())
  await user.click(checkbox('Bass'))
  await user.click(button('Save changes'))
  expect(screen.getAllByRole('alert')).toHaveLength(2)
  expect(roster().getAllByText('Sam')).toHaveLength(2)
  await user.click(button('Cancel'))
  await user.click(button('Edit Sam #2'))
  expect(nameInput().value).toBe('Sam')
  expect(checkbox('Bass').checked).toBe(true)
  await user.type(nameInput(), ' Lee')
  await user.click(checkbox('Bass'))
  await user.click(checkbox('Vocals'))
  await user.click(button('Save changes'))
  const [first, second] = roster().getAllByRole('listitem')
  expect(within(first).getByText('Bass')).toBeTruthy()
  expect(within(second).getByText('Vocals')).toBeTruthy()
  expect(within(second).getByRole('button', { name: 'Edit Sam Lee #2' })).toBeTruthy()
})

it('moves only the chosen ID to unavailable and back, then confirms removal', async () => {
  const user = userEvent.setup()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<Editor />)
  await register(user, 'Ana', 'Bass')
  await register(user, 'Ana', 'Guitar')
  await user.click(availability(/Ana #1/))
  expect(screen.queryByRole('heading', { name: /waiting queue/i })).toBeNull()
  expect(roster().getByText('Bass').closest('li').textContent).toContain('Unavailable')
  expect(availability(/Ana #1/).checked).toBe(false)
  expect(availability(/Ana #2/).checked).toBe(true)
  await user.click(availability(/Ana #1/))
  const rows = roster().getAllByRole('listitem')
  expect(within(rows[0]).getByText('Bass')).toBeTruthy()
  expect(within(rows[1]).getByText('Guitar')).toBeTruthy()
  expect(availability(/Ana #1/).checked).toBe(true)
  await user.click(button('Edit Ana #1'))
  await user.click(button('Remove Ana #1'))
  expect(confirm).toHaveBeenCalledOnce()
  expect(roster().getAllByRole('listitem')).toHaveLength(2)
  await user.click(button('Remove Ana #1'))
  expect(roster().getAllByRole('listitem')).toHaveLength(1)
  expect(availability(/Ana #2/).checked).toBe(true)
  expect(nameInput().value).toBe('')
})

it('offers duplicate slots once and keeps supported instruments independent of the stage', async () => {
  const user = userEvent.setup()
  render(<Editor includeStage />)
  await user.type(screen.getByLabelText('Instrument name'), 'Harp{Enter}Harp{Enter}')
  await user.click(checkbox('Harp'))
  await user.click(button('Remove Harp slot 6'))
  await user.click(button('Remove Harp slot 5'))
  expect(checkbox('Harp').checked).toBe(true)
  await user.type(nameInput(), 'Kai{Enter}')
  expect(roster().getByText('Harp')).toBeTruthy()
  await user.click(button('Edit Kai #1'))
  expect(checkbox('Harp').checked).toBe(true)
})
