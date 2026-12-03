// The agent's memory (src/memory.js), as UniiChat's: the tree, the view and
// its merges, zoom, search, with a stand-in compactor.
import fs from "node:fs";
const src = fs.readFileSync("src/memory.js", "utf8");
const core = src.slice(0, src.indexOf("  // Storage"));
const M = new Function(core + "\nreturn { mem_new, mem_push, mem_lines, mem_size, mem_pairs, mem_shrink, mem_zoom, mem_search, mem_text, mem_bytes, mem_name, mem_merge, mem_sync, mem_suspects, mem_rewrite, mem_cut, MEM_NODE };")();
let bad = 0;
const expect = (label, cond, more) => { console.log((cond ? "ok  " : "BAD ") + label + (more !== undefined ? "  " + more : "")); if (!cond) bad++; };
let calls = 0;
const asked = new Set();
const ask = async (system, user) => {
  calls++;
  const m = /Merge lines (\d+\+\d+) and (\d+\+\d+)/.exec(user);
  asked.add(m[1] + "&" + m[2]);
  return "summary of " + m[1] + " and " + m[2] + ": " + "x".repeat(300);
};

// names, a short message as its own line, a long one as its beginning
{
  const m = M.mem_new();
  M.mem_push(m, "user", "Prove add_zero.");
  M.mem_push(m, "tool", "read_file {\"path\":\"main.bend\"}\n→ " + "y".repeat(3000));
  const lines = M.mem_lines(m);
  expect("names and short line", lines[0] === "0+1|user: Prove add_zero.", lines[0]);
  expect("long message: its beginning, then zoom", lines[1].startsWith("1+1|tool: read_file") && lines[1].endsWith("(zoom for all)") && M.mem_bytes(lines[1].slice(4)) <= M.MEM_NODE);
  expect("zoom(1, 1) gives it whole", M.mem_zoom(m, 1, 1).text.length > 3000);
  expect("search finds it", M.mem_search(m, "add_zero").messages[0].id === 0);
  let threw = false;
  try { M.mem_zoom(m, 1, 2); } catch (e) { threw = true; }
  expect("zoom refuses a line that is not one", threw);
}

// the sawtooth: the view stays under its budget, merging down to half
{
  const m = M.mem_new();
  const high = 20000;
  let max = 0;
  let min = Infinity;
  let grows_only = true;
  for (let i = 0; i < 1500; i++) {
    const before = M.mem_lines(m);
    M.mem_push(m, i % 3 === 0 ? "user" : "tool", "message " + i + " " + "z".repeat(200 + (i * 37) % 900));
    const r = await M.mem_shrink(m, high, ask, 4, 4000);
    const after = M.mem_lines(m);
    if (r.merged === 0) {
      // between merges, the view only grows at its end
      grows_only = grows_only && before.every((l, k) => after[k] === l) && after.length === before.length + 1;
    } else {
      min = Math.min(min, M.mem_size(m));
    }
    max = Math.max(max, M.mem_size(m));
  }
  expect("never past the budget once shrunk", max <= high, max);
  expect("a merge goes down to about half", min <= high / 2 + 600, min);
  expect("between merges the view only grows at its end", grows_only);
  // coverage: the view covers every message once, in order
  let next = 0;
  let ok = true;
  for (const line of M.mem_lines(m)) {
    const [id, n] = line.split("|")[0].split("+").map(Number);
    ok = ok && id === next;
    next = id + n;
  }
  expect("the view covers the chat, in order", ok && next === m.msgs.length, next + " of " + m.msgs.length);
  // older lines cover more
  const spans = M.mem_lines(m).map((l) => Number(l.split("|")[0].split("+")[1]));
  expect("older lines cover more messages", spans[0] >= spans[spans.length - 1] && spans[spans.length - 1] === 1, spans.slice(0, 4) + " … " + spans.slice(-3));
  expect("each node asked for once", asked.size === calls, asked.size + " / " + calls);
  // zoom down a merged line
  const top = M.mem_lines(m)[0].split("|")[0].split("+").map(Number);
  const z = M.mem_zoom(m, top[0], top[1]);
  expect("zoom opens a merged line into its two halves", z.lines.length === 2 && z.lines[0].startsWith(top[0] + "+" + top[1] / 2 + "|"));
}

