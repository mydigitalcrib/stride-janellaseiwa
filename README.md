# Behind Your Brand

A private portal where each creator sees what their talent manager is doing for them: which brands were contacted and what happened, opportunities waiting for their
opinion, their trend reports, their goals and their meetings. In English or Spanish, on a phone or a computer, in light or dark.

**This repository is public.** It holds code and invented sample data only. Real information lives in a private database behind a sign-in, and gets there only when
the manager publishes it from Stride OS.

**Each creator has a repository, a site and a link of their own**, and a link opens only that creator's portal. [site/README.md](site/README.md) says whose this one is.
This branch, `behind-your-brand`, stands on its own: the creator's weekly report site lives on `main` and isn't touched.

## Try it

Needs Node 22.18 or newer. Nothing to sign up for: a copy of the database runs on this computer.

```
npm install
npm run dev
```

Open http://localhost:5220 and use the buttons under the form to enter. Every brand, figure and date is invented.
`npm run dev:fresh` starts the sample data again from zero.

## Where things are

| Folder | What it holds |
| --- | --- |
| `site/`, `public/creators/` | Whose site this is, with their sample portal and pictures. **The only part that changes between creators** |
| `src/` | The portal: pages, words in both languages (`i18n/`), and the looks (`styles.css`) |
| `contract/` | What may be published, and the report format. Stride OS has an identical copy |
| `supabase/migrations/` | The database, its access rules, and every function that can write to it |
| `tools/local/` | The database copy for this computer |
| `tools/reports/` | Turns PDFs and older issues into reports the portal can read |
| `tools/demo/` | The invented sample data, and two invented creators for the tests |
| `tests/` | Isolation between creators, publishing, reports, the pages, and the whole way from Stride OS |

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Database, access rules, publishing and reports |
| `npm run test:browser` | Every page, computer and phone, both looks, light and dark. Needs Google Chrome |
| `npm run test:with-os` | The whole journey with Stride OS. Set `STRIDE_OS` to its folder first |
| `npm run typecheck`, `npm run build` | Types, and the site ready to publish |
| `npm run share-code` | Takes the common code to another creator's folder, or compares both with `--check` |
| `npm run check-private` | Looks for anything private before a push |

## Read next

[How it works](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Going live, step by step, and costs](docs/DEPLOYMENT.md) ·
[Trend reports, for ChatGPT, Claude and Codex](docs/REPORTS.md) · [What's done, tested and pending](docs/STATUS.md)
