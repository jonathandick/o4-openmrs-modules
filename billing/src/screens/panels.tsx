// The side panel on the right of each page: new bill, a bill, a payment and a waiver. One panel set serves both
// pages. A half-filled panel is lost when the user leaves the page; Close closes it without asking.
// The rules are the pure functions of src/clinical/; every read and save is the data folder's.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { actionsFor, billFigures } from '../clinical/bill.ts';
import { formatMoney, parseAmount, toDecimalString } from '../clinical/money.ts';
import { newBillRefusals, parseQuantity } from '../clinical/new-bill.ts';
import { payerToSave, readPayer } from '../clinical/payer.ts';
import { paymentRefusals } from '../clinical/payment.ts';
import { paymentModesOffered, priceList, unitPrice } from '../clinical/price.ts';
import type { Bill, PayerKind, PaymentMode, Refusal, Service } from '../clinical/types.ts';
import { waiverRefusals, waiverToSave } from '../clinical/waiver.ts';
import { createBill, recordPayment, waiveBill } from '../data/bills.ts';
import { listPaymentModes, listServices } from '../data/price-list.ts';
import { setPayer } from '../data/visit.ts';
import type { ActiveVisit } from '../data/visit.ts';
import type { Settings } from '../settings.ts';
import { dayTime } from './format.ts';
import { StatusTag } from './workbench.tsx';

function Frame({ name, id, title, onClose, children }: { name: string; id: string; title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <aside className="bl-panel" data-bl-panel={name} data-bill-uuid={id} aria-label={title}>
      <header>
        <span>{title}</span>
        <button type="button" aria-label={t('closeIcon', 'Close panel')} onClick={onClose}>
          ✕
        </button>
      </header>
      <div className="bl-panel-body">{children}</div>
    </aside>
  );
}

function useRefusalText() {
  const { t } = useTranslation();
  return (r: Refusal, extra: { balanceText?: string }) => {
    const isQuantity = r.field.endsWith('.quantity');
    switch (r.reason) {
      case 'required':
        return t('refRequired', 'Required.');
      case 'invalid':
        if (isQuantity) return t('refQuantity', 'A whole number from 1 to 99.');
        if (r.field === 'amount') return t('refAmount', 'Not an amount: digits, with up to two after the point.');
        if (r.field === 'scheme') return t('refScheme', 'Not one of the insurance schemes.');
        return t('refReason', 'Not one of the reasons.');
      case 'noPrice':
        return t('refNoPrice', 'No price for this payer.');
      case 'duplicate':
        return t('refDuplicate', 'Already on this bill.');
      case 'notOffered':
        return t('refNotOffered', 'Not offered for this bill.');
      case 'zero':
        return t('refZero', 'Must be more than 0.');
      case 'overBalance':
        return t('refOverBalance', 'More than the balance of {{balance}}.', { balance: extra.balanceText ?? '', interpolation: { escapeValue: false } });
      case 'nothingDue':
        return t('refNothingDue', 'Nothing is due on this bill.');
      case 'alreadyWaived':
        return t('refAlreadyWaived', 'This bill has a waiver already.');
      default:
        return t('refNoVisit', 'The patient has no active visit.');
    }
  };
}

function FieldError({ field, refusals, balanceText }: { field: string; refusals: Refusal[]; balanceText?: string }) {
  const text = useRefusalText();
  const r = refusals.find((x) => x.field === field);
  if (!r) return null;
  return (
    <div className="bl-error" data-bl-field-error={field} data-reason={r.reason} data-with={r.with}>
      {text(r, { balanceText })}
    </div>
  );
}

function Buttons({ saveText, canSave, busy, onSave, onClose }: { saveText: string; canSave: boolean; busy: boolean; onSave: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="bl-buttons">
      <button type="button" className="bl-primary" data-bl-save="" disabled={!canSave || busy} onClick={onSave}>
        {saveText}
      </button>
      <button type="button" data-bl-close="" onClick={onClose}>
        {t('close', 'Close')}
      </button>
    </div>
  );
}

