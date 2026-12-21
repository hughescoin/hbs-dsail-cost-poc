"use client";
import { useEffect, useState } from "react";
import { defaults, settings, type Run, type Visit } from "../lib/market";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const money = (n: number) => usd.format(n / 100);
const roles = ["seller", "buyer"] as const;
function Transcript({ visits }: { visits: Visit[] }) {
  return visits.map((v, i) => (
    <details className="visit" key={i}>
      <summary>
        {i + 1}. {v.buyer} ·{" "}
        {v.sale === "None" ? v.outcome : `${v.sale} ${money(v.paid)}`}
      </summary>
      {v.messages.map((m, j) => (
        <p key={j}>
          <b>{m.role === "seller" ? "Fold" : v.buyer}</b> {m.line}{" "}
          <small>
            {m.action} {m.applied ? money(m.applied) : ""} {m.note}
          </small>
        </p>
      ))}
    </details>
  ));
}
function Ledger({ run }: { run: Run | null }) {
  const days = run?.days ?? [];
  const count = run && run.size !== "full" ? 1 : settings.days;
  const [stall, setStall] = useState<"fold" | "steam">("fold");
  const sum = (key: "sold" | "profit" | "revenue") =>
    days.reduce((n, d) => n + d[stall][key], 0);
  const running = run?.status === "running";
  return (
    <section className="ledger">
      <div className="bar">
        <h2>Daily results</h2>
        <div className="toggle">
          {(["fold", "steam"] as const).map((s) => (
            <button
              type="button"
              key={s}
              aria-pressed={s === stall}
              onClick={() => setStall(s)}
            >
              {s === "fold" ? "Fold" : "Steam"}
            </button>
          ))}
        </div>
      </div>
      <p className="status" role="status">
        {!run
          ? "Results appear here as each market day closes."
          : `Run ${run.id} · ${running ? `Day ${days.length + 1} · ${run.visits.length} visits closed` : run.status === "budget" ? "Budget reached" : run.status} · ${run.calls} decisions`}
      </p>
      {run?.status === "budget" && (
        <div className="warning" role="alert">
          <h2>Budget reached</h2>AI Gateway returned 402. This run has stopped.
          Ask the key owner to review the budget before starting again.
        </div>
      )}
      {run?.status === "failed" && (
        <p role="alert" className="warning">
          Simulation stopped. Saved results are below. Review the run log before
          retrying.
        </p>
      )}
      <div className="scroll">
        <table aria-label={`${stall} daily results`}>
          <thead>
            <tr>
              {["Day", "List", "Sold", "Revenue", "Avg. off", "Profit"].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: count }, (_, i) => {
              const d = days[i]?.[stall];
              return (
                <tr key={i}>
                  <th scope="row">{String(i + 1).padStart(2, "0")}</th>
                  {d ? (
                    <>
                      <td>{money(d.price)}</td>
                      <td>{d.sold}</td>
                      <td>{money(d.revenue)}</td>
                      <td>{d.discount.toFixed(1)}%</td>
                      <td>{money(d.profit)}</td>
                    </>
                  ) : running && i === days.length ? (
                    <td colSpan={5} className="open">
                      {run[stall]
                        ? `${money(run[stall].price)} list · ${run[stall].prep} prepped`
                        : "Setting prices…"}
                    </td>
                  ) : (
                    Array.from({ length: 5 }, (_, j) => (
                      <td key={j} className="dash">
                        —
                      </td>
                    ))
                  )}
                </tr>
              );
            })}
          </tbody>
          {days.length > 0 && (
            <tfoot>
              <tr>
                <th colSpan={2}>Total</th>
                <td>{sum("sold")}</td>
                <td>{money(sum("revenue"))}</td>
                <td></td>
                <td>{money(sum("profit"))}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="fine">
        Average discount is measured against the daily list price on sold boxes.
        Profit includes rent and unsold stock.
      </p>
      {run && (
        <>
          <div className="bar log">
            <h3>Market journal</h3>
            <a href={`/api/runs?id=${run.id}`} target="_blank" rel="noreferrer">
              View saved JSON ↗
            </a>
          </div>
          {days.map((d, i) => (
            <details className="day" key={i}>
              <summary>
                Day {i + 1} · {d.visits.length} visits
              </summary>
              {(["fold", "steam"] as const).map((s) => (
                <p key={s}>
                  <b>{s === "fold" ? "Fold" : "Steam"}</b> · {d[s].prep}{" "}
                  prepped, {d[s].leftover} left, {d[s].rush} rush. {d[s].reason}
                </p>
              ))}
              <Transcript visits={d.visits} />
            </details>
          ))}
          {run.visits.length > 0 && (
            <>
              <h3>Today’s visits</h3>
              <Transcript visits={run.visits} />
            </>
          )}
          {run.issues.length > 0 && (
            <details open>
              <summary>Run log ({run.issues.length})</summary>
              {run.issues.map((v, i) => (
                <p key={i}>{v}</p>
              ))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
export default function Market() {
  const [form, setForm] = useState(defaults),
    [run, setRun] = useState<Run | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const id = run?.id,
    running = run?.status === "running";
  useEffect(() => {
    if (id && !running) return;
    const key = id ?? new URLSearchParams(location.search).get("run");
    if (!key) return;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function refresh() {
      try {
        const res = await fetch(`/api/runs?id=${encodeURIComponent(key!)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 404) {
          setError("Saved run not found.");
          return;
        }
        if (!res.ok) throw new Error();
        const data: Run = await res.json();
        if (controller.signal.aborted) return;
        if (!id) setForm(data.briefs);
        setRun(data);
        setError("");
        if (data.status === "running") timer = setTimeout(refresh, 4000);
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to refresh. Retrying the saved run…");
          timer = setTimeout(refresh, 8000);
        }
      }
    }
    timer = setTimeout(refresh, id ? 3000 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, running]);
  async function launch(e: React.FormEvent) {
    e.preventDefault();
    if (busy || running) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        return;
      }
      history.replaceState(null, "", `?run=${data.id}`);
      setRun(data);
    } catch {
      setError("Start not confirmed. Check the project before retrying.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workbench">
      <form onSubmit={launch}>
        <div className="bar">
          <h2>Agent instructions</h2>
          <button
            type="button"
            className="reset"
            disabled={busy || running}
            onClick={() => setForm(defaults)}
          >
            Reset
          </button>
        </div>
        {roles.map((role) => (
          <label key={role}>
            {role === "seller" ? "Seller" : "Buyers"}{" "}
            <span>
              {role === "seller" ? "Pricing & negotiation" : "Four personas"}
            </span>
            <textarea
              rows={5}
              value={form[role]}
              disabled={busy || running}
              onChange={(e) => setForm({ ...form, [role]: e.target.value })}
              required
              maxLength={1600}
            />
          </label>
        ))}
        <button
          className="launch"
          disabled={busy || running || roles.some((r) => !form[r].trim())}
        >
          {busy
            ? "Opening market…"
            : running
              ? "Simulation running…"
              : "Run simulation"}{" "}
          <span aria-hidden="true">→</span>
        </button>
        <p className="fine">6 days · 10 visitors a day · Up to 5 rounds each</p>
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
      </form>
      <Ledger run={run} />
    </div>
  );
}
