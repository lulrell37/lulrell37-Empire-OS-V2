# Rules for every helper (2026-12-28). Read all of it first.
Work only in this folder (/home/runner/workspace/.wt/game/scratch/office-look3), branch `game/city-next`. The owner's rules are in /home/runner/workspace/AGENTS.md (first 60 lines) and REQUESTS.md (his words, newest at the end).
**The bar: A+ from pictures, checks passing. He will not look at anything less.** Look up photos of the real thing before designing. No real brands, names or logos of other companies.
**Change only what he asked for.** No extra controls, screens or renames. Something else looks wrong: put it in your report, do not touch it.

**Never crash the machine (8 GB, no swap, 4 cores):**
- Browser, build (js-build / build.mjs) or Blender: ONLY `./one.sh <command>` (one at a time for everybody).
- Any other node / python job that is not tiny: ONLY `./light.sh <command>` (two at a time for everybody).
- Both wait their turn, so start them with run_in_background and do other work (code, looking at pictures) meanwhile; never poll in a loop. Never `pkill` / `killall`: other helpers' jobs are running. Stop only your own process ids.
- `?q=low`, small window. Look at pictures shrunk and put together on one sheet (max 1400 px wide).
- Short runs: about a minute each. Split long checks into independent parts (ONLY= / PART=). Every check is still run in full.
- Keep scratch small, in your own `out/<your name>/`. Delete only what you made.

**Sharing files:** others edit the same tree. Edit your own files; in shared ones (main.js, drive.js, people.js, rigged.js, lifeui.js, human.js, simLook.js) make small exact edits, re-read right before editing, never rewrite, format, or restore the whole file, never `git checkout` / `reset` / `restore` / `stash` / `clean`. Keep the tree building at all times (`node --check`). If somebody else's half-made edit breaks your build, wait a few minutes and retry.
**Saving:** after each finished piece commit ONLY your own files: `git commit -m "… [skip ci]" -- <paths>` (new files: `git add <path>` first; for a shared file that also holds another helper's edits, commit it only if the whole tree builds, and say so in the message). End messages with the line `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. NEVER push, publish, upload or redeploy. A copy of every unfinished file as of now: branch `wip/snapshot-2026-12-28`.
**Notes:** keep `out/<your name>/NOTES.md` true after every piece (what is done, what is left, commands). Do not edit NEXT.md, PROGRESS.md, REQUESTS.md, CHECKLIST.md: the lead does.
**Report at the end:** each asked thing: grade, proof (test name + result, picture path), files, commits; anything not done, plainly; questions only he can answer. Never say a check passed that you did not run.

**Right the first time (owner, 2026-12-28: "we dont have time to keepgoing over it over nd over so we need it to be perfect firsst try"):** before building a piece, write its finish list in your NOTES.md: his exact words, every place / body / screen / case it must work in, what would make him send it back, and how each line is proven. Fix the cause everywhere it can happen, not the one spot you saw. At the end go down the list as if you were him, on a phone-size and a computer-size screen, and hand back only when every line has a picture or a passing test. Anything you could not prove is said plainly, never left for him to find.

**The line for big jobs (2026-12-28):** `PRI=<your number> ./one.sh …`. sim 1, circle 2, board 3, biz 4, everyone else 5; lowest goes first. One test per call, never a batch of several in one call (a batch blocks everybody). While you wait: write code, read results, look at pictures, prepare the next run; do every check that can be done without a browser in node first, so each browser run counts. A finished build may be shared: say in your NOTES.md which commit and folder it is.

**Tonight (owner asleep from 10:46 PM ET, Dec 27):** "finish 1-4 and then push what we have. i need to be able to play game when i wake up." Pieces 1-4 are due 2:00 AM ET (07:00 UTC): handed back finished and proven, with every file committed. From then the tree is frozen for the release: nobody edits `src/`, `assets/` or `build.mjs` until the lead says it is out. The tree must build at every moment: never leave a half edit. A part that cannot be proven by then: say so early, and make it switch off cleanly so the rest can go out.

## Disk (04:40 UTC, Dec 28)
The workspace may hold 50 GB and is at about 49.3: only about 1 GB is free. No new full copies of a build (`cp -al` or `cp -r --reflink=auto` share space; a plain rewrite does not). Remove your own old pictures, logs and .js bundles as you go. "Disk quota exceeded" = stop writing to src, tell the lead. New work since then: only the club may go out unseen; everything else is run and its pictures looked at. The 07:00 UTC time gives way to that.
