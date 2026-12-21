'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  MessageSquareText,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { VENDOR_NAME, VENDOR_SUBTITLE } from '@/lib/domain/catalog';
import { formatCurrency } from '@/lib/domain/math';
import type {
  InstructionVersion,
  NegotiationTurnRecord,
  RunDetailPayload,
  RunEventRecord,
  SimulationRunRecord,
} from '@/lib/domain/types';
import { HowItWorksView } from '@/components/about/how-it-works-view';
import { ResultsView } from '@/components/results/results-view';
import {
  LiveTheaterView,
  type LiveFeedState,
} from '@/components/theater/live-theater';
import { TranscriptsView } from '@/components/transcripts/transcripts-view';
import {
  AwningMark,
  BudgetReachedBanner,
  ErrorBanner,
  LedgerRule,
  ThemeToggle,
} from '@/components/ui/primitives';
import { WorkbenchView } from '@/components/workbench/workbench-view';

type WorkspaceTab = 'theater' | 'results' | 'transcripts' | 'workbench' | 'about';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Activity }> = [
  { id: 'theater', label: 'Live Theater', icon: Activity },
  { id: 'results', label: 'Results & Story', icon: BarChart3 },
  { id: 'transcripts', label: 'Transcripts', icon: MessageSquareText },
  { id: 'workbench', label: 'Workbench', icon: SlidersHorizontal },
  { id: 'about', label: 'How It Works', icon: BookOpen },
];

const EMPTY_LIVE_FEED: LiveFeedState = {
  activeNegotiationId: null,
  activeCustomerName: null,
  activePersonaId: null,
  activeTurnNumber: 0,
  activeTurns: [],
  phaseLabel: '',
};

