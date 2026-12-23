# Trend reports: guide for ChatGPT, Claude and Codex

Every report is two files with the same name: a **JSON**, which is what the creator reads online, and a **PDF** to download.

**Quickest way:** in Stride OS, Creator Portals > the creator > Reports > **Copy instructions**. It copies everything an assistant needs: who the creator is, the dates, the rules
and the format. Paste it in the conversation.

## Every Friday

| Step | Who |
| --- | --- |
| 1. Research and write the report, as JSON and PDF | ChatGPT or Claude |
| 2. Leave both files in the "reports waiting" folder, or use "Add report" | Whoever wrote it, or Michelle |
| 3. Check the format, the creator and the dates; refuse duplicates | Stride OS, by itself |
| 4. Read it exactly as the creator will | Michelle |
| 5. Approve: publish now, or choose a day and time | Michelle |
| 6. Show it first in the portal, keep the earlier ones, and notify inside the portal | The portal, by itself |
| 7. Record it in the history | Stride OS, by itself |

Nothing reaches a creator without step 5. Steps 1 and 2 aren't on a schedule yet: see [STATUS.md](STATUS.md).

## The format

`contract/trend-report.schema.json` is the rule, version `byb.trend-report/1`.

| Field | What goes in it |
| --- | --- |
| `creator` | The portal's short name, as in `site/site.ts` |
| `type` | `weekly`, `monthly`, `quarterly`, `annual`, `seasonal` |
| `language` | `en` or `es`, the creator's |
| `title`, `summary` | What it's about, in their words |
| `period` | First and last day it covers |
| `version` | 1. A correction of something already published is 2, with a `changeNote` |
| `createdBy` | `claude`, `chatgpt`, `codex`, `michelle` or `pdf-import` |
| `figuresChecked` | `true` only if every number was compared with its source |
| `items` | The trends and ideas |
| `limits` | What couldn't be confirmed |

Each item has a `key` (short, small letters, the same if the idea comes back), a `kind` (`trend` or `idea`) and a `nature`:

- **`observed`**: seen in the sources, which are listed with the day they were checked.
- **`prediction`**: a reading of what may happen, with its `confidence`.
- **`suggestion`**: something for them to film.

## Rules

- Open every source before using it. Never invent creators, figures, quotes, sounds or dates.
- The creator reads everything: no email addresses, rates, commissions, brand prospects or notes for the manager.
- Never promise results.
- Real reports never go in this repository.

## On the command line

```
npm run report -- check report.json
npm run report -- from-pdf report.pdf --creator short-name --type weekly --start 2026-12-11 --end 2026-12-17
npm run report -- from-yaml issue.yaml --creator short-name
npm run report -- pdf report.json
```

`from-yaml` reads an issue of the weekly report sites and keeps its trends and ideas. `from-pdf` reads an older PDF: it keeps the pages and their text to search, and somebody
has to write the trends and ideas by hand if they should appear one by one. It can't read a scanned PDF.

## If something goes wrong

| It says | Do this |
| --- | --- |
| A field is missing or isn't allowed | Fix the JSON; the message names the field |
| That version is already published with other text | Raise `version` and write a `changeNote` |
| The portal couldn't be reached | Try again. Sending the same report twice changes nothing |
