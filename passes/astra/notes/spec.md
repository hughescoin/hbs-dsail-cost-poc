# Fold simulation contract · v1

## One lunch

1. Start fresh each morning for six days. Give both planners a catalog, prep economics, ten arrivals, the previous close (both stalls), and their own strategy. Each returns integer list cents ($5–$15), prep (1–10 boxes) and a reason. Withhold today's decisions from each other. Rotate the four profiles by absolute visit index, no sampling.
2. Ten sequential visitors, one box each at most. Pass the buyer private profile, buyer instructions, public market and conversation. Buyer responds with action, cents and dialogue. Buy takes the standing price (initially list); switch pays Steam's list if stocked and affordable; walk ends; bid is binding up to budget and no higher than standing. On a bid the seller sees the transcript, public board, remaining queue, Fold economics and seller policy, then accepts, declines or quotes. Accept cannot go below current cost. Quotes cannot rise or undercut cost. After five rounds an unmatched offer expires. Terminal buyer decisions need no seller call. Enforce bounds in code, annotate rule adjustments and keep original utterances. No global call cap.
3. Close with each stall's units, revenue, prep left, rush units, mean percentage off list across sold boxes (zero when none), and profit = receipts − 300 × prepped − 500 × rush − 600, in cents. Keep all six rows. Feedback includes both closes; buyers see only public fields.

## Execution and inspection

Next.js App Router. POST /api/runs validates and freezes two briefs, reserves a sequential environment-specific ID, and launches Vercel Workflow. Development alone accepts negotiation/day diagnostic sizes. GET /api/runs?id=… reads the private Vercel Blob JSON checkpoint, scoped by environment. This is a single-classroom simulator, not tenant isolation. Use deployment protection as configured; do not enter personal information.

One durable step per agent decision, returning a small cursor. Read fresh state, skip already-applied work on replay, and conditionally save the new cursor, plans, active exchange, transcript, totals, timing and failure state. No browser or function needs to stay alive for the whole market. Record timeouts; distinguish transient errors from terminal errors and stop on Gateway 402. A crash after inference but before durable storage can incur a repeated call; the tagged Gateway report is authoritative. Use AI SDK structured output, an explicit app key, mandatory ZDR and per-role/run tags.

The page pairs strategy editors and a Run simulation button with a live day ledger, stock and rival comparisons and expandable chats. Restore a run by URL. Clearly distinguish ready, active, completed, budget reached and failure states.

## Build and validation

Build pure transitions and economics first, then the Gateway adapter, storage/workflow, routes, and page. Stub decisions to test feedback boundaries, price and budget limits, rival sellout, rush and waste, five rounds, early exits, replay, failure paths and full-run reconciliation. Check lint, types, tests, production build and page load. After key setup run one negotiation, one lunch and a full local market through the dev route; verify saved conversations and reconcile each with its tagged report. Stop for review if the first full run exceeds $25. Then verify one full production market and record the measured results and limitations.