export function MarketLedgerApp({
  initialRuns,
  initialVersions,
  initialDetail,
  initialTab,
  initialCompare,
}: {
  initialRuns: SimulationRunRecord[];
  initialVersions: InstructionVersion[];
  initialDetail: RunDetailPayload | null;
  initialTab: WorkspaceTab;
  initialCompare: string | null;
}) {
  const [runs, setRuns] = useState<SimulationRunRecord[]>(initialRuns);
  const [versions, setVersions] = useState<InstructionVersion[]>(initialVersions);
  const [activeRunId, setActiveRunId] = useState<string | null>(
    initialDetail?.run.id ?? initialRuns[0]?.id ?? null,
  );
  const [activeDetail, setActiveDetail] = useState<RunDetailPayload | null>(
    initialDetail,
  );
  const [activeVersionId, setActiveVersionId] = useState<string>(
    initialVersions[initialVersions.length - 1]?.id ?? 'v1',
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [selectedTranscriptId, setSelectedTranscriptId] = useState<string | null>(null);
  const [compareRunA, setCompareRunA] = useState<string | null>(initialCompare);
  const [compareRunB, setCompareRunB] = useState<string | null>(null);
  const [liveFeed, setLiveFeed] = useState<LiveFeedState>(EMPTY_LIVE_FEED);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [startBudget402, setStartBudget402] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const subscribeTheme = useCallback((onStoreChange: () => void) => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onThemeEvent = () => onStoreChange();
    media.addEventListener('change', onThemeEvent);
    window.addEventListener('ml-theme-change', onThemeEvent);
    return () => {
      media.removeEventListener('change', onThemeEvent);
      window.removeEventListener('ml-theme-change', onThemeEvent);
    };
  }, []);

  const isHydrated = useSyncExternalStore(
    useCallback(() => () => {}, []),
    () => true,
    () => false,
  );

  const theme = useSyncExternalStore<'light' | 'dark'>(
    subscribeTheme,
    () => {
      const attr = document.documentElement.getAttribute('data-theme');
      if (attr === 'dark' || attr === 'light') return attr;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    () => 'light',
  );
  const displayTheme: 'light' | 'dark' = isHydrated ? theme : 'light';

  const lastSeqRef = useRef<number>(0);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleThemeToggle = (next: 'light' | 'dark') => {
    document.documentElement.setAttribute('data-theme', next);
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', next === 'dark' ? '#12100e' : '#faf7f2');
    }
    try {
      localStorage.setItem('ml-theme', next);
    } catch {
      // Ignore blocked storage
    }
    window.dispatchEvent(new Event('ml-theme-change'));
  };

  // Sync URL query params for deep-linking
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', activeTab);
    if (activeRunId) {
      url.searchParams.set('run', activeRunId);
    } else {
      url.searchParams.delete('run');
    }
    if (activeTab === 'workbench' && compareRunA) {
      url.searchParams.set('compare', compareRunA);
    } else {
      url.searchParams.delete('compare');
    }
    window.history.replaceState(null, '', url.toString());
  }, [activeTab, activeRunId, compareRunA]);

  const refreshRunsList = useCallback(async () => {
    try {
      const res = await fetch('/api/runs', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as { runs?: SimulationRunRecord[] };
      if (json.runs) setRuns(json.runs);
    } catch {
      // Non-fatal background refresh
    }
  }, []);

  const fetchRunDetail = useCallback(async (runId: string, silent = false) => {
    if (!silent) setLoadingDetail(true);
    try {
      const res = await fetch(`/api/runs/${encodeURIComponent(runId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const detail = (await res.json()) as RunDetailPayload;
      setActiveDetail(detail);
      setRuns((prev) => {
        const exists = prev.some((r) => r.id === detail.run.id);
        return exists
          ? prev.map((r) => (r.id === detail.run.id ? detail.run : r))
          : [detail.run, ...prev];
      });
      return detail;
    } catch {
      return null;
    } finally {
      if (!silent) setLoadingDetail(false);
    }
  }, []);

  const handleSelectRun = (nextRunId: string) => {
    setActiveRunId(nextRunId);
    lastSeqRef.current = 0;
    setLiveFeed(EMPTY_LIVE_FEED);
    if (nextRunId && activeDetail?.run.id !== nextRunId) {
      void fetchRunDetail(nextRunId);
    }
  };

  const visibleDetail =
    activeRunId && activeDetail?.run.id === activeRunId ? activeDetail : null;

  const activeRunStatus = visibleDetail?.run.status ?? null;
  const isActiveRunning =
    activeRunStatus === 'queued' || activeRunStatus === 'running';

  // Live SSE stream + polling fallback while active run is running
  useEffect(() => {
    if (!activeRunId || !isActiveRunning) return;

    let cancelled = false;
    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (cancelled) return;
      source?.close();
      source = new EventSource(
        `/api/runs/${encodeURIComponent(activeRunId)}/stream?afterSeq=${lastSeqRef.current}`,
      );

      const handleEvent = (raw: MessageEvent) => {
        try {
          const ev = JSON.parse(raw.data) as RunEventRecord;
          if (ev.seq > lastSeqRef.current) lastSeqRef.current = ev.seq;

          if (ev.eventType === 'day_setup_completed') {
            setLiveFeed((prev) => ({
              ...prev,
              phaseLabel: `Day ${ev.dayNumber ?? 1} chalkboards posted · Opening counter...`,
            }));
            void fetchRunDetail(activeRunId, true);
          } else if (ev.eventType === 'negotiation_started') {
            const p = ev.payload as {
              negotiationId?: string;
              customerName?: string;
              customerPersonaId?: LiveFeedState['activePersonaId'];
              negotiationIndex?: number;
            };
            setLiveFeed({
              activeNegotiationId: p.negotiationId ?? null,
              activeCustomerName: p.customerName ?? null,
              activePersonaId: p.customerPersonaId ?? null,
              activeTurnNumber: 1,
              activeTurns: [],
              phaseLabel: `Day ${ev.dayNumber ?? 1} · Negotiation ${p.negotiationIndex ?? 1}/10`,
            });
            void fetchRunDetail(activeRunId, true);
          } else if (ev.eventType === 'turn_completed') {
            const p = ev.payload as {
              negotiationId?: string;
              turn?: NegotiationTurnRecord;
            };
            if (p.turn) {
              const newTurn = p.turn;
              setLiveFeed((prev) => {
                const sameNeg = prev.activeNegotiationId === p.negotiationId;
                const existing = sameNeg ? prev.activeTurns : [];
                const alreadyHas = existing.some(
                  (t) =>
                    t.turnNumber === newTurn.turnNumber &&
                    t.speaker === newTurn.speaker,
                );
                return {
                  ...prev,
                  activeNegotiationId: p.negotiationId ?? prev.activeNegotiationId,
                  activeTurnNumber: newTurn.turnNumber,
                  activeTurns: alreadyHas ? existing : [...existing, newTurn],
                  phaseLabel: `Day ${ev.dayNumber ?? 1} · Neg ${ev.negotiationIndex ?? 1}/10 · Turn ${newTurn.turnNumber}/5`,
                };
              });
            }
          } else if (
            ev.eventType === 'negotiation_completed' ||
            ev.eventType === 'day_completed'
          ) {
            void fetchRunDetail(activeRunId, true);
          } else if (
            ev.eventType === 'run_completed' ||
            ev.eventType === 'budget_reached' ||
            ev.eventType === 'run_failed'
          ) {
            void fetchRunDetail(activeRunId, true);
            void refreshRunsList();
            source?.close();
          }
        } catch {
          // Ignore malformed event chunk
        }
      };

      const eventTypes = [
        'run_started',
        'day_setup_completed',
        'negotiation_started',
        'turn_completed',
        'negotiation_completed',
        'day_completed',
        'run_completed',
        'budget_reached',
        'run_failed',
      ];
      for (const et of eventTypes) {
        source.addEventListener(et, handleEvent as EventListener);
      }

      source.addEventListener('reconnect', () => {
        source?.close();
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 200);
        }
      });

      source.addEventListener('done', () => {
        source?.close();
        void fetchRunDetail(activeRunId, true);
        void refreshRunsList();
      });

      source.onerror = () => {
        source?.close();
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
    };

    connect();

    // Polling fallback keeps KPIs & days fresh even if SSE reconnects
    const pollInterval = setInterval(() => {
      if (!cancelled) {
        void fetchRunDetail(activeRunId, true);
      }
    }, 2500);

    return () => {
      cancelled = true;
      source?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(pollInterval);
    };
  }, [activeRunId, isActiveRunning, fetchRunDetail, refreshRunsList]);

  const handleStartRun = async (overrideVersionId?: string) => {
    const versionToUse = overrideVersionId || activeVersionId || 'v1';
    setIsStarting(true);
    setStartError(null);
    setStartBudget402(null);
    try {
      const res = await fetch('/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructionVersionId: versionToUse,
          mode: 'full',
        }),
      });
      const json = await res.json();
      if (res.status === 402) {
        setStartBudget402(
          json.error || 'AI Gateway credit limit reached (HTTP 402).',
        );
        return;
      }
      if (!res.ok) {
        throw new Error(json.error || 'Could not start simulation run');
      }
      const createdRun = json.run as SimulationRunRecord;
      lastSeqRef.current = 0;
      setLiveFeed({
        ...EMPTY_LIVE_FEED,
        phaseLabel: 'Launching durable 6-day simulation...',
      });
      setRuns((prev) => [createdRun, ...prev.filter((r) => r.id !== createdRun.id)]);
      setActiveRunId(createdRun.id);
      setActiveTab('theater');
      await fetchRunDetail(createdRun.id, true);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Failed to start simulation');
    } finally {
      setIsStarting(false);
    }
  };

  const activeVersion = useMemo(
    () =>
      versions.find((v) => v.id === activeVersionId) ??
      versions[versions.length - 1] ??
      null,
    [versions, activeVersionId],
  );

  const baselineV1Run = useMemo(
    () => runs.find((r) => r.instructionVersionId === 'v1' && r.status === 'completed') ?? null,
    [runs],
  );

  const canCompareVsV1 = Boolean(
    baselineV1Run && activeRunId && baselineV1Run.id !== activeRunId,
  );

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % TABS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = TABS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabButtonRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-ink)]">
      {/* Persistent Broadsheet Masthead */}
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto max-w-[1320px] px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <AwningMark className="h-8 w-8 shrink-0" />
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <h1
                    translate="no"
                    className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
                  >
                    MarketLedger
                  </h1>
                  <span
                    translate="no"
                    className="hidden font-mono-ledger text-[11px] uppercase tracking-[0.08em] text-[var(--color-ink-subtle)] sm:inline"
                  >
                    {VENDOR_NAME}
                  </span>
                </div>
                <p className="hidden text-xs text-[var(--color-ink-muted)] sm:block">
                  {VENDOR_SUBTITLE} · HBS DSAIL Multi-Agent Simulator
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {runs.length > 0 && (
                <label className="flex items-center gap-1.5">
                  <span className="sr-only">Select simulation run</span>
                  <select
                    name="runId"
                    autoComplete="off"
                    aria-label="Select simulation run"
                    value={activeRunId ?? ''}
                    onChange={(e) => handleSelectRun(e.target.value)}
                    className="min-h-[40px] max-w-[230px] rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] px-2.5 text-xs font-medium text-[var(--color-ink)]"
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        Run #{r.id} · {r.instructionVersionId} ·{' '}
                        {formatCurrency(r.totalNetProfit)} ({r.status})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {isActiveRunning ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('theater')}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-accent)] bg-[var(--color-accent-bg)] px-3.5 py-2 font-mono-ledger text-xs font-semibold text-[var(--color-accent)]"
                >
                  <span
                    aria-hidden="true"
                    className="animate-live-dot h-2 w-2 rounded-full bg-[var(--color-accent)]"
                  />
                  <span>
                    LIVE · D{Math.max(1, activeDetail?.run.currentDay ?? 1)} ·{' '}
                    {activeDetail?.run.currentNegotiation ?? 0}/10
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isStarting}
                  aria-busy={isStarting}
                  onClick={() => void handleStartRun()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold text-[var(--color-accent-ink)] shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isStarting
                      ? 'Starting…'
                      : `Run Simulation (${activeVersionId})`}
                  </span>
                </button>
              )}

              <ThemeToggle theme={displayTheme} onToggle={handleThemeToggle} />
            </div>
          </div>

          <LedgerRule className="mt-3 mb-2" />

          {/* Primary Broadsheet Tab Bar */}
          <nav
            aria-label="Workspace views"
            className="-mx-4 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:px-0"
          >
            <div role="tablist" className="flex min-w-max items-center gap-1">
              {TABS.map((tab, idx) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabButtonRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={isSelected}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'border-[var(--color-accent)] text-[var(--color-ink)]'
                        : 'border-transparent text-[var(--color-ink-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        isSelected
                          ? 'text-[var(--color-accent)]'
                          : 'text-[var(--color-ink-subtle)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6"
      >
        {startBudget402 && (
          <div className="mb-5">
            <BudgetReachedBanner
              runId={activeRunId ?? 'new'}
              dayNumber={1}
              negotiationIndex={0}
              modelCalls={0}
              errorCode="quota_for_entity_exceeded"
              errorMessage={startBudget402}
              completedDaysCount={0}
            />
          </div>
        )}

        {startError && (
          <div className="mb-5">
            <ErrorBanner
              title="Could Not Launch Simulation"
              message={startError}
              onRetry={() => void handleStartRun()}
            />
          </div>
        )}

        <div
          role="tabpanel"
          id={`panel-${activeTab}`}
          aria-labelledby={`tab-${activeTab}`}
          aria-busy={loadingDetail}
          className={loadingDetail ? 'opacity-65 transition-opacity' : ''}
        >
          {activeTab === 'theater' && (
            <LiveTheaterView
              detail={visibleDetail}
              liveFeed={liveFeed}
              activeVersion={activeVersion}
              isStarting={isStarting}
              onStartRun={() => void handleStartRun()}
              onInspectTranscript={(negId) => {
                setSelectedTranscriptId(negId);
                setActiveTab('transcripts');
              }}
              onJumpToResults={() => setActiveTab('results')}
            />
          )}

          {activeTab === 'results' && (
            <ResultsView
              detail={visibleDetail}
              canCompareVsV1={canCompareVsV1}
              onCompareVsV1={() => {
                if (baselineV1Run && activeRunId) {
                  setCompareRunA(baselineV1Run.id);
                  setCompareRunB(activeRunId);
                  setActiveTab('workbench');
                }
              }}
            />
          )}

          {activeTab === 'transcripts' && (
            <TranscriptsView
              runId={activeRunId}
              initialNegotiationId={selectedTranscriptId}
            />
          )}

          {activeTab === 'workbench' && (
            <WorkbenchView
              versions={versions}
              runs={runs}
              activeVersionId={activeVersionId}
              initialCompareRunA={compareRunA}
              initialCompareRunB={compareRunB}
              onVersionCreated={(ver) => {
                setVersions((prev) => [...prev, ver]);
                setActiveVersionId(ver.id);
              }}
              onSaveAndRun={(versionId) => {
                setActiveVersionId(versionId);
                void handleStartRun(versionId);
              }}
            />
          )}

          {activeTab === 'about' && <HowItWorksView />}
        </div>
      </main>
    </div>
  );
}
