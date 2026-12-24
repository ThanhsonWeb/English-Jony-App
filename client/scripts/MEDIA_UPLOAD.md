# Lesson media on Cloudflare R2

Lesson images and audio can be served from a media host (an R2 bucket behind our
own domain) instead of `public/`, so the repository and the Vercel build stay
small. A course moves one folder at a time; anything not moved keeps working
from `public/`, and the site falls back to the `public/` copy if R2 fails.

## One-time setup (owner)

1. In Cloudflare R2, use the bucket `english-app-media` (or set `R2_BUCKET`)
   and connect a custom domain, for example `media.studyjony.com`. Do not use
   the `r2.dev` address for production.
2. Create an R2 API token with **Object Read & Write** on that bucket only.
3. Install AWS CLI v2 and store the token in a named profile:
   `aws configure --profile studyjony-r2` (region `auto`).
   Never put the token in this repository, in command arguments or in chats.
4. Before running the commands below, set in the terminal:
   `AWS_PROFILE=studyjony-r2` and `R2_ACCOUNT_ID=<32-character account ID>`.

## Moving a course folder

Run from `client`. In **PowerShell** call node directly (`node scripts/upload-media.mjs <folder> --dry-run`),
because `npm run media:upload -- ...` loses the `--dry-run` / `--upload` flag there.
The `npm run` form below works in Git Bash. Folders are `dialogue/<course>` or `stories/<course>`, as in `public/`.

1. See what would be sent (no network):
   `npm run media:upload -- dialogue/restaurant-v6 --dry-run`
2. Upload. Files already on R2 with the same content are skipped. A file that
   is on R2 with different content stops the run; add `--replace-changed` only
   when that file was really updated (for example re-recorded audio).
   `npm run media:upload -- dialogue/restaurant-v6 --upload`
3. Check every file through the public domain (no credentials needed):
   `npm run media:upload -- dialogue/restaurant-v6 --check https://media.studyjony.com`
4. Add the folder to `REMOTE_MEDIA_FOLDERS` in `app/_lib/media.mjs`.
5. Once, in Vercel, set `NEXT_PUBLIC_MEDIA_BASE_URL=https://media.studyjony.com`
   and redeploy. Without it, nothing moves even if folders are listed.

Lesson data changes trigger the backend deploy, which needs approval in GitHub Actions.
A course often has two folders: audio in `dialogue/<course>-v6` and images in the older
`dialogue/<course>` folder it shares (check with `--dry-run`); move both, then list both.
Keep the files in `public/` until the moved course has been checked on the live site.
