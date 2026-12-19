// The side panels on the right of each page: book or rebook, into theatre, out of theatre, postpone,
// cancel, and read a booking. The panel is the module's own, not O3's patient-chart workspace. A half-filled
// panel is lost when the user leaves the page; Close closes it without asking.
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bookingRefusals, parseDuration, slotOf, type Candidate, type Refusal } from '../clinical/booking.ts';
import { canRebook } from '../clinical/status.ts';
import { addMinutes } from '../clinical/time.ts';
import { inAtRefusal, outAtRefusal, signInRefusal, stopRefusals } from '../clinical/times.ts';
import type { BookedPatient, Booking, Priority, SignIn } from '../clinical/types.ts';
import { BookingRefused, TransitionRefused, type BookingInput } from '../data/theatre.ts';
import { dayAndTime, label, longDay, personLine } from './format.ts';
import type { Lookups } from './rows.tsx';

interface Common {
  lookups: Lookups;
  now: string;
  user: string;
  onClose: () => void;
}

function Frame({ name, id, title, onClose, children }: { name: string; id: string; title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <aside className="ts-panel" data-ts-panel={name} data-id={id} aria-label={title}>
      <header>
        <span>{title}</span>
        <button type="button" aria-label={t('closeIcon', 'Close panel')} onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="ts-panel-body">{children}</div>
    </aside>
  );
}

function FieldError({ field, reason, text }: { field: string; reason: string; text: string }) {
  return (
    <div className="ts-error" data-ts-field-error={field} data-reason={reason}>
      {text}
    </div>
  );
}

function Refused({ text }: { text: string | undefined }) {
  if (text === undefined) return null;
  return (
    <p className="ts-error" data-ts-refused="">
      {text}
    </p>
  );
}

function Buttons({ saveText, canSave, onSave, onClose, danger }: { saveText: string; canSave: boolean; onSave: () => void; onClose: () => void; danger?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="ts-buttons">
      <button type="button" className={danger ? 'ts-primary ts-danger' : 'ts-primary'} data-ts-save="" disabled={!canSave} onClick={onSave}>
        {saveText}
      </button>
      <button type="button" data-ts-close="" onClick={onClose}>
        {t('close', 'Close')}
      </button>
    </div>
  );
}

function Summary({ booking, lookups }: { booking: Booking; lookups: Lookups }) {
  const { t } = useTranslation();
  return (
    <div className="ts-summary">
      <div>
        <strong>{booking.patient.name}</strong> · {personLine(t, booking.patient)}
      </div>
      <div>
        {booking.id} · {label(lookups.settings.procedures, booking.procedureId)} · {longDay(t, booking.date)}, {booking.start}–{slotOf(booking).end.slice(11, 16)}
      </div>
    </div>
  );
}

function errorText(t: ReturnType<typeof useTranslation>['t'], reason: string): string {
  const texts: Record<string, string> = {
    required: t('errRequired', 'Required.'),
    outOfRange: t('errOutOfRange', 'A whole number of minutes within the limits.'),
    past: t('errPast', 'The slot starts before now.'),
    closedDay: t('errClosedDay', 'Not an elective day for theatre lists.'),
    outsideHours: t('errOutsideHours', "Outside the theatre's hours."),
    beforeDay: t('errBeforeDay', "Before the start of the booking's day."),
    beforeIn: t('errBeforeIn', 'Before the time into theatre.'),
    future: t('errFuture', 'After now.'),
  };
  return texts[reason] ?? reason;
}

// ---- Book and rebook ----

export interface BookArgs {
  patient: BookedPatient;
  bookings: Booking[];
  /** For a rebooking: the postponed booking whose details start the form. */
  from?: Booking;
  save: (input: BookingInput) => Promise<void>;
}

