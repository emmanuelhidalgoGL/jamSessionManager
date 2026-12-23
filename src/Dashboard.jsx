import { useRef, useState } from 'react'
import {
  BellRing, Drum, Flag, Guitar, MicVocal, Music2, Pause, Pencil, Play, SlidersHorizontal,
  UserRoundMinus, UserRoundPlus,
} from 'lucide-react'
import { formatTimer, parseDuration, SET_DURATION_MS } from './timer'
import { joinOptions } from './session'
import styles from './Dashboard.module.css'

const instruments = new Map([['Drums', Drum], ['Guitar', Guitar], ['Bass', Guitar], ['Vocals', MicVocal]])

function MusicianName({ musician }) {
  return <><b>{musician.name}</b> <span className={styles.musicianId}>#{musician.id}</span></>
}

function Availability({ musician, onChange, onStage }) {
  const { id, name, available } = musician
  const Icon = available ? UserRoundMinus : UserRoundPlus
  const label = `Mark ${name} ${available ? 'unavailable' : 'available'} (ID ${id})${onStage ? ' for upcoming sets' : ''}`
  return (
    <button type="button" className={styles.availability} title={label}
      aria-label={label} onClick={() => onChange(id, !available)}>
      <Icon size={19} aria-hidden="true" />
    </button>
  )
}

function JoinForm({ person, options, onJoin, onCancel }) {
  const [choice, setChoice] = useState(null)
  const valid = options.includes(choice)

  function confirm(event) {
    event.preventDefault()
    if (valid) onJoin(person.id, choice)
  }

  return (
    <form className={styles.joinForm} aria-label={`Join current set — ${person.name} #${person.id}`}
      onSubmit={confirm} onKeyDown={event => { if (event.key === 'Escape') onCancel() }}>
      <fieldset>
        <legend>Choose an instrument for this set only</legend>
        {person.instruments.map(instrument => {
          const occupied = !options.includes(instrument)
          return (
            <label key={instrument}>
              <input type="radio" name="instrument" value={instrument}
                disabled={occupied} autoFocus={instrument === options[0]}
                checked={choice === instrument} onChange={() => setChoice(instrument)} />
              {instrument}{occupied && ' (in use)'}
            </label>
          )
        })}
      </fieldset>
      <button type="submit" className="primary" disabled={!valid}>Confirm join</button>
      <button type="button" onClick={onCancel}>Cancel</button>
    </form>
  )
}

function MusicianList({ musicians, onAvailability, lineup, onJoin }) {
  const [draft, setDraft] = useState(null)

  function cancel() {
    draft.trigger.focus()
    setDraft(null)
  }

  return (
    <ol className={styles.people}>
      {musicians.map((person, index) => {
        const options = onJoin && joinOptions(lineup, person)
        const blocked = options?.length === 0
        // Roster edits replace the person, discarding any unconfirmed choice.
        const open = draft?.person === person
        return (
          <li key={person.id} className={onJoin && styles.candidate}>
            <span className={styles.position} aria-hidden="true">
              {person.available ? String(index + 1).padStart(2, '0') : '—'}
            </span>
            <div>
              <MusicianName musician={person} />
              <small>{person.instruments.join(' · ')}</small>
              {blocked && <small id={`blocked-${person.id}`}>All instruments are already in use.</small>}
            </div>
            {onJoin && (
              <button type="button" className={styles.join} disabled={blocked} aria-expanded={open}
                aria-label={`Join current set — ${person.name} #${person.id}`}
                aria-describedby={blocked ? `blocked-${person.id}` : undefined}
                onClick={event => open ? cancel() : setDraft({ person, trigger: event.currentTarget })}>
                Join current set
              </button>
            )}
            <Availability musician={person} onChange={onAvailability} />
            {open && onJoin && (
              <JoinForm person={person} options={options} onJoin={onJoin} onCancel={cancel} />
            )}
          </li>
        )
      })}
    </ol>
  )
}

