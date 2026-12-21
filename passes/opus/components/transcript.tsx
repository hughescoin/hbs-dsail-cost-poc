import { MENU, STALLS } from '@/lib/config';
import { money, pct } from '@/lib/format';
import type { Fill, TurnEntry, Transcript } from '@/lib/types';
import { PERSONA_SPRITE, Sprite } from './sprite';

function terms(e: TurnEntry): string | null {
  if (e.offer && ['offer', 'propose', 'accept', 'hold'].includes(e.action)) {
    return `${e.offer.quantity} × ${MENU[e.offer.item].short} at ${money(e.offer.unitPrice)}`;
  }
  if (e.action === 'walk' && e.walkTo) return e.walkTo === 'nobody' ? 'buys nothing' : `to ${STALLS[e.walkTo].name}`;
  return null;
}

export function TranscriptView({ t, fill }: { t: Transcript; fill?: Fill }) {
  const o = t.outcome;
  let ending = '';
  if (o.kind === 'deal') {
    ending = `Deal: ${o.offer.quantity} × ${MENU[o.offer.item].short} at ${money(o.offer.unitPrice)} (${o.discount > 0 ? `${pct(o.discount)} off` : 'list price'})`;
    if (fill?.unfilled) ending += '. Not filled at close: sold out before this place in line.';
  } else if (o.kind === 'walk') {
    ending = o.to === 'nobody' ? 'Walked away without buying.' : `Walked to ${STALLS[o.to].name}.`;
  } else if (o.kind === 'end') {
    ending = 'The seller ended the conversation.';
  } else {
    ending = 'Ran out of turns.';
  }
  if (fill?.boughtAt && fill.boughtAt !== 'you' && fill.item && fill.quantity) {
    ending += ` Bought ${fill.quantity} × ${MENU[fill.item].short} at ${STALLS[fill.boughtAt].name} for ${money(fill.unitPrice ?? 0)} each.`;
  }

  return (
    <div className="transcript">
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Wants {t.customer.persona === 'office' ? `${t.customer.wantQty} burritos` : MENU[t.customer.wantItem].short.toLowerCase()}, budget{' '}
        {money(t.customer.budget)}.{t.customer.memory && t.customer.persona === 'regular' ? ` Remembers: “${t.customer.memory}”` : ''} Private notes are shown in
        italics; the other side never sees them.
      </p>
      {t.turns.map((e, i) => {
        const tm = terms(e);
        return (
          <div key={i} className={`turn ${e.side}`}>
            {e.side === 'customer' ? (
              <Sprite name={PERSONA_SPRITE[t.customer.persona]} scale={2} label={t.customer.name} />
            ) : (
              <Sprite name="truckYou" scale={1} label="Pixel Tacos" />
            )}
            <div className="bubble">
              <p className="msg">{e.message}</p>
              <div className="meta">
                <span className="tag">
                  turn {e.turn} · {e.action}
                </span>
                {tm && <span className="num">{tm}</span>}
                {e.repaired && <span className="tag yellow">repaired</span>}
                {e.overridden && <span className="tag red">overridden</span>}
              </div>
              {e.note && <div className="note">{e.note}</div>}
              {e.checks.map((c, j) => (
                <div key={j} className="check">
                  Check: {c}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <div className="outcome">{ending}</div>
    </div>
  );
}
