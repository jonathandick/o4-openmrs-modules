// "Mortuary" in the patient chart: the patient's death as the backend records it, and the patient's mortuary
// record. The patient is the chart's patient as the framework gives them. Nothing is saved to the backend.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { usePatient } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { chartActions, chartState, deathShown } from '../clinical/chart.ts';
import { daysHeld, stayBand } from '../clinical/stay.ts';
import type { Body, Death, Patient } from '../clinical/types.ts';
import { admit, admitFromChart, bodyOfPatient, release } from '../data/mortuary.ts';
import { readDeath } from '../data/death.ts';
import { dayTime, relationshipText, SEX } from './format.ts';
import { AdmitPanel, ReleasePanel } from './panels.tsx';
import { Band, resetAndRefresh, rowAttributes, Shell, useMortuary } from './workbench.tsx';

interface FhirPatient {
  gender?: string;
  birthDate?: string;
  name?: { given?: string[]; family?: string }[];
  identifier?: { use?: string; value?: string }[];
}

function toPatient(patient: FhirPatient | null | undefined, uuid: string | undefined): Patient | undefined {
  if (!patient || !uuid) return undefined;
  const name = patient.name?.[0];
  const identifier = patient.identifier?.find((i) => i.use === 'usual') ?? patient.identifier?.[0];
  return {
    uuid,
    name: [...(name?.given ?? []), name?.family ?? ''].join(' ').trim(),
    identifier: identifier?.value ?? '',
    sex: SEX[patient.gender ?? 'unknown'] ?? 'U',
    birthDate: patient.birthDate ?? null,
  };
}

type DeathState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; death: Death };

