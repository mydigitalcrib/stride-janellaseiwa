# Security

## Who can do what

| | Reads | Writes |
| --- | --- | --- |
| Somebody without an account | Nothing | Nothing |
| A creator | Their own portal | Opinions, comments, saved ideas, their goals and reflections, through functions that check it's theirs |
| Stride OS, with the secret key | Everything in the portal | Publishing, access, answers |

- **The database decides, not the page.** Every table has row-level rules based on membership. Changing an address, the page's code or a request gives the same answer:
  nothing. `tests/isolation.test.ts` tries each table, each function and each file as the other creator, and checks that no new table is left out.
- **A link belongs to one creator.** Somebody else's account finds no portal there, although it still opens its own on its own link.
- **No public sign-up.** An account exists only if the manager gives access.
- **The invitation** is a link used once, that expires. The person chooses their own password; nobody else sees it. The code sits after the `#`, so it isn't written in
  any server log.
- **Files are private.** A PDF opens through a link that stops working after five minutes, and only if its report is published.
- **Taking access away** works at once: the rules look at membership on every request, even with a session still open.
- **Every change leaves a record** (who, what, when) that creators can't read or edit.

## Keys

| Key | Where it lives | If it leaks |
| --- | --- | --- |
| `sb_publishable_…` | In the public sites | Nothing: it only opens what the rules allow |
| `sb_secret_…` | One file on the manager's computer, outside every repository | Everything in the portal is exposed. Delete it in Supabase and make another |

The secret key opens the portal's database and nothing else. It can't reach Stride OS.

## What never leaves Stride OS

Email addresses, phone numbers, contacts, commissions, minimum rates, the history of a negotiation, contracts and internal notes. Stride OS looks for addresses, phone
numbers and hidden names in what's written, and doesn't publish until they're taken out. It warns about words such as "commission" or "minimum", and the manager decides.
**It can't recognise every confidential sentence:** reading the preview is part of the job.

## Keeping and deleting

- "Unpublish" takes something away from the creator at once.
- When a creator leaves, "Offboard" closes the portal. Ninety days later Stride OS offers to delete everything; it can also be done earlier. Deleting asks
  first, then removes data, files and accounts.
- Records of changes are cleared after 12 months and notifications after 6.

## Before real information goes in

1. Michelle approves the deployment.
2. Michelle confirms with Stride that sharing this information with creators, in this database, is allowed.
3. The checks in [DEPLOYMENT.md](DEPLOYMENT.md) pass on the real project, with invented data.
