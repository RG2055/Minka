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
