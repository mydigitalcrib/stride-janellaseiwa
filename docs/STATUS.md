# What's done, tested and pending

Updated 23 December 2026. **Nothing is online.** No account has been created, nothing has been pushed, and no real information has been used in the portal.

"Tested" means on one computer, with invented data and a copy of the database. The real Supabase and Cloudflare haven't been tried.

| Part | Built | Tested | Pending |
| --- | --- | --- | --- |
| Sign-in, invitations, new passwords | Yes | Yes | On the real Supabase |
| A site and a link for each creator, that open only their portal | Yes | Yes | |
| Each creator sees only their own | Yes | Yes: every table, function and file, changed addresses, direct requests, forged and expired sessions | On the real Supabase |
| Overview, brands with their history | Yes | Yes | |
| Opportunities, with an opinion that never accepts anything | Yes | Yes | |
| Trend Library: cover, reader, PDF, search, filters, saved ideas, earlier versions | Yes | Yes | |
| Importing reports: JSON, PDF and issues of the report sites | Yes | Yes. A real issue was converted on this computer and left out of the repository | Scanned PDFs can't be read |
| Reading, approving and publishing a report | Yes | Yes | |
| Publishing on a chosen date with every computer off | Yes | Only the function, run by hand | The schedule itself, on the real Supabase |
| **A report written by itself every Friday** | **No** | | Which assistant writes it, and how the file reaches the folder. Codex owns that part |
| Goals and monthly reflections | Yes | Yes | |
| Meetings, agreed steps, questions | Yes | Yes | Connecting a calendar |
| Resources and private files | Yes | Yes | |
| Notifications inside the portal | Yes | Yes | By email: nothing is sent, on purpose |
| Creative Hub | Partly: saving ideas and saying they were used, inside the Trend Library | Yes | A page of its own |
| Creator Portals in Stride OS | Yes | Yes, the whole journey | Michelle's OK to merge it and update her everyday app |
| English and Spanish, light and dark, phone and computer, less motion | Yes | Yes, with automatic accessibility checks | A real phone |
| Working without a connection, installing it as an app, statistics | No | | Later, if they're useful |

## Last run

| Check | Result |
| --- | --- |
| `npm test` | 35 of 35 |
| `npm run test:browser` | 43 of 43 |
| `npm run test:with-os` | 2 of 2: the whole journey, and the page in four looks |
| Creator Portals checks in Stride OS | 54 of 54 |
| All of Stride OS's checks | 26 files of 26 |
| The creators' report sites | Not touched: they live on `main` |

## What only Michelle can give

| What | For |
| --- | --- |
| Her OK to push this branch | The code in the creator's repository |
| Confirmation that Stride allows sharing this with creators | Using real information |
| A Supabase account and one project, for all the creators | The private database and the sign-in |
| A Cloudflare account, with one project per creator | Each link |
| The connection file on her computer | Publishing from Stride OS |
| An email address for each creator | Their account. It stays in Stride OS and Supabase, never here |
