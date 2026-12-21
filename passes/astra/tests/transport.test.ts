import test from "node:test";
import assert from "node:assert/strict";
import { gatewayOptions } from "../lib/agents";
import { originTag, validId } from "../lib/store";

test("compressed checkpoints require a matching strong origin tag", () => {
  assert.equal(originTag('W/"same"', '"same"'), '"same"');
  assert.throws(() => originTag('W/"old"', '"new"'));
  assert.throws(() => originTag('W/"same"', 'W/"same"'));
});

test("all roles require ZDR and carry the correct attribution", () => {
  for (const role of ["buyer", "seller", "pricing", "competitor"] as const) {
    assert.deepEqual(gatewayOptions("dev-1", role), {
      gateway: {
        zeroDataRetention: true,
        user: "student-astra",
        tags: [
          "hbs-poc",
          "pass-astra",
          "run-dev-1",
          `agent-${role}`,
          `env-${process.env.VERCEL_ENV ?? "development"}`,
        ],
      },
    });
  }
});
test("checkpoint reads reject other environments and paths", () => {
  const good =
    process.env.VERCEL_ENV === "production"
      ? "1"
      : process.env.VERCEL_ENV === "preview"
        ? "preview-1"
        : "dev-1";
  for (const id of [
    "1",
    "dev-1",
    "preview-1",
    "dev-0",
    "../1",
    "dev-1.json",
    "",
  ])
    assert.equal(validId(id), id === good);
});
