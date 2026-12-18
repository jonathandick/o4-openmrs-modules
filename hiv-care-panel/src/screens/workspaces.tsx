// "Enrol in HIV care" and "Discontinue": the two forms, in the patient chart's side panel (O3's
// workspace; the framework's public `Workspace2`). A form that has been touched reports unsaved
// changes, so O3 asks before it is thrown away. Nothing is saved until the button is pressed; a
// refused save leaves the form as it was.
import React, { useEffect, useState } from 'react';
import { useConfig, useSession, Workspace2 } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { refuseDiscontinueDate, refuseEnrolDate, type DateRefusal } from '../clinical/enrolment.ts';
import {
  discontinue,
  enrol,
  programName,
  readBirthDate,
  readLocations,
  readReasons,
  type Location,
} from '../data/hiv-care.ts';
import type { Settings } from '../settings.ts';
import { todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

/** Told to the page after a save, so a page that is open reads again. */
export const SAVED_EVENT = 'hiv-care:saved';

interface WorkspaceProps<P> {
  workspaceProps: P | null;
  closeWorkspace: (options?: { closeWindow?: boolean; discardUnsavedChanges?: boolean }) => Promise<boolean>;
}

function Refusal({ field, reason }: { field: string; reason: DateRefusal | undefined }) {
  const { t } = useTranslation();
  if (reason === undefined) return null;
  const text: Record<DateRefusal, string> = {
    future: t('dateFuture', 'The date cannot be in the future.'),
    beforeBirth: t('dateBeforeBirth', "The date cannot be before the patient's birth date."),
    beforeEnrolment: t('dateBeforeEnrolment', 'The date cannot be before the enrolment date.'),
    missing: t('dateMissing', 'Give a date.'),
  };
  return (
    <div className="hcp-error" data-hiv-care-field-error={field} data-reason={reason}>
      {text[reason]}
    </div>
  );
}

export function EnrolWorkspace({
  workspaceProps,
  closeWorkspace,
}: WorkspaceProps<{ patientUuid: string }>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const session = useSession();
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const today = todayOnTheCalendar();
  const [date, setDate] = useState(today);
  const [locationUuid, setLocationUuid] = useState<string>(session?.sessionLocation?.uuid ?? '');
  const [locations, setLocations] = useState<Location[]>([]);
  const [program, setProgram] = useState('');
  const [birthDate, setBirthDate] = useState<string | undefined>();
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const [l, p, b] = await Promise.all([readLocations(), programName(settings.programUuid), readBirthDate(patientUuid)]);
        if (!current) return;
        setLocations(l);
        setProgram(p);
        setBirthDate(b);
      } catch {
        // The form stays usable with what it has; a missing birth date only means the date is not compared.
      }
    })();
    return () => {
      current = false;
    };
  }, [patientUuid, settings.programUuid]);

  useEffect(() => {
    if (locationUuid === '' && session?.sessionLocation?.uuid) setLocationUuid(session.sessionLocation.uuid);
  }, [session, locationUuid]);

  const refusal = refuseEnrolDate(date, today, birthDate);
  const save = async () => {
    if (refusal !== undefined || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await enrol({ patientUuid, programUuid: settings.programUuid, date, locationUuid });
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      await closeWorkspace({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Workspace2 title={t('enrolTitle', 'Enrol in HIV care')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="hcp-form" data-hiv-care-enrol-form="">
        <div>
          <label>{t('programme', 'Programme')}</label>
          <div className="hcp-fixed">{program}</div>
          <div className="hcp-quiet">{t('setBySite', 'Set by the site.')}</div>
        </div>
        <div>
          <label htmlFor="hcp-date-enrolled">{t('dateEnrolled', 'Date enrolled')}</label>
          <input
            id="hcp-date-enrolled"
            type="date"
            data-hiv-care-field="dateEnrolled"
            value={date}
            aria-invalid={refusal !== undefined}
            onChange={(e) => {
              setDate(e.target.value);
              setTouched(true);
            }}
          />
          <Refusal field="dateEnrolled" reason={refusal} />
        </div>
        <div>
          <label htmlFor="hcp-location">{t('location', 'Location')}</label>
          <select
            id="hcp-location"
            data-hiv-care-field="location"
            value={locationUuid}
            onChange={(e) => {
              setLocationUuid(e.target.value);
              setTouched(true);
            }}
          >
            {locations.map((l) => (
              <option key={l.uuid} value={l.uuid}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        {failed && (
          <p className="hcp-red" data-hiv-care-save-failed="">
            {t('enrolNotSaved', 'The enrolment was not saved. Nothing here is lost: try Enrol again.')}
          </p>
        )}
        <div className="hcp-buttons">
          <button type="button" className="cds--btn cds--btn--secondary" onClick={() => void closeWorkspace()}>
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="button"
            className="cds--btn cds--btn--primary"
            data-hiv-care-enrol-save=""
            disabled={refusal !== undefined || saving || locationUuid === ''}
            onClick={() => void save()}
          >
            {t('enrol', 'Enrol')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}

export function DiscontinueWorkspace({
  workspaceProps,
  closeWorkspace,
}: WorkspaceProps<{ patientUuid: string; enrolmentId: string; enrolled: string }>) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const patientUuid = workspaceProps?.patientUuid ?? '';
  const enrolmentId = workspaceProps?.enrolmentId ?? '';
  const enrolled = workspaceProps?.enrolled ?? '';
  const today = todayOnTheCalendar();
  const [date, setDate] = useState(today);
  const [reasonId, setReasonId] = useState('');
  const [reasons, setReasons] = useState<{ uuid: string; name: string }[]>([]);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const r = await readReasons(settings.discontinuationReasons ?? []);
        if (current) setReasons(r);
      } catch {
        // No reasons are offered; the reason is optional.
      }
    })();
    return () => {
      current = false;
    };
  }, [settings.discontinuationReasons]);

  const refusal = refuseDiscontinueDate(date, today, enrolled);
  const save = async () => {
    if (refusal !== undefined || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await discontinue({ enrolmentId, date, reasonId: reasonId || undefined });
      window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { patientUuid } }));
      await closeWorkspace({ discardUnsavedChanges: true });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Workspace2 title={t('discontinueTitle', 'Discontinue HIV care')} hasUnsavedChanges={touched}>
      <style>{styles}</style>
      <div className="hcp-form" data-hiv-care-discontinue-form="">
        <div>
          <label htmlFor="hcp-date-completed">{t('dateDiscontinued', 'Date discontinued')}</label>
          <input
            id="hcp-date-completed"
            type="date"
            data-hiv-care-field="dateCompleted"
            value={date}
            aria-invalid={refusal !== undefined}
            onChange={(e) => {
              setDate(e.target.value);
              setTouched(true);
            }}
          />
          <Refusal field="dateCompleted" reason={refusal} />
        </div>
        {reasons.length > 0 && (
          <div>
            <label htmlFor="hcp-reason">{t('reason', 'Reason (optional)')}</label>
            <select
              id="hcp-reason"
              data-hiv-care-field="reason"
              value={reasonId}
              onChange={(e) => {
                setReasonId(e.target.value);
                setTouched(true);
              }}
            >
              <option value="">{t('noReason', 'No reason given')}</option>
              {reasons.map((r) => (
                <option key={r.uuid} value={r.uuid}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {failed && (
          <p className="hcp-red" data-hiv-care-save-failed="">
            {t('discontinueNotSaved', 'The enrolment was not discontinued. Nothing here is lost: try Discontinue again.')}
          </p>
        )}
        <div className="hcp-buttons">
          <button type="button" className="cds--btn cds--btn--secondary" onClick={() => void closeWorkspace()}>
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="button"
            className="cds--btn cds--btn--danger"
            data-hiv-care-discontinue-save=""
            disabled={refusal !== undefined || saving}
            onClick={() => void save()}
          >
            {t('discontinue', 'Discontinue')}
          </button>
        </div>
      </div>
    </Workspace2>
  );
}
