'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PastRuns, type RunSummary } from '@/components/past-runs';
import { RunView, type RunViewData } from '@/components/run-view';
import { Sprite } from '@/components/sprite';
import { ITEM_IDS, RUN_ESTIMATE, SIM, STALLS, WALKUP_SLIDER } from '@/lib/config';
import { walkups } from '@/lib/market';

type Instructions = { seller: string; buyer: string; walkupScale: number };
type ListResponse = {
  runs: RunSummary[];
  latest: Instructions | null;
  defaults: Instructions;
  passcodeRequired: boolean;
  env: string;
};

const PASS_KEY = 'food-stall-sim:passcode';
const DAY1 = { you: STALLS.you.day1Prices, discounter: STALLS.discounter.day1Prices, premium: STALLS.premium.day1Prices };

function readStoredPasscode(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(PASS_KEY) ?? '';
  } catch {
    return '';
  }
}

async function fetchList(): Promise<ListResponse> {
  const res = await fetch('/api/runs', { cache: 'no-store' });
  if (!res.ok) throw new Error(`Could not load past runs (${res.status}).`);
  return (await res.json()) as ListResponse;
}

/** Walk-up meals a day your stall would get at day-1 prices, at this slider value. */
function walkupMeals(scale: number): number {
  const w = walkups(DAY1, { taco: 999, burrito: 999, drink: 999 }, scale);
  return ITEM_IDS.reduce((s, id) => s + w.served.you[id], 0);
}