export function BookPanel({ patient, bookings, from, save, lookups, now, onClose }: BookArgs & Common) {
  const { t } = useTranslation();
  const { settings } = lookups;
  const [procedureId, setProcedure] = useState(from?.procedureId ?? '');
  const [priority, setPriority] = useState<Priority>(from?.priority ?? 'elective');
  const [date, setDate] = useState('');
  const [theatreId, setTheatre] = useState('');
  const [start, setStart] = useState('');
  const [duration, setDuration] = useState(String(from?.durationMinutes ?? settings.defaultDurationMinutes));
  const [surgeonId, setSurgeon] = useState(from?.surgeonId ?? '');
  const [anaesthesiaId, setAnaesthesia] = useState(from?.anaesthesiaId ?? '');
  const [note, setNote] = useState(from?.note ?? '');
  const [refused, setRefused] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const candidate: Candidate = {
    patientKey: patient.key,
    procedureId: procedureId || null,
    priority,
    date: date || null,
    theatreId: theatreId || null,
    start: start || null,
    duration,
    surgeonId: surgeonId || null,
    anaesthesiaId: anaesthesiaId || null,
  };
  const refusals = useMemo(
    () =>
      bookingRefusals(candidate, {
        bookings,
        theatres: settings.theatres,
        electiveDays: settings.electiveDays,
        minDurationMinutes: settings.minDurationMinutes,
        maxDurationMinutes: settings.maxDurationMinutes,
        now,
      }),
    [procedureId, priority, date, theatreId, start, duration, surgeonId, anaesthesiaId, bookings, settings, now, patient.key],
  );
  const minutes = parseDuration(duration, settings.minDurationMinutes, settings.maxDurationMinutes);
  const end = date && start && minutes !== null ? addMinutes(`${date}T${start}`, minutes) : null;
  const theatreName = (id: string | null) => settings.theatres.find((x) => x.id === id)?.name ?? id ?? '';
  const procedureOf = (id: string) => {
    const b = bookings.find((x) => x.id === id);
    return b ? label(settings.procedures, b.procedureId) : '';
  };
  const overlapText = (r: Refusal) => {
    const other = bookings.find((x) => x.id === r.with);
    const when = other ? `${other.start}–${slotOf(other).end.slice(11, 16)}` : '';
    return r.reason === 'theatreOverlap'
      ? t('conflictTheatre', '{{theatre}} is already booked {{time}} by {{id}} ({{procedure}}).', { theatre: theatreName(theatreId), time: when, id: r.with, procedure: procedureOf(r.with ?? '') })
      : t('conflictPatient', 'This patient is already booked {{time}} by {{id}} ({{procedure}}).', { time: when, id: r.with, procedure: procedureOf(r.with ?? '') });
  };

  const onSave = () => {
    setSaving(true);
    setRefused(undefined);
    save({ patient, procedureId, priority, date, theatreId, start, duration, surgeonId, anaesthesiaId, note: note.trim() }).catch((error: unknown) => {
      setSaving(false);
      setRefused(error instanceof BookingRefused || error instanceof TransitionRefused ? error.message : t('saveFailedBooking', 'The booking could not be saved.'));
    });
  };
  const show = (field: string) => refusals.filter((r) => r.field === field && r.reason !== 'theatreOverlap' && r.reason !== 'patientOverlap');
  const errors = (field: string) => show(field).map((r) => <FieldError key={r.reason} field={field} reason={r.reason} text={errorText(t, r.reason)} />);
  const invalid = (field: string) => (show(field).length > 0 ? 'true' : undefined);
  const options = (list: { id: string; label: string }[]) =>
    list.map((o) => (
      <option key={o.id} value={o.id}>
        {o.label}
      </option>
    ));

  return (
    <Frame name={from ? 'rebook' : 'book'} id={from?.id ?? ''} title={from ? t('rebookTitle', 'Rebook {{id}}', { id: from.id }) : t('bookTitle', 'Book theatre')} onClose={onClose}>
      <div className="ts-summary">
        <strong>{patient.name}</strong> · {personLine(t, patient)}
      </div>
      <div>
        <label htmlFor="ts-procedure">{t('fieldProcedure', 'Procedure')}</label>
        <select id="ts-procedure" data-ts-field="procedure" value={procedureId} aria-invalid={invalid('procedure')} onChange={(e) => setProcedure(e.target.value)}>
          <option value="">{t('choose', 'Choose')}</option>
          {options(settings.procedures)}
        </select>
        {errors('procedure')}
      </div>
      <fieldset data-ts-field="priority">
        <legend>{t('fieldPriority', 'Priority')}</legend>
        <div className="ts-radios">
          {(['elective', 'emergency'] as const).map((p) => (
            <label key={p} htmlFor={`ts-priority-${p}`}>
              <input id={`ts-priority-${p}`} type="radio" name="ts-priority" value={p} checked={priority === p} onChange={() => setPriority(p)} />
              {p === 'elective' ? t('elective', 'Elective') : t('emergency', 'Emergency')}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="ts-date">{t('fieldDay', 'Day')}</label>
        <input id="ts-date" type="date" data-ts-field="date" value={date} aria-invalid={invalid('date')} onChange={(e) => setDate(e.target.value)} />
        {errors('date')}
      </div>
      <div>
        <label htmlFor="ts-theatre">{t('fieldTheatre', 'Theatre')}</label>
        <select id="ts-theatre" data-ts-field="theatre" value={theatreId} aria-invalid={invalid('theatre')} onChange={(e) => setTheatre(e.target.value)}>
          <option value="">{t('choose', 'Choose')}</option>
          {settings.theatres.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        {errors('theatre')}
      </div>
      <div>
        <label htmlFor="ts-start">{t('fieldStart', 'Start')}</label>
        <input id="ts-start" type="time" data-ts-field="start" value={start} aria-invalid={invalid('start')} onChange={(e) => setStart(e.target.value)} />
        {errors('start')}
        {refusals
          .filter((r) => r.reason === 'theatreOverlap' || r.reason === 'patientOverlap')
          .map((r) => (
            <div key={`${r.reason}${r.with}`} className="ts-error" data-ts-conflict="" data-reason={r.reason} data-with={r.with}>
              {overlapText(r)}
            </div>
          ))}
      </div>
      <div>
        <label htmlFor="ts-duration">{t('fieldDuration', 'Expected minutes')}</label>
        <input id="ts-duration" type="text" inputMode="numeric" data-ts-field="duration" value={duration} aria-invalid={invalid('duration')} onChange={(e) => setDuration(e.target.value)} />
        {errors('duration')}
        {end && (
          <div className="ts-quiet" data-ts-ends-at="" data-end={end}>
            {end.slice(0, 10) === date
              ? t('endsAt', 'Ends at {{time}}.', { time: end.slice(11, 16) })
              : t('endsAtNext', 'Ends at {{time}} the next day.', { time: end.slice(11, 16) })}
          </div>
        )}
      </div>
      <div>
        <label htmlFor="ts-surgeon">{t('fieldSurgeon', 'Surgeon')}</label>
        <select id="ts-surgeon" data-ts-field="surgeon" value={surgeonId} aria-invalid={invalid('surgeon')} onChange={(e) => setSurgeon(e.target.value)}>
          <option value="">{t('choose', 'Choose')}</option>
          {options(lookups.surgeons)}
        </select>
        {errors('surgeon')}
      </div>
      <div>
        <label htmlFor="ts-anaesthesia">{t('fieldAnaesthesia', 'Anaesthesia')}</label>
        <select id="ts-anaesthesia" data-ts-field="anaesthesia" value={anaesthesiaId} aria-invalid={invalid('anaesthesia')} onChange={(e) => setAnaesthesia(e.target.value)}>
          <option value="">{t('choose', 'Choose')}</option>
          {options(settings.anaesthesiaTypes)}
        </select>
        {errors('anaesthesia')}
      </div>
      <div>
        <label htmlFor="ts-note">{t('fieldNote', 'Note (optional)')}</label>
        <textarea id="ts-note" data-ts-field="note" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Refused text={refused} />
      <Buttons saveText={t('book', 'Book')} canSave={refusals.length === 0 && !saving} onSave={onSave} onClose={onClose} />
    </Frame>
  );
}

// ---- Into theatre ----

export function IntoPanel({ booking, lookups, now, onClose, save }: Common & { booking: Booking; save: (args: { inAt: string; signIn: SignIn }) => Promise<void> }) {
  const { t } = useTranslation();
  const [inAt, setInAt] = useState(now);
  const [signIn, setSignIn] = useState<SignIn>({ identity: false, siteMarked: false, anaesthesiaCheck: false });
  const [refused, setRefused] = useState<string | undefined>();
  const timeRefusal = inAt ? inAtRefusal(inAt, { date: booking.date, now }) : null;
  const missing = signInRefusal(signIn) !== null;
  const canSave = inAt !== '' && timeRefusal === null && !missing;
  const boxes: [keyof SignIn, string][] = [
    ['identity', t('checkIdentity', 'Patient has confirmed identity, site, procedure and consent')],
    ['siteMarked', t('checkSite', 'Site marked, or not applicable')],
    ['anaesthesiaCheck', t('checkAnaesthesia', 'Anaesthesia safety check done')],
  ];
  return (
    <Frame name="intoTheatre" id={booking.id} title={t('intoTitle', 'Into theatre')} onClose={onClose}>
      <Summary booking={booking} lookups={lookups} />
      <div>
        <label htmlFor="ts-in-at">{t('fieldInAt', 'Into theatre at')}</label>
        <input id="ts-in-at" type="datetime-local" data-ts-field="inAt" value={inAt} aria-invalid={timeRefusal ? 'true' : undefined} onChange={(e) => setInAt(e.target.value)} />
        {timeRefusal && <FieldError field="inAt" reason={timeRefusal} text={errorText(t, timeRefusal)} />}
        {inAt === '' && <FieldError field="inAt" reason="required" text={errorText(t, 'required')} />}
      </div>
      <fieldset className="ts-checks">
        <legend>{t('signInLegend', 'Sign in')}</legend>
        {boxes.map(([key, text]) => (
          <label key={key}>
            <input type="checkbox" data-ts-field={key} checked={signIn[key]} onChange={(e) => setSignIn({ ...signIn, [key]: e.target.checked })} />
            {text}
          </label>
        ))}
        {missing && (
          <div className="ts-quiet" data-ts-field-error="signIn" data-reason="required">
            {t('tickAll', 'Tick all three to continue.')}
          </div>
        )}
      </fieldset>
      <Refused text={refused} />
      <Buttons
        saveText={t('save', 'Save')}
        canSave={canSave}
        onSave={() => {
          setRefused(undefined);
          save({ inAt, signIn }).catch((e: unknown) => setRefused(e instanceof Error ? e.message : t('saveFailed', 'Not saved.')));
        }}
        onClose={onClose}
      />
    </Frame>
  );
}

// ---- Out of theatre ----

export function OutPanel({ booking, lookups, now, onClose, save }: Common & { booking: Booking; save: (args: { outAt: string; note: string }) => Promise<void> }) {
  const { t } = useTranslation();
  const [outAt, setOutAt] = useState(now);
  const [note, setNote] = useState('');
  const [refused, setRefused] = useState<string | undefined>();
  const refusal = outAt ? outAtRefusal(outAt, { inAt: booking.inAt ?? outAt, now }) : null;
  return (
    <Frame name="outOfTheatre" id={booking.id} title={t('outTitle', 'Out of theatre')} onClose={onClose}>
      <Summary booking={booking} lookups={lookups} />
      <div>
        <label htmlFor="ts-out-at">{t('fieldOutAt', 'Out of theatre at')}</label>
        <input id="ts-out-at" type="datetime-local" data-ts-field="outAt" value={outAt} aria-invalid={refusal ? 'true' : undefined} onChange={(e) => setOutAt(e.target.value)} />
        {refusal && <FieldError field="outAt" reason={refusal} text={errorText(t, refusal)} />}
        {outAt === '' && <FieldError field="outAt" reason="required" text={errorText(t, 'required')} />}
      </div>
      <div>
        <label htmlFor="ts-out-note">{t('fieldNote', 'Note (optional)')}</label>
        <textarea id="ts-out-note" data-ts-field="note" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Refused text={refused} />
      <Buttons
        saveText={t('save', 'Save')}
        canSave={outAt !== '' && refusal === null}
        onSave={() => {
          setRefused(undefined);
          save({ outAt, note: note.trim() }).catch((e: unknown) => setRefused(e instanceof Error ? e.message : t('saveFailed', 'Not saved.')));
        }}
        onClose={onClose}
      />
    </Frame>
  );
}

// ---- Postpone and cancel ----

export function StopPanel({
  kind,
  booking,
  lookups,
  onClose,
  save,
}: Common & { kind: 'postpone' | 'cancel'; booking: Booking; save: (args: { reasonId: string; note: string }) => Promise<void> }) {
  const { t } = useTranslation();
  const [reasonId, setReason] = useState('');
  const [note, setNote] = useState('');
  const [refused, setRefused] = useState<string | undefined>();
  const refusals = stopRefusals({ reasonId: reasonId || null, note }, lookups.settings.otherReason);
  const title = kind === 'postpone' ? t('postponeTitle', 'Postpone') : t('cancelTitle', 'Cancel booking');
  return (
    <Frame name={kind} id={booking.id} title={title} onClose={onClose}>
      <Summary booking={booking} lookups={lookups} />
      <fieldset data-ts-field="reason">
        <legend>{t('fieldReason', 'Reason')}</legend>
        <div className="ts-radios">
          {lookups.settings.stopReasons.map((r) => (
            <label key={r.id} htmlFor={`ts-reason-${r.id}`}>
              <input id={`ts-reason-${r.id}`} type="radio" name="ts-reason" value={r.id} checked={reasonId === r.id} onChange={() => setReason(r.id)} />
              {r.label}
            </label>
          ))}
        </div>
        {refusals.some((r) => r.field === 'reason') && <FieldError field="reason" reason="required" text={t('reasonRequired', 'Choose a reason.')} />}
      </fieldset>
      <div>
        <label htmlFor="ts-stop-note">{reasonId === lookups.settings.otherReason ? t('fieldNoteRequired', 'Note (required for Other)') : t('fieldNote', 'Note (optional)')}</label>
        <textarea id="ts-stop-note" data-ts-field="note" value={note} aria-invalid={refusals.some((r) => r.field === 'note') ? 'true' : undefined} onChange={(e) => setNote(e.target.value)} />
        {refusals.some((r) => r.field === 'note') && <FieldError field="note" reason="required" text={t('noteRequired', 'Say what the other reason is.')} />}
      </div>
      <Refused text={refused} />
      <Buttons
        saveText={kind === 'cancel' ? t('cancelBooking', 'Cancel booking') : t('save', 'Save')}
        canSave={refusals.length === 0}
        danger={kind === 'cancel'}
        onSave={() => {
          setRefused(undefined);
          save({ reasonId, note: note.trim() }).catch((e: unknown) => setRefused(e instanceof Error ? e.message : t('saveFailed', 'Not saved.')));
        }}
        onClose={onClose}
      />
    </Frame>
  );
}

// ---- View ----

export function ViewPanel({ booking, lookups, onClose, onRebook }: Common & { booking: Booking; onRebook: (booking: Booking) => void }) {
  const { t } = useTranslation();
  const { settings } = lookups;
  const slot = slotOf(booking);
  const theatre = settings.theatres.find((x) => x.id === booking.theatreId)?.name ?? booking.theatreId;
  const row = (name: string, title: string, value: React.ReactNode) => (
    <div key={name}>
      <dt>{title}</dt>
      <dd data-ts-view-field={name}>{value}</dd>
    </div>
  );
  const statusName = { booked: t('status_booked', 'Booked'), inTheatre: t('status_inTheatre', 'In theatre'), done: t('status_done', 'Done'), postponed: t('status_postponed', 'Postponed'), cancelled: t('status_cancelled', 'Cancelled') }[booking.status];
  const yes = (v: boolean) => (v ? '✓' : '✗');
  return (
    <Frame name="view" id={booking.id} title={t('viewTitle', 'Booking {{id}}', { id: booking.id })} onClose={onClose}>
      <dl className="ts-view">
        {row('patient', t('viewPatient', 'Patient'), `${booking.patient.name}, ${personLine(t, booking.patient)}`)}
        {row('procedure', t('viewProcedure', 'Procedure'), `${label(settings.procedures, booking.procedureId)}, ${booking.priority === 'emergency' ? t('emergency', 'Emergency') : t('elective', 'Elective')}`)}
        {row('slot', t('viewSlot', 'Slot'), `${theatre}, ${longDay(t, booking.date)}, ${booking.start}–${slot.end.slice(11, 16)} (${t('expectedMinutes', '{{minutes}} min', { minutes: booking.durationMinutes })})`)}
        {row('team', t('viewTeam', 'Surgeon and anaesthesia'), `${label(lookups.surgeons, booking.surgeonId)}, ${label(settings.anaesthesiaTypes, booking.anaesthesiaId)}`)}
        {(booking.note || booking.stopNote) && row('note', t('viewNote', 'Note'), [booking.note, booking.stopNote].filter(Boolean).join(' — '))}
        {row('booked', t('viewBooked', 'Booked'), t('viewWhenBy', '{{when}} by {{by}}', { when: dayAndTime(t, booking.bookedAt), by: booking.bookedBy }))}
        {booking.signIn &&
          row(
            'signIn',
            t('viewSignIn', 'Sign in'),
            `${yes(booking.signIn.identity)} ${t('checkIdentity', 'Patient has confirmed identity, site, procedure and consent')}; ${yes(booking.signIn.siteMarked)} ${t('checkSite', 'Site marked, or not applicable')}; ${yes(booking.signIn.anaesthesiaCheck)} ${t('checkAnaesthesia', 'Anaesthesia safety check done')}`,
          )}
        {booking.inAt && row('in', t('viewIn', 'Into theatre'), t('viewWhenBy', '{{when}} by {{by}}', { when: dayAndTime(t, booking.inAt), by: booking.inBy ?? '' }))}
        {booking.outAt && row('out', t('viewOut', 'Out of theatre'), `${t('viewWhenBy', '{{when}} by {{by}}', { when: dayAndTime(t, booking.outAt), by: booking.outBy ?? '' })}${booking.outNote ? ` — ${booking.outNote}` : ''}`)}
        {row(
          'status',
          t('viewStatus', 'Status'),
          booking.stoppedAt ? `${statusName}, ${t('viewWhenBy', '{{when}} by {{by}}', { when: dayAndTime(t, booking.stoppedAt), by: booking.stoppedBy ?? '' })}` : statusName,
        )}
        {booking.reasonId && row('reason', t('viewReason', 'Reason'), [label(settings.stopReasons, booking.reasonId), booking.stopNote].filter(Boolean).join(' — '))}
        {(booking.rebookedAs || booking.rebookedFrom) &&
          row('rebooked', t('viewRebooked', 'Rebooked'), booking.rebookedAs ? t('rebookedAsText', 'Rebooked as {{id}}', { id: booking.rebookedAs }) : t('rebookedFromText', 'Rebooked from {{id}}', { id: booking.rebookedFrom }))}
      </dl>
      {canRebook(booking) && (
        <button type="button" className="ts-primary" data-ts-rebook="" onClick={() => onRebook(booking)}>
          {t('actionRebook', 'Rebook')}
        </button>
      )}
      <div className="ts-buttons">
        <button type="button" data-ts-close="" onClick={onClose}>
          {t('close', 'Close')}
        </button>
      </div>
    </Frame>
  );
}
