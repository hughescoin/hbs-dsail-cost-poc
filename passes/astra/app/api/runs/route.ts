import { start } from "workflow/api";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { lunch } from "../../../workflows/lunch";
import { readRun, reserve, save } from "../../../lib/store";
import { defaults } from "../../../lib/market";

const brief = z.string().trim().min(1).max(1600);
const input = z
  .object({
    seller: brief.default(defaults.seller),
    buyer: brief.default(defaults.buyer),
    size: z.enum(["negotiation", "day", "full"]).default("full"),
  })
  .strict();
const error = (message: string, status: number) =>
  Response.json({ error: message }, { status });
export async function POST(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return error("Use the market form.", 400);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (
    !parsed.success ||
    (parsed.data.size !== "full" && process.env.NODE_ENV !== "development")
  )
    return error("Check the instructions and run size.", 400);
  if (!process.env.AI_GATEWAY_API_KEY?.trim())
    return error(
      "Simulation unavailable. The project owner needs to configure the app key.",
      503,
    );
  const { size, ...briefs } = parsed.data;
  try {
    const { run, etag } = await reserve(size, briefs);
    try {
      await start(lunch, [run.id]);
      metric("market.starts", 1, { outcome: "started", size });
    } catch {
      run.status = "failed";
      run.finished = Date.now();
      run.issues.push("Workflow could not start.");
      await save(run, etag);
      metric("market.starts", 1, { outcome: "failed", size });
    }
    return Response.json(run, { status: 202 });
  } catch {
    return error(
      "Could not confirm the checkpoint. Check storage before starting again.",
      503,
    );
  }
}
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  try {
    const state = await readRun(id);
    if (!state) return error("Run not found in this environment.", 404);
    return Response.json(state.run, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return error("Could not read the saved run.", 503);
  }
}