function TimeEditor({ prepared, clock, durationMs, onEditTime }) {
  const trigger = useRef(null)
  const [draft, setDraft] = useState(null)
  const [invalid, setInvalid] = useState(null)
  const label = prepared ? 'Edit set length' : 'Edit time remaining'

  function close() {
    setDraft(null)
    setInvalid(null)
    trigger.current.focus()
  }

  function toggle() {
    if (draft) return close()
    const [minutes, seconds] = clock.split(':')
    setDraft({ minutes, seconds })
  }

  function save(event) {
    event.preventDefault()
    const now = Date.now()
    const result = parseDuration(draft, now)
    if (result.error) {
      setInvalid(result)
      event.currentTarget.elements[result.field].focus()
      return
    }
    onEditTime(result.durationMs, now)
    close()
  }

  return (
    <>
      <button ref={trigger} className={styles.editTime} type="button" aria-expanded={!!draft} onClick={toggle}>
        <Pencil size={15} aria-hidden="true" /> {label}
      </button>
      {draft && (
        <form className={styles.timeEditor} aria-label={label} onSubmit={save}
          onKeyDown={event => { if (event.key === 'Escape') close() }}>
          <div>
            <h2>{prepared ? 'Set length' : 'Time remaining'}</h2>
            <p>{prepared
              ? 'Applies to this and all later sets in this session.'
              : `This set only. Later sets start at ${formatTimer({ remainingMs: durationMs })}.`}</p>
          </div>
          {['minutes', 'seconds'].map(field => (
            <label key={field}>
              {field === 'minutes' ? 'Minutes' : 'Seconds'}
              <input type="text" name={field} inputMode="numeric" autoComplete="off"
                autoFocus={field === 'minutes'} value={draft[field]}
                aria-invalid={invalid?.field === field}
                aria-describedby={invalid?.field === field ? 'time-error' : undefined}
                onChange={event => {
                  setDraft({ ...draft, [field]: event.target.value })
                  setInvalid(null)
                }} />
            </label>
          ))}
          <button className="primary" type="submit">Save</button>
          <button type="button" onClick={close}>Cancel</button>
          {invalid && <p id="time-error" className={styles.warning} role="alert">{invalid.error}</p>}
        </form>
      )}
    </>
  )
}

function Transport({
  setNumber, status, durationMs = SET_DURATION_MS, remainingMs = durationMs, canPlay, timeUp, setHeadingRef,
  endedEarly, onEndSetDecision, onPlay, onPause, onResume, onEditTime,
}) {
  const prepared = status === 'Ready'
  const playing = status === 'Playing'
  const Action = playing ? Pause : Play
  const clock = formatTimer({ remainingMs: Math.max(0, remainingMs) })

  function endSet() {
    const confirmed = window.confirm(
      `End Set ${setNumber} early? Save this lineup in history and prepare Set ${setNumber + 1}. The jam session will stay open.`,
    )
    onEndSetDecision(confirmed)
    if (confirmed) setHeadingRef?.current?.focus()
  }

  return (
    <>
      <div className={styles.console}>
        <div>
          <div className={styles.status} data-status={status}>{status}</div>
          <h1 tabIndex={-1} ref={setHeadingRef}>Set {setNumber}<em>.</em></h1>
        </div>
        <div className={styles.timer} role="timer" aria-label="Time remaining">
          <span style={{ '--digits': clock.length }}>{clock}</span>
        </div>
        {/* A press held through expiry must not land on the next set’s Play button. */}
        <button key={setNumber} type="button" disabled={prepared && !canPlay} className={styles.transport}
          onClick={prepared ? onPlay : playing ? onPause : onResume}>
          <Action size={21} fill="currentColor" aria-hidden="true" />
          {prepared ? 'Play' : playing ? 'Pause' : 'Resume'}
        </button>
        {!prepared && onEndSetDecision && (
          <button type="button" className={styles.endSet} onClick={endSet}>
            <Flag size={17} aria-hidden="true" /> End set
          </button>
        )}
        {onEditTime && (
          <TimeEditor key={`${setNumber}-${status}`} prepared={prepared}
            clock={clock} durationMs={durationMs} onEditTime={onEditTime} />
        )}
        <div className={styles.record} aria-hidden="true" />
      </div>

      {(timeUp || endedEarly) && (
        <p role="status" className={styles.notice}>
          {endedEarly ? <Flag aria-hidden="true" size={20} /> : <BellRing aria-hidden="true" size={20} />}
          <span>
            {endedEarly
              ? `Set ${setNumber - 1} ended early. `
              : <>Time’s up! Set {setNumber - 1} completed at <strong>00:00</strong>.{' '}</>}
            {canPlay
              ? 'The next group is waiting to start. Press Play when ready.'
              : 'The next group is waiting for a complete lineup.'}
          </span>
        </p>
      )}
    </>
  )
}

