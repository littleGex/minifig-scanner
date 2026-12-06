#!/usr/bin/env node
// Cross-check series.js against the open box-code data in le0pard/lego-scanner
// (L-Scan, MIT licence): https://github.com/le0pard/lego-scanner/tree/main/src/lib/data
//
//   node scripts/crosscheck.js                     fetch the JSON files from GitHub
//   node scripts/crosscheck.js path/to/lego-scanner  read a local clone instead
//
// For each series it reports:
//   conflicts  - a code the two datasets give to different figures (exit code 1)
//   new codes  - codes L-Scan has that we don't (candidates; still need a second source)
//   missing    - our codes L-Scan doesn't have (informational)
// and lists L-Scan series files we have no series for.
// L-Scan is one source. Never add a code on its word alone.

const fs = require("fs");
const path = require("path");

const RAW = "https://raw.githubusercontent.com/le0pard/lego-scanner/main/src/lib/data/";
const DATA_DIR = "src/lib/data";

// series.js key -> L-Scan file name (without .json). Keys like "s31" map to "series-31" automatically.
const FILE_FOR_KEY = {
  shrek: "shrek-series",
  spiderverse: "spiderman-spiderverse",
  dnd: "dungeons-and-dragons",
};
// L-Scan files that aren't minifigure series we track.
const IGNORE_FILES = new Set(["f1-race-cars"]);

function loadOurs() {
  global.window = {};
  require(path.join(__dirname, "..", "series.js"));
  return window.SERIES;
}

function fileFor(key) {
  if (FILE_FOR_KEY[key]) return FILE_FOR_KEY[key];
  const m = /^s(\d+)$/.exec(key);
  return m ? `series-${m[1]}` : key;
}

async function makeReader(localRoot) {
  if (localRoot) {
    const dir = path.join(localRoot, DATA_DIR);
    if (!fs.existsSync(dir)) throw new Error(`No ${DATA_DIR} under ${localRoot}`);
    return {
      label: dir,
      async read(name) {
        const f = path.join(dir, name + ".json");
        return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
      },
      async list() {
        return fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5));
      },
    };
  }
  return {
    label: RAW,
    async read(name) {
      const res = await fetch(RAW + name + ".json");
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
      return res.json();
    },
    list: null, // GitHub's listing API isn't always reachable; probe likely names instead
  };
}

function compare(series, theirs) {
  const ourFig = {}; // code -> figure
  for (const f of series.figures) for (const c of f.codes) ourFig[c] = f;
  const result = { confirmed: 0, total: Object.keys(ourFig).length, conflicts: [], extra: [], missing: [] };
  const seen = new Set();

  for (const m of theirs.minifigures || []) {
    const codes = (m.identifiers || []).map(i => String(i.code));
    // Match their figure to ours by shared codes, falling back to the name.
    const votes = {};
    for (const c of codes) if (ourFig[c]) votes[ourFig[c].id] = (votes[ourFig[c].id] || 0) + 1;
    const top = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const mine = top
      ? series.figures.find(f => f.id === top[0])
      : series.figures.find(f => norm(f.name) === norm(m.name));

    for (const c of codes) {
      seen.add(c);
      if (!ourFig[c]) result.extra.push({ code: c, theirName: m.name, ours: mine });
      else if (!mine || ourFig[c].id !== mine.id)
        result.conflicts.push({ code: c, theirName: m.name, ours: ourFig[c] });
      else result.confirmed++;
    }
  }
  for (const c of Object.keys(ourFig)) if (!seen.has(c)) result.missing.push({ code: c, ours: ourFig[c] });
  return result;
}

async function main() {
  const reader = await makeReader(process.argv[2]);
  const ours = loadOurs();
  console.log(`Cross-checking against L-Scan data: ${reader.label}\n`);
  let conflicts = 0;

  for (const s of ours) {
    const name = fileFor(s.key);
    const theirs = await reader.read(name);
    if (!theirs) {
      console.log(`${s.name} (${s.set}): no L-Scan file "${name}.json". Not checked.`);
      continue;
    }
    const r = compare(s, theirs);
    conflicts += r.conflicts.length;
    console.log(`${s.name} (${s.set}): ${r.confirmed}/${r.total} codes agree, ` +
      `${r.conflicts.length} conflicts, ${r.extra.length} new, ${r.missing.length} missing`);
    for (const x of r.conflicts)
      console.log(`  CONFLICT ${x.code}: L-Scan "${x.theirName}", ours ${x.ours.id} ${x.ours.name}`);
    for (const x of r.extra)
      console.log(`  new      ${x.code}: L-Scan "${x.theirName}"` + (x.ours ? ` (= ${x.ours.id})` : " (no matching figure)"));
    for (const x of r.missing)
      console.log(`  missing  ${x.code}: ours ${x.ours.id} ${x.ours.name}`);
  }

  // Series L-Scan has that we don't.
  const known = new Set(ours.map(s => fileFor(s.key)));
  let candidates;
  if (reader.list) candidates = await reader.list();
  else {
    const nums = ours.map(s => /^s(\d+)$/.exec(s.key)).filter(Boolean).map(m => +m[1]);
    const top = nums.length ? Math.max(...nums) : 0;
    candidates = [1, 2, 3].map(n => `series-${top + n}`);
  }
  const extraSeries = [];
  for (const name of candidates) {
    if (known.has(name) || IGNORE_FILES.has(name)) continue;
    const t = await reader.read(name);
    if (t) extraSeries.push(`${name} (${t.displayName || "?"}, ${(t.minifigures || []).length} figures, ` +
      `${(t.minifigures || []).reduce((a, m) => a + (m.identifiers || []).length, 0)} codes)`);
  }
  if (extraSeries.length) console.log(`\nL-Scan series not in series.js:\n  ${extraSeries.join("\n  ")}`);

  console.log(conflicts ? `\n${conflicts} conflict(s). Check these against other sources.` : "\nNo conflicts.");
  process.exit(conflicts ? 1 : 0);
}

main().catch(e => { console.error("Cross-check failed:", e.message); process.exit(2); });
