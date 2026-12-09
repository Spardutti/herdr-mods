import { test } from "node:test";
import assert from "node:assert/strict";
import { boardCards, emptyMessage, filterCounts, closePrompt, isWorktree, lastInSpace, mainCheckout, matchCards, moveSelection, needsYou, nextCard, prevCard } from "./cards.js";

const agent = (address, status, extra = {}) => ({
  address, status, pane: `p-${address}`, space: "wsl/s1", space_name: "app", title: "", tab_name: "2", seq: 0, ...extra,
});
test("boardCards keeps Herdr's order whatever the status: [w, b] stays [w, b]", () => {
  const list = [agent("w", "working"), agent("b", "blocked")];

  assert.deepEqual(boardCards(list, [], "all").map((c) => c.address), ["w", "b"]);
});

test("boardCards puts a project's cards side by side, its main checkout before its worktrees", () => {
  const list = [agent("wt1", "idle", { pane: "p1" }), agent("other", "idle", { space_name: "api" }), agent("wt2", "idle", { pane: "p2" }), agent("main", "idle")];
  const panes = [{ pane: "p1", cwd: "/h/.herdr/worktrees/app/a" }, { pane: "p2", cwd: "/h/.herdr/worktrees/app/b" }];

  assert.deepEqual(boardCards(list, panes, "all").map((c) => c.address), ["main", "wt1", "wt2", "other"]);
});

test("boardCards keeps a renamed main checkout beside its worktrees", () => {
  const list = [agent("wt", "idle", { pane: "p1" }), agent("other", "idle", { space_name: "api" }), agent("main", "idle", { pane: "p2", space_name: "Shop" })];
  const panes = [{ pane: "p1", cwd: "/h/.herdr/worktrees/shop/a" }, { pane: "p2", cwd: "/h/projects/shop" }];

  assert.deepEqual(boardCards(list, panes, "all").map((c) => c.address), ["main", "wt", "other"]);
});

test("boardCards with filter \"working\" drops the blocked card", () => {
  const list = [agent("w", "working"), agent("b", "blocked")];

  assert.deepEqual(boardCards(list, [], "working").map((c) => c.address), ["w"]);
});

test("boardCards takes branch \"fix/x\" and cwd from the agent's pane p3", () => {
  const list = [agent("a", "idle", { pane: "p3" })];
  const panes = [{ pane: "p3", cwd: "/h/.herdr/worktrees/app/fix-x", branch: "fix/x" }];

  const [card] = boardCards(list, panes, "all");

  assert.deepEqual([card.cwd, card.branch, card.worktree], ["/h/.herdr/worktrees/app/fix-x", "fix/x", true]);
});

test("boardCards names a card by its space and its machine by the space id", () => {
  const [card] = boardCards([agent("a", "idle", { space: "wsl/s9", space_name: "herdr-mods" })], [], "all");

  assert.deepEqual([card.project, card.machine], ["herdr-mods", "wsl"]);
});

test("boardCards strips the status glyph from the title, and falls back to the tab name", () => {
  const list = [agent("a", "idle", { title: "✳ Fix the login", seq: 2 }), agent("b", "idle", { title: "⠋ ", seq: 1 })];

  const titles = boardCards(list, [], "all").map((c) => c.title);

  assert.deepEqual(titles, ["Fix the login", "2"]);
});

test("boardCards names the agent by its program, else its app, else \"agent\"; no pane leaves cwd and branch null", () => {
  const list = [agent("a", "idle", { seq: 3, program: { name: "Claude Code" } }), agent("b", "idle", { seq: 2, app: "codex" }), agent("c", "idle", { seq: 1 })];

  const cards = boardCards(list, [], "all");

  assert.deepEqual(cards.map((c) => [c.agent, c.cwd, c.branch, c.worktree]), [["Claude Code", null, null, false], ["codex", null, null, false], ["agent", null, null, false]]);
});

const cards = (...statuses) => statuses.map((status, i) => ({ address: `a${i}`, pane: `p${i}`, status }));

