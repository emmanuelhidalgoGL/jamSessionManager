import {
  BellRing, Drum, Guitar, MicVocal, Music2, Pause, Play, SlidersHorizontal,
  UserRoundMinus, UserRoundPlus,
} from 'lucide-react'
import { SET_DURATION_MS } from './session'
import { formatTimer } from './timer'
import styles from './Dashboard.module.css'

const instruments = new Map([['Drums', Drum], ['Guitar', Guitar], ['Bass', Guitar], ['Vocals', MicVocal]])

function Availability({ musician, onChange }) {
  const { id, name, available } = musician
  const Icon = available ? UserRoundMinus : UserRoundPlus
  const label = `Mark ${name} ${available ? 'unavailable' : 'available'}`
  return (
    <button type="button" className={styles.availability} title={label}
      aria-label={`${label} (ID ${id})`} onClick={() => onChange(id, !available)}>
      <Icon size={19} aria-hidden="true" />
    </button>
  )
}

function MusicianList({ musicians, onAvailability }) {
  return (
    <ol className={styles.people}>
      {musicians.map((person, index) => (
        <li key={person.id}>
          <span className={styles.position} aria-hidden="true">
            {person.available ? String(index + 1).padStart(2, '0') : '—'}
          </span>
          <div>
            <b>{person.name}</b>
            <small>{person.instruments.join(' · ')}</small>
          </div>
          <Availability musician={person} onChange={onAvailability} />
        </li>
      ))}
    </ol>
  )
}

function Transport({
  setNumber, status, remainingMs = SET_DURATION_MS, canPlay, timeUp, completion, label = status,
  onPlay, onPause, onResume,
}) {
  const prepared = status === 'Ready'
  const playing = status === 'Playing'
  const Action = playing ? Pause : Play
  return (
    <>
      <div className={styles.console}>
        <div>
          <div className={styles.status} data-status={status}>{label}</div>
          <h1>Set {setNumber}<em>.</em></h1>
        </div>
        <div className={styles.timer} role="timer" aria-label="Time remaining">
          {formatTimer({ remainingMs: Math.max(0, remainingMs) })}
        </div>
        {/* A press held through expiry must not land on the next set’s Play button. */}
        <button key={setNumber} type="button" disabled={prepared && !canPlay} className={styles.transport}
          onClick={prepared ? onPlay : playing ? onPause : onResume}>
          <Action size={21} fill="currentColor" aria-hidden="true" />
          {prepared ? 'Play' : playing ? 'Pause' : 'Resume'}
        </button>
        <div className={styles.record} aria-hidden="true" />
      </div>

      {timeUp && (
        <p role="status" className={styles.notice}>
          <BellRing aria-hidden="true" size={20} />
          {completion ?? 'Time’s up! The next group is waiting to start.'}
        </p>
      )}
    </>
  )
}

function Assignments({ status, lineup, missing = [], showIds, onEditStage, onAvailability }) {
  const prepared = status === 'Ready'
  const incomplete = prepared && (missing.length > 0 || lineup.length === 0)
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
          return (
            <li key={musician.id}>
              <span className={styles.icon} data-instrument={instrument}>
                <Icon aria-hidden="true" size={22} />
              </span>
              <div>
                <b>{musician.name}</b> {showIds && <span className={styles.musicianId}>#{musician.id}</span>}
                <small>{instrument}</small>
              </div>
              {onAvailability && <Availability musician={musician} onChange={onAvailability} />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Playback(props) {
  return (
    <div className={`${styles.dashboard} ${styles.playback}`}>
      <Transport {...props}
        label={props.canPlay === false ? 'Incomplete' : props.status}
        completion={<span>Time’s up! Set {props.setNumber - 1} completed at <strong>00:00</strong>.</span>}
      />
      <Assignments {...props} showIds />
    </div>
  )
}

// The caller supplies the selection order, prepared or captured assignments, and history snapshots.
export default function Dashboard({
  waiting, unavailable, history, onRegister, onAvailability, ...props
}) {
  const canPlay = props.lineup.length > 0 && !props.missing?.length
  return (
    <div className={styles.dashboard}>
      <Transport {...props} canPlay={canPlay} />
      <div className={styles.columns}>
        <Assignments {...props} onAvailability={onAvailability} />

        <section aria-label="Waiting queue">
          <div className={styles.heading}>
            <h2>Waiting queue <span>{waiting.length}</span></h2>
            <button type="button" onClick={onRegister}>
              <UserRoundPlus size={17} aria-hidden="true" /> Register
            </button>
          </div>
          {waiting.length
            ? <MusicianList musicians={waiting} onAvailability={onAvailability} />
            : <p>No one is waiting.</p>}
        </section>

        <section aria-label="Unavailable" className={styles.unavailable}>
          <h2>Unavailable <span>{unavailable.length}</span></h2>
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
                  <li key={musician.id}><b>{musician.name}</b> {instrument}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
