# Going live

Nothing here has been done yet. Each step needs Michelle's OK, and the accounts, passwords and keys are hers: no assistant types them.

## 1. One repository and one link per creator

Michelle decided on 23 December 2026: each creator's portal lives in that creator's own repository, on the branch `behind-your-brand`. Their report site stays on `main`, at the
same address.

| | |
| --- | --- |
| What each creator gets | Their own link, for example `behind-your-brand-name.pages.dev`, with their look from the sign-in page |
| What the public can see | The code and one invented sample portal, with that creator's name and pictures that are already on their public site. Never the real information, and nothing about another creator |
| What's shared | One private database. Its rules keep the creators apart |
| What it costs in work | A change to the code is made once and taken to each repository with `npm run share-code` |

## 2. Supabase: the private database, once for everybody

Michelle, about 15 minutes:

1. Create a project at supabase.com. Choose a European region, and keep the database password in her password manager.
2. **Integrations > Cron:** turn it on. Do this before the next step, or scheduled reports won't publish by themselves.
3. **SQL Editor:** run the five files in `supabase/migrations/`, one at a time, in the order of their names.
4. **Authentication:** turn off new sign-ups, set the minimum password length to 10, and let email links last 24 hours.
5. **Authentication > URL Configuration:** write each creator's address once step 3 below gives it: the first as "Site URL", the
   others as "Redirect URLs".
6. **Settings > API Keys:** she needs the project address, the publishable key and a secret key.

## 3. Cloudflare Pages: one project per creator

1. Create a Pages project connected to the GitHub repository. Allow only the creators' portal repositories.
2. Production branch `behind-your-brand`; build command `npm run build`; output folder `dist`.
3. Variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`), and `NODE_VERSION` = `24`. **Never the secret key.**
4. **Settings > Build > Branch control:** previews of other branches to "None", so the report site on `main` is never built here.

From then on, each push to this branch publishes this creator's portal. Ask before each one.

## 4. Stride OS: the connection

On Michelle's computer, she makes the file `C:\Users\<name>\.stride-portal\connection.json`:

```json
{
  "url": "https://YOUR-PROJECT.supabase.co",
  "secretKey": "sb_secret_…",
  "sites": {
    "short-name": "https://THEIR-SITE.pages.dev",
    "another-short-name": "https://ANOTHER-SITE.pages.dev"
  }
}
```

The short names are the ones in Creator Portals > Profile. The file is outside OneDrive and every repository. Without it, Creator Portals works on this computer and sends nothing.

## 5. Checks before any real information

With an invented creator, on the real project:

- [ ] Publish from Stride OS, open the invitation on a phone, choose a password, see the portal.
- [ ] A second invented creator can't see anything of the first: not with a changed address, and not on the first one's link.
- [ ] A PDF opens, and its link stops working after five minutes.
- [ ] A report approved for later appears by itself, with the computer off. **Until this passes, don't say that scheduled publishing works.**
- [ ] An answer comes back to Stride OS.
- [ ] Take access away: the open portal stops showing anything.
- [ ] Supabase's Security Advisor shows no warnings to fix.
- [ ] Delete both invented portals.

Then, and only after Michelle confirms Stride's data-sharing policy: one creator first, and the next when it goes well.

## What it costs

| | Free | Paid, if needed |
| --- | --- | --- |
| [Supabase](https://supabase.com/pricing) | $0: 500 MB of data, 1 GB of files. **[Goes to sleep after about a week with little use](https://supabase.com/kb/faqs/platform/free-project-pausing)** | From $25 a month: doesn't sleep |
| [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) | $0: 500 builds a month | Not needed |
| Own address | Not needed | Roughly the price of a domain, once a year |
| Email | None is sent | None is sent |

$0 is enough to test with two creators. Once they rely on it, the $25 plan avoids a creator finding it asleep, and scheduled reports not going out. Checked 23 December 2026.

## Taking it back

- **The site:** Cloudflare > Deployments > choose an earlier one > Rollback.
- **One portal:** Stride OS > Creator Portals > Profile and access > Pause.
- **Everything:** delete the Cloudflare projects, and the Supabase project with its data. The report sites and Stride OS don't notice.
