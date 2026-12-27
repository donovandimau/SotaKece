# AI instructions — bulavata

<!-- tracker-pointer -->
## READ FIRST: TRACKER.md
Before any work in this repo, read `TRACKER.md` (what is done, in progress and not to be touched in this project) and `ALL-PROJECTS.md` in `donovandimau/dimau-ops` (rules and shared work for every project). Claim your task in TRACKER.md before you start. Update it in the same commit as your work. Never redo work that is already listed there.


<!-- dimau-agent-stack:start -->
## How changes are made here

This block is written by `scripts/sync-agent-stack.sh` in Dimau Ops. Change it there, not here. This project's own rules, outside the block, come first.

- **Outcome first.** Work from what people should be able to do afterwards, not from a list of tickets. Take a whole feature, not a slice of it.
- **Read [REVIEW.md](REVIEW.md)** before changing or reviewing anything, and add a line whenever a fault is found.
- **Label the risk before coding:** low (words, styling), medium (a new screen or API route), high (money, sign-in, database changes, row security).
- **Medium and high** go through the agent loop: decision in `docs/decisions/`, failing tests first, tests locked, then builder, verifier and reviewer, five rounds at most. How: `docs/AGENT_LOOP.md` in Dimau Ops.
- **Refine, never rewrite.** Keep the layout, photographs and frosted glass that are here. Words on a photograph sit straight on it, never in a box.
- **Hosting** is Cloudflare and the database is Supabase. Do not add Vercel.
<!-- dimau-agent-stack:end -->
