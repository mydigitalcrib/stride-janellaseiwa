# How it works

```
Stride OS, on the manager's computer            Private database (Supabase)            Portals (Cloudflare Pages)
all the work: notes, emails, rates      ──►     only what was approved       ──►      each creator signs in
choose · preview · publish                      one set of access rules                and sees their own
                                        ◄──     answers, comments, goals     ◄──
```

- **Stride OS stays local.** Nobody can reach it from the internet. When the manager presses Publish, it sends out one approved package. When she opens Creator Portals,
  it asks for new answers. It never listens.
- **The package has a fixed shape** (`contract/contract.js`, `byb.snapshot/1`). A field that isn't on the list is refused twice: in Stride OS and again in the database.
  There is no field for commissions, minimum rates, contacts or internal notes.
- **One site and one link per creator.** Each is built from their own repository and opens only their portal. The database is shared, and its rules keep them apart even if
  somebody tries their account on another creator's link: they find nothing.
- **The portal is a plain site.** It has no server of its own and no secret. It reads the database as the person who signed in, and the database decides what they get.
- **The preview is the portal itself**, built to run inside Stride OS without a network. So what she approves is what the creator sees.

## Three builds of the same pages

| Build | Used for | Where its data comes from |
| --- | --- | --- |
| `npm run build` | The real site | The database, after signing in |
| `npm run build:preview` | "What they'll see" in Stride OS | The package that's about to be published |
| `npx vite build --mode demo` | Showing the design to somebody | This creator's sample portal, invented |

## Publishing

`portal_publish` replaces what a creator sees in one go: everything arrives or nothing changes. Sending the same thing twice changes nothing.

A report has an identity: creator, type and first day. The same one again is recognised; different text under the same version is refused; a higher version replaces the
last one, which stays in its history.

A report approved for later is stored with its date, and the database publishes it by itself (`publish_due_reports`, every ten minutes). No computer has to be on.

## Adding a creator

1. In Stride OS: Creator Portals, New portal, choose who. Everything they see is prepared there, with nothing to program. The look too: "editorial", "playful" or "calm" with a
   colour (`src/styles.css`).
2. Their site: a repository with this code, and `site/site.ts` with their short name. It has to be the same one Stride OS shows in Profile.
3. Its address in the connection file ([DEPLOYMENT.md](DEPLOYMENT.md), step 4). Until it's there, Stride OS won't make an invitation.

## On this computer

`npm run dev` runs the real migrations on a small Postgres (PGlite) behind a stand-in for Supabase (`tools/local/gateway.ts`): sign-in, database requests with the same
access rules, and private files with links that expire. It isn't Supabase, so [STATUS.md](STATUS.md) lists what still has to be checked on the real one.
