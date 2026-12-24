import React, { useRef, useState } from 'react';
import Icon from '~/components/Icon';
import * as team from '~/components/Build/ProjectChannel/styles';
import {
  type FundingAction,
  type ProductionFund
} from './api';
import { batteries, shotCount, shotsIn, unconfirmed } from './shots';

// The goal is only how the server marks a fund as open; members see shots.
const OPEN_LINK_GOAL = 10000;

export function AddShots({
  shotUnits,
  perDay,
  remaining,
  busy,
  add
}: {
  shotUnits: number;
  perDay?: number;
  remaining?: number;
  busy: boolean;
  add: (shots: number) => void;
}) {
  return (
    <div className="add-shots">
      {[1, 2, 4].map((n) => (
        <button
          key={n}
          type="button"
          className={team.secondaryActionBtnClass}
          disabled={
            busy || (remaining !== undefined && remaining < n * shotUnits)
          }
          onClick={() => add(n)}
        >
          <span>
            +{shotCount(n)}
            <small>{batteries(n * shotUnits, perDay)}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

export function BatteryMenu({
  buildId,
  fund,
  perDay,
  remaining,
  update,
  onFund,
  say
}: {
  buildId: number;
  fund: Extract<ProductionFund, { team: true }>;
  perDay?: number;
  remaining?: number;
  update: (action: FundingAction) => Promise<ProductionFund | { url: string }>;
  onFund: (fund: ProductionFund) => void;
  say: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [link, showLink] = useState('');
  // An unanswered press is repeated, never sent as a second payment.
  const unsure = useRef<{ requestId: string; units: number } | null>(null);
  const { shotUnits } = fund;
  if (!shotUnits) return null;
  const left = shotsIn(fund.spendableUnits, shotUnits);
  const linkOpen = fund.goalCents > 0;
  return (
    <div
      className="battery"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        type="button"
        className={team.subtleBtnClass}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon icon={left ? 'battery-full' : 'battery-half'} />
        {left || !fund.canContribute ? shotCount(left) + ' left' : 'Add Battery'}
      </button>
      {open && (
        <div className={team.mobileOverflowMenuClass}>
          <b>This movie’s Battery</b>
          <p>
            Each shot uses {batteries(shotUnits, perDay)}. What you add stays
            with this movie.
          </p>
          {fund.canContribute && (
            <AddShots
              shotUnits={shotUnits}
              perDay={perDay}
              remaining={remaining}
              busy={busy}
              add={add}
            />
          )}
          {error && <p role="alert">{error}</p>}
          {(fund.canManage || linkOpen) && (
            <button
              type="button"
              className={team.menuNativeItemBtnClass}
              disabled={busy}
              onClick={share}
            >
              <Icon icon="link" />
              <span>Copy link so friends can chip in</span>
            </button>
          )}
          {link && (
            <input
              readOnly
              aria-label="Link for friends"
              value={link}
              onFocus={(e) => e.target.select()}
            />
          )}
          {fund.canManage && linkOpen && (
            <button
              type="button"
              className={team.menuNativeItemBtnClass}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  onFund((await update({ goalCents: 0 })) as ProductionFund);
                  showLink('');
                  say('The friends’ link is off.');
                })
              }
            >
              <Icon icon="lock" />
              <span>Turn off the friends’ link</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    fail('');
    try {
      await work();
    } catch (err: any) {
      fail(
        err.response?.data?.error ||
          'Couldn’t confirm that. Press the same button to check it.'
      );
    } finally {
      setBusy(false);
    }
  }
  // Only a real answer to this exact payment ends it. "Too many presses" is
  // decided before the server looks at the payment, so it stays open.
  async function pay(action: { requestId: string; units: number }) {
    try {
      const paid = (await update(action)) as ProductionFund;
      unsure.current = null;
      return paid;
    } catch (err: any) {
      if (!unconfirmed(err) && err.response.data?.code !== 'rate_limited')
        unsure.current = null;
      throw err;
    }
  }
  function add(shots: number) {
    void run(async () => {
      const units = shots * shotUnits!;
      if (unsure.current && unsure.current.units !== units) {
        // Settle the unanswered one first, so nothing is paid unseen.
        onFund(await pay(unsure.current));
        say('Your last press went through.');
        return;
      }
      unsure.current ||= { requestId: crypto.randomUUID(), units };
      onFund(await pay(unsure.current));
      setOpen(false);
      say('Added enough for ' + shotCount(shots) + '.');
    });
  }
  function share() {
    void run(async () => {
      if (!linkOpen)
        onFund(
          (await update({ goalCents: OPEN_LINK_GOAL })) as ProductionFund
        );
      const url = location.origin + '/build/movies/' + buildId + '/fund';
      try {
        await navigator.clipboard.writeText(url);
        setOpen(false);
        say('Link copied. Friends can add Battery, not see your movie.');
      } catch {
        showLink(url);
      }
    });
  }
}
