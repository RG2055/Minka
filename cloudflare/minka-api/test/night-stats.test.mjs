import test from "node:test";
import assert from "node:assert/strict";
import { computeNightStats } from "../src/night-stats.js";

const row = (date, t, order, sh, ei, beds = {}) => ({ date, saved_at: t, order_json: JSON.stringify(order), sh, ei, beds_json: JSON.stringify(beds) });

test("night history: parts, beds, the newest save per night, part times across midnight", () => {
  const s = computeNightStats([
    row("01.12.2026", 1, ["B", "A"], 0, 0),
    row("01.12.2026", 2, ["A", "B", "C", "D"], 0, 1),           // 00:00–07:30 in four
    row("02.12.2026", 3, ["A", "B", "C"], 23, 2, { nmp_center: "A" }), // 23:00–08:00 in three
    row("02.12.2026", 4, [], 0, 0, {})                          // an empty save keeps the night
  ]);
  assert.equal(s.nights, 2);
  assert.equal(s.bedNights, 1);
  assert.deepEqual(s.parts.A, [2, 0, 0, 0]);
  assert.deepEqual(s.parts.D, [0, 0, 0, 1]);
  // night 1 was not arranged and night 2's layout lacks B and C: A gets the bed A had most often, the others the
  // free beds in order, so beds count every night as parts do
  assert.deepEqual(s.beds.A, { nmp_center: 2 });
  assert.deepEqual(s.beds.B, { main_left_top: 2 });
  assert.deepEqual(s.beds.C, { main_left_bottom: 2 });
  assert.deepEqual(s.beds.D, { main_right_top: 1 });
  assert.deepEqual(s.starts, { "00:00": 1, "23:00": 1 });
  assert.deepEqual(s.ends, { "07:30": 1, "08:00": 1 });
  assert.equal(s.wins.D[3], "05:38–07:30");
  assert.equal(s.wins.C[2], "05:00–08:00");
  assert.equal(s.wins.A[1], "");
  assert.deepEqual(s.splits.A, { "00:00": 1, "23:00": 1 });
  assert.equal(s.partWins[3], "05:38–07:30");
});
