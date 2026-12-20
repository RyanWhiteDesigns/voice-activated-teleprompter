import { parse, match, archived } from "./tracking.mjs";
import assert from "node:assert/strict";
const end = "john was baptizing in the jordan river";
const s = parse("many words about the temple in jerusalem ".repeat(8) + end);
assert.equal(match(s, end, 0), s.count);
assert.equal(
  match(s, "let me tell you a story about when i was in the navy " + end, 0),
  s.count,
);
assert.equal(match(s, "nothing else to see today", 0), null);
assert.equal(match(s, "in the", 0), null);
assert.equal(match(s, "many", 0), 1);
assert.equal(match(s, "many words about", 1), 3);
assert.equal(match(s, "many words about", 3), null);
assert.equal(match(s, "many words about the temple", 5), null);
assert.equal(
  match(parse("Mark 1:10–11"), "mark chapter one verses ten and eleven", 0),
  4,
);
assert.equal(match(parse("Melchizedek"), "Melchisedec", 0), 1);
const t = parse(
  "[SECTION: Title]\nHello **world**. [pause here]\n[CHAPTER: Next]\nHow are you?",
);
assert.deepEqual(t.display, ["Hello", "world", "How", "are", "you"]);
assert.deepEqual(t.chapters, [
  { title: "Title", pos: 0 },
  { title: "Next", pos: 2 },
]);
assert.deepEqual(t.sentences, [0, 2]);
assert.equal(parse("one line\n\tsecond line", true).count, 2);
assert.equal(archived({ updated: 0 }, 14 * 86400000), true);
assert.equal(archived({ updated: 0 }, 14 * 86400000 - 1), false);
console.log("Tracking checks passed");
const sample = parse(
  "why would people travel all the way to the jordan river for forgiveness there was already a temple in jerusalem so what was john doing out in the wilderness to answer that question we need to go back to isaiah",
);
for (let i = 1; i <= sample.count; i++)
  assert.equal(match(sample, sample.display.slice(0, i).join(" "), i - 1), i);
const skip = parse("intro ".repeat(32) + end);
assert.equal(match(skip, end, 0), skip.count);
assert.equal(match(skip, "i was in the navy " + end, 0), skip.count);
assert.equal(
  match(parse("first section. " + end + " and then " + end), end, 0),
  9,
);
