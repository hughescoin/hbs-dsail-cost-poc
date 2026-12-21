# Food Stall Simulator (HBS DSAIL POC, opus pass)

Run Pixel Tacos, a taco truck, for six days with AI agents. You write the seller instructions (your strategy) and the buyer instructions (the market), press Run, and compare the total profit across runs.

- **Stack:** Next.js 16 (App Router), AI SDK 7 with AI Gateway model strings, Vercel Workflow (one conversation per step), and a private Vercel Blob store.
- **Spec and background:** `notes/spec.md`, `notes/ideation.md`
- **Build status, measured costs and the deploy checklist:** `notes/build-status.md`

```bash
npm install
vercel env pull          # .env.local with BLOB_READ_WRITE_TOKEN
npm run dev              # needs AI_GATEWAY_API_KEY in .env.development.local
npm test && npm run lint && npm run typecheck && npm run build
```
