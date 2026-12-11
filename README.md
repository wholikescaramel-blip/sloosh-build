# Sloosh Creators (prototype)

A creator economy for Sloosh, built for the Mesa BSL ShopOS project. Creators publish AI workflows ("Spaces"); anyone can run them with credits; creators earn a fee on every paid run, and Spaces are ranked by how many different people keep coming back.

Built by Mesa BSL team. Credits, top-ups and payouts are simulated: no real money moves.

## What is in it

| Page | Path | What it does |
|---|---|---|
| Discover | `/` | Race to 1,000 live counter, leaderboards (Trending 7 days, All-time, Top creators 30 days, by category), masonry grid of Spaces, marquee of recent outputs |
| Space | `/s/[slug]` | Input form, Generate with the full price, results (video Spaces play as a clip), your generations, overview, share and referral link, Remix |
| Wallet | `/wallet` | Free and bought credits, run history, demo top-up |
| For creators | `/creator` | No login: the first person to tap "Start as the creator" becomes the one creator on that device |
| Onboarding | `/onboarding` | Profile → How you earn (sliders) → publish your first Space (prefilled) |
| Builder | `/build` | Build or remix a Space, set the fee, originality check, appeal |
| Creator Hub | `/hub` | Available, Pending and Lifetime earnings, payout with celebration, tier and score, referral link, Spaces table, 14-day chart |
| Money | `/ledger` | Animated money flow, totals, live ledger of every run, flag runners |
| Rules | `/rules` | Every rule, read from the same config the app runs on |

## How it works

- **All money, score, tier and rank maths** live in one module, `lib/econ.ts`, with every constant in `config/econ.ts`. Unit tests: `tests/econ.test.ts`.
- **Runners** have no account: a random ID in localStorage (mirrored in a cookie) and a wallet row with 20 free credits.
- **Images** are drawn by the free Pollinations image model. Gemini (free tier) first describes the uploaded photo or video frames, then the image model draws the restyled image. Outputs are re-drawings, not edits of the photo. Video Spaces take frames from the clip in the browser, restyle each one, and play them back.
- **The free image endpoint allows about 1 image every 45 seconds per IP**, so runs draw one image at a time and the page fills in as each arrives. If `POLLINATIONS_API_KEY` has budget, the keyed endpoint is used instead and images take a few seconds.
- **Live updates** use polling (every few seconds), not websockets.

## Setup

Needs Node 20+ and a Postgres database (Neon free tier works).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run migrate              # creates the tables
npm run dev                  # http://localhost:3000
```

Then:
1. Open `/creator`, tap **Start as the creator** and go through onboarding (it publishes Catalogue Pack).
2. `npm run seed` adds the other two founding Spaces (Blocky World Video, Brick Mini Me). It creates no runs.

To use the Hub on another device, open **Use on another device** in the Hub and copy the private creator link. Lost it? `npm run creator-link -- https://your-site` prints it again.

Other scripts: `npm test` (unit tests), `npm run build`, `npm run reset -- --yes` (deletes all data, keeps tables).

## Environment variables

| Name | Required | What it is |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string (Neon pooled URL) |
| `SESSION_SECRET` | yes | Long random string used to sign the creator cookie and the private creator link |
| `GEMINI_API_KEY` | yes | Google AI Studio key (free tier), used to read uploaded photos and video frames |
| `GEMINI_TEXT_MODEL` | no | Gemini model for reading uploads (default `gemini-3.5-flash-lite`) |
| `POLLINATIONS_API_KEY` | no | Pollinations key. Only used when it has budget; without it the free anonymous endpoint is used |

## Deploy (Vercel)

1. Import the GitHub repo in Vercel (framework: Next.js, no build settings to change).
2. Add the environment variables above for Production.
3. Deploy. Run `npm run migrate` once against the same database if it is new.

Generation requests may run up to 300 seconds.

## Changing the economics

Edit `config/econ.ts`: tier thresholds, fee caps, Sloosh's cut, the founding waiver (`FOUNDING_PHASE`), revenue per credit, payout hold, ranking gate, repeat-runner setting (`REPEAT_MODE`), rate limits. The app, the Rules page and the tests all follow.
