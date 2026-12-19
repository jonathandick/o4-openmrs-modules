// The side panels on the right of each page: admit, release and view. The panel is the module's own. A
// half-filled panel is lost when the user leaves the page; Close closes it without asking.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { admissionRefusals } from '../clinical/admission.ts';
import { occupancy } from '../clinical/compartments.ts';
import { releaseRefusals } from '../clinical/release.ts';
import { daysHeld } from '../clinical/stay.ts';
import type { AdmissionCandidate, Body, Refusal, ReleaseCandidate } from '../clinical/types.ts';
import { dayTime, label, personLine, relationshipText } from './format.ts';
import type { Settings } from '../settings.ts';

function Frame({ name, id, title, onClose, children }: { name: string; id: string; title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <aside className="mg-panel" data-mg-panel={name} data-id={id} aria-label={title}>
      <header>
        <span>{title}</span>
        <button type="button" aria-label={t('closeIcon', 'Close panel')} onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="mg-panel-body">{children}</div>
    </aside>
  );
}

function useRefusalText() {
  const { t } = useTranslation();
  return (r: Refusal, extra: { deathAt?: string | null; admittedAt?: string | null; tag?: string; name?: string }) => {
    switch (r.reason) {
      case 'required':
        return t('refRequired', 'Required.');
      case 'full':
        return t('refFull', 'This compartment is full.');
      case 'beforeDeath':
        return t('refBeforeDeath', 'Before the time of death ({{time}}).', { time: dayTime(t, extra.deathAt ?? ''), interpolation: { escapeValue: false } });
      case 'future':
        return t('refFuture', 'In the future.');
      case 'duplicate':
        return t('refDuplicate', "Tag {{tag}} is already on {{name}}'s body.", { tag: extra.tag, name: extra.name, interpolation: { escapeValue: false } });
      case 'beforeAdmission':
        return t('refBeforeAdmission', 'Before the time of admission ({{time}}).', { time: dayTime(t, extra.admittedAt ?? ''), interpolation: { escapeValue: false } });
      default:
        return t('refPhone', 'Not a phone number: 9 to 15 digits, with an optional + in front.');
    }
  };
}

function FieldError({ field, refusals, extra }: { field: string; refusals: Refusal[]; extra: Parameters<ReturnType<typeof useRefusalText>>[1] }) {
  const text = useRefusalText();
  const r = refusals.find((x) => x.field === field);
  if (!r) return null;
  return (
    <div className="mg-error" data-mg-field-error={field} data-reason={r.reason} data-with={r.with}>
      {text(r, extra)}
    </div>
  );
}

function Buttons({ saveText, canSave, onSave, onClose }: { saveText: string; canSave: boolean; onSave: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="mg-buttons">
      <button type="button" className="mg-primary" data-mg-save="" disabled={!canSave} onClick={onSave}>
        {saveText}
      </button>
      <button type="button" data-mg-close="" onClick={onClose}>
        {t('close', 'Close')}
      </button>
    </div>
  );
}

function Refused({ error }: { error: Error | undefined }) {
  if (!error) return null;
  return (
    <p className="mg-error" data-mg-refused="" data-name={error.name}>
      {error.message}
    </p>
  );
}

export interface AdmitTarget {
  id: string | null;
  name: string;
  identifier: string;
  deathAt: string | null;
  placeOfDeathId: string | null;
}

