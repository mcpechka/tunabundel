# Members-only cancionero site

A small static website where tuna members log in to download the songbook PDFs.

- **Login, sign-up and password reset** are handled by [Supabase](https://supabase.com) Auth (free tier is enough).
- **Sign-up needs an invite code.** The check runs inside the Supabase database, so it can't be bypassed from the browser.
- **The PDFs live in a private Supabase Storage bucket**, not on the website itself. Logged-in members get a download link that expires after 10 minutes.

The site is plain HTML/CSS/JS with no build step, so any static host works (GitHub Pages, Netlify, Cloudflare Pages).

## Files

| File | What it is |
| --- | --- |
| `index.html`, `style.css`, `app.js` | The website |
| `config.js` | Your Supabase project URL and public key |
| `supabase/setup.sql` | Invite-code check, private bucket and access rules |

## Setup (one time, ~15 minutes)

1. **Create a Supabase project** at supabase.com (free plan). Pick a region close by, e.g. Frankfurt.
2. **Run the database setup.** Open *SQL Editor → New query*, paste the contents of `supabase/setup.sql`, change `CHANGE-ME-tuna-2026` to your own invite code, and click *Run*.
3. **Fill in `config.js`.** Copy the *Project URL* and the *anon public* key from *Project Settings → API*.
   Never use the `service_role` key here.
4. **Set the site address.** In *Authentication → URL Configuration*, set *Site URL* to the address where the site will live
   (e.g. `https://<user>.github.io/tunabundel/site/`) and add the same address under *Redirect URLs*.
   The links in confirmation and password-reset emails go there.
5. **Upload the PDFs.** In *Storage → cancionero*, upload `bundel/Tunabundel2.pdf`, festival bundles, etc.
   The file name (without `.pdf`) is what members see, so name them clearly, e.g. `Cancionero 2026.pdf`.
6. **Publish the `site/` folder** on a static host. For GitHub Pages: *Settings → Pages → Deploy from branch*, choose the branch and the root folder; the site is then at `…/site/`.

Supabase's built-in email sender only sends a few emails per hour. That's enough for a tuna, but if many people register at once, set up your own SMTP under *Authentication → Emails*.

## Everyday tasks

- **Change the invite code:** in the SQL Editor run
  `insert into app_private.invite_codes (code) values ('new-code');`
  `update app_private.invite_codes set active = false where code = 'old-code';`
- **Add a member:** send them the site link and the invite code; they register themselves.
  (Creating users from the Supabase dashboard fails, because those have no invite code.)
- **Remove a member:** *Authentication → Users → Delete user*.
- **Add or update a bundle:** upload it in *Storage → cancionero* (upload with the same name to replace it).

## Testing locally

Any static server works, e.g. `cd site && python3 -m http.server 8000`, then open http://localhost:8000.
Add `http://localhost:8000` to the Supabase *Redirect URLs* to test the email links.