// the most due pair merges first: the oldest, at the lowest level
{
  const m = M.mem_new();
  for (let i = 0; i < 8; i++) M.mem_push(m, "user", "m" + i);
  const p = M.mem_pairs(m);
  expect("most due: the oldest pair", p[0].i === 0 && p[0].l === 0);
}

// small halves join without a call; a compactor too long is asked again, then cut
{
  const m = M.mem_new();
  for (let i = 0; i < 4; i++) M.mem_push(m, "user", "short " + i);
  let n = 0;
  await M.mem_shrink(m, 10, async () => { n++; return "never"; }, 2, 1000);
  expect("short halves join, no call", n === 0 && M.mem_lines(m)[0].includes("⁞"), M.mem_lines(m)[0]);
  const m2 = M.mem_new();
  for (let i = 0; i < 2; i++) M.mem_push(m2, "tool", "w".repeat(600));
  let tries = 0;
  await M.mem_shrink(m2, 10, async () => { tries++; return "q".repeat(700); }, 1, 1000);
  expect("too long: asked again, then cut to fit", tries === 3 && M.mem_bytes(M.mem_text(m2, 1, 0)) <= M.MEM_NODE, tries);
  const m3 = M.mem_new();
  for (let i = 0; i < 2; i++) M.mem_push(m3, "tool", "v".repeat(600));
  await M.mem_shrink(m3, 10, async () => { throw { code: "http" }; }, 1, 1000);
  expect("no compactor: the halves cut to fit", M.mem_bytes(M.mem_text(m3, 1, 0)) <= M.MEM_NODE && M.mem_lines(m3).length === 1);
  expect("past twice the budget, a cut is marked, not counted a summary", m3.cut && m3.cut["1,0"] === true && m3.made === 0);
  // within twice the budget, a silent compactor makes the merges wait
  const m4 = M.mem_new();
  for (let i = 0; i < 4; i++) M.mem_push(m4, "tool", "w" + i + " " + "w".repeat(600));
  const before = M.mem_lines(m4).join("\n");
  const r4 = await M.mem_shrink(m4, M.mem_size(m4) - 10, async () => { throw { code: "http" }; }, 2, 1000);
  expect("compactor down: no merge, the view as it was", r4.down === true && r4.merged === 0 && M.mem_lines(m4).join("\n") === before && Object.keys(m4.nodes).every((k) => k.startsWith("0,")));
  // the cuts found (marked, and an old one by its shape), then rewritten
  m3.nodes["2,9"] = M.mem_cut("x".repeat(400) + " ⁞ " + "y".repeat(400), M.MEM_NODE);
  const sus = M.mem_suspects(m3).map((x) => x.join(","));
  expect("cuts found: the marked one and one by its shape", sus.includes("1,0") && sus.includes("2,9"), sus.join(" "));
  delete m3.nodes["2,9"];
  const r3 = await M.mem_rewrite(m3, async () => "a real summary of both", 1000);
  expect("rewritten through the compactor", r3.done === 1 && M.mem_text(m3, 1, 0) === "a real summary of both" && !m3.cut["1,0"] && M.mem_suspects(m3).length === 0, JSON.stringify(r3));
  // many cuts on two levels: parallel within a level, the lower level first
  {
    const m6 = M.mem_new();
    for (let i = 0; i < 16; i++) M.mem_push(m6, "tool", "message " + i + " " + "z".repeat(600));
    await M.mem_shrink(m6, 10, async () => { throw { code: "http" }; }, 4, 1000);
    const cuts = M.mem_suspects(m6);
    const levels = [...new Set(cuts.map(([l]) => l))];
    let live = 0, most = 0;
    const order = [];
    const r6 = await M.mem_rewrite(m6, async (sys, user) => {
      live++; most = Math.max(most, live);
      const k = /Merge lines (\d+\+\d+) and/.exec(user)[1];
      order.push(k);
      await new Promise((r) => setTimeout(r, 5));
      live--;
      // a parent reads its halves rewritten, never a cut
      return "summary over " + k + (user.split("<input>")[1].includes(" … ") ? " (read a cut)" : "");
    }, 1000, null, 4);
    expect("rewrite: all of them, two levels or more", r6.done === cuts.length && levels.length >= 2 && M.mem_suspects(m6).length === 0, JSON.stringify(r6) + " " + levels);
    expect("rewrite: in parallel, at most jobs at once", most > 1 && most <= 4, "at most " + most);
    expect("rewrite: a line reads its halves rewritten", Object.values(m6.nodes).every((x) => !x.includes("(read a cut)")));
  }
  const m5 = M.mem_new();
  for (let i = 0; i < 2; i++) M.mem_push(m5, "tool", "v".repeat(600));
  await M.mem_shrink(m5, 10, async () => { throw { code: "http" }; }, 1, 1000);
  const r5 = await M.mem_rewrite(m5, async () => { throw { code: "http" }; }, 1000);
  expect("still silent: the cut kept, marked", r5.done === 0 && m5.cut["1,0"] === true && M.mem_bytes(M.mem_text(m5, 1, 0)) <= M.MEM_NODE);
}
// stored and written: two tabs, a loose memory, a replacement, a failed write
{
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const say = (m, ...xs) => xs.forEach((x) => M.mem_push(m, "user", x));
  let db = undefined;
  const a = M.mem_new();
  say(a, "a1");
  db = clone(M.mem_sync(a, db));
  expect("first write: rev 1, all stored", db.rev === 1 && a.base === 1 && db.msgs.length === 1);
  const b = Object.assign(clone(db), { base: db.msgs.length });   // another tab reads it
  say(b, "b1");
  db = clone(M.mem_sync(b, db));
  say(a, "a2");
  db = clone(M.mem_sync(a, db));
  expect("two tabs: neither loses the other's", db.msgs.map((x) => x.text).join(",") === "a1,b1,a2" && db.rev === 3, db.msgs.map((x) => x.text).join(","));
  expect("the view covers every message", M.mem_lines(a).length === 3 && M.mem_lines(a)[2].startsWith("2+1|user: a2"));
  say(a, "a3");
  db = clone(M.mem_sync(a, db));
  expect("same revision: written as it is", db.msgs.length === 4 && a.base === 4);
  const l = M.mem_new();
  l.loose = true;
  say(l, "l1");
  db = clone(M.mem_sync(l, db));
  expect("a loose memory goes after what is stored", db.msgs.map((x) => x.text).join(",") === "a1,b1,a2,a3,l1" && !l.loose);
  const r = M.mem_new();
  r.replace = true;
  say(r, "r1");
  db = clone(M.mem_sync(r, db));
  expect("a replacement overwrites", db.msgs.map((x) => x.text).join(",") === "r1" && !r.replace);
  // a write that fails after a merge: back as merged, against what is stored
  const c = Object.assign(clone(db), { base: 1 });
  say(c, "c1");
  const other = clone(db);
  other.msgs.push({ kind: "user", text: "o1", t: 1 }); other.rev += 1;
  M.mem_sync(c, other);
  Object.assign(c, c.back);
  const again = clone(M.mem_sync(c, other));
  expect("a failed write, tried again: no message twice", again.msgs.map((x) => x.text).join(",") === "r1,o1,c1", again.msgs.map((x) => x.text).join(","));
}
if (bad) { console.log(bad + " failed"); process.exit(1); }
console.log("memory ok");