export function Simulator() {
  const [list, setList] = useState<ListResponse | null>(null);
  const [listError, setListError] = useState('');
  const [seller, setSeller] = useState('');
  const [buyer, setBuyer] = useState('');
  const [scale, setScale] = useState<number>(WALKUP_SLIDER.default);
  const [passcode, setPasscode] = useState(readStoredPasscode);
  const [starting, setStarting] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<RunViewData | null>(null);
  const boxesLoaded = useRef(false);
  const lastStatus = useRef<string | null>(null);

  const loadList = useCallback(() => fetchList().then((data) => (setList(data), data)), []);

  // First load: past runs, and the boxes open with the last run's instructions (or the defaults).
  useEffect(() => {
    fetchList()
      .then((data) => {
        setList(data);
        if (!boxesLoaded.current) {
          const src = data.latest ?? data.defaults;
          setSeller(src.seller);
          setBuyer(src.buyer);
          setScale(src.walkupScale);
          boxesLoaded.current = true;
        }
        if (data.runs[0]) setRunId((id) => id ?? data.runs[0].id);
      })
      .catch((e: Error) => setListError(e.message));
  }, []);

  // Poll the open run every 5 seconds while it's running.
  useEffect(() => {
    if (!runId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const res = await fetch(`/api/runs/${runId}`, { cache: 'no-store' });
        if (stopped) return;
        if (!res.ok) {
          timer = setTimeout(tick, SIM.pollMs);
          return;
        }
        const data = (await res.json()) as RunViewData;
        if (stopped) return;
        setRun(data);
        if (data.status === 'running') {
          timer = setTimeout(tick, SIM.pollMs);
        } else if (lastStatus.current === 'running') {
          loadList().catch(() => {});
        }
        lastStatus.current = data.status;
      } catch {
        if (!stopped) timer = setTimeout(tick, SIM.pollMs);
      }
    };
    tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [runId, loadList]);

  const openRun = (id: string) => {
    lastStatus.current = null;
    setRun(null);
    setRunId(id);
  };

  const running = run?.status === 'running';
  const ready = !!list && seller.trim() !== '' && buyer.trim() !== '';
  const meals = useMemo(() => walkupMeals(scale), [scale]);

  // Gentle nudge: change the strategy and the market in separate runs.
  const changedBoth = useMemo(() => {
    const last = list?.latest;
    if (!last) return false;
    const strategy = seller.trim() !== last.seller.trim();
    const market = buyer.trim() !== last.buyer.trim() || scale !== last.walkupScale;
    return strategy && market;
  }, [list, seller, buyer, scale]);

  async function startRun() {
    setStarting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ seller, buyer, walkupScale: scale, passcode: list?.passcodeRequired ? passcode : undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setNotice({ kind: 'error', text: data.error ?? `The run did not start (${res.status}).` });
        return;
      }
      if (list?.passcodeRequired) {
        try {
          localStorage.setItem(PASS_KEY, passcode);
        } catch {
          // The browser won't remember it; that's fine.
        }
      }
      lastStatus.current = 'running';
      setRun(null);
      setRunId(data.id);
      loadList().catch(() => {});
    } catch {
      setNotice({ kind: 'error', text: 'Could not reach the server. The run did not start.' });
    } finally {
      setStarting(false);
    }
  }

  function resetDefaults() {
    if (!list) return;
    setSeller(list.defaults.seller);
    setBuyer(list.defaults.buyer);
    setScale(list.defaults.walkupScale);
  }

  return (
    <>
      <section aria-labelledby="instructions-title">
        <h1 id="instructions-title" className="visually-hidden">
          Instructions
        </h1>
        <div className="boxes">
          <div className="panel">
            <div className="box-label">
              <h2>
                <label htmlFor="seller">Seller instructions</label>
              </h2>
              <span className="tag orange">your strategy</span>
            </div>
            <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>
              Read by your pricing agent each morning and your negotiation agent at the window.
            </p>
            <textarea id="seller" value={seller} onChange={(e) => setSeller(e.target.value)} spellCheck placeholder="Loading…" />
          </div>
          <div className="panel">
            <div className="box-label">
              <h2>
                <label htmlFor="buyer">Buyer instructions</label>
              </h2>
              <span className="tag sky">the market</span>
            </div>
            <p className="muted" style={{ margin: '0 0 8px', fontSize: 14 }}>
              Rules every AI customer follows, whatever kind of shopper they are.
            </p>
            <textarea id="buyer" value={buyer} onChange={(e) => setBuyer(e.target.value)} spellCheck placeholder="Loading…" />
          </div>
        </div>

        <div className="panel controls">
          <div className="slider-row">
            <label htmlFor="walkups">
              <span className="pixel" style={{ fontSize: 18 }}>
                Walk-up buyers
              </span>
              <span className="slider-value">{scale.toFixed(2).replace(/\.?0+$/, '')}×</span>
            </label>
            <input
              id="walkups"
              type="range"
              min={WALKUP_SLIDER.min}
              max={WALKUP_SLIDER.max}
              step={WALKUP_SLIDER.step}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              aria-describedby="walkups-help"
            />
            <div id="walkups-help" className="muted" style={{ fontSize: 14, display: 'flex', gap: 8, alignItems: 'center' }}>
              <Sprite name="crowd" scale={1} />
              <span>
                About <strong>{meals}</strong> walk-up meals a day for Pixel Tacos at day-1 prices. Part of the market, like the buyer box.
              </span>
            </div>
          </div>
          <div>
            <div className="run-row">
              {list?.passcodeRequired && (
                <>
                  <label htmlFor="passcode" className="visually-hidden">
                    Passcode
                  </label>
                  <input
                    id="passcode"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Passcode"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                  />
                </>
              )}
              <button className="btn" onClick={startRun} disabled={!ready || starting || running}>
                {starting ? 'Starting…' : running ? 'Running…' : 'Run simulation'}
              </button>
            </div>
            <p className="muted" style={{ fontSize: 13, margin: '8px 0 0', textAlign: 'right' }}>
              6 days · {RUN_ESTIMATE.callsLow}–{RUN_ESTIMATE.callsHigh} AI calls · about ${RUN_ESTIMATE.dollars} ·{' '}
              <button className="linkbtn" onClick={resetDefaults} disabled={!list}>
                reset to defaults
              </button>
            </p>
          </div>
        </div>
        {changedBoth && !notice && (
          <div className="notice" role="status">
            You changed both your strategy and the market since the last run, so a change in profit won&apos;t tell you which one mattered.
          </div>
        )}
        {notice && (
          <div className={`notice ${notice.kind === 'error' ? 'error' : ''}`} role="alert">
            {notice.text}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="run-title">
        <h2 id="run-title" className="section-title">
          {run ? `Run ${run.id}` : 'Results'}
        </h2>
        {listError && <div className="notice error">{listError}</div>}
        {run ? (
          <RunView run={run} />
        ) : runId ? (
          <div className="panel empty">Loading run {runId}…</div>
        ) : (
          <div className="panel empty">
            <Sprite name="truckYou" scale={3} />
            <p className="pixel" style={{ fontSize: 20, margin: '4px 0' }}>
              No runs yet
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Edit the boxes if you like, then press Run simulation. Results show up here day by day.
            </p>
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="past-title">
        <h2 id="past-title" className="section-title">
          Past runs
        </h2>
        <PastRuns runs={list?.runs ?? []} current={runId} onOpen={openRun} loading={!list && !listError} />
      </section>
    </>
  );
}
