// "Add a contact" and "End a relationship": the forms in the patient chart's side panel (O3's
// workspace). A touched form reports unsaved changes, so O3 asks before it is thrown away. Nothing is
// saved until Save is pressed; a refused save leaves the form as it was.
import React, { useEffect, useRef, useState } from 'react';
import { useConfig, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { birthdateFromAge } from '../clinical/age.ts';
import type { Sex } from '../clinical/contacts.ts';
import { dateRefusal, isDay } from '../clinical/dates.ts';
import { alreadyListed, relationshipOptions, type RelationshipOption } from '../clinical/forms.ts';
import {
  addNewContact,
  addRegisteredContact,
  endRelationship,
  readRelationshipTypes,
  searchPatients,
  type FoundPatient,
} from '../data/family.ts';
import type { Settings } from '../settings.ts';
import { SAVED_EVENT, ageText, shortDay, sexText, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

interface WorkspaceProps<P> {
  workspaceProps: P | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

type Reason = 'required' | 'future' | 'beforeStart' | 'invalidAge' | 'alreadyListed';

function FieldError({ name, reason }: { name: string; reason: Reason | undefined }) {
  const { t } = useTranslation();
  if (reason === undefined) return null;
  const text: Record<Reason, string> = {
    required: t('required', 'Required.'),
    future: t('cannotBeAfterToday', 'Cannot be after today.'),
    beforeStart: t('beforeStart', "Cannot be before the relationship's start date."),
    invalidAge: t('invalidAge', 'Enter a whole number of years from 0 to 120.'),
    alreadyListed: t('alreadyListedError', 'This person is already listed with this relationship.'),
  };
  return (
    <div className="fc-error" data-fc-field-error={name} data-reason={reason}>
      {text[reason]}
    </div>
  );
}

function Buttons({ saveAttr, canSave, onCancel, onSave }: { saveAttr: string; canSave: boolean; onCancel: () => void; onSave: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="fc-buttons">
      <button type="button" className="cds--btn cds--btn--secondary" data-fc-cancel="" onClick={onCancel}>
        {t('cancel', 'Cancel')}
      </button>
      <button type="button" className="cds--btn cds--btn--primary" {...{ [saveAttr]: '' }} disabled={!canSave} onClick={onSave}>
        {t('save', 'Save')}
      </button>
    </div>
  );
}

function Radios({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="fc-radios" role="radiogroup" data-fc-field={name}>
      {options.map((o) => (
        <label key={o.value} htmlFor={`fc-${name}-${o.value}`}>
          <input
            type="radio"
            id={`fc-${name}-${o.value}`}
            name={`fc-${name}`}
            value={o.value}
            checked={value === o.value}
            onChange={() => {
              onChange(o.value);
            }}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}

interface AddProps {
  patientUuid: string;
  current: Array<{ person: { id: string }; typeId: string; side: 'A' | 'B'; label: string }>;
}

export function AddWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps<AddProps>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const current = workspaceProps?.current ?? [];
  const today = todayOnTheCalendar();

  const [options, setOptions] = useState<RelationshipOption[]>([]);
  const [mode, setMode] = useState<'registered' | 'notRegistered'>('registered');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<null | { kind: 'notSaved' } | { kind: 'personKept'; name: string }>(null);

  const [search, setSearch] = useState('');
  const [found, setFound] = useState<FoundPatient[]>([]);
  const [searchFailed, setSearchFailed] = useState(false);
  const [chosen, setChosen] = useState<FoundPatient | null>(null);
  const [relationship, setRelationship] = useState('');
  const [since, setSince] = useState('');

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [sex, setSex] = useState('');
  const [birthMode, setBirthMode] = useState<'date' | 'age'>('date');
  const [birthdate, setBirthdate] = useState('');
  const [ageYears, setAgeYears] = useState('');

  useEffect(() => {
    let live = true;
    void readRelationshipTypes(settings.relationshipTypes)
      .then((types) => {
        if (live) setOptions(relationshipOptions(types));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [settings.relationshipTypes]);

  // The search: from two characters on, after a short pause; an answer to an old text is dropped.
  const latest = useRef('');
  const text = search.trim();
  useEffect(() => {
    latest.current = text;
    if (text.length < 2) {
      setFound([]);
      setSearchFailed(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      void searchPatients(text)
        .then((list) => {
          if (latest.current === text) {
            setFound(list.filter((p) => p.id !== patientUuid));
            setSearchFailed(false);
          }
        })
        .catch(() => {
          if (latest.current === text) setSearchFailed(true);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [text, patientUuid]);

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setTouched(true);
    setFailure(null);
  };

  const picked = options.find((o) => o.value === relationship);
  const sinceProblem: Reason | undefined =
    since === '' ? undefined : !isDay(since) ? 'required' : (dateRefusal(since, { today, notBefore: null }) ?? undefined);
  const listedLabel = (id: string) => current.find((c) => c.person.id === id)?.label ?? '';

  const problems: Record<string, Reason | undefined> = {};
  let estimated = '';
  if (mode === 'registered') {
    problems.relationship =
      picked === undefined
        ? 'required'
        : chosen !== null && alreadyListed(current, { personId: chosen.id, typeId: picked.typeId, side: picked.side })
          ? 'alreadyListed'
          : undefined;
    problems.since = sinceProblem;
  } else {
    problems.givenName = givenName.trim() === '' ? 'required' : undefined;
    problems.familyName = familyName.trim() === '' ? 'required' : undefined;
    problems.sex = sex === '' ? 'required' : undefined;
    problems.relationship = picked === undefined ? 'required' : undefined;
    if (birthMode === 'date') {
      problems.birthdate =
        birthdate === '' ? undefined : !isDay(birthdate) ? 'required' : (dateRefusal(birthdate, { today, notBefore: null }) === 'future' ? 'future' : undefined);
    } else if (ageYears.trim() !== '') {
      const made = birthdateFromAge(Number(ageYears.trim()), today);
      if (made === null) problems.ageYears = 'invalidAge';
      else estimated = made;
    }
    problems.since = sinceProblem;
  }
  const refused = Object.entries(problems).filter(([, why]) => why !== undefined);
  const canSave = refused.length === 0 && (mode === 'notRegistered' || chosen !== null) && !saving;

  const names: Record<string, string> = {
    relationship: t('relationshipLabel', "This person is this patient's"),
    since: t('sinceLabel', 'Since (optional)'),
    givenName: t('givenName', 'Given name'),
    familyName: t('familyName', 'Family name'),
    sex: t('sexLabel', 'Sex'),
    birthdate: t('birthdateLabel', 'Birth date'),
    ageYears: t('ageLabel', 'Age'),
  };

  const save = async () => {
    if (!canSave || picked === undefined) return;
    setSaving(true);
    setFailure(null);
    const common = { patientUuid, typeId: picked.typeId, side: picked.side, startDate: since };
    try {
      if (mode === 'registered') {
        if (chosen === null) return;
        await addRegisteredContact({ ...common, contactUuid: chosen.id });
      } else {
        const outcome = await addNewContact(
          {
            givenName: givenName.trim(),
            familyName: familyName.trim(),
            sex: sex as Sex,
            birthdate: birthMode === 'date' ? birthdate : estimated,
            birthdateEstimated: birthMode === 'age',
          },
          common,
        );
        if (outcome.kind !== 'saved') {
          setFailure(outcome);
          setSaving(false);
          return;
        }
      }
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      await closeWorkspace({ discardUnsavedChanges: true });
    } catch {
      setFailure({ kind: 'notSaved' });
      setSaving(false);
    }
  };

  const sexOptions = [
    { value: 'F', label: t('sexF', 'Female') },
    { value: 'M', label: t('sexM', 'Male') },
    { value: 'O', label: t('sexO', 'Other') },
    { value: 'U', label: t('sexU', 'Unknown') },
  ];

  return (
    <Workspace2 title={t('addTitle', 'Add a contact')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="fc-form" data-fc-add-form="" data-mode={mode}>
        <div className="fc-modes">
          <button
            type="button"
            data-fc-mode="registered"
            aria-pressed={mode === 'registered'}
            onClick={() => {
              setMode('registered');
            }}
          >
            {t('modeRegistered', 'Registered here')}
          </button>
          <button
            type="button"
            data-fc-mode="notRegistered"
            aria-pressed={mode === 'notRegistered'}
            onClick={() => {
              setMode('notRegistered');
            }}
          >
            {t('modeNotRegistered', 'Not registered')}
          </button>
        </div>

        {mode === 'registered' ? (
          <div>
            <label className="fc-label" htmlFor="fc-search">
              {t('searchLabel', 'Search by name or identifier')}
            </label>
            <input
              id="fc-search"
              type="text"
              autoComplete="off"
              data-fc-field="search"
              value={search}
              onChange={(e) => {
                touch(setSearch)(e.target.value);
              }}
            />
            {text.length < 2 && (
              <div className="fc-quiet" data-fc-search-short="">
                {t('searchShort', 'Type at least two characters')}
              </div>
            )}
            {searchFailed && (
              <div className="fc-error" data-fc-search-failed="">
                {t('searchFailed', 'The search failed. Try again.')}
              </div>
            )}
            {text.length >= 2 && !searchFailed && found.length === 0 && <div className="fc-quiet">{t('noMatches', 'No patient found.')}</div>}
            {found.length > 0 && (
              <div className="fc-results">
                {found.map((p) => {
                  const listed = listedLabel(p.id);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      className="fc-result"
                      data-fc-result=""
                      data-person={p.id}
                      data-listed={listed}
                      data-selected={String(chosen?.id === p.id)}
                      onClick={() => {
                        touch(setChosen)(p);
                      }}
                    >
                      {[p.name, sexText(p.sex), ageText({ birthdate: p.birthdate, birthdateEstimated: p.birthdateEstimated }, today), p.identifier]
                        .filter((x) => x !== '')
                        .join(' \u00b7 ')}
                      {listed !== '' && <div className="fc-quiet">{t('alreadyListedHint', 'Already listed: {{label}}', { label: listed })}</div>}
                    </button>
                  );
                })}
              </div>
            )}
            {chosen === null && text.length >= 2 && found.length > 0 && <div className="fc-quiet">{t('choosePerson', 'Choose a person from the list.')}</div>}
          </div>
        ) : (
          <>
            <div>
              <label className="fc-label" htmlFor="fc-given">{names.givenName}</label>
              <input
                id="fc-given"
                type="text"
                data-fc-field="givenName"
                value={givenName}
                aria-invalid={problems.givenName !== undefined}
                onChange={(e) => {
                  touch(setGivenName)(e.target.value);
                }}
              />
              <FieldError name="givenName" reason={problems.givenName} />
            </div>
            <div>
              <label className="fc-label" htmlFor="fc-family">{names.familyName}</label>
              <input
                id="fc-family"
                type="text"
                data-fc-field="familyName"
                value={familyName}
                aria-invalid={problems.familyName !== undefined}
                onChange={(e) => {
                  touch(setFamilyName)(e.target.value);
                }}
              />
              <FieldError name="familyName" reason={problems.familyName} />
            </div>
            <div>
              <span className="fc-label">{names.sex}</span>
              <Radios name="sex" value={sex} options={sexOptions} onChange={touch(setSex)} />
              <FieldError name="sex" reason={problems.sex} />
            </div>
            <div>
              <span className="fc-label">{t('birthLabel', 'Birth date, or age in years if the date is not known')}</span>
              <Radios
                name="birthMode"
                value={birthMode}
                options={[
                  { value: 'date', label: t('birthModeDate', 'Birth date') },
                  { value: 'age', label: t('birthModeAge', 'Age') },
                ]}
                onChange={(v) => {
                  touch(setBirthMode)(v as 'date' | 'age');
                }}
              />
              {birthMode === 'date' ? (
                <>
                  <input
                    type="date"
                    data-fc-field="birthdate"
                    value={birthdate}
                    aria-invalid={problems.birthdate !== undefined}
                    onChange={(e) => {
                      touch(setBirthdate)(e.target.value);
                    }}
                  />
                  <FieldError name="birthdate" reason={problems.birthdate} />
                </>
              ) : (
                <>
                  <input
                    type="text"
                    inputMode="decimal"
                    data-fc-field="ageYears"
                    value={ageYears}
                    aria-label={t('ageInYears', 'Age in years')}
                    aria-invalid={problems.ageYears !== undefined}
                    onChange={(e) => {
                      touch(setAgeYears)(e.target.value);
                    }}
                  />
                  <FieldError name="ageYears" reason={problems.ageYears} />
                  {estimated !== '' && (
                    <div className="fc-quiet" data-fc-estimated-birthdate="" data-value={estimated}>
                      {t('estimatedBirthdate', 'Saved as born about {{date}} (estimated).', { date: shortDay(estimated) })}
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}

        <div>
          <label className="fc-label" htmlFor="fc-relationship">
            {mode === 'registered' && chosen !== null
              ? t('relationshipLabelNamed', "{{name}} is this patient's", { name: chosen.name, interpolation: { escapeValue: false } })
              : names.relationship}
          </label>
          <select
            id="fc-relationship"
            data-fc-field="relationship"
            value={relationship}
            aria-invalid={problems.relationship !== undefined && problems.relationship !== 'required'}
            onChange={(e) => {
              touch(setRelationship)(e.target.value);
            }}
          >
            <option value="">{'\u2014'}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {problems.relationship === 'alreadyListed' || (mode === 'notRegistered' && problems.relationship !== undefined) ? (
            <FieldError name="relationship" reason={problems.relationship} />
          ) : null}
        </div>
        <div>
          <label className="fc-label" htmlFor="fc-since">{names.since}</label>
          <input
            id="fc-since"
            type="date"
            data-fc-field="since"
            value={since}
            aria-invalid={sinceProblem !== undefined}
            onChange={(e) => {
              touch(setSince)(e.target.value);
            }}
          />
          <FieldError name="since" reason={problems.since} />
        </div>

        {failure !== null && (
          <p className="fc-red" data-fc-save-failed="">
            {failure.kind === 'personKept'
              ? t('personKept', '{{name}} was saved as a person, but the relationship was not saved.', {
                  name: failure.name,
                  interpolation: { escapeValue: false },
                })
              : mode === 'registered'
                ? t('contactNotAdded', 'The contact was not added. Nothing here is lost: try Save again.')
                : t('nothingSaved', 'Nothing was saved. Nothing here is lost: try Save again.')}
          </p>
        )}
        <Buttons saveAttr="data-fc-save" canSave={canSave} onCancel={() => void closeWorkspace()} onSave={() => void save()} />
      </div>
    </Workspace2>
  );
}

interface EndProps {
  patientUuid: string;
  relationshipId: string;
  name: string;
  label: string;
  startDate: string | null;
}

export function EndWorkspace({ workspaceProps, closeWorkspace }: WorkspaceProps<EndProps>) {
  const { t } = useTranslation();
  const p = workspaceProps;
  const today = todayOnTheCalendar();
  const [date, setDate] = useState(today);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const problem: Reason | undefined = !isDay(date)
    ? 'required'
    : (dateRefusal(date, { today, notBefore: p?.startDate ?? null }) ?? undefined);
  const canSave = problem === undefined && !saving && p !== null;

  const save = async () => {
    if (!canSave || p === null) return;
    setSaving(true);
    setFailed(false);
    try {
      await endRelationship(p.relationshipId, date);
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid: p.patientUuid } }));
      await closeWorkspace({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Workspace2 title={t('endTitle', 'End a relationship')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="fc-form" data-fc-end-form="" data-relationship={p?.relationshipId ?? ''}>
        <div className="fc-summary" data-fc-end-summary="">
          <div>
            <strong>{p?.name ?? ''}</strong>
          </div>
          <div>{t('endRelationshipIs', 'Relationship: {{label}}', { label: p?.label ?? '' })}</div>
          <div>
            {t('endStart', 'Since: {{date}}', { date: p?.startDate === null || p?.startDate === undefined ? '\u2014' : shortDay(p.startDate) })}
          </div>
        </div>
        <div>
          <label className="fc-label" htmlFor="fc-end-date">{t('endedOn', 'Ended on')}</label>
          <input
            id="fc-end-date"
            type="date"
            data-fc-field="endDate"
            value={date}
            aria-invalid={problem !== undefined}
            onChange={(e) => {
              setDate(e.target.value);
              setTouched(true);
              setFailed(false);
            }}
          />
          <FieldError name="endDate" reason={problem} />
        </div>
        <p className="fc-quiet">{t('endKept', 'The relationship is kept, with its end date. It is not deleted.')}</p>
        {failed && (
          <p className="fc-red" data-fc-save-failed="">
            {t('endNotSaved', 'The relationship was not ended. Nothing here is lost: try again.')}
          </p>
        )}
        <Buttons saveAttr="data-fc-end-save" canSave={canSave} onCancel={() => void closeWorkspace()} onSave={() => void save()} />
      </div>
    </Workspace2>
  );
}
