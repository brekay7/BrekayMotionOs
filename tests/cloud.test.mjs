// Run after python cloudflare/build.py. No requests to Cloudflare or AI.
import assert from "node:assert/strict";
import { test } from "node:test";
import { byteRange, parseClip, cloudRequest, runCloud } from "../.qa/cloudflare/cloud.mjs";

const input = { topic: "  Mengapa ada awan?  ", style: "print", seconds: 15 };
test("accept only supported cloud settings, without provider data", () => {
  assert.deepEqual(parseClip({ ...input, token: "ignore", scenes: [{}] }), {
    topic: input.topic.trim(),
    style: "print",
    seconds: 15,
  });
  for (const invalid of [
    { topic: "  " },
    { topic: "x".repeat(161) },
    { seconds: 20 },
    { style: "__proto__" },
    { script: ["a"] },
    { script: ["a", "b", ""] },
    { script: ["a", "b", "x".repeat(96)] },
  ])
    assert.equal(parseClip({ ...input, ...invalid }), null);
  const job = parseClip({ ...input, script: ["Pelangi", "Sinar matahari", "Tetes air"] });
  assert.deepEqual(
    job.scenes.map((s) => s.icon),
    ["rainbow", "sun", "water"],
  );
});
test("MP4 range parsing supports seeking and suffixes", () => {
  assert.deepEqual(byteRange(null, 100), [0, 99]);
  assert.deepEqual(byteRange("bytes=35-", 100), [35, 99]);
  assert.deepEqual(byteRange("bytes=80-150", 100), [80, 99]);
  assert.deepEqual(byteRange("bytes=-12", 100), [88, 99]);
  for (const r of ["bytes=100-", "bytes=-0", "bytes=60-4", "bytes=1-2,5-8", "bytes=-"])
    assert.equal(byteRange(r, 100), null);
});
test("one job at a time, no automatic rerender on interruption", async () => {
  let jobs = [],
    alarm,
    calls = 0;
  const storage = {
    sql: { exec: () => [] },
    transaction: (cb) => cb(storage),
    get: () => structuredClone(jobs),
    put: (key, value) => {
      jobs = structuredClone(value);
    },
    setAlarm: (value) => {
      alarm = value;
    },
  };
  const ctx = { storage };
  const post = () =>
    cloudRequest(
      ctx,
      new Request("https://local/api/cloud", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    );
  assert.equal((await post()).status, 202);
  assert.ok(alarm);
  assert.equal((await post()).status, 409);
  jobs[0].status = "render";
  await runCloud(ctx, {
    AI: {
      run() {
        calls++;
      },
    },
  });
  assert.equal(calls, 0);
  assert.equal(jobs[0].status, "failed");
  jobs = Array(5).fill(jobs[0]);
  assert.equal((await post()).status, 409);
});
