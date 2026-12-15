# RG calendar and shell boundaries

## B8 · 2026-12-15

Keep the calendar frame. In an isolated Chrome session, open the calendar directly
at its embedded viewport with the fixed 56-person roster. Prepend the shell's
accessible CSS rules, compare computed properties, remove those rules and check
the unchanged control again. Both trials found style changes on 46 nodes,
including 11 with layout boxes, plus one conflicting ID. The calendar loaded and
its card order matched, but style parity failed even without running the shell
scripts. This test excludes the dock, radio and games. It cannot establish the
cost or equivalence of a fully integrated rewrite. No experiment code ships.

## B9 — long session

B1 vs retained B9, Chrome 159, same 56-person pseudonymized schedule, 1000 date changes with two animation frames per switch. Matching date and month digests, no script errors. One run each, no counting wrappers. Main-thread tasks 24002 vs 21889 ms, p50 31.2 vs 31.3 ms, p95 48 ms both. After GC the heaps grew from 9958 to 15449 and 9880 to 15384 KiB respectively. Detached root counts stayed at 37. Largest renderer RSS ended at 506720 vs 510640 KiB. RSS is process residency, potentially shared. GPU process RSS is not VRAM. A single pass cannot establish long-term memory stability or a sustained idle CPU win. No runtime change for this checkpoint.