export function ChartPage() {
  const { t } = useTranslation();
  const { patient, patientUuid } = usePatient();
  const { settings, now, refresh, options, bodies } = useMortuary();
  const who = useMemo(() => toPatient(patient as FhirPatient | undefined, patientUuid ?? undefined), [patient, patientUuid]);
  const [death, setDeath] = useState<DeathState>({ kind: 'loading' });
  const [body, setBody] = useState<Body | null | undefined>();
  const [panel, setPanel] = useState<'admitChart' | 'admit' | 'release' | undefined>();
  const close = () => setPanel(undefined);

  useEffect(() => {
    if (!patientUuid) return;
    let live = true;
    setDeath({ kind: 'loading' });
    readDeath(patientUuid).then(
      (d) => live && setDeath({ kind: 'ready', death: d }),
      () => live && setDeath({ kind: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [patientUuid]);
  const loadBody = useCallback(async () => {
    if (patientUuid) setBody(await bodyOfPatient(patientUuid));
  }, [patientUuid]);
  useEffect(() => {
    void loadBody();
  }, [loadBody, bodies]);
  const reload = async () => {
    await refresh();
    await loadBody();
  };

  const ready = body !== undefined && who !== undefined && bodies !== undefined && death.kind !== 'loading';
  const state = !ready ? 'loading' : death.kind === 'error' ? 'error' : 'ready';
  const readDeathValue = death.kind === 'ready' ? death.death : undefined;
  const shown = readDeathValue ? deathShown(readDeathValue) : undefined;
  const chart = readDeathValue ? chartState(readDeathValue, body ?? null) : undefined;
  const actions = chart ? chartActions(chart.state) : [];

  let panelView: React.ReactNode = null;
  if (ready && readDeathValue && who) {
    if (panel === 'admitChart') {
      panelView = (
        <AdmitPanel
          key="admit-chart"
          target={{ id: null, name: who.name, identifier: who.identifier, deathAt: readDeathValue.deathAt, placeOfDeathId: null }}
          bodies={bodies ?? []}
          settings={settings}
          now={now}
          onClose={close}
          onSave={async (c) => {
            await admitFromChart(who, readDeathValue, c, options());
            close();
            await reload();
          }}
        />
      );
    } else if (panel === 'admit' && body) {
      panelView = (
        <AdmitPanel
          key="admit-body"
          target={{ id: body.id, name: body.deceased.name, identifier: body.deceased.identifier, deathAt: body.deathAt, placeOfDeathId: body.placeOfDeathId }}
          bodies={bodies ?? []}
          settings={settings}
          now={now}
          onClose={close}
          onSave={async (c) => {
            
            await admit(body.id, c, options());
            close();
            await reload();
          }}
        />
      );
    } else if (panel === 'release' && body) {
      panelView = (
        <ReleasePanel
          key="release-body"
          body={body}
          settings={settings}
          now={now}
          onClose={close}
          onSave={async (c) => {
            await release(body.id, c, options());
            close();
            await reload();
          }}
        />
      );
    }
  }

  const days = body?.admittedAt ? daysHeld(body.admittedAt, body.status === 'released' && body.releasedAt ? body.releasedAt : now) : 0;
  const compartment = settings.compartments.find((x) => x.id === body?.compartmentId)?.name ?? '';

  return (
    <Shell
      page="chart"
      state={state}
      panel={panelView}
      top={
        <>
          <div className="mg-head">
            <h2>{t('chartTitle', 'Mortuary')}</h2>
          </div>
          <Band
            text={t('bandChart', "Mortuary records are kept only in this browser tab. Nothing is saved to this patient's record. The death shown is read from the patient's record.")}
            onReset={() => void resetAndRefresh(reload, close)}
          />
        </>
      }
    >
      {state === 'error' && (
        <div className="mg-error-box" data-mg-chart-error="">
          {t('deathError', "Could not read this patient's record of death. Nothing can be recorded here until it is read.")}
        </div>
      )}
      {state === 'ready' && shown && chart && (
        <>
          <section data-mg-death="" data-dead={shown.dead ? 'true' : 'false'} data-death-at={shown.deathAt ?? ''} data-cause={shown.cause ?? ''}>
            <h3>{t('deathHeading', 'The death, as recorded')}</h3>
            {shown.dead ? (
              <>
                <p>{shown.deathAt ? t('diedAt', 'Died {{time}}', { time: dayTime(t, shown.deathAt), interpolation: { escapeValue: false } }) : t('noDeathTime', 'Time of death not recorded')}</p>
                <p>{shown.cause ? t('causeIs', 'Cause: {{cause}}', { cause: shown.cause, interpolation: { escapeValue: false } }) : t('causeNotRecorded', 'Cause not recorded')}</p>
              </>
            ) : (
              <p>{t('notDeceasedShort', 'Not recorded as deceased.')}</p>
            )}
          </section>
          {chart.deathMismatch && (
            <div className="mg-notice" data-mg-death-mismatch="">
              {t('mismatch', "This patient's record no longer says they have died. Check the record before releasing the body.")}
            </div>
          )}
          <section data-mg-chart-state="" data-state={chart.state}>
            <h3>{t('recordHeading', 'The mortuary record')}</h3>
            {chart.state === 'notDeceased' && <p>{t('notDeceased', 'This patient is not recorded as deceased. A body is admitted to the mortuary only for a patient whose record says they have died.')}</p>}
            {chart.state === 'notInMortuary' && <p>{t('notInMortuary', 'Not in the mortuary.')}</p>}
            {body && (
              <table className="mg-table" data-mg-list="patient">
                <thead>
                  <tr>
                    <th>{t('colStatus', 'Status')}</th>
                    <th>{t('colCompartment', 'Compartment')}</th>
                    <th>{t('colTag', 'Tag')}</th>
                    <th>{t('colAdmitted', 'Admitted')}</th>
                    <th>{t('colDays', 'Days held')}</th>
                    <th>{t('colReleased', 'Released')}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr {...rowAttributes(body, now)}>
                    <td>{body.status === 'admitted' ? t('statusAdmitted', 'Admitted') : body.status === 'released' ? t('statusReleased', 'Released') : t('statusAwaiting', 'Awaiting admission')}</td>
                    <td>{compartment}</td>
                    <td className="mg-mono">{body.tagNumber}</td>
                    <td>
                      {body.admittedAt && t('notifiedBy', '{{time}} by {{by}}', { time: dayTime(t, body.admittedAt), by: body.admittedBy ?? '', interpolation: { escapeValue: false } })}
                      {body.policeCase && (
                        <span className="mg-quiet">
                          <span className="mg-tag" data-tone="red">
                            {t('policeCase', 'Police case')}
                          </span>{' '}
                          {body.policeReference}
                        </span>
                      )}
                    </td>
                    <td>
                      {body.status === 'admitted' && (
                        <span className="mg-tag" data-band={stayBand(days)}>
                          {t('dayN', 'Day {{n}}', { n: days, interpolation: { escapeValue: false } })}
                        </span>
                      )}
                      {body.status === 'released' && (days === 1 ? t('dayHeldOne', '1 day held') : t('daysHeld', '{{count}} days held', { count: days, interpolation: { escapeValue: false } }))}
                    </td>
                    <td>
                      {body.status === 'released' && body.releasedAt && (
                        <>
                          {t('notifiedBy', '{{time}} by {{by}}', { time: dayTime(t, body.releasedAt), by: body.releasedBy ?? '', interpolation: { escapeValue: false } })}
                          {body.collector && (
                            <span className="mg-quiet">
                              {t('collectedByLine', 'Collected by {{name}}', { name: body.collector.name, interpolation: { escapeValue: false } })} · {relationshipText(t, body.collector, settings.relationships, settings.otherRelationship)} · {body.collector.idNumber} · {body.collector.phone}
                            </span>
                          )}
                          {body.permitNumber && <span className="mg-quiet">{t('permitLine', 'Burial permit {{permit}}', { permit: body.permitNumber, interpolation: { escapeValue: false } })}</span>}
                        </>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
            <div className="mg-actions">
              {actions.includes('admitToMortuary') && (
                <button type="button" className="mg-primary" data-mg-admit-to-mortuary="" onClick={() => setPanel('admitChart')}>
                  {t('admitToMortuary', 'Admit to mortuary')}
                </button>
              )}
              {actions.includes('admit') && (
                <button type="button" className="mg-primary" data-mg-admit="" onClick={() => setPanel('admit')}>
                  {t('actionAdmit', 'Admit')}
                </button>
              )}
              {actions.includes('release') && (
                <button type="button" className="mg-primary" data-mg-release="" onClick={() => setPanel('release')}>
                  {t('releaseBody', 'Release body')}
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </Shell>
  );
}
