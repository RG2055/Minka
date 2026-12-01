import { test } from "node:test";
import assert from "node:assert/strict";
import { deptDoctors } from "../src/rota.js";

test("department doctors: hours from the 9-17 note, else 09:00 plus the hours", () => {
  const rota = { months: [{ days: {
    "01.12.2026": { nodalu_arsti: [{ name: "A B", shift: "8", hoursNote: "9-17" }], atbildigie: [{ name: "X", shift: "9" }] },
    "02.12.2026": { nodalu_arsti: [{ name: "C D", shift: "6" }] },
    "03.12.2026": { atbildigie: [{ name: "X", shift: "9" }] }
  } }] };
  assert.deepEqual(deptDoctors(rota).days, {
    "01.12.2026": [{ name: "A B", start: "09:00", end: "17:00" }],
    "02.12.2026": [{ name: "C D", start: "09:00", end: "15:00" }]
  });
});
