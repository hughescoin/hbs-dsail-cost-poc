import { getRepository } from '@/lib/db';

export const dynamic = 'force-dynamic';

const POLL_INTERVAL_MS = 650;
const HEARTBEAT_INTERVAL_MS = 10_000;
const MAX_STREAM_DURATION_MS = 50_000;

function sleepMs(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const initialSeq = Math.max(0, Number(url.searchParams.get('afterSeq') ?? '0') || 0);
  const encoder = new TextEncoder();

  const repo = getRepository();
  const initialRun = await repo.getRun(id);
  if (!initialRun) {
    return new Response(JSON.stringify({ error: `Run ${id} not found` }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastSeq = initialSeq;
      const startedAt = Date.now();
      let lastHeartbeatAt = Date.now();

      const enqueueSafe = (chunk: string): boolean => {
        if (request.signal.aborted) return false;
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          return false;
        }
      };

      try {
        while (!request.signal.aborted) {
          const events = await repo.listEventsAfter(id, lastSeq);
          let terminalSeen = false;

          for (const ev of events) {
            lastSeq = ev.seq;
            const ok = enqueueSafe(
              `id: ${ev.seq}\nevent: ${ev.eventType}\ndata: ${JSON.stringify(ev)}\n\n`,
            );
            if (!ok) return;
            if (
              ev.eventType === 'run_completed' ||
              ev.eventType === 'budget_reached' ||
              ev.eventType === 'run_failed'
            ) {
              terminalSeen = true;
            }
          }

          if (terminalSeen) {
            enqueueSafe(`event: done\ndata: ${JSON.stringify({ lastSeq })}\n\n`);
            break;
          }

          const run = await repo.getRun(id);
          if (
            !run ||
            run.status === 'completed' ||
            run.status === 'budget_reached' ||
            run.status === 'failed'
          ) {
            enqueueSafe(
              `event: done\ndata: ${JSON.stringify({ lastSeq, status: run?.status ?? 'unknown' })}\n\n`,
            );
            break;
          }

          const now = Date.now();
          if (now - startedAt >= MAX_STREAM_DURATION_MS) {
            enqueueSafe(`event: reconnect\ndata: ${JSON.stringify({ lastSeq })}\n\n`);
            break;
          }

          if (now - lastHeartbeatAt >= HEARTBEAT_INTERVAL_MS) {
            enqueueSafe(`: ping\n\n`);
            lastHeartbeatAt = now;
          }

          await sleepMs(POLL_INTERVAL_MS, request.signal);
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Stream already closed by abort
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
