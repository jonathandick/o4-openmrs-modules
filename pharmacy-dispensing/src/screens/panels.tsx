// The side panel of the Dispensing page: a prescription, and the forms to dispense, pause or decline one order.
// This file decides what is shown; the rules are the pure functions of src/clinical/ and every read and save is the data folder's.
import React, { useEffect, useState } from 'react';
import { useSession } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { dispenseRefusals, dispenseToSave, formulationChoices, isSubstitution } from '../clinical/dispense.ts';
import { actionsFor, orderFigures, orderStatus, sortEvents } from '../clinical/order.ts';
import { declineRefusals, pauseRefusals, reasonChoices, statusEventToSave } from '../clinical/pause-decline.ts';
import { ordersInPrescription, prescriptionStatus } from '../clinical/prescription.ts';
import { dosageText } from '../clinical/dosage.ts';
import { formatQuantity } from '../clinical/quantity.ts';
import type { Order, OrderStatus, Prescription, Refusal } from '../clinical/types.ts';
import { listAllergies } from '../data/allergies.ts';
import type { Allergy } from '../data/allergies.ts';
import { conceptOfDrug, listMedications, listSetMembers } from '../data/dictionary.ts';
import type { Medication, SetMember } from '../data/dictionary.ts';
import { dayTime, drugLabel, today, withUnit } from './format.ts';
import { saveAndRead } from './save.ts';
import type { Saved } from './save.ts';
import { EventLines, OrderStatusTag, orderAttributes, PrescriptionStatusTag } from './shell.tsx';
import type { Settings } from '../settings.ts';

function Frame({ name, encounterUuid, orderUuid, title, children }: { name: string; encounterUuid: string; orderUuid: string; title: string; children: React.ReactNode }) {
  return (
    <aside className="pd-panel" data-pd-panel={name} data-encounter-uuid={encounterUuid} data-order-uuid={orderUuid} aria-label={title}>
      <header>{title}</header>
      <div className="pd-panel-body">{children}</div>
    </aside>
  );
}

// ------------------------------------------------------------------ refusal texts

function useRefusalText() {
  const { t } = useTranslation();
  return (r: Refusal, left: string) => {
    switch (r.reason) {
      case 'required':
        return t('refRequired', 'Required.');
      case 'invalid':
        return r.field === 'quantity' ? t('refQuantity', 'Not a quantity: digits, with up to two after the point.') : t('refChoice', 'Not one of the choices.');
      case 'zero':
        return t('refZero', 'Must be more than 0.');
      case 'overLeft':
        return t('refOverLeft', 'More than the {{left}} left to dispense.', { left, interpolation: { escapeValue: false } });
      case 'notDispensable':
        return t('refNotDispensable', 'This order can no longer be dispensed.');
      case 'notPausable':
        return t('refNotPausable', 'This order cannot be paused.');
      case 'notDeclinable':
        return t('refNotDeclinable', 'This order cannot be declined.');
      default:
        return t('refNoProvider', 'Your user is not a provider, so a dispense cannot be recorded in your name.');
    }
  };
}

function FieldError({ field, refusals, left }: { field: string; refusals: Refusal[]; left: string }) {
  const text = useRefusalText();
  const r = refusals.find((x) => x.field === field);
  if (!r) return null;
  return (
    <div className="pd-error" data-pd-field-error={field} data-reason={r.reason}>
      {text(r, left)}
    </div>
  );
}

const invalid = (refusals: Refusal[], field: string) => (refusals.some((r) => r.field === field) ? 'true' : undefined);

function SaveError({ error }: { error: Error | undefined }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p className="pd-error" data-pd-save-error="" data-name={error.name}>
      {t('saveFailed', 'Could not save. Nothing was changed.')}
    </p>
  );
}

