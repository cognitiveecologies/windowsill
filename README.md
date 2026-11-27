# The Windowsill

*A little greenhouse for keeping in touch.*

Everyone you want to stay close to is a potted plant. Plants sit on shelves
(**circles**), and each circle has its own rhythm: some people you'd talk to weekly,
others it's fine to check on twice a year. A text, a call, a letter, a care package or
a visit **waters** the plant. Its health is a rolling window of points earned against
that circle's target, so you can see at a glance who's thriving and who's wilting.

The Windowsill doesn't remind or nag. Opening the greenhouse and seeing a drooping
plant *is* the reminder.

![The greenhouse](docs/screenshots/greenhouse.jpg)

![The watering list](docs/screenshots/watering.jpg)

## What it does

- **Circles with their own cadence.** Each circle has a window (say 30, 60 or 180 days)
  and a points target. The starting circles (Full Sun, Kitchen Table, Bright Shade,
  Perennials, Cuttings) can all be renamed, retuned or deleted. A single person can
  override their circle's window or target.
- **Channels are weighted.** A link or meme is 1 point, a text 2, a call 5, a letter
  8, a visit 12. You can edit them all.
- **Four health stages** (thriving, healthy, thirsty, wilting), plus *just potted* and
  *dormant*, drawn as painted artwork for 13 plant species.
- **Watering list.** Everyone who's thirsty or wilting, with one concrete suggestion
  ("a letter or postcard would close it"), and a one-tap Water button.
- **Dormancy.** Mark someone as resting until a date (travelling, a busy season) and
  their plant doesn't wilt.
- **An honest ledger.** Touches are append-only. A mis-logged touch is *reversed* by a
  second row rather than deleted: it disappears from the health maths but stays
  visible in the history.
- **Events feed.** `GET /api/garden/events?since=<seq>` is a read-only, cursor-based feed
  of every touch, for any other tool that wants to read it (a dashboard, a habit
  tracker).

## How it works

- **Stack.** Vite + React 19 + TypeScript, Express 5, Node's built-in `node:sqlite`.
  There's no AI and no network calls. One `/api/state` request powers the whole
  greenhouse.
- **`shared/health.ts`** is the health model, shared by the server and the browser:
  live events only (reversed pairs drop out), the effective window and target per
  person, dormancy, and a ramp so newly potted plants aren't judged against a full
  window they haven't lived through yet. It's tested in `shared/health.test.ts`.
- **`shared/prompts.ts`** writes the one-line suggestion for thirsty or wilting plants,
  and notices when the last few touches were all the same kind.
- The plant art lives in `public/plants/<species>/<stage>.png`.

## Run it

Requires **Node 24+**.

```bash
npm install
npm run seed      # an invented greenhouse of a dozen people
npm run dev       # http://localhost:5873 (API on :5878)
```

The API listens on all interfaces, so you can open it on your phone on the same Wi-Fi.
The terminal prints the address. Data lives in `./data/` (SQLite, gitignored).
`npm run backup` writes a snapshot into `./backups/`.

## Tests

```bash
npm run typecheck
npm test
```

## License

MIT. See [LICENSE](LICENSE).
