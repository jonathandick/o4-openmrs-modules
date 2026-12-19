// The Family and contacts page in the patient chart's main area. This file decides which state is
// shown; the rules are the pure functions of src/clinical/ and every read is the data folder's.
import React, { useCallback, useEffect, useState } from 'react';
import { ConfigurableLink, launchWorkspace2, useConfig } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { ageOn } from '../clinical/age.ts';
import { contactRole, listContacts, type Contact } from '../clinical/contacts.ts';
import { countedForTesting, inHivCare, testingStatus, type Enrolment, type Testing } from '../clinical/testing.ts';
import {
  readEnrolments,
  readPatientBirth,
  readProgramName,
  readRelationships,
  readResults,
} from '../data/family.ts';
import { missingSettings, type Settings } from '../settings.ts';
import { ADD_WORKSPACE, END_WORKSPACE, SAVED_EVENT, ageText, sexText, shortDay, todayOnTheCalendar } from './format.ts';
import { styles } from './styles.ts';

interface Row {
  contact: Contact;
  identifier: string;
  counted: boolean;
  testing: Testing | null;
}

interface Loaded {
  current: Row[];
  ended: Row[];
  others: string[];
  care: { since: string } | null;
  programName: string;
  counted: number;
  due: number;
  patientUnder15: boolean;
}

type Shown = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; data: Loaded };

async function load(patientUuid: string, settings: Settings, today: string): Promise<Loaded> {
  const [{ relationships, identifiers }, enrolments, birth] = await Promise.all([
    readRelationships(patientUuid),
    readEnrolments(patientUuid, settings.programUuid),
    readPatientBirth(patientUuid),
  ]);
  const { current, ended, others } = listContacts({
    patientId: patientUuid,
    relationships,
    relationshipTypes: settings.relationshipTypes,
    today,
  });
  const care = inHivCare(enrolments, today);
  const patientAge = ageOn({ birthdate: birth.birthdate, estimated: birth.estimated, on: today });
  const patientAgeYears = patientAge === null ? null : patientAge.unit === 'months' ? 0 : patientAge.value;
  const roleTypes = {
    partnerTypes: settings.partnerRelationshipTypes,
    parentChildType: settings.parentChildRelationshipType,
    siblingType: settings.siblingRelationshipType,
  };

  const programName = care === null ? await readProgramName(settings.programUuid).catch(() => '') : '';

  // T0: results and enrolments are read only for counted contacts who are patients here.
  const evidence = new Map<string, { results: Awaited<ReturnType<typeof readResults>>; enrolments: Enrolment[] }>();
  const countedOf = (c: Contact) =>
    care !== null && countedForTesting({ role: contactRole(c, roleTypes), patientAgeYears, current: true, dead: c.person.dead });
  if (care !== null) {
    const toRead = [...new Set(current.filter((c) => countedOf(c) && c.person.isPatient).map((c) => c.person.id))];
    await Promise.all(
      toRead.map(async (id) => {
        const [results, contactEnrolments] = await Promise.all([readResults(id, settings), readEnrolments(id, settings.programUuid)]);
        evidence.set(id, { results, enrolments: contactEnrolments });
      }),
    );
  }
  const rowOf = (c: Contact, isCurrent: boolean): Row => {
    const counted = isCurrent && countedOf(c);
    const seen = evidence.get(c.person.id);
    return {
      contact: c,
      identifier: identifiers[c.person.id] ?? '',
      counted,
      testing: counted
        ? testingStatus({
            isPatient: c.person.isPatient,
            results: seen?.results ?? [],
            enrolments: seen?.enrolments ?? [],
            today,
            retestIntervalMonths: settings.retestIntervalMonths,
          })
        : null,
    };
  };
  const currentRows = current.map((c) => rowOf(c, true));
  return {
    current: currentRows,
    ended: ended.map((c) => rowOf(c, false)),
    others,
    care,
    programName,
    counted: currentRows.filter((r) => r.counted).length,
    due: currentRows.filter((r) => r.testing?.due === true).length,
    patientUnder15: patientAgeYears !== null && patientAgeYears < 15,
  };
}

