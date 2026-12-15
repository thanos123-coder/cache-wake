function check(ok, msg) {
  if (!ok) throw new Error(msg);
}
function unique(rows, k) {
  let m = new Map();
  for (const r of rows) {
    let id = r[k];
    check((typeof id !== "string" || id.trim()) && !m.has(id), "Blank or duplicate " + k + " " + id);
    m.set(id, r);
  }
  return m;
}
function words(s) {
  return [
    ...new Set(
      s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
}
function nat(x, min = 0, max = 1e7) {
  check(
    Number.isSafeInteger(x) && x >= min && x <= max,
    "Expected integer between " + min + " and " + max + ", got " + x,
  );
  return x;
}
function single(a) {
  check(a.length === 1, "Supply exactly one settings row");
  return a[0];
}
export const example = {
  nodes: [
    { id: "feed", parents: "", period: 1, phase: 0, delay: 0 },
    { id: "store", parents: "feed", period: 5, phase: 0, delay: 0 },
    { id: "site", parents: "store", period: 7, phase: 0, delay: 0 },
  ],
  fix: [{ at: 6 }],
};
export function analyze({ nodes, fix }) {
  for (const row of nodes)
    check(
      row.id === row.id.trim() && !row.id.includes(","),
      "Use nodes identifiers without commas or leading and trailing spaces.",
    );
  let m = unique(nodes, "id"),
    at = single(fix).at,
    active = new Set(),
    done = new Map();
  check(m.size <= 1000 && Number.isSafeInteger(at), "Use an integer tick and at most 1000 nodes");
  // A safe integer minus a negative phase can exceed safe Number precision.
  const tick = (ready, phase, period) => {
    if (ready <= phase) return phase;
    const distance = BigInt(ready) - BigInt(phase),
      p = BigInt(period);
    const value = Number(BigInt(ready) + ((p - (distance % p)) % p));
    check(Number.isSafeInteger(value), "Projected tick outside precise range");
    return value;
  };
  let pathChars = 0;
  function visit(id) {
    check(m.has(id), "Unknown parent " + id);
    check(!active.has(id), "Cycle at " + id);
    if (done.has(id)) return done.get(id);
    active.add(id);
    let { parents, period, phase, delay } = m.get(id);
    nat(period, 1);
    nat(delay);
    check(Number.isSafeInteger(phase), "Invalid phase");
    let ps = words(parents)
        .map(visit)
        .sort((a, b) => b.clean - a.clean),
      p = ps[0],
      ready = p?.clean ?? at;
    let refresh = p ? tick(ready, phase, period) : at,
      clean = refresh + (p ? delay : 0);
    check(Number.isSafeInteger(clean), "Tick outside precise range");
    check(Number.isSafeInteger(clean - at), "Lag outside precise range");
    pathChars += (p?.path.length ?? 0) + id.length + 3;
    check(pathChars < 12000000, "Path output too large. Shorten labels.");
    let result = {
      id,
      source: !p,
      ignoredFields: p ? "" : "period, phase, delay",
      ready,
      refresh,
      clean,
      lag: clean - at,
      path: p ? p.path + " → " + id : id,
    };
    done.set(id, result);
    active.delete(id);
    return result;
  }
  const timeline = nodes.map((n) => visit(n.id)).sort((a, b) => a.clean - b.clean);
  const parents = new Map(nodes.map((n) => [n.id, words(n.parents)])),
    upstream = new Set([...parents.values()].flat());
  const sinks = timeline.filter((n) => !upstream.has(n.id));
  const baseline = sinks.reduce((max, n) => Math.max(max, n.clean), at);
  const ordered = [...done.values()],
    actions = ordered.filter((n) => !n.source);
  const work = ordered.reduce((w, n) => w + 1 + parents.get(n.id).length, 0);
  let simulations = 0;
  const endpointChanges = [];
  let endpointText = 0;
  const interventions = actions
    .map((candidate) => {
      const removedWait = candidate.refresh - candidate.ready;
      if (removedWait && work * (simulations + 1) > 5e6)
        return {
          id: candidate.id,
          removedWait,
          status: "work limit",
          finish: "",
          sooner: "",
          improvedEndpoints: "",
          endpointTicksSaved: "",
        };
      const trial = new Map();
      if (removedWait) {
        simulations++;
        for (const row of ordered) {
          const node = m.get(row.id);
          if (row.source) {
            trial.set(row.id, at);
            continue;
          }
          let ready = at;
          for (const parent of parents.get(row.id)) ready = Math.max(ready, trial.get(parent));
          const start = row.id === candidate.id ? ready : tick(ready, node.phase, node.period);
          trial.set(row.id, start + node.delay);
        }
      }
      let listed = 0;
      let finish = at,
        improvedEndpoints = 0,
        endpointTicksSaved = 0n;
      for (const n of sinks) {
        const clean = trial.get(n.id) ?? n.clean;
        finish = Math.max(finish, clean);
        if (clean < n.clean) {
          improvedEndpoints++;
          endpointTicksSaved += BigInt(n.clean) - BigInt(clean);
          if (
            endpointChanges.length < 50000 &&
            (endpointText += candidate.id.length + n.id.length) < 5000000
          ) {
            listed++;
            endpointChanges.push({
              refresh: candidate.id,
              endpoint: n.id,
              prior: n.clean,
              projected: clean,
              saved: n.clean - clean,
            });
          }
        }
      }
      return {
        id: candidate.id,
        removedWait,
        status: "checked",
        finish,
        sooner: baseline - finish,
        improvedEndpoints,
        listed,
        detailOmitted: improvedEndpoints - listed,
        endpointTicksSaved,
      };
    })
    .sort(
      (a, b) =>
        Number(b.status === "checked") - Number(a.status === "checked") ||
        b.sooner - a.sooner ||
        (b.endpointTicksSaved > a.endpointTicksSaved
          ? 1
          : b.endpointTicksSaved < a.endpointTicksSaved
            ? -1
            : 0),
    )
    .map((row) => {
      if (row.status !== "checked") return row;
      const saved = row.endpointTicksSaved;
      return {
        ...row,
        endpointTicksSaved: saved > BigInt(Number.MAX_SAFE_INTEGER) ? String(saved) : Number(saved),
      };
    });
  return {
    timeline,
    interventions,
    endpointChanges,
  };
}
