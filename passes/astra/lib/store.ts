import { get, head, list, put } from "@vercel/blob";
import { initial, type Run, type Size } from "./market";

const env = process.env.VERCEL_ENV ?? "development";
const prefix = `market/${env}/`;
const tag = env === "production" ? "" : env === "preview" ? "preview-" : "dev-";
const path = (id: string) => `${prefix}${id}.json`;
const options = {
  access: "private" as const,
  addRandomSuffix: false,
  contentType: "application/json",
};
export function validId(id: string) {
  return new RegExp(`^${tag}[1-9][0-9]*$`).test(id);
}
export async function readRun(id: string) {
  if (!validId(id)) return null;
  const file = await get(path(id), { access: "private", useCache: false });
  if (file?.statusCode !== 200) return null;
  const run: Run = await new Response(file.stream).json();
  return { run, etag: file.blob.etag };
}
export function originTag(responseTag: string, storedTag: string) {
  if (
    responseTag.replace(/^W\//, "") !== storedTag ||
    storedTag.startsWith("W/")
  )
    throw new Error("Checkpoint changed during decision");
  return storedTag;
}
export async function save(run: Run, etag: string) {
  // Brotli responses carry weak ETags. Match the read version to the
  // authoritative strong tag before using it for a conditional write.
  if (etag.startsWith("W/"))
    etag = originTag(etag, (await head(path(run.id))).etag);
  await put(path(run.id), JSON.stringify(run), {
    ...options,
    ifMatch: etag,
    allowOverwrite: true,
  });
}
export async function reserve(size: Size, briefs: Run["briefs"]) {
  let cursor: string | undefined,
    highest = 0;
  do {
    const page = await list({ prefix, cursor });
    for (const file of page.blobs) {
      const id = file.pathname.slice(prefix.length, -5);
      if (validId(id))
        highest = Math.max(highest, Number(id.slice(tag.length)));
    }
    cursor = page.cursor;
  } while (cursor);
  // Create-only put is the arbiter if two requests race or list lags a write.
  for (;;) {
    const run = initial(`${tag}${++highest}`, size, briefs);
    try {
      const file = await put(path(run.id), JSON.stringify(run), {
        ...options,
        allowOverwrite: false,
      });
      return { run, etag: file.etag };
    } catch (error) {
      if (!(await readRun(run.id))) throw error;
    }
  }
}