export function FamilyAndContacts({ patientUuid }: { patientUuid: string }) {
  const { t } = useTranslation();
  const settings = useConfig() as Settings;
  const missing = missingSettings(settings);
  const settingsReady = missing.length === 0;
  const [shown, setShown] = useState<Shown>({ state: 'loading' });

  const read = useCallback(async () => {
    try {
      setShown({ state: 'ready', data: await load(patientUuid, settings, todayOnTheCalendar()) });
    } catch {
      setShown({ state: 'failed' });
    }
  }, [patientUuid, settings]);

  useEffect(() => {
    if (settingsReady) void read();
  }, [settingsReady, read]);

  useEffect(() => {
    if (!settingsReady) return undefined;
    const onSaved = (event: Event) => {
      const who = (event as CustomEvent<{ patientUuid?: string }>).detail?.patientUuid;
      if (who === patientUuid) void read();
    };
    window.addEventListener(SAVED_EVENT, onSaved);
    return () => {
      window.removeEventListener(SAVED_EVENT, onSaved);
    };
  }, [settingsReady, patientUuid, read]);

  const state = !settingsReady ? 'settings-missing' : shown.state;

  return (
    <div className="fc" data-fc="" data-state={state}>
      <style>{styles}</style>
      {state === 'settings-missing' && (
        <>
          <h2>{t('familyAndContacts', 'Family and contacts')}</h2>
          <div className="fc-box" data-fc-settings-missing="">
            <p>{t('settingsMissing', 'Family and contacts is not set up on this site, so nothing is read. These settings have no value:')}</p>
            <ul>
              {missing.map((name) => (
                <li key={name} data-fc-missing-setting={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {state === 'loading' && <p>{t('loading', 'Reading the family and contacts')}</p>}
      {state === 'failed' && (
        <>
          <h2>{t('familyAndContacts', 'Family and contacts')}</h2>
          <p className="fc-red" data-fc-read-failed="">
            {t('readFailed', 'The family and contacts could not be read. Nothing is shown.')}
          </p>
        </>
      )}
      {shown.state === 'ready' && settingsReady && <Ready patientUuid={patientUuid} data={shown.data} />}
    </div>
  );
}

function PersonName({ contact }: { contact: Contact }) {
  const name = contact.person.name;
  if (!contact.person.isPatient) return <>{name}</>;
  return (
    <ConfigurableLink to={`\${openmrsSpaBase}/patient/${contact.person.id}/chart`}>{name}</ConfigurableLink>
  );
}

function Ready({ patientUuid, data }: { patientUuid: string; data: Loaded }) {
  const { t } = useTranslation();
  const today = todayOnTheCalendar();
  const inCare = data.care !== null;
  const dash = '\u2014';

  const rowAttrs = (r: Row) => {
    const c = r.contact;
    const age = ageOn({ birthdate: c.person.birthdate, estimated: c.person.birthdateEstimated, on: today });
    return {
      'data-person': c.person.id,
      'data-type': c.typeId,
      'data-side': c.side,
      'data-label': c.label,
      'data-age-value': age === null ? '' : String(age.value),
      'data-age-unit': age === null ? '' : age.unit,
      'data-age-estimated': String(c.person.birthdateEstimated),
      'data-dead': String(c.person.dead),
      'data-sex': c.person.sex ?? '',
      'data-patient': String(c.person.isPatient),
      'data-identifier': r.identifier,
      'data-start': c.startDate ?? '',
    };
  };
  const ageCell = (c: Contact) => (c.person.dead ? t('died', 'Died') : ageText(c.person, today));
  const patientCell = (r: Row) =>
    r.contact.person.isPatient ? (
      r.identifier === '' ? (
        t('yes', 'Yes')
      ) : (
        `${t('yes', 'Yes')} \u00b7 ${r.identifier}`
      )
    ) : (
      <span className="fc-pill" data-tone="grey">
        {t('notRegistered', 'Not registered')}
      </span>
    );

  const testingCell = (r: Row) => {
    if (!r.counted || r.testing === null) {
      return <em className="fc-quiet">{t('notCounted', 'Not counted for testing')}</em>;
    }
    const x = r.testing;
    const due = x.due ? <span className="fc-pill">{t('due', 'Due')}</span> : null;
    switch (x.status) {
      case 'notRegistered':
        return (
          <>
            {due}
            {t('notRegisteredHere', 'Not registered here')}
            <div className="fc-quiet">{t('registerToTest', 'Register to test')}</div>
          </>
        );
      case 'neverTested':
        return (
          <>
            {due}
            {t('neverTested', 'Never tested')}
          </>
        );
      case 'negative':
        return (
          <>
            {due}
            {x.due
              ? t('negativeDue', 'Negative {{date}} \u00b7 Test due since {{from}}', { date: shortDay(x.resultDate ?? ''), from: shortDay(x.dueFrom ?? '') })
              : t('negativeNext', 'Negative {{date}} \u00b7 Next test from {{from}}', { date: shortDay(x.resultDate ?? ''), from: shortDay(x.dueFrom ?? '') })}
          </>
        );
      case 'inconclusive':
        return (
          <>
            {due}
            {x.due
              ? t('inconclusiveDue', 'Inconclusive {{date}} \u00b7 Retest due since {{from}}', { date: shortDay(x.resultDate ?? ''), from: shortDay(x.dueFrom ?? '') })
              : t('inconclusiveNext', 'Inconclusive {{date}} \u00b7 Retest from {{from}}', { date: shortDay(x.resultDate ?? ''), from: shortDay(x.dueFrom ?? '') })}
          </>
        );
      case 'positive':
        return x.resultDate === null ? (
          <>{t('inCareSince', 'In HIV care since {{date}}', { date: shortDay(x.inCareSince ?? '') })}</>
        ) : (
          <>
            {t('positiveOn', 'Positive {{date}}', { date: shortDay(x.resultDate) })}
            {x.inCareSince !== null && <div className="fc-quiet">{t('inHivCare', 'In HIV care')}</div>}
          </>
        );
    }
  };

  const launchAdd = () => {
    void launchWorkspace2(ADD_WORKSPACE, {
      patientUuid,
      current: data.current.map((r) => ({ person: { id: r.contact.person.id }, typeId: r.contact.typeId, side: r.contact.side, label: r.contact.label })),
    });
  };
  const launchEnd = (r: Row) => {
    void launchWorkspace2(END_WORKSPACE, {
      patientUuid,
      relationshipId: r.contact.relationshipId,
      name: r.contact.person.name,
      label: r.contact.label,
      startDate: r.contact.startDate,
    });
  };

  const plural = (n: number, one: string, other: string) => (n === 1 ? one : other);

  return (
    <>
      <div className="fc-head">
        <h2>{t('familyAndContacts', 'Family and contacts')}</h2>
        <button type="button" className="cds--btn cds--btn--primary" data-fc-add="" onClick={launchAdd}>
          {t('addContact', 'Add a contact')}
        </button>
      </div>

      {data.care !== null && (
        <div
          className="fc-banner"
          data-tone={data.due > 0 ? 'amber' : 'blue'}
          data-fc-testing=""
          data-in-care-since={data.care.since}
          data-counted={data.counted}
          data-due={data.due}
        >
          <strong>
            {data.due > 0
              ? plural(
                  data.due,
                  t('dueLine_one', '{{n}} contact due for an HIV test.', { n: data.due }),
                  t('dueLine_other', '{{n}} contacts due for an HIV test.', { n: data.due }),
                )
              : t('noneDue', 'No contact due for an HIV test.')}
          </strong>{' '}
          {t('inCareSinceLine', 'In HIV care since {{date}}', { date: shortDay(data.care.since) })} {'\u00b7'}{' '}
          {plural(
            data.counted,
            t('countedLine_one', '{{n}} contact counted for testing', { n: data.counted }),
            t('countedLine_other', '{{n}} contacts counted for testing', { n: data.counted }),
          )}
          {': '}
          {data.patientUnder15
            ? t('whoIsCountedChild', 'partners and children of any age, and parents and siblings while the patient is under 15.')
            : t('whoIsCounted', 'partners and children of any age.')}{' '}
          {t('offerTesting', "Offer testing through the site's index testing service.")}
        </div>
      )}

      <h3>{t('current', 'Current')}</h3>
      {data.current.length === 0 ? (
        <p className="fc-empty" data-fc-contacts-empty="">
          {t('noContacts', 'No family members or contacts recorded.')}
        </p>
      ) : (
        <table className="fc-table" data-fc-contacts="">
          <thead>
            <tr>
              <th>{t('colName', 'Name')}</th>
              <th>{t('colRelationship', 'Relationship')}</th>
              <th>{t('colAge', 'Age')}</th>
              <th>{t('colSex', 'Sex')}</th>
              <th>{t('colPatientHere', 'Patient here')}</th>
              <th>{t('colSince', 'Since')}</th>
              {inCare && <th>{t('colHivTesting', 'HIV testing')}</th>}
              <th />
            </tr>
          </thead>
          <tbody>
            {data.current.map((r) => (
              <tr
                key={r.contact.relationshipId}
                data-fc-contact=""
                data-relationship={r.contact.relationshipId}
                {...rowAttrs(r)}
                {...(inCare && r.testing !== null
                  ? {
                      'data-counted': 'true',
                      'data-status': r.testing.status,
                      'data-result-date': r.testing.resultDate ?? '',
                      'data-in-care-since': r.testing.inCareSince ?? '',
                      'data-due-from': r.testing.dueFrom ?? '',
                      'data-due': String(r.testing.due),
                    }
                  : inCare
                    ? { 'data-counted': 'false' }
                    : {})}
              >
                <td>
                  <PersonName contact={r.contact} />
                </td>
                <td>{r.contact.label}</td>
                <td>{ageCell(r.contact)}</td>
                <td>{sexText(r.contact.person.sex)}</td>
                <td>{patientCell(r)}</td>
                <td>{r.contact.startDate === null ? dash : shortDay(r.contact.startDate)}</td>
                {inCare && <td>{testingCell(r)}</td>}
                <td>
                  <button
                    type="button"
                    className="cds--btn cds--btn--tertiary cds--btn--sm"
                    data-fc-end-action=""
                    onClick={() => {
                      launchEnd(r);
                    }}
                  >
                    {t('end', 'End')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {data.ended.length > 0 && (
        <>
          <h3>{t('endedRelationships', 'Ended relationships')}</h3>
          <table className="fc-table" data-fc-ended="">
            <thead>
              <tr>
                <th>{t('colName', 'Name')}</th>
                <th>{t('colRelationship', 'Relationship')}</th>
                <th>{t('colAge', 'Age')}</th>
                <th>{t('colSex', 'Sex')}</th>
                <th>{t('colPatientHere', 'Patient here')}</th>
                <th>{t('colSince', 'Since')}</th>
                <th>{t('colEnded', 'Ended')}</th>
              </tr>
            </thead>
            <tbody>
              {data.ended.map((r) => (
                <tr
                  key={r.contact.relationshipId}
                  data-fc-ended-contact=""
                  data-relationship={r.contact.relationshipId}
                  {...rowAttrs(r)}
                  data-end={r.contact.endDate ?? ''}
                >
                  <td>
                    <PersonName contact={r.contact} />
                  </td>
                  <td>{r.contact.label}</td>
                  <td>{ageCell(r.contact)}</td>
                  <td>{sexText(r.contact.person.sex)}</td>
                  <td>{patientCell(r)}</td>
                  <td>{r.contact.startDate === null ? dash : shortDay(r.contact.startDate)}</td>
                  <td>{r.contact.endDate === null ? dash : shortDay(r.contact.endDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {data.others.length > 0 && (
        <p className="fc-quiet" data-fc-others="" data-count={data.others.length}>
          {plural(
            data.others.length,
            t('othersLine_one', '{{n}} other relationship of this patient ({{labels}}) not listed here.', {
              n: data.others.length,
              labels: data.others.join(', '),
              interpolation: { escapeValue: false },
            }),
            t('othersLine_other', '{{n}} other relationships of this patient ({{labels}}) not listed here.', {
              n: data.others.length,
              labels: data.others.join(', '),
              interpolation: { escapeValue: false },
            }),
          )}
        </p>
      )}

      {data.care === null ? (
        <p className="fc-quiet" data-fc-testing-off="">
          {t(
            'testingOff',
            'HIV testing of contacts is shown when this patient is in HIV care (an open enrolment in "{{programme}}").',
            { programme: data.programName, interpolation: { escapeValue: false } },
          )}
        </p>
      ) : (
        <p className="fc-quiet" data-fc-rules-note="">
          {t(
            'rulesNote',
            "Who is counted and when a test is due: the module's demonstration rules, from WHO's HIV testing guidelines; not verified by the project owner.",
          )}
        </p>
      )}
    </>
  );
}
