# J.A.R.V.I.S.: how to change the game (Empire City)

For every code job on the game. Mr. Burrus plays it on his PC and his phone. The live game is served at `$EMPIRE_URL/city/`.

**His rules, first:** change only what he asked for; anything else you notice is one plain line to him. Nothing he plays changes until he has seen the list of changes and said yes to that list. Grade your own work and redo it until it is an A+.

## The steps
Work in `scratch/office-look3`. All of it runs on a GitHub runner, never on his server.

1. `git fetch origin main && git merge origin/main`. The live game's code is always in main; building without it would undo live work, and the tool refuses.
2. Find the code: `src/main.js` starts everything, one file per subject beside it. `PROGRESS.md` says how things were built, `CARS.md`, `CLOTHES.md` and `NEIGHBORHOODS.md` the big subjects. Search before writing: most things have a home already.
3. Change it, add or extend a `test-<subject>.mjs`, commit.
4. `node jarvis-game.mjs build`: your code on top of the live game.
5. `node jarvis-game.mjs test test-<subject>.mjs …`: opens the game, then your tests, on that exact build. Every file you didn't change comes from the live game. Something he will SEE also needs pictures you have looked at yourself, before and after (`SHOTS=dir`, `b.shot`).
6. `node jarvis-game.mjs stage "what he will notice, in plain words"`: uploads it beside the live game and prints what changed. He still plays the old one.
7. Your report: the version number, his list ((a) changed because he asked, (b) changed that he did not ask for, (c) not sure), what you tested and what you did not, the grade. Then stop. End with: "Say push the game and it goes live."
8. Only when he has answered yes to that list, in a new job or message: `node jarvis-game.mjs publish <version> --his-yes "his exact words"`. It waits until his server really serves it. Then he closes the game everywhere and opens it again. After that ship the branch to main, so main matches what is live.

`status` shows what is live and what waits for his yes. `back --his-yes "…"` puts the game before the last update back.

## What this can and cannot do
- Code, menus, rules, driving, police, people, sounds and pictures under `assets/city/shop` and `assets/sim`: yes.
- New or changed 3D models: the originals are private, in his Drive (My Drive › Empire OS Job Files › Game models; `node scripts/empire-api.js GET '/drive-files?folder=Game%20models'` lists the ids, then `/worker-files/<id>`). The repo is PUBLIC: never commit a model, a picture of him or anything private. A model change is a full build (`build.mjs`, `server/scripts/publish-city.sh`), which these steps do not cover: say so before starting one.
- His save (`/game/state`) is his life in the game. Never write to it in a test. An open game saves over a changed one.
- Never real brands, logos or names. No teleporting him unless he asked for it.

## Testing on a runner
Tests open one browser at a time and use `?q=low` unless told otherwise. That is not what his PC draws: say so in the report when the difference matters. A test that fails must also fail on main before you call it old.