function Assignments({ status, lineup, missing = [], roster, onEditStage, onAvailability }) {
  const prepared = status === 'Ready'
  const incomplete = prepared && (missing.length > 0 || lineup.length === 0)
  const current = roster && new Map(roster.map(person => [person.id, person]))
  return (
    <section aria-label={prepared ? 'Prepared lineup' : 'On stage'}>
      <div className={styles.heading}>
        <h2>{prepared ? 'Prepared lineup' : 'On stage'}</h2>
        {onEditStage && (
          <button type="button" onClick={onEditStage}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Stage setup
          </button>
        )}
      </div>
      {incomplete && (
        <div role="alert" className={styles.warning}>
          <b>{missing.length ? `Missing required instruments — ${missing.join(', ')}` : 'No musicians selected'}</b>
          <p>Add a compatible musician or change the stage setup before pressing Play.</p>
        </div>
      )}
      <ul className={styles.people}>
        {lineup.map(({ musician, instrument }) => {
          const Icon = instruments.get(instrument) ?? Music2
          // Only the standalone preview omits a roster. A missing live ID was removed.
          const person = current ? current.get(musician.id) : musician
          return (
            <li key={musician.id}>
              <span className={styles.icon} data-instrument={instrument}>
                <Icon aria-hidden="true" size={22} />
              </span>
              <div>
                <MusicianName musician={musician} />
                <small>{instrument}</small>
                {!person && <small>Removed from roster</small>}
                {person && person.name !== musician.name && <small>Now registered as {person.name}</small>}
                {person && !person.available && <small>Unavailable for upcoming sets</small>}
              </div>
              {onAvailability && person && (
                <Availability musician={person} onChange={onAvailability} onStage={!prepared} />
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// The caller supplies the selection order, prepared or captured assignments, and history snapshots.
export default function Dashboard({
  waiting, unavailable, history, onRegister, onAvailability, onJoin, roster, ...props
}) {
  const canPlay = props.canPlay ?? (!roster && props.lineup.length > 0 && !props.missing?.length)
  function confirmJoin(id, instrument) {
    onJoin(id, instrument)
    props.setHeadingRef?.current?.focus()
  }

  return (
    <div className={styles.dashboard}>
      <Transport {...props} canPlay={canPlay} />
      <div className={styles.columns}>
        <Assignments {...props} roster={roster} onAvailability={onAvailability} />

        <section aria-label="Waiting queue">
          <div className={styles.heading}>
            <h2>Waiting queue <span>{waiting.length}</span></h2>
            <button type="button" onClick={onRegister}>
              <UserRoundPlus size={17} aria-hidden="true" /> Register
            </button>
          </div>
          {waiting.length
            ? <MusicianList key={props.setNumber} musicians={waiting} onAvailability={onAvailability}
                lineup={props.lineup} onJoin={onJoin && confirmJoin} />
            : <p>No one is waiting.</p>}
        </section>

        <section aria-label="Unavailable" className={styles.unavailable}>
          <h2>Unavailable <span>{unavailable.length}</span></h2>
          {onJoin && unavailable.length > 0 && (
            <p>Only available musicians who aren’t already on stage can join.</p>
          )}
          {unavailable.length
            ? <MusicianList musicians={unavailable} onAvailability={onAvailability} />
            : <p>Everyone is available.</p>}
        </section>

        <section aria-label="Set history">
          <h2>Set history <span>{history.length}</span></h2>
          {!history.length && <p>No completed sets yet.</p>}
          {history.map(set => (
            <div key={set.number} className={styles.history}>
              <h3>Set {set.number}</h3>
              <ul>
                {set.lineup.map(({ musician, instrument }) => (
                  <li key={musician.id}>
                    <div><MusicianName musician={musician} /></div>
                    <span>{instrument}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