function Buttons({ saveText, canSave, busy, onSave, onCancel }: { saveText: string; canSave: boolean; busy: boolean; onSave: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="pd-buttons">
      <button type="button" className="pd-primary" data-pd-save="" disabled={!canSave || busy} onClick={onSave}>
        {saveText}
      </button>
      <button type="button" data-pd-cancel="" onClick={onCancel}>
        {t('cancel', 'Cancel')}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ the prescription

type AllergyLoad = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; allergies: Allergy[] };

function Allergies({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const [load, setLoad] = useState<AllergyLoad>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    setLoad({ kind: 'loading' });
    listAllergies(patientUuid).then(
      (allergies) => live && setLoad({ kind: 'ready', allergies }),
      () => live && setLoad({ kind: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [patientUuid]);

  const state = load.kind === 'ready' ? (load.allergies.length === 0 ? 'none' : 'some') : load.kind;
  return (
    <div data-pd-allergies="" data-state={state}>
      <h3>{t('allergies', 'Allergies')}</h3>
      {load.kind === 'loading' && <p>{t('allergiesLoading', 'Reading allergies…')}</p>}
      {load.kind === 'error' && <div className="pd-notice">{t('allergiesError', "Could not read this patient's allergies.")}</div>}
      {load.kind === 'ready' && load.allergies.length === 0 && <p>{t('allergiesNone', 'No allergy recorded.')}</p>}
      {load.kind === 'ready' && load.allergies.length > 0 && (
        <div className="pd-notice-red">
          {load.allergies.map((a, i) => (
            <div key={i} data-pd-allergy="" data-allergen={a.allergen} data-severity={a.severity ?? ''}>
              {[a.allergen, a.severity, a.reactions.join(', ')].filter((x) => x && x !== '').join(' · ')}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const NOTES: Partial<Record<OrderStatus, 'stopped' | 'expired' | 'declined' | 'dispensed'>> = {
  stopped: 'stopped',
  expired: 'expired',
  declined: 'declined',
  dispensed: 'dispensed',
};

function OrderCard({ order, settings, date, onAct }: { order: Order; settings: Settings; date: string; onAct: (action: 'dispense' | 'pause' | 'decline', order: Order) => void }) {
  const { t } = useTranslation();
  const status = orderStatus(order, date, settings);
  const f = orderFigures(order);
  const actions = actionsFor(status);
  const noteText = {
    stopped: t('noteStopped', 'Stopped by the prescriber. It cannot be dispensed.'),
    expired: t('noteExpired', 'Prescribed more than {{days}} days ago. It cannot be dispensed.', { days: settings.expiryDays }),
    declined: t('noteDeclined', 'Declined. It cannot be dispensed again; the prescriber must write a new order.'),
    dispensed: t('noteDispensed', 'Dispensed in full.'),
  };
  const note = NOTES[status];
  const ordered =
    f.refills > 0
      ? t('orderedRefills', '{{each}} + {{n}} {{word}}: {{all}} in all', {
          each: withUnit(f.perFill, order),
          n: f.refills,
          word: f.refills === 1 ? t('refill', 'refill') : t('refills', 'refills'),
          all: withUnit(f.authorised, order),
          interpolation: { escapeValue: false },
        })
      : withUnit(f.perFill, order);
  return (
    <div className="pd-card" data-pd-order="" {...orderAttributes(order, status)}>
      <div className="pd-card-head">
        <div>
          <strong>{drugLabel(t, order)}</strong>
          <span className="pd-quiet">{order.orderNumber}</span>
        </div>
        <OrderStatusTag status={status} />
      </div>
      <div data-pd-dosage="">{dosageText(order.dosage)}</div>
      <div className="pd-figures">
        <div>
          {t('ordered', 'Ordered')}
          <strong>{ordered}</strong>
        </div>
        <div>
          {t('dispensed', 'Dispensed')}
          <strong>{withUnit(f.dispensed, order)}</strong>
        </div>
        <div>
          {t('left', 'Left')}
          <strong>{withUnit(f.left, order)}</strong>
        </div>
      </div>
      <EventLines order={order} events={sortEvents(order.events)} />
      {note && (
        <p className="pd-quiet" data-pd-order-note="" data-note={note}>
          {noteText[note]}
        </p>
      )}
      {actions.length > 0 && (
        <div className="pd-buttons">
          {actions.includes('dispense') && (
            <button type="button" className="pd-primary" data-pd-dispense="" onClick={() => onAct('dispense', order)}>
              {t('dispense', 'Dispense')}
            </button>
          )}
          {actions.includes('pause') && (
            <button type="button" data-pd-pause="" onClick={() => onAct('pause', order)}>
              {t('pause', 'Pause')}
            </button>
          )}
          {actions.includes('decline') && (
            <button type="button" className="pd-danger" data-pd-decline="" onClick={() => onAct('decline', order)}>
              {t('decline', 'Decline')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PrescriptionPanel({
  prescription,
  notUpdated,
  settings,
  onAct,
  onClose,
}: {
  prescription: Prescription;
  notUpdated: 'dispensed' | 'paused' | 'declined' | undefined;
  settings: Settings;
  onAct: (action: 'dispense' | 'pause' | 'decline', order: Order) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [date] = useState(today);
  const orders = ordersInPrescription(prescription.orders);
  const status = prescriptionStatus(orders.map((o) => orderStatus(o, date, settings)));
  const kindWord = { dispensed: t('kindDispense', 'dispense'), paused: t('kindPause', 'pause'), declined: t('kindDecline', 'decline') };
  return (
    <Frame name="prescription" encounterUuid={prescription.encounterUuid} orderUuid="" title={t('prescriptionTitle', 'Prescription')}>
      <div className="pd-summary">
        <strong data-pd-patient="" data-uuid={prescription.patient.uuid} data-identifier={prescription.patient.identifier}>
          {prescription.patient.name} · {prescription.patient.identifier}
        </strong>
        <div>
          {[t('prescribedOn', 'Prescribed {{time}}', { time: dayTime(t, prescription.prescribedAt), interpolation: { escapeValue: false } }), orders.length ? prescriberLine(orders) : '', prescription.location ?? '']
            .filter((x) => x !== '')
            .join(' · ')}
        </div>
        <div>
          <span data-pd-prescription-status="" data-status={status}>
            <PrescriptionStatusTag status={status} />
          </span>
        </div>
      </div>
      {notUpdated && (
        <div className="pd-notice" data-pd-status-not-updated="" data-kind={notUpdated}>
          {t('statusNotUpdated', "The {{kind}} was saved; the order's status in the backend was not updated.", { kind: kindWord[notUpdated], interpolation: { escapeValue: false } })}
        </div>
      )}
      <Allergies patientUuid={prescription.patient.uuid} />
      {orders.map((order) => (
        <OrderCard key={order.uuid} order={order} settings={settings} date={date} onAct={onAct} />
      ))}
      <div className="pd-buttons">
        <button type="button" data-pd-close="" onClick={onClose}>
          {t('close', 'Close')}
        </button>
      </div>
    </Frame>
  );
}

function prescriberLine(orders: Order[]): string {
  const names: string[] = [];
  for (const o of orders) if (o.prescriber !== '' && !names.includes(o.prescriber)) names.push(o.prescriber);
  return names.join(', ');
}

// ------------------------------------------------------------------ what every form needs

function useWho() {
  const session = useSession();
  return {
    userName: session?.user?.person?.display ?? '',
    providerUuid: session?.currentProvider?.uuid ?? null,
    locationUuid: session?.sessionLocation?.uuid ?? null,
    locationName: session?.sessionLocation?.display ?? '',
  };
}

type Choices<T> = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; value: T };

function useChoices<T>(read: () => Promise<T>): [Choices<T>, () => void] {
  const [state, setState] = useState<Choices<T>>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ kind: 'loading' });
    read().then(
      (value) => live && setState({ kind: 'ready', value }),
      () => live && setState({ kind: 'error' }),
    );
    return () => {
      live = false;
    };
    // The read functions are rebuilt on each render; a new attempt is the only reason to read again.
  }, [attempt]);
  return [state, () => setAttempt((n) => n + 1)];
}

function ChoicesStatus({ state, onRetry }: { state: 'loading' | 'error'; onRetry: () => void }) {
  const { t } = useTranslation();
  if (state === 'loading') return <p>{t('loading', 'Loading…')}</p>;
  return (
    <div className="pd-error-box">
      <span data-pd-choices-error="">{t('choicesError', 'Could not read the choices for this form.')}</span>
      <button type="button" data-pd-retry="" onClick={onRetry}>
        {t('tryAgain', 'Try again')}
      </button>
    </div>
  );
}

interface FormProps {
  prescription: Prescription;
  order: Order;
  settings: Settings;
  onSaved: (saved: Saved, kind: 'dispensed' | 'paused' | 'declined') => void;
  onCancel: () => void;
}

// ------------------------------------------------------------------ dispense

interface DispenseChoices {
  formulations: { uuid: string; name: string }[];
  types: { uuid: string; name: string }[];
  reasons: { uuid: string; name: string }[];
}

export function DispensePanel({ prescription, order, settings, onSaved, onCancel }: FormProps) {
  const { t } = useTranslation();
  const who = useWho();
  const [date] = useState(today);
  const status = orderStatus(order, date, settings);
  const left = orderFigures(order).left;
  const [choices, retry] = useChoices<DispenseChoices>(async () => {
    const conceptUuid = order.drug ? (await conceptOfDrug(order.drug.uuid)).uuid : (order.concept?.uuid ?? '');
    const [meds, types, reasons]: [Medication[], SetMember[], SetMember[]] = await Promise.all([
      listMedications(conceptUuid),
      listSetMembers(settings.substitutionTypeSetUuid),
      listSetMembers(settings.substitutionReasonSetUuid),
    ]);
    return { formulations: formulationChoices(meds, order), types: reasonChoices(types), reasons: reasonChoices(reasons) };
  });
  const [quantity, setQuantity] = useState(formatQuantity(left));
  const [drugUuid, setDrugUuid] = useState(order.drug?.uuid ?? '');
  const [typeUuid, setTypeUuid] = useState('');
  const [reasonUuid, setReasonUuid] = useState('');
  const [error, setError] = useState<Error | undefined>();
  const [busy, setBusy] = useState(false);
  const refusalText = useRefusalText();

  const ready = choices.kind === 'ready' ? choices.value : undefined;
  const candidate = { quantity, drugUuid: drugUuid || null, substitutionTypeUuid: typeUuid || null, substitutionReasonUuid: reasonUuid || null };
  const context = {
    status,
    left,
    formulations: (ready?.formulations ?? []).map((m) => m.uuid),
    order,
    substitutionTypes: (ready?.types ?? []).map((m) => m.uuid),
    substitutionReasons: (ready?.reasons ?? []).map((m) => m.uuid),
    providerUuid: who.providerUuid,
  };
  const refusals = dispenseRefusals(candidate, context);
  const substitution = isSubstitution(order, drugUuid || null);
  const leftText = withUnit(left, order);
  const standalone = refusals.filter((r) => r.field === 'order' || r.field === 'provider');
  const chosenName = ready?.formulations.find((m) => m.uuid === drugUuid)?.name ?? '';

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setError(undefined);
    setter(v);
  };
  const save = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const toSave = dispenseToSave(candidate, context);
      const saved = await saveAndRead(toSave, order, prescription, { providerUuid: who.providerUuid as string, locationUuid: who.locationUuid }, date, settings);
      onSaved(saved, 'dispensed');
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };

  return (
    <Frame name="dispense" encounterUuid={prescription.encounterUuid} orderUuid={order.uuid} title={t('dispenseTitle', 'Dispense: {{drug}}', { drug: drugLabel(t, order), interpolation: { escapeValue: false } })}>
      <div>{dosageText(order.dosage)}</div>
      <div>
        {t('leftToDispense', 'Left to dispense:')} <strong data-pd-left="" data-value={left}>{leftText}</strong>
      </div>
      {standalone.map((r) => (
        <div key={r.field} className="pd-error" data-pd-field-error={r.field} data-reason={r.reason}>
          {refusalText(r, leftText)}
        </div>
      ))}
      {choices.kind !== 'ready' && <ChoicesStatus state={choices.kind} onRetry={retry} />}
      {ready && (
        <>
          <div>
            <label htmlFor="pd-quantity">{t('fieldQuantity', 'Quantity')}</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input id="pd-quantity" type="text" data-pd-field="quantity" value={quantity} aria-invalid={invalid(refusals, 'quantity')} onChange={(e) => touch(setQuantity)(e.target.value)} />
              <span>{order.quantityUnit.name}</span>
            </div>
            <FieldError field="quantity" refusals={refusals} left={leftText} />
          </div>
          <div>
            <label htmlFor="pd-drug">{t('fieldDrug', 'Drug dispensed')}</label>
            <select id="pd-drug" data-pd-field="drug" value={drugUuid} aria-invalid={invalid(refusals, 'drug')} onChange={(e) => touch(setDrugUuid)(e.target.value)}>
              {!order.drug && <option value="" />}
              {ready.formulations.map((m) => (
                <option key={m.uuid} value={m.uuid}>
                  {m.name}
                </option>
              ))}
            </select>
            <FieldError field="drug" refusals={refusals} left={leftText} />
          </div>
          {substitution && (
            <>
              <div className="pd-notice-blue" data-pd-substitution="">
                {t('substitutionNotice', 'Substitution: {{chosen}} in place of {{ordered}}.', { chosen: chosenName, ordered: order.drug?.name ?? '', interpolation: { escapeValue: false } })}
              </div>
              <div>
                <label htmlFor="pd-type">{t('fieldType', 'Type of substitution')}</label>
                <select id="pd-type" data-pd-field="substitutionType" value={typeUuid} aria-invalid={invalid(refusals, 'substitutionType')} onChange={(e) => touch(setTypeUuid)(e.target.value)}>
                  <option value="" />
                  {ready.types.map((m) => (
                    <option key={m.uuid} value={m.uuid}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <FieldError field="substitutionType" refusals={refusals} left={leftText} />
              </div>
              <div>
                <label htmlFor="pd-sub-reason">{t('fieldSubReason', 'Reason for substitution')}</label>
                <select id="pd-sub-reason" data-pd-field="substitutionReason" value={reasonUuid} aria-invalid={invalid(refusals, 'substitutionReason')} onChange={(e) => touch(setReasonUuid)(e.target.value)}>
                  <option value="" />
                  {ready.reasons.map((m) => (
                    <option key={m.uuid} value={m.uuid}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <FieldError field="substitutionReason" refusals={refusals} left={leftText} />
              </div>
            </>
          )}
        </>
      )}
      <p className="pd-quiet" data-pd-dispenser="" data-provider-uuid={who.providerUuid ?? ''} data-location-uuid={who.locationUuid ?? ''}>
        {who.locationName
          ? t('dispensedByAt', 'Dispensed by {{user}} at {{location}} now.', { user: who.userName, location: who.locationName, interpolation: { escapeValue: false } })
          : t('dispensedBy', 'Dispensed by {{user}} now.', { user: who.userName, interpolation: { escapeValue: false } })}
      </p>
      <SaveError error={error} />
      <Buttons saveText={t('saveDispense', 'Save dispense')} canSave={Boolean(ready) && refusals.length === 0} busy={busy} onSave={() => void save()} onCancel={onCancel} />
    </Frame>
  );
}

// ------------------------------------------------------------------ pause and decline

export function StatusEventPanel({ kind, prescription, order, settings, onSaved, onCancel }: FormProps & { kind: 'paused' | 'declined' }) {
  const { t } = useTranslation();
  const who = useWho();
  const [date] = useState(today);
  const status = orderStatus(order, date, settings);
  const setUuid = kind === 'paused' ? settings.pauseReasonSetUuid : settings.declineReasonSetUuid;
  const [choices, retry] = useChoices<{ uuid: string; name: string }[]>(async () => reasonChoices(await listSetMembers(setUuid)));
  const [reasonUuid, setReasonUuid] = useState('');
  const [error, setError] = useState<Error | undefined>();
  const [busy, setBusy] = useState(false);
  const refusalText = useRefusalText();
  const ready = choices.kind === 'ready' ? choices.value : undefined;
  const candidate = { reasonUuid: reasonUuid || null };
  const context = { status, reasons: (ready ?? []).map((m) => m.uuid), providerUuid: who.providerUuid };
  const refusals = kind === 'paused' ? pauseRefusals(candidate, context) : declineRefusals(candidate, context);
  const standalone = refusals.filter((r) => r.field === 'order' || r.field === 'provider');

  const save = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const toSave = statusEventToSave(kind, { reasonUuid }, order);
      const saved = await saveAndRead(toSave, order, prescription, { providerUuid: who.providerUuid as string, locationUuid: who.locationUuid }, date, settings);
      onSaved(saved, kind);
    } catch (e) {
      setError(e as Error);
      setBusy(false);
    }
  };

  const title =
    kind === 'paused'
      ? t('pauseTitle', 'Pause: {{drug}}', { drug: drugLabel(t, order), interpolation: { escapeValue: false } })
      : t('declineTitle', 'Decline: {{drug}}', { drug: drugLabel(t, order), interpolation: { escapeValue: false } });
  return (
    <Frame name={kind === 'paused' ? 'pause' : 'decline'} encounterUuid={prescription.encounterUuid} orderUuid={order.uuid} title={title}>
      <p className="pd-quiet">
        {kind === 'paused'
          ? t('pauseLine', 'A paused order can still be dispensed; dispensing it ends the pause.')
          : t('declineLine', 'A declined order cannot be dispensed again from this page. The prescriber must write a new order.')}
      </p>
      {standalone.map((r) => (
        <div key={r.field} className="pd-error" data-pd-field-error={r.field} data-reason={r.reason}>
          {refusalText(r, '')}
        </div>
      ))}
      {choices.kind !== 'ready' && <ChoicesStatus state={choices.kind} onRetry={retry} />}
      {ready && (
        <div>
          <label htmlFor="pd-reason">{t('fieldReason', 'Reason')}</label>
          <select
            id="pd-reason"
            data-pd-field="reason"
            value={reasonUuid}
            aria-invalid={invalid(refusals, 'reason')}
            onChange={(e) => {
              setError(undefined);
              setReasonUuid(e.target.value);
            }}
          >
            <option value="" />
            {ready.map((m) => (
              <option key={m.uuid} value={m.uuid}>
                {m.name}
              </option>
            ))}
          </select>
          <FieldError field="reason" refusals={refusals} left="" />
        </div>
      )}
      <SaveError error={error} />
      <Buttons
        saveText={kind === 'paused' ? t('savePause', 'Save pause') : t('saveDecline', 'Save decline')}
        canSave={Boolean(ready) && refusals.length === 0}
        busy={busy}
        onSave={() => void save()}
        onCancel={onCancel}
      />
    </Frame>
  );
}