test("nextCard after p1 of three is p2, after p2 wraps to p0, with none focused is p0", () => {
  const list = cards("idle", "idle", "idle");

  assert.deepEqual([nextCard(list, "p1").pane, nextCard(list, "p2").pane, nextCard(list, null).pane], ["p2", "p0", "p0"]);
});

test("prevCard before p1 of three is p0, before p0 wraps to p2, with none focused is p2", () => {
  const list = cards("idle", "idle", "idle");

  assert.deepEqual([prevCard(list, "p1").pane, prevCard(list, "p0").pane, prevCard(list, null).pane], ["p0", "p2", "p2"]);
});

test("nextCard and prevCard of no cards are null", () => {
  assert.deepEqual([nextCard([], null), prevCard([], null)], [null, null]);
});

test("needsYou picks the first blocked card over an earlier done one, else the first done, else null", () => {
  assert.deepEqual([
    needsYou(cards("done", "blocked", "blocked"))?.pane,
    needsYou(cards("idle", "done", "done"))?.pane,
    needsYou(cards("idle", "working")),
  ], ["p1", "p1", null]);
});

test("filterCounts of 2 blocked and 1 idle gives { all: 3, blocked: 2, done: 0, working: 0, idle: 1 }", () => {
  const list = [agent("a", "blocked"), agent("b", "blocked"), agent("c", "idle")];

  assert.deepEqual(filterCounts(list), { all: 3, blocked: 2, done: 0, working: 0, idle: 1 });
});

test("isWorktree(\"/home/u/.herdr/worktrees/app/fix-x\") is true, \"/home/u/projects/app\" is false", () => {
  assert.deepEqual([isWorktree("/home/u/.herdr/worktrees/app/fix-x"), isWorktree("/home/u/projects/app"), isWorktree(null)], [true, false, false]);
});

test("matchCards(\"otacon remind\") keeps the otacon card about reminders and drops the others", () => {
  const list = [
    { address: "a", project: "otacon", title: "Month reminders", branch: "feat/reminders", agent: "Claude Code" },
    { address: "b", project: "otacon", title: "Fix login", branch: null, agent: "Claude Code" },
    { address: "c", project: "stash", title: "Remind me later", branch: "main", agent: "Claude Code" },
  ];

  assert.deepEqual(matchCards(list, "Otacon  remind").map((c) => c.address), ["a"]);
});

test("matchCards finds a card by its branch, and an empty query keeps every card", () => {
  const list = [{ address: "a", project: "app", title: "x", branch: "fix/login", agent: "codex" }, { address: "b", project: "app", title: "y", branch: null, agent: "codex" }];

  assert.deepEqual([matchCards(list, "login").map((c) => c.address), matchCards(list, " ").length], [["a"], 2]);
});

test("boardCards keeps a leading emoji in the title, as Herdr's own agents list does: \"🚀 Deploy\"", () => {
  const [card] = boardCards([agent("a", "idle", { title: "🚀 Deploy" })], [], "all");

  assert.equal(card.title, "🚀 Deploy");
});

test("boardCards names a worktree card by its repo: space \"agents\" in /h/.herdr/worktrees/otacon/agents is \"otacon\"", () => {
  const list = [agent("a", "idle", { pane: "p1", space_name: "agents" }), agent("b", "idle", { pane: "p2", space_name: "herdr-mods" })];
  const panes = [{ pane: "p1", cwd: "/h/.herdr/worktrees/otacon/agents/src", branch: "agents" }, { pane: "p2", cwd: "/h/projects/herdr-mods", branch: "main" }];

  assert.deepEqual(boardCards(list, panes, "all").map((c) => c.project), ["otacon", "herdr-mods"]);
});

test("moveSelection on 7 cards in rows of 3: right 1→2, left 1→0, down 1→4, up 4→1", () => {
  const grid = { count: 7, cols: 3 };

  assert.deepEqual([moveSelection(1, "right", grid), moveSelection(1, "left", grid), moveSelection(1, "down", grid), moveSelection(4, "up", grid)], [2, 0, 4, 1]);
});

