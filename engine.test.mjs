import test from "node:test";
import assert from "node:assert/strict";
import { example, analyze } from "./engine.mjs";
test("cascade", () => {
  const x = structuredClone(example);
  assert.equal(analyze(x).timeline.at(-1).clean, 14);
});
test("exact edge", () => {
  const x = structuredClone(example);
  x.fix[0].at = 5;
  assert.equal(analyze(x).timeline.at(-1).clean, 7);
});
test("cycle", () => {
  const x = structuredClone(example);
  x.nodes[0].parents = "site";
  assert.throws(() => analyze(x), /Cycle/);
});

test("Source rows explicitly ignore schedule fields", () => {
  const x = structuredClone(example);
  x.nodes[0].delay = 5;
  const y = analyze(x).timeline;
  assert.equal(y[0].clean, 6);
  assert.equal(y[0].source, true);
  assert.equal(y[0].ignoredFields, "period, phase, delay");
  assert.equal(y[1].ignoredFields, "");
});

test("forcing store early buys an entire downstream period", () => {
  const y = analyze(example);
  assert.deepEqual(
    y.interventions.map((r) => [r.id, r.finish, r.sooner]),
    [
      ["store", 7, 7],
      ["site", 10, 4],
    ],
  );
});
test("a second parent can mask the early store", () => {
  const x = structuredClone(example);
  x.nodes.push({ id: "slow", parents: "feed", period: 10, phase: 0, delay: 0 });
  x.nodes[2].parents = "store,slow";
  assert.equal(analyze(x).interventions.find((r) => r.id === "store").sooner, 0);
});
test("even manual runs retain processing delay and branch completion", () => {
  const x = structuredClone(example);
  x.nodes[2].delay = 2;
  x.nodes.push({ id: "other", parents: "feed", period: 1, phase: 0, delay: 20 });
  const r = analyze(x).interventions.find((r) => r.id === "site");
  assert.equal(r.finish, 26);
  assert.equal(r.improvedEndpoints, 1);
  assert.equal(r.endpointTicksSaved, 4);
});

test("a negative phase cannot round a refresh earlier than its input", () => {
  const x = structuredClone(example);
  x.nodes.pop();
  x.nodes[1].period = 1;
  x.nodes[1].phase = -Number.MAX_SAFE_INTEGER;
  x.fix[0].at = Number.MAX_SAFE_INTEGER - 1;
  const y = analyze(x);
  assert.equal(y.timeline[1].refresh, x.fix[0].at);
  assert.equal(y.interventions[0].removedWait, 0);
});
test("reported endpoint savings reconcile with each intervention", () => {
  const x = structuredClone(example);
  x.nodes.push({ ...x.nodes[2], id: "copy" });
  const y = analyze(x);
  const changes = y.endpointChanges.filter((r) => r.refresh === "store");
  assert.equal(changes.length, 2);
  assert.equal(
    changes.reduce((n, r) => n + r.saved, 0),
    y.interventions[0].endpointTicksSaved,
  );
});

test("aggregate endpoint savings exceeding the safe range stay exact", () => {
  const nodes = [
    ["root", "", 1, 0],
    ["mid", "root", 1, 5000000000000001],
    ["a", "mid", 1, 0],
    ["b", "mid", 2, 0],
  ].map(([id, parents, period, phase]) => ({ id, parents, period, phase, delay: 0 }));
  const r = analyze({ nodes, fix: [{ at: 0 }] });
  assert.equal(r.interventions[0].id, "mid");
  assert.equal(r.interventions[0].endpointTicksSaved, "10000000000000003");
  assert.equal(
    r.endpointChanges.filter((row) => row.refresh === "mid").reduce((n, r) => n + BigInt(r.saved), 0n),
    10000000000000003n,
  );
});

test("list references cannot silently select another nodes identifier", () => {
  for (const bad of ["ref ", "ref,part", " ref"]) {
    const x = structuredClone(example);
    x.nodes[0].id = bad;
    assert.throws(() => analyze(x), /commas|spaces/);
  }
});
