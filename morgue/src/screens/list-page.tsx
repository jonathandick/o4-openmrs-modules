// The Mortuary page: totals, compartments and three tabs. This file decides what is shown; the rules are the
// pure functions of src/clinical/ and every read and change is the data folder's.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { occupancy, totals } from '../clinical/compartments.ts';
import { admittedList, awaitingList, releasedList } from '../clinical/lists.ts';
import { actionsFor } from '../clinical/status.ts';
import { daysHeld, stayBand } from '../clinical/stay.ts';
import { formatDuration, minutesBetween } from '../clinical/time.ts';
import type { Body } from '../clinical/types.ts';
import { admit, release } from '../data/mortuary.ts';
import { dayTime, label, personLine, relationshipText } from './format.ts';
import { AdmitPanel, ReleasePanel, ViewPanel } from './panels.tsx';
import { Band, resetAndRefresh, rowAttributes, Shell, useMortuary } from './workbench.tsx';

type Tab = 'awaiting' | 'admitted' | 'released';
type PanelState = { kind: 'admit' | 'release' | 'view'; id: string } | undefined;

export function ListPage() {
  const { t } = useTranslation();
  const { settings, now, bodies, refresh, options } = useMortuary();
  const [tab, setTab] = useState<Tab>('awaiting');
  const [panel, setPanel] = useState<PanelState>();
  const ready = bodies !== undefined;
  const all = bodies ?? [];
  const lists = { awaiting: awaitingList(all), admitted: admittedList(all, settings.compartments), released: releasedList(all) };
  const sum = totals(all, settings.compartments, now.slice(0, 10));
  const occ = occupancy(all, settings.compartments);
  const tagOf = (id: string) => all.find((b) => b.id === id)?.tagNumber ?? '';
  const compartmentName = (id: string | null) => settings.compartments.find((c) => c.id === id)?.name ?? '';
  const close = () => setPanel(undefined);

  const act = (b: Body, kind: 'admit' | 'release' | 'view') => (
    <button
      type="button"
      key={kind}
      className={kind === 'view' ? undefined : 'mg-primary'}
      {...{ [`data-mg-${kind}`]: '' }}
      onClick={() => setPanel({ kind, id: b.id })}
    >
      {kind === 'admit' ? t('actionAdmit', 'Admit') : kind === 'release' ? t('actionRelease', 'Release') : t('actionView', 'View')}
    </button>
  );
  const actions = (b: Body) => <td className="mg-actions">{actionsFor(b).map((a) => act(b, a))}</td>;
  const person = (b: Body) => (
    <td>
      {b.deceased.name}
      <span className="mg-quiet">{personLine(t, b.deceased)}</span>
    </td>
  );
  const died = (b: Body) => <td>{b.deathAt ? dayTime(t, b.deathAt) : t('noDeathTime', 'Time of death not recorded')}</td>;

  const table = (which: Tab) => {
    const rows = lists[which];
    if (rows.length === 0) {
      const text = which === 'awaiting' ? t('emptyAwaiting', 'No body awaiting admission.') : which === 'admitted' ? t('emptyAdmitted', 'No body held.') : t('emptyReleased', 'No body released.');
      return (
        <div className="mg-empty" data-mg-empty={which}>
          {text}
        </div>
      );
    }
    return (
      <table className="mg-table" data-mg-list={which}>
        <thead>
          <tr>
            {which === 'awaiting' && (
              <>
                <th>{t('colDeceased', 'Deceased')}</th>
                <th>{t('colDied', 'Died')}</th>
                <th>{t('colPlace', 'Place of death')}</th>
                <th>{t('colCause', 'Cause of death')}</th>
                <th>{t('colWaiting', 'Waiting since')}</th>
                <th>{t('colActions', 'Actions')}</th>
              </>
            )}
            {which === 'admitted' && (
              <>
                <th>{t('colCompartment', 'Compartment')}</th>
                <th>{t('colTag', 'Tag')}</th>
                <th>{t('colDeceased', 'Deceased')}</th>
                <th>{t('colDied', 'Died')}</th>
                <th>{t('colAdmitted', 'Admitted')}</th>
                <th>{t('colDays', 'Days held')}</th>
                <th />
                <th>{t('colActions', 'Actions')}</th>
              </>
            )}
            {which === 'released' && (
              <>
                <th>{t('colDeceased', 'Deceased')}</th>
                <th>{t('colAdmitted', 'Admitted')}</th>
                <th>{t('colReleased', 'Released')}</th>
                <th>{t('colDays', 'Days held')}</th>
                <th>{t('colCollector', 'Collected by')}</th>
                <th>{t('colActions', 'Actions')}</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const days = b.admittedAt ? daysHeld(b.admittedAt, which === 'released' && b.releasedAt ? b.releasedAt : now) : 0;
            return (
              <tr key={b.id} {...rowAttributes(b, now)}>
                {which === 'awaiting' && (
                  <>
                    {person(b)}
                    {died(b)}
                    <td>{label(settings.placesOfDeath, b.placeOfDeathId)}</td>
                    <td>{b.cause ?? t('causeNone', 'Not recorded')}</td>
                    <td>
                      {dayTime(t, b.notifiedAt)}
                      <span className="mg-quiet">{formatDuration(minutesBetween(b.notifiedAt, now))}</span>
                    </td>
                  </>
                )}
                {which === 'admitted' && (
                  <>
                    <td>{compartmentName(b.compartmentId)}</td>
                    <td className="mg-mono">{b.tagNumber}</td>
                    {person(b)}
                    {died(b)}
                    <td>{dayTime(t, b.admittedAt ?? '')}</td>
                    <td>
                      <span className="mg-tag" data-band={stayBand(days)}>
                        {t('dayN', 'Day {{n}}', { n: days, interpolation: { escapeValue: false } })}
                      </span>
                    </td>
                    <td>
                      {b.policeCase && (
                        <>
                          <span className="mg-tag" data-tone="red">
                            {t('policeCase', 'Police case')}
                          </span>
                          <span className="mg-quiet">{b.policeReference}</span>
                        </>
                      )}
                    </td>
                  </>
                )}
                {which === 'released' && (
                  <>
                    {person(b)}
                    <td>{dayTime(t, b.admittedAt ?? '')}</td>
                    <td>{dayTime(t, b.releasedAt ?? '')}</td>
                    <td>{' '}{days === 1 ? t('dayHeldOne', '1 day held') : t('daysHeld', '{{count}} days held', { count: days })}{' '}</td>
                    <td>
                      {b.collector?.name}
                      {b.collector && <span className="mg-quiet">{relationshipText(t, b.collector, settings.relationships, settings.otherRelationship)}</span>}
                    </td>
                  </>
                )}
                {actions(b)}
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  };

  const target = panel && bodies ? bodies.find((b) => b.id === panel.id) : undefined;
  let panelView: React.ReactNode = null;
  if (target && panel?.kind === 'admit') {
    panelView = (
      <AdmitPanel
        key={`admit-${target.id}`}
        target={{ id: target.id, name: target.deceased.name, identifier: target.deceased.identifier, deathAt: target.deathAt, placeOfDeathId: target.placeOfDeathId }}
        bodies={all}
        settings={settings}
        now={now}
        onClose={close}
        onSave={async (c) => {
          await admit(target.id, c, options());
          close();
          await refresh();
        }}
      />
    );
  } else if (target && panel?.kind === 'release') {
    panelView = (
      <ReleasePanel
        key={`release-${target.id}`}
        body={target}
        settings={settings}
        now={now}
        onClose={close}
        onSave={async (c) => {
          await release(target.id, c, options());
          close();
          await refresh();
        }}
      />
    );
  } else if (target && panel?.kind === 'view') {
    panelView = <ViewPanel key={`view-${target.id}`} body={target} settings={settings} now={now} onClose={close} onAdmit={() => setPanel({ kind: 'admit', id: target.id })} onRelease={() => setPanel({ kind: 'release', id: target.id })} />;
  }

  const tabs: [Tab, string][] = [
    ['awaiting', t('tabAwaiting', 'Awaiting admission')],
    ['admitted', t('tabAdmitted', 'Admitted')],
    ['released', t('tabReleased', 'Released')],
  ];
  const total = (key: string, name: string, value: number, extra?: React.ReactNode) => (
    <div className="mg-total" data-mg-total={key} data-value={value}>
      <small>{name}</small>
      <strong>{value}</strong>
      {extra}
    </div>
  );

  return (
    <Shell
      page="list"
      state={ready ? 'ready' : 'loading'}
      panel={panelView}
      top={
        <>
          <h2>{t('listTitle', 'Mortuary')}</h2>
          <Band
            text={t('bandList', "This site's backend has no mortuary records. Every body on this page is made up or was admitted in this browser tab, and is kept only in this tab. Nothing is saved to any patient's record.")}
            onReset={() => void resetAndRefresh(refresh, close)}
          />
        </>
      }
    >
      <div className="mg-totals">
        {total('awaiting', t('totalAwaiting', 'Awaiting admission'), sum.awaiting)}
        {total('held', t('totalHeld', 'Held'), sum.held)}
        {total('free', t('totalFree', 'Free places'), sum.free, <span> {t('of', 'of')} <span data-mg-total="places" data-value={sum.places}>{sum.places}</span></span>)}
        {total('released7', t('totalReleased', 'Released in the last 7 days'), sum.releasedLast7Days)}
      </div>
      <div className="mg-comps">
        {occ.map((o) => (
          <div key={o.compartmentId} className="mg-comp" data-mg-compartment={o.compartmentId} data-held={o.held} data-capacity={o.capacity} data-free={o.free} data-state={o.state} data-body-ids={o.bodyIds.join(' ')}>
            <strong>{o.name}</strong>
            <span>{t('heldOf', '{{held}} of {{capacity}} held', { held: o.held, capacity: o.capacity, interpolation: { escapeValue: false } })}</span>
            <div className="mg-bar">
              <span style={{ width: `${o.capacity > 0 ? Math.min(100, (o.held / o.capacity) * 100) : 100}%` }} />
            </div>
            <span className="mg-mono">{o.bodyIds.map(tagOf).join(' · ')}</span>
            <span className="mg-red">{o.state === 'full' ? t('full', 'Full') : o.state === 'over' ? t('overCapacity', 'Over capacity') : ''}{o.state === 'empty' && <span className="mg-quiet">{t('empty', 'Empty')}</span>}</span>
          </div>
        ))}
      </div>
      <div className="mg-tabs" role="tablist">
        {tabs.map(([key, name]) => (
          <button key={key} type="button" role="tab" className="mg-tab" data-mg-tab={key} data-count={lists[key].length} aria-selected={tab === key} onClick={() => setTab(key)}>
            {name}
            <span className="mg-count">{lists[key].length}</span>
          </button>
        ))}
      </div>
      {ready && table(tab)}
    </Shell>
  );
}