export function AdmitPanel({ target, bodies, settings, now, onSave, onClose }: { target: AdmitTarget; bodies: Body[]; settings: Settings; now: string; onSave: (c: AdmissionCandidate) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const [c, setC] = useState<AdmissionCandidate>({ compartmentId: null, admittedAt: now, tagNumber: '', placeOfDeathId: target.placeOfDeathId, policeCase: false, policeReference: '', note: '' });
  const [error, setError] = useState<Error | undefined>();
  const set = (more: Partial<AdmissionCandidate>) => {
    setError(undefined);
    setC({ ...c, ...more });
  };
  const refusals = admissionRefusals(c, { body: { id: target.id, deathAt: target.deathAt }, bodies, compartments: settings.compartments, now });
  const duplicate = refusals.find((r) => r.field === 'tagNumber' && r.reason === 'duplicate');
  const other = duplicate ? bodies.find((b) => b.id === duplicate.with) : undefined;
  const extra = { deathAt: target.deathAt, tag: other?.tagNumber ?? '', name: other?.deceased.name };
  const held = occupancy(bodies.filter((b) => b.id !== target.id), settings.compartments);
  const invalid = (field: string) => (refusals.some((r) => r.field === field) ? 'true' : undefined);
  const save = async () => {
    try {
      await onSave(c);
    } catch (e) {
      setError(e as Error);
    }
  };
  return (
    <Frame name="admit" id={target.id ?? ''} title={t('admitTitle', 'Admit to the mortuary')} onClose={onClose}>
      <div className="mg-summary">
        <strong>{target.name}</strong> · {target.identifier}
        <div>{target.deathAt ? t('diedAt', 'Died {{time}}', { time: dayTime(t, target.deathAt), interpolation: { escapeValue: false } }) : t('noDeathTime', 'Time of death not recorded')}</div>
        {target.placeOfDeathId && <div>{t('notifiedPlace', 'Place of death as notified: {{place}}', { place: label(settings.placesOfDeath, target.placeOfDeathId), interpolation: { escapeValue: false } })}</div>}
      </div>
      <fieldset data-mg-field="compartment" aria-invalid={invalid('compartment')} className="mg-radios">
        <legend>{t('fieldCompartment', 'Compartment')}</legend>
        {held.map((o) => {
          const blocked = o.state === 'full' || o.state === 'over';
          return (
            <label key={o.compartmentId}>
              <input type="radio" name="mg-compartment" value={o.compartmentId} checked={c.compartmentId === o.compartmentId} disabled={blocked} onChange={() => set({ compartmentId: o.compartmentId })} />
              {t('compartmentOption', '{{name}} · {{held}} of {{capacity}} held', { name: o.name, held: o.held, capacity: o.capacity, interpolation: { escapeValue: false } })}
              {blocked && <span className="mg-red">{t('full', 'Full')}</span>}
            </label>
          );
        })}
        <FieldError field="compartment" refusals={refusals} extra={extra} />
      </fieldset>
      <div>
        <label htmlFor="mg-admitted-at">{t('fieldAdmittedAt', 'Admitted at')}</label>
        <input id="mg-admitted-at" type="datetime-local" data-mg-field="admittedAt" aria-invalid={invalid('admittedAt')} value={c.admittedAt ?? ''} onChange={(e) => set({ admittedAt: e.target.value || null })} />
        <FieldError field="admittedAt" refusals={refusals} extra={extra} />
      </div>
      <div>
        <label htmlFor="mg-tag">{t('fieldTag', 'Tag number')}</label>
        <input id="mg-tag" type="text" data-mg-field="tagNumber" aria-invalid={invalid('tagNumber')} value={c.tagNumber} onChange={(e) => set({ tagNumber: e.target.value })} />
        <FieldError field="tagNumber" refusals={refusals} extra={extra} />
      </div>
      <div>
        <label htmlFor="mg-place">{t('fieldPlace', 'Place of death')}</label>
        <select id="mg-place" data-mg-field="placeOfDeath" aria-invalid={invalid('placeOfDeath')} value={c.placeOfDeathId ?? ''} onChange={(e) => set({ placeOfDeathId: e.target.value || null })}>
          <option value="" />
          {settings.placesOfDeath.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <FieldError field="placeOfDeath" refusals={refusals} extra={extra} />
      </div>
      <div>
        <label className="mg-check">
          <input type="checkbox" data-mg-field="policeCase" checked={c.policeCase} onChange={(e) => set({ policeCase: e.target.checked })} />
          {t('fieldPoliceCase', 'Police case')}
        </label>
      </div>
      {c.policeCase && (
        <div>
          <label htmlFor="mg-police-ref">{t('fieldPoliceRef', 'Police reference (OB number)')}</label>
          <input id="mg-police-ref" type="text" data-mg-field="policeReference" aria-invalid={invalid('policeReference')} value={c.policeReference} onChange={(e) => set({ policeReference: e.target.value })} />
          <FieldError field="policeReference" refusals={refusals} extra={extra} />
        </div>
      )}
      <div>
        <label htmlFor="mg-note">{t('fieldNote', 'Note (optional)')}</label>
        <textarea id="mg-note" data-mg-field="note" value={c.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
      <Refused error={error} />
      <Buttons saveText={t('admit', 'Admit')} canSave={refusals.length === 0} onSave={() => void save()} onClose={onClose} />
    </Frame>
  );
}

export function ReleasePanel({ body, settings, now, onSave, onClose }: { body: Body; settings: Settings; now: string; onSave: (c: ReleaseCandidate) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const [c, setC] = useState<ReleaseCandidate>({ releasedAt: now, collectorName: '', relationshipId: null, relationshipOther: '', idNumber: '', phone: '', permitNumber: '', policeCleared: false, note: '' });
  const [error, setError] = useState<Error | undefined>();
  const set = (more: Partial<ReleaseCandidate>) => {
    setError(undefined);
    setC({ ...c, ...more });
  };
  const refusals = releaseRefusals(c, { body: { admittedAt: body.admittedAt as string, policeCase: body.policeCase }, otherRelationship: settings.otherRelationship, requireBurialPermit: settings.requireBurialPermit, now });
  const extra = { admittedAt: body.admittedAt };
  const invalid = (field: string) => (refusals.some((r) => r.field === field) ? 'true' : undefined);
  const save = async () => {
    try {
      await onSave(c);
    } catch (e) {
      setError(e as Error);
    }
  };
  const text = (id: string, field: keyof ReleaseCandidate, errorField: string, labelText: string, dataField: string) => (
    <div>
      <label htmlFor={id}>{labelText}</label>
      <input id={id} type="text" data-mg-field={dataField} aria-invalid={invalid(errorField)} value={c[field] as string} onChange={(e) => set({ [field]: e.target.value })} />
      <FieldError field={errorField} refusals={refusals} extra={extra} />
    </div>
  );
  return (
    <Frame name="release" id={body.id} title={t('releaseTitle', 'Release: {{id}}', { id: body.id, interpolation: { escapeValue: false } })} onClose={onClose}>
      <div className="mg-summary">
        <strong>{body.deceased.name}</strong> · {personLine(t, body.deceased)}
        <div>
          {label(settings.compartments.map((x) => ({ id: x.id, label: x.name })), body.compartmentId)} · {body.tagNumber} · {t('admittedOn', 'admitted {{time}}', { time: dayTime(t, body.admittedAt ?? ''), interpolation: { escapeValue: false } })} · {t('dayN', 'Day {{n}}', { n: daysHeld(body.admittedAt as string, now), interpolation: { escapeValue: false } })}
        </div>
        {body.policeCase && <div>{t('policeCaseRef', 'Police case · {{ref}}', { ref: body.policeReference, interpolation: { escapeValue: false } })}</div>}
      </div>
      <div>
        <label htmlFor="mg-released-at">{t('fieldReleasedAt', 'Released at')}</label>
        <input id="mg-released-at" type="datetime-local" data-mg-field="releasedAt" aria-invalid={invalid('releasedAt')} value={c.releasedAt ?? ''} onChange={(e) => set({ releasedAt: e.target.value || null })} />
        <FieldError field="releasedAt" refusals={refusals} extra={extra} />
      </div>
      <fieldset>
        <legend>{t('collectedBy', 'Collected by')}</legend>
        {text('mg-collector', 'collectorName', 'collectorName', t('fieldCollector', 'Full name'), 'collectorName')}
        <div>
          <label htmlFor="mg-relationship">{t('fieldRelationship', 'Relationship to the deceased')}</label>
          <select id="mg-relationship" data-mg-field="relationship" aria-invalid={invalid('relationship')} value={c.relationshipId ?? ''} onChange={(e) => set({ relationshipId: e.target.value || null })}>
            <option value="" />
            {settings.relationships.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <FieldError field="relationship" refusals={refusals} extra={extra} />
        </div>
        {c.relationshipId === settings.otherRelationship && text('mg-rel-other', 'relationshipOther', 'relationshipOther', t('fieldRelationshipOther', 'Relationship, in words'), 'relationshipOther')}
        {text('mg-id', 'idNumber', 'idNumber', t('fieldIdNumber', 'Identity document number'), 'idNumber')}
        {text('mg-phone', 'phone', 'phone', t('fieldPhone', 'Phone'), 'phone')}
      </fieldset>
      {settings.requireBurialPermit && text('mg-permit', 'permitNumber', 'permitNumber', t('fieldPermit', 'Burial permit number'), 'permitNumber')}
      {body.policeCase && (
        <fieldset>
          <legend>{t('policeCaseRef', 'Police case · {{ref}}', { ref: body.policeReference, interpolation: { escapeValue: false } })}</legend>
          <label className="mg-check">
            <input type="checkbox" data-mg-field="policeCleared" aria-invalid={invalid('policeCleared')} checked={c.policeCleared} onChange={(e) => set({ policeCleared: e.target.checked })} />
            {t('fieldPoliceCleared', 'Police have cleared the body for release')}
          </label>
          <FieldError field="policeCleared" refusals={refusals} extra={extra} />
        </fieldset>
      )}
      <div>
        <label htmlFor="mg-rnote">{t('fieldNote', 'Note (optional)')}</label>
        <textarea id="mg-rnote" data-mg-field="note" value={c.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
      <Refused error={error} />
      <Buttons saveText={t('releaseBody', 'Release body')} canSave={refusals.length === 0} onSave={() => void save()} onClose={onClose} />
    </Frame>
  );
}

export function ViewPanel({ body, settings, now, onAdmit, onRelease, onClose }: { body: Body; settings: Settings; now: string; onAdmit: () => void; onRelease: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const days = body.status === 'awaiting' || !body.admittedAt ? null : daysHeld(body.admittedAt, body.status === 'released' && body.releasedAt ? body.releasedAt : now);
  const compartment = settings.compartments.find((x) => x.id === body.compartmentId)?.name;
  const row = (field: string, title: string, content: React.ReactNode) => (
    <div className="mg-view-field" data-mg-view-field={field} key={field}>
      <dt>{title}</dt>
      <dd>{content}</dd>
    </div>
  );
  const c = body.collector;
  return (
    <Frame name="view" id={body.id} title={t('viewTitle', 'Body: {{id}}', { id: body.id, interpolation: { escapeValue: false } })} onClose={onClose}>
      <dl className="mg-view">
        {row('deceased', t('viewDeceased', 'Deceased'), `${body.deceased.name} · ${personLine(t, body.deceased)}`)}
        {row(
          'death',
          t('viewDeath', 'Death'),
          <>
            {body.deathAt ? dayTime(t, body.deathAt) : t('noDeathTime', 'Time of death not recorded')} · {body.cause ?? t('causeNone', 'Not recorded')}
          </>,
        )}
        {body.placeOfDeathId && row('place', t('viewPlace', 'Place of death'), label(settings.placesOfDeath, body.placeOfDeathId))}
        {row('notified', t('viewNotified', 'Notified'), t('notifiedBy', '{{time}} by {{by}}', { time: dayTime(t, body.notifiedAt), by: body.notifiedBy, interpolation: { escapeValue: false } }))}
        {body.admittedAt &&
          row(
            'admission',
            t('viewAdmission', 'Admission'),
            <>
              {t('notifiedBy', '{{time}} by {{by}}', { time: dayTime(t, body.admittedAt), by: body.admittedBy ?? '', interpolation: { escapeValue: false } })} · {compartment} · {body.tagNumber}
              {body.admissionNote && <span className="mg-quiet">{body.admissionNote}</span>}
            </>,
          )}
        {body.policeCase &&
          row(
            'police',
            t('viewPolice', 'Police case'),
            body.status === 'released' && body.policeCleared ? t('policeCleared', '{{ref}}, cleared', { ref: body.policeReference, interpolation: { escapeValue: false } }) : (body.policeReference ?? ''),
          )}
        {days !== null && row('days', t('viewDays', 'Days held'), days === 1 ? t('dayHeldOne', '1 day held') : t('daysHeld', '{{count}} days held', { count: days, interpolation: { escapeValue: false } }))}
        {body.releasedAt && row('release', t('viewRelease', 'Release'), t('notifiedBy', '{{time}} by {{by}}', { time: dayTime(t, body.releasedAt), by: body.releasedBy ?? '', interpolation: { escapeValue: false } }))}
        {c &&
          row(
            'collector',
            t('collectedBy', 'Collected by'),
            <>
              {c.name} · {relationshipText(t, c, settings.relationships, settings.otherRelationship)} · {c.idNumber} · {c.phone}
            </>,
          )}
        {body.permitNumber && row('permit', t('viewPermit', 'Burial permit'), body.permitNumber)}
        {body.releaseNote && row('note', t('viewNote', 'Release note'), body.releaseNote)}
      </dl>
      <div className="mg-buttons">
        {body.status === 'awaiting' && (
          <button type="button" className="mg-primary" data-mg-admit="" onClick={onAdmit}>
            {t('actionAdmit', 'Admit')}
          </button>
        )}
        {body.status === 'admitted' && (
          <button type="button" className="mg-primary" data-mg-release="" onClick={onRelease}>
            {t('actionRelease', 'Release')}
          </button>
        )}
        <button type="button" data-mg-close="" onClick={onClose}>
          {t('close', 'Close')}
        </button>
      </div>
    </Frame>
  );
}
