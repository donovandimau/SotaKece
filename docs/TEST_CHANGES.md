# Test changes

Why an existing check was changed or removed.

## 2026-12-24 - Ops 4133, home stays still when a script is late
- `tests/discover-deck.test.cjs`: the page now asks for `sota-deck-home.js?v=20261224-late`, so the check names that version. Same check.
- `tests/guest-first-impression.test.cjs`: `sota-experience.js` has a new version, `20261224-late`, added to the allowed list. Nothing removed.
- `tests/guest-first-visit.test.cjs`: the same new `sota-experience.js` version added to the allowed list. Nothing removed.
