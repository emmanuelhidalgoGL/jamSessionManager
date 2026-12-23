import { useRef, useState } from 'react'
import { Check, Pencil, Trash2, UserPlus, Users } from 'lucide-react'
import { musicianDetails, waitingMusicians } from './session'
import styles from './RosterEditor.module.css'

function MusicianForm({ stage, musician, dispatch, onClose }) {
  const original = musician?.instruments ?? []
  const [name, setName] = useState(musician?.name ?? '')
  const [selected, setSelected] = useState(original)
  const [custom, setCustom] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const nameInput = useRef(null)
  const customInput = useRef(null)
  // Keep existing and in-progress choices even if their stage slot is removed.
  const choices = new Set([...stage.map(slot => slot.name), ...original, ...selected])
  const details = musicianDetails({ name, instruments: [...selected, ...custom.split(',')] })
  const missingName = submitted && !details.name
  const missingInstruments = submitted && !details.instruments.length

  function save(event) {
    event.preventDefault()
    if (!details.name || !details.instruments.length) {
      setSubmitted(true)
      const field = !details.name ? nameInput : customInput
      field.current.focus()
      return
    }
    if (musician) {
      dispatch({ type: 'editMusician', id: musician.id, ...details })
      onClose()
    } else {
      dispatch({ type: 'registerMusician', ...details })
      setSubmitted(false)
      setName('')
      setSelected([])
      setCustom('')
      nameInput.current.focus()
    }
  }

  return (
    <form className={styles.form} onSubmit={save} aria-labelledby="musician-form-title" noValidate>
      <h2 id="musician-form-title">{musician ? `Edit musician #${musician.id}` : 'Register musician'}</h2>
      <label htmlFor="musician-name">Display name</label>
      <input
        ref={nameInput}
        id="musician-name"
        type="text"
        autoComplete="off"
        autoFocus={Boolean(musician)}
        placeholder="e.g. Sam"
        value={name}
        onChange={event => setName(event.target.value)}
        required
        aria-invalid={missingName}
        aria-describedby={missingName ? 'name-error' : undefined}
      />
      {missingName && <p id="name-error" role="alert">Enter a display name.</p>}
      <fieldset aria-describedby={missingInstruments ? 'instruments-error' : undefined}>
        <legend>Instruments</legend>
        <div className={styles.choices}>
          {[...choices].map(item => (
            <label key={item}>
              <input
                type="checkbox"
                checked={selected.includes(item)}
                onChange={event => setSelected(event.target.checked
                  ? [...selected, item]
                  : selected.filter(value => value !== item))}
              />
              {item}
            </label>
          ))}
        </div>
        <label htmlFor="other-instruments">Other instruments</label>
        <input
          ref={customInput}
          id="other-instruments"
          type="text"
          autoComplete="off"
          placeholder="e.g. Piano, Flute"
          value={custom}
          onChange={event => setCustom(event.target.value)}
          aria-invalid={missingInstruments}
          aria-describedby={missingInstruments ? 'instruments-error' : 'custom-hint'}
        />
        <p id="custom-hint">Separate names with commas.</p>
        {missingInstruments && <p id="instruments-error" role="alert">Select or enter at least one instrument.</p>}
      </fieldset>
      {musician ? (
        <>
          <button className="primary"><Check size={20} aria-hidden="true" /> Save changes</button>
          <button className={styles.cancel} type="button" onClick={onClose}>Cancel</button>
        </>
      ) : (
        <button className="primary"><UserPlus size={20} aria-hidden="true" /> Add musician</button>
      )}
    </form>
  )
}

function MusicianRow({ person, position, dispatch, onEdit }) {
  const { id, name, instruments, available } = person
  const label = `${name} #${id}`

  function remove() {
    if (window.confirm(`Remove ${label} from the roster? This cannot be undone.`)) {
      dispatch({ type: 'removeMusician', id })
    }
  }

  return (
    <li className={styles.row}>
      {position && <span className="position">{String(position).padStart(2, '0')}</span>}
      <div className={styles.person}>
        <strong>{name}</strong> <span>#{id}</span>
        <div>{instruments.join(' · ')}</div>
      </div>
      <label className="toggle">
        {available ? 'Available' : 'Unavailable'}
        <input
          type="checkbox"
          role="switch"
          aria-label={`Available for sets, ${label}`}
          checked={available}
          onChange={event => dispatch({ type: 'setAvailability', id, available: event.target.checked })}
        />
      </label>
      <button className={styles.edit} aria-label={`Edit ${label}`} onClick={() => onEdit(id)}>
        <Pencil size={18} aria-hidden="true" />
      </button>
      <button className="remove" aria-label={`Remove ${label}`} onClick={remove}>
        <Trash2 size={18} aria-hidden="true" />
      </button>
    </li>
  )
}

export default function RosterEditor({ session, dispatch }) {
  const [editingId, setEditingId] = useState(null)
  const editing = session.roster.find(person => person.id === editingId)
  const waiting = waitingMusicians(session)
  const unavailable = session.roster.filter(person => !person.available)

  return (
    <section className={styles.roster} aria-label="Musicians">
      <h2 className={styles.heading}>Musicians<em>.</em></h2>
      <p>New and returning musicians join the back of the queue.</p>
      <div className="columns">
        <MusicianForm
          key={editing?.id ?? 'new'}
          stage={session.stage}
          musician={editing}
          dispatch={dispatch}
          onClose={() => setEditingId(null)}
        />
        <div>
          <h2 id="queue-title" aria-live="polite">Waiting queue <span>{waiting.length}</span></h2>
          {waiting.length ? (
            <ol className={styles.list} aria-labelledby="queue-title">
              {waiting.map((person, index) => (
                <MusicianRow key={person.id} person={person} position={index + 1} dispatch={dispatch} onEdit={setEditingId} />
              ))}
            </ol>
          ) : (
            <div className={styles.empty}><Users size={24} aria-hidden="true" /> No musicians waiting</div>
          )}
          {unavailable.length > 0 && (
            <>
              <h2 id="unavailable-title">Unavailable <span>{unavailable.length}</span></h2>
              <ul className={styles.list} aria-labelledby="unavailable-title">
                {unavailable.map(person => (
                  <MusicianRow key={person.id} person={person} dispatch={dispatch} onEdit={setEditingId} />
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
