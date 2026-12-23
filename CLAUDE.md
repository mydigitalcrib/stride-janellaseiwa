# Behind Your Brand

Read `README.md` first, then the document for what you're changing.

- **Public repository.** Code and invented data only. Never a creator's real brands, figures, reports, emails or files, and never a key. Run `npm run check-private`
  before every commit.
- **Ask Michelle before every push, and before anything goes online.** This branch never touches `main`: that's the creator's published report site.
- **One creator per repository.** `site/README.md` says whose this is. Nothing about another creator goes here: not their name, picture or sample. What's theirs lives only in `site/` and
  `public/creators/`; everything else is common code. After changing it, take it to the other repositories with `npm run share-code -- <folder>` and run the checks there too.
- **What a creator may see is decided in one place:** `contract/contract.js`. A new field is added there, in the migration that stores it, and in Stride OS
  (`npm run copy-to-os`). Never widen it to make something work.
- **Creators only read.** Everything they write goes through a function in `20261223090200_creator_actions.sql`. A new table needs its access rule and a line in
  `tests/isolation.test.ts`. A published migration is never edited: add another one.
- Interest is never acceptance. A drafted email isn't a sent pitch, an unanswered pitch isn't a negotiation, and possible money isn't confirmed money.
- The manager's name is the only contact shown. No photos or details of the creators' children.
- Words live in `src/i18n/en.ts` and `es.ts`, both at once. Plain, short, no jargon.
- After changes: `npm run typecheck`, `npm test`, `npm run test:browser`;
  and `npm run test:with-os` if the contract, the preview or publishing changed.