function SaveError({ error }: { error: Error | undefined }) {
  const { t } = useTranslation();
  if (!error) return null;
  const text =
    error.name === 'WaiverNotApproved'
      ? t('saveWaiverNotApproved', 'The waiver was recorded but not approved, so it does not count yet. Close this panel and open the bill again.')
      : error.name === 'PayerSavedOnly'
        ? t('savePayerOnly', 'The payer was saved to the visit; the bill was not created.')
        : t('saveFailed', 'Could not save. Nothing was changed.');
  return (
    <p className="bl-error" data-bl-save-error="" data-name={error.name}>
      {text}
    </p>
  );
}

const invalid = (refusals: Refusal[], field: string) => (refusals.some((r) => r.field === field) ? 'true' : undefined);

// ---------------------------------------------------------------- New bill

interface PatientInfo {
  uuid: string;
  name: string;
  identifier: string;
}

export function NewBillPanel({ patient, visit, settings, onCreated, onClose }: { patient: PatientInfo; visit: ActiveVisit; settings: Settings; onCreated: (bill: Bill) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [services, setServices] = useState<Service[] | undefined>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [payerKind, setPayerKind] = useState<'cash' | 'insurance' | null>(null);
  const [scheme, setScheme] = useState('');
  const [memberNumber, setMemberNumber] = useState('');
  const [lines, setLines] = useState<{ serviceUuid: string; quantity: string }[]>([{ serviceUuid: '', quantity: '1' }]);
  const [error, setError] = useState<Error | undefined>();
  const [busy, setBusy] = useState(false);
  const money = (minor: number) => formatMoney(minor, settings.currency);

  useEffect(() => {
    let live = true;
    listServices().then(
      (s) => live && setServices(s),
      () => live && setLoadFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const visitPayer = readPayer(visit.attributes, settings);
  const effective: PayerKind = visitPayer.kind !== 'notSet' ? visitPayer.kind : (payerKind ?? 'notSet');
  const all = services ?? [];
  const candidate = { payerKind, scheme, memberNumber, lines: lines.map((l) => ({ serviceUuid: l.serviceUuid || null, quantity: l.quantity })) };
  const refusals = newBillRefusals(candidate, { visitUuid: visit.uuid, visitPayer, services: all, settings });
  const offered = priceList(all, effective, settings);
  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setError(undefined);
    setter(v);
  };
  const setLine = (i: number, more: Partial<{ serviceUuid: string; quantity: string }>) => {
    setError(undefined);
    setLines(lines.map((l, k) => (k === i ? { ...l, ...more } : l)));
  };

  const priced = lines.map((l, i) => {
    const service = all.find((s) => s.uuid === l.serviceUuid);
    const price = service ? unitPrice(service, effective, settings) : null;
    const refused = refusals.some((r) => r.field === `lines.${i}.service` || r.field === `lines.${i}.quantity`);
    const quantity = parseQuantity(l.quantity);
    const countable = Boolean(service && price && !refused && quantity !== null);
    return { service, price, quantity, total: countable ? price!.amount * quantity! : 0 };
  });
  const total = priced.reduce((sum, p) => sum + p.total, 0);

  const save = async () => {
    setBusy(true);
    setError(undefined);
    let payerSaved = false;
    try {
      if (visitPayer.kind === 'notSet') {
        await setPayer(visit.uuid, payerToSave({ payerKind: payerKind as 'cash' | 'insurance', scheme: scheme.trim(), memberNumber: memberNumber.trim() }, settings));
        payerSaved = true;
      }
      const bill = await createBill({
        patientUuid: patient.uuid,
        visitUuid: visit.uuid,
        cashPointUuid: settings.cashPointUuid,
        lines: priced.flatMap((p) => (p.service && p.price && p.quantity !== null ? [{ serviceUuid: p.service.uuid, priceUuid: p.price.priceUuid, priceName: p.price.priceName, unitPrice: p.price.amount, quantity: p.quantity }] : [])),
      });
      onCreated(bill);
    } catch (e) {
      if (payerSaved) {
        const partial = new Error('The payer was saved to the visit; the bill was not created.');
        partial.name = 'PayerSavedOnly';
        setError(partial);
      } else setError(e as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame name="new" id="" title={t('newBillTitle', 'New bill')} onClose={onClose}>
      <div className="bl-summary">
        <strong>{patient.name}</strong> · {patient.identifier}
        <div>{t('visitSince', 'Visit since {{time}}', { time: dayTime(t, visit.startedAt), interpolation: { escapeValue: false } })}</div>
      </div>
      {visitPayer.kind === 'notSet' ? (
        <>
          <fieldset data-bl-field="payer" aria-invalid={invalid(refusals, 'payer')} className="bl-radios">
            <legend>{t('fieldPayer', 'Payer')}</legend>
            {(['cash', 'insurance'] as const).map((kind) => (
              <label key={kind}>
                <input type="radio" name="bl-payer" value={kind} checked={payerKind === kind} onChange={() => touch(setPayerKind)(kind)} />
                {kind === 'cash' ? t('payerCash', 'Cash') : t('payerInsurance', 'Insurance')}
              </label>
            ))}
            <FieldError field="payer" refusals={refusals} />
          </fieldset>
          {payerKind === 'insurance' && (
            <>
              <div>
                <label htmlFor="bl-scheme">{t('fieldScheme', 'Insurance scheme')}</label>
                <select id="bl-scheme" data-bl-field="scheme" aria-invalid={invalid(refusals, 'scheme')} value={scheme} onChange={(e) => touch(setScheme)(e.target.value)}>
                  <option value="" />
                  {settings.insuranceSchemes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <FieldError field="scheme" refusals={refusals} />
              </div>
              <div>
                <label htmlFor="bl-member">{t('fieldMember', 'Member number')}</label>
                <input id="bl-member" type="text" data-bl-field="memberNumber" aria-invalid={invalid(refusals, 'memberNumber')} value={memberNumber} onChange={(e) => touch(setMemberNumber)(e.target.value)} />
                <FieldError field="memberNumber" refusals={refusals} />
              </div>
            </>
          )}
        </>
      ) : (
        <div data-bl-payer-set="" data-kind={visitPayer.kind}>
          {t('payerLabel', 'Payer')}: {visitPayer.kind === 'cash' ? t('payerCash', 'Cash') : `${t('payerInsurance', 'Insurance')} · ${visitPayer.scheme ?? ''} · ${t('memberWord', 'member')} ${visitPayer.memberNumber ?? ''}`}
        </div>
      )}
      {loadFailed && <p className="bl-error">{t('priceListFailed', 'Could not read the price list.')}</p>}
      <FieldError field="lines" refusals={refusals} />
      {lines.map((line, i) => {
        const p = priced[i]!;
        return (
          <div className="bl-line" key={i} data-bl-new-line="" data-index={i}>
            <div>
              <label htmlFor={`bl-service-${i}`}>{t('fieldService', 'Service')}</label>
              <select id={`bl-service-${i}`} data-bl-field={`lines.${i}.service`} aria-invalid={invalid(refusals, `lines.${i}.service`)} value={line.serviceUuid} onChange={(e) => setLine(i, { serviceUuid: e.target.value })}>
                <option value="" />
                {offered.map((s) => (
                  <option key={s.uuid} value={s.uuid}>
                    {s.name}
                  </option>
                ))}
              </select>
              <FieldError field={`lines.${i}.service`} refusals={refusals} />
            </div>
            <div>
              <label htmlFor={`bl-quantity-${i}`}>{t('fieldQuantity', 'Quantity')}</label>
              <input id={`bl-quantity-${i}`} type="text" data-bl-field={`lines.${i}.quantity`} aria-invalid={invalid(refusals, `lines.${i}.quantity`)} value={line.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
              <FieldError field={`lines.${i}.quantity`} refusals={refusals} />
            </div>
            <div className="bl-line-info">
              <span data-bl-unit-price="" data-value={p.price ? String(p.price.amount) : ''} data-basis={p.price ? p.price.basis : ''}>
                {p.price ? money(p.price.amount) : '—'}
                {p.price && p.price.basis === 'cash' && effective === 'insurance' && ` ${t('cashPriceNote', 'cash price')}`}
              </span>
              <span data-bl-line-total="" data-value={String(p.total)}>
                {p.total > 0 ? money(p.total) : '—'}
              </span>
              {lines.length > 1 && (
                <button
                  type="button"
                  data-bl-remove-line=""
                  onClick={() => {
                    setError(undefined);
                    setLines(lines.filter((_, k) => k !== i));
                  }}
                >
                  {t('removeLine', 'Remove')}
                </button>
              )}
            </div>
          </div>
        );
      })}
      <div>
        <button type="button" data-bl-add-line="" onClick={() => setLines([...lines, { serviceUuid: '', quantity: '1' }])}>
          {t('addService', 'Add service')}
        </button>
      </div>
      <div>
        {t('total', 'Total')}{' '}
        <strong data-bl-new-total="" data-value={String(total)}>
          {money(total)}
        </strong>
      </div>
      <SaveError error={error} />
      <Buttons saveText={t('createBill', 'Create bill')} canSave={refusals.length === 0 && services !== undefined} busy={busy} onSave={() => void save()} onClose={onClose} />
    </Frame>
  );
}

// ---------------------------------------------------------------- A bill

export function BillPanel({ bill, settings, onPayment, onWaive, onClose }: { bill: Bill; settings: Settings; onPayment: () => void; onWaive: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const f = billFigures(bill);
  const actions = actionsFor(bill);
  const money = (minor: number) => formatMoney(minor, settings.currency);
  const payer = bill.payer;
  const payerText = !payer
    ? t('payerNoVisit', 'No visit')
    : payer.kind === 'notSet'
      ? t('payerNotSetCell', 'Not set')
      : payer.kind === 'cash'
        ? t('payerCash', 'Cash')
        : `${t('payerInsurance', 'Insurance')} · ${payer.scheme ?? ''} · ${t('memberWord', 'member')} ${payer.memberNumber ?? ''}`;
  const waiver = bill.waiver;
  return (
    <Frame name="bill" id={bill.uuid} title={t('billTitle', 'Bill {{receipt}}', { receipt: bill.receiptNumber, interpolation: { escapeValue: false } })} onClose={onClose}>
      <div className="bl-summary">
        <strong>{bill.patient.name}</strong> · {bill.patient.identifier}
        <div>{t('createdBy', 'Created {{time}}{{by}}', { time: dayTime(t, bill.createdAt), by: bill.cashierName ? ` ${t('byWord', 'by')} ${bill.cashierName}` : '', interpolation: { escapeValue: false } })}</div>
        <div>{t('payerLine', 'Payer: {{payer}}', { payer: payerText, interpolation: { escapeValue: false } })}</div>
      </div>
      <div>
        <StatusTag status={f.status} backendStatus={bill.backendStatus} />
      </div>
      <table className="bl-table">
        <thead>
          <tr>
            <th>{t('colService', 'Service')}</th>
            <th className="bl-num">{t('colQuantity', 'Qty')}</th>
            <th className="bl-num">{t('colUnitPrice', 'Unit price')}</th>
            <th className="bl-num">{t('colLineTotal', 'Total')}</th>
          </tr>
        </thead>
        <tbody>
          {bill.lines.map((l) => (
            <tr key={l.uuid} data-bl-line="" data-service={l.serviceName} data-quantity={l.quantity} data-unit-price={l.unitPrice} data-line-total={l.unitPrice * l.quantity}>
              <td>{l.serviceName}</td>
              <td className="bl-num">{l.quantity}</td>
              <td className="bl-num">{money(l.unitPrice)}</td>
              <td className="bl-num">{money(l.unitPrice * l.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bl-figures">
        <span>
          {t('figTotal', 'Total')} <strong data-bl-figure="total" data-value={f.total}>{money(f.total)}</strong>
        </span>
      </div>
      <h3>{t('paymentsHeading', 'Payments')}</h3>
      {bill.payments.length === 0 ? (
        <p>{t('noPayment', 'No payment.')}</p>
      ) : (
        <table className="bl-table">
          <tbody>
            {bill.payments.map((p) => (
              <tr key={p.uuid} data-bl-payment="" data-mode={p.modeName} data-amount={p.amount} data-at={p.at}>
                <td>{dayTime(t, p.at)}</td>
                <td>{p.modeName}</td>
                <td className="bl-num">{money(p.amount)}</td>
                <td>{p.by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {waiver && (
        <div data-bl-waiver="" data-amount={waiver.amount} data-status={waiver.status} data-justification={waiver.justification}>
          <h3>{t('waiverHeading', 'Waiver')}</h3>
          {waiver.status === 'APPROVED' && (
            <>
              <div>{`${money(waiver.amount)} · ${waiver.justification}`}</div>
              <div className="bl-quiet">{t('waiverBy', '{{by}}, {{time}}', { by: waiver.by, time: dayTime(t, waiver.at), interpolation: { escapeValue: false } })}</div>
            </>
          )}
          {waiver.status === 'PENDING' && <div>{t('waiverPending', 'Waiver awaiting approval: not counted')}</div>}
          {waiver.status === 'REJECTED' && <div>{t('waiverRejected', 'Waiver rejected: not counted')}</div>}
        </div>
      )}
      <div className="bl-figures">
        <span>
          {t('figPaid', 'Paid')} <strong data-bl-figure="paid" data-value={f.paid}>{money(f.paid)}</strong>
        </span>
        <span>
          {t('figWaived', 'Waived')} <strong data-bl-figure="waived" data-value={f.waived}>{money(f.waived)}</strong>
        </span>
        <span>
          {t('figBalance', 'Balance')}{' '}
          <strong data-bl-figure="balance" data-value={f.balance} className={f.balance > 0 ? 'bl-red' : undefined}>
            {money(f.balance)}
          </strong>
        </span>
      </div>
      {f.credit > 0 && (
        <div data-bl-figure="credit" data-value={f.credit}>
          {t('creditLine', 'Paid more than the total by {{amount}}', { amount: money(f.credit), interpolation: { escapeValue: false } })}
        </div>
      )}
      <div className="bl-buttons">
        {actions.includes('recordPayment') && (
          <button type="button" className="bl-primary" data-bl-record-payment="" onClick={onPayment}>
            {t('recordPayment', 'Record payment')}
          </button>
        )}
        {actions.includes('waive') && (
          <button type="button" data-bl-waive="" onClick={onWaive}>
            {t('waive', 'Waive')}
          </button>
        )}
        <button type="button" data-bl-close="" onClick={onClose}>
          {t('close', 'Close')}
        </button>
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- A payment

export function PaymentPanel({ bill, settings, onSaved, onClose }: { bill: Bill; settings: Settings; onSaved: (bill: Bill) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const f = billFigures(bill);
  const money = (minor: number) => formatMoney(minor, settings.currency);
  const [modes, setModes] = useState<PaymentMode[] | undefined>();
  const [modeUuid, setModeUuid] = useState<string | null>(null);
  const [amount, setAmount] = useState(toDecimalString(f.balance));
  const [error, setError] = useState<Error | undefined>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    listPaymentModes().then(
      (m) => live && setModes(m),
      () => live && setModes([]),
    );
    return () => {
      live = false;
    };
  }, []);
  const offered = paymentModesOffered(modes ?? [], bill.payer?.kind ?? 'notSet', settings);
  const refusals = paymentRefusals({ modeUuid, amount }, { balance: f.balance, modesOffered: offered.map((m) => m.uuid) });
  const save = async () => {
    const parsed = parseAmount(amount);
    if (!parsed.ok || !modeUuid) return;
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await recordPayment(bill.uuid, { modeUuid, amount: parsed.minor }));
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Frame name="payment" id={bill.uuid} title={t('paymentTitle', 'Payment: {{receipt}}', { receipt: bill.receiptNumber, interpolation: { escapeValue: false } })} onClose={onClose}>
      <div className="bl-summary">{t('balanceLine', 'Balance {{amount}}', { amount: money(f.balance), interpolation: { escapeValue: false } })}</div>
      <fieldset data-bl-field="mode" aria-invalid={invalid(refusals, 'mode')} className="bl-radios">
        <legend>{t('fieldMode', 'Payment mode')}</legend>
        {offered.map((m) => (
          <label key={m.uuid}>
            <input type="radio" name="bl-mode" value={m.uuid} checked={modeUuid === m.uuid} onChange={() => { setError(undefined); setModeUuid(m.uuid); }} />
            {m.name}
          </label>
        ))}
        <FieldError field="mode" refusals={refusals} />
      </fieldset>
      <div>
        <label htmlFor="bl-amount">{t('fieldAmount', 'Amount')}</label>
        <input id="bl-amount" type="text" data-bl-field="amount" aria-invalid={invalid(refusals, 'amount')} value={amount} onChange={(e) => { setError(undefined); setAmount(e.target.value); }} />
        <FieldError field="amount" refusals={refusals} balanceText={money(f.balance)} />
      </div>
      <FieldError field="bill" refusals={refusals} />
      <SaveError error={error} />
      <Buttons saveText={t('savePayment', 'Save payment')} canSave={refusals.length === 0} busy={busy} onSave={() => void save()} onClose={onClose} />
    </Frame>
  );
}

// ---------------------------------------------------------------- A waiver

export function WaiverPanel({ bill, settings, approverUuid, onSaved, onChanged, onClose }: { bill: Bill; settings: Settings; approverUuid: string; onSaved: (bill: Bill) => void; onChanged: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const f = billFigures(bill);
  const money = (minor: number) => formatMoney(minor, settings.currency);
  const [how, setHow] = useState<'whole' | 'part' | null>('whole');
  const [amount, setAmount] = useState('');
  const [reasonId, setReasonId] = useState<string | null>(null);
  const [reasonWords, setReasonWords] = useState('');
  const [error, setError] = useState<Error | undefined>();
  const [busy, setBusy] = useState(false);
  const candidate = { how, amount, reasonId, reasonWords };
  const context = { balance: f.balance, hasWaiver: bill.waiver !== null, reasons: settings.waiverReasons, otherReason: settings.otherWaiverReason };
  const refusals = waiverRefusals(candidate, context);
  const save = async () => {
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await waiveBill(bill.uuid, waiverToSave(candidate, context), approverUuid));
    } catch (e) {
      setError(e as Error);
      if ((e as Error).name === 'WaiverNotApproved') onChanged();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Frame name="waiver" id={bill.uuid} title={t('waiverTitle', 'Waiver: {{receipt}}', { receipt: bill.receiptNumber, interpolation: { escapeValue: false } })} onClose={onClose}>
      <div className="bl-summary">{t('balanceLine', 'Balance {{amount}}', { amount: money(f.balance), interpolation: { escapeValue: false } })}</div>
      <fieldset data-bl-field="how" aria-invalid={invalid(refusals, 'how')} className="bl-radios">
        <legend>{t('fieldHow', 'How much')}</legend>
        <label>
          <input type="radio" name="bl-how" value="whole" checked={how === 'whole'} onChange={() => { setError(undefined); setHow('whole'); }} />
          {t('howWhole', 'Whole balance')}
        </label>
        <label>
          <input type="radio" name="bl-how" value="part" checked={how === 'part'} onChange={() => { setError(undefined); setHow('part'); }} />
          {t('howPart', 'Part of it')}
        </label>
        <FieldError field="how" refusals={refusals} />
      </fieldset>
      {how === 'part' && (
        <div>
          <label htmlFor="bl-waive-amount">{t('fieldAmount', 'Amount')}</label>
          <input id="bl-waive-amount" type="text" data-bl-field="amount" aria-invalid={invalid(refusals, 'amount')} value={amount} onChange={(e) => { setError(undefined); setAmount(e.target.value); }} />
          <FieldError field="amount" refusals={refusals} balanceText={money(f.balance)} />
        </div>
      )}
      <div>
        <label htmlFor="bl-reason">{t('fieldReason', 'Reason')}</label>
        <select id="bl-reason" data-bl-field="reason" aria-invalid={invalid(refusals, 'reason')} value={reasonId ?? ''} onChange={(e) => { setError(undefined); setReasonId(e.target.value || null); }}>
          <option value="" />
          {settings.waiverReasons.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
        <FieldError field="reason" refusals={refusals} />
      </div>
      {reasonId === settings.otherWaiverReason && (
        <div>
          <label htmlFor="bl-reason-words">{t('fieldReasonWords', 'Reason, in words')}</label>
          <input id="bl-reason-words" type="text" data-bl-field="reasonWords" aria-invalid={invalid(refusals, 'reasonWords')} value={reasonWords} onChange={(e) => { setError(undefined); setReasonWords(e.target.value); }} />
          <FieldError field="reasonWords" refusals={refusals} />
        </div>
      )}
      <p className="bl-quiet">{t('waiverNote', 'A bill can be waived once. The waiver is recorded and approved in your name.')}</p>
      <FieldError field="bill" refusals={refusals} />
      <SaveError error={error} />
      <Buttons saveText={t('saveWaiver', 'Save waiver')} canSave={refusals.length === 0} busy={busy} onSave={() => void save()} onClose={onClose} />
    </Frame>
  );
}