test("moveSelection stays put off the grid: left of 0, up from 1, down from 5 of 7, right of 6", () => {
  const grid = { count: 7, cols: 3 };

  assert.deepEqual([moveSelection(0, "left", grid), moveSelection(1, "up", grid), moveSelection(5, "down", grid), moveSelection(6, "right", grid), moveSelection(3, "enter", grid)], [0, 1, 5, 6, 3]);
});

test("emptyMessage says no agents run when none do, and names the filter when it hides them all", () => {
  assert.deepEqual([emptyMessage(0, "all").startsWith("No agents running"), emptyMessage(3, "done")],
    [true, "No agents are done. Pick All in the bar to see the other 3."]);
});

test("emptyMessage reads as a sentence for every filter: Needs you gives \"Nobody needs you right now.\"", () => {
  assert.deepEqual(["blocked", "working", "idle"].map((f) => emptyMessage(2, f)), [
    "Nobody needs you right now. Pick All in the bar to see the other 2.",
    "No agents are working. Pick All in the bar to see the other 2.",
    "No agents are idle. Pick All in the bar to see the other 2.",
  ]);
});

test("lastInSpace is true for the only pane of space s1, false when its other tab holds a second pane", () => {
  const spaces = [{ id: "s1", tabs: [{ id: "t1" }, { id: "t2" }] }, { id: "s2", tabs: [{ id: "t3" }] }];
  const card = { pane: "p1", space: "s1" };
  const alone = [{ pane: "p1", tab: "t1" }, { pane: "p9", tab: "t3" }];
  assert.deepEqual([lastInSpace(card, spaces, alone), lastInSpace(card, spaces, [...alone, { pane: "p2", tab: "t2" }])], [true, false]);
});

test("closePrompt for the last pane of s1 closes the space confirmed and says so", () => {
  const spaces = [{ id: "s1", tabs: [{ id: "t1" }] }];
  assert.deepEqual(closePrompt({ pane: "p1", space: "s1", project: "app" }, spaces, [{ pane: "p1", tab: "t1" }]), {
    title: "Close app?",
    detail: "It's the last agent in its space, so the space closes too.",
    command: { name: "space.close", args: { id: "s1", confirmed: true } },
  });
});

test("closePrompt with a second pane in s1 closes only pane p1", () => {
  const spaces = [{ id: "s1", tabs: [{ id: "t1" }] }];
  const panes = [{ pane: "p1", tab: "t1" }, { pane: "p2", tab: "t1" }];
  assert.deepEqual(closePrompt({ pane: "p1", space: "s1", project: "app" }, spaces, panes), {
    title: "Close this app agent?",
    detail: "Only this agent closes; the rest of its space stays.",
    command: { name: "pane.close", args: { pane: "p1" } },
  });
});

test("mainCheckout of \"/h/app/.git\" is \"/h/app\", and a bare repo's \"/h/app/.bare\" has none", () => {
  assert.deepEqual([mainCheckout("/h/app/.git"), mainCheckout("/h/app/.bare")], ["/h/app", null]);
});

test("lastInSpace is false when card p1 is gone and only p2 is left in s1", () => {
  const spaces = [{ id: "s1", tabs: [{ id: "t1" }] }];
  assert.equal(lastInSpace({ pane: "p1", space: "s1" }, spaces, [{ pane: "p2", tab: "t1" }]), false);
});

test("boardCards passes a ready-made chat card through unchanged", () => {
  const chat = { address: "wsl/p9", pane: "wsl/p9", chat: true, status: "blocked", repo: "shop", worktree: false };
  assert.deepEqual(boardCards([agent("w", "working"), chat], [], "all").at(-1), chat);
});

test("boardCards filters chat cards by status like agents: blocked keeps only the blocked chat", () => {
  const chat = (address, status) => ({ address, pane: address, chat: true, status, repo: "shop", worktree: false });
  assert.deepEqual(boardCards([chat("c1", "idle"), chat("c2", "blocked")], [], "blocked").map((c) => c.address), ["c2"]);
});
