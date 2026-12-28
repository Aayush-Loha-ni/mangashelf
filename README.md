# MangaShelf

**Fan-made comics, panel by panel.**

MangaShelf is a minimalist comics library and creator studio for fan-made **manga, manhwa, manhua and comics**. Readers browse, search, bookmark and read in a scroll or page-by-page reader. Creators upload covers and chapter pages straight from the browser, and everything is stored as files in a GitHub repository and served by GitHub Pages. There is no database and no server to run.

- **Live site:** https://aayush-loha-ni.github.io/mangashelf/
- **Repository:** https://github.com/Aayush-Loha-ni/mangashelf
- **Custom domain (planned):** `mangashelf.is-a.dev`

### Custom domain plan

The site will move to the free subdomain `mangashelf.is-a.dev` after the is-a.dev request is approved (PR [is-a-dev/register#68143](https://github.com/is-a-dev/register/pull/68143)). The repo already has `public/CNAME` set to `mangashelf.is-a.dev`.

If the is-a.dev request is rejected, the backup is the free domain `mangashelf.eu.org`. DNS records and cutover steps for the backup are in [`docs/eu.org.md`](docs/eu.org.md) and [`docs/eu.org-dns.txt`](docs/eu.org-dns.txt).

## What is in the box

- Home page with a featured shelf, latest updates by format, and a creator call to action
- Browse page with search, format filter, genre filter, publisher filter, status filter, content rating filter and sorting. Pick a publisher to see all stories by that username.
- Series pages with cover, details, content rating, reading status, a share button, chapter list with new-chapter badges, and related stories
- Immersive reader with scroll mode, paged mode, single or double page layout, right-to-left reading, three backgrounds, keyboard shortcuts, progress saving, chapter author notes and fullscreen
- Your shelf with saved series, reading statuses (Reading, Plan to read, On hold, Completed, Dropped), reading history and reading progress
- Creator Studio to publish a new series, add chapters with optional author notes, set a content rating, edit details, replace a cover or delete a series
- Publisher usernames: every new series is signed with the GitHub username of the account that published it, and later edits and chapters keep that username. The publisher link on a series page opens Browse filtered to that username (`#/browse?publisher=<name>`).
- Dark and light themes, responsive layout, and an original demo library of 8 series

## How publishing works

1. Open **Studio** and connect your GitHub account with a fine-grained personal access token (see below).
2. Add a cover, story details and chapter pages. MangaShelf compresses images in the browser and shows you a preview.
3. Press publish. MangaShelf uses the GitHub Git Data API to upload the files, update `public/library.json` and create **one commit** on your branch. New series store `publishedBy`, the GitHub login of the token owner. That login is unique, so each creator's work is grouped under one username.
4. The GitHub Actions workflow in `.github/workflows/deploy.yml` rebuilds the site and GitHub Pages puts it live. The success screen waits for the new `library.json` to appear, then links straight to the published series or chapter.

### Connecting GitHub (one-time setup)

1. Go to **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Set **Resource owner** to the repository owner (for example `Aayush-Loha-ni`).
3. Under **Repository access**, choose **Only select repositories** and pick this repository (`mangashelf`).
4. Under **Repository permissions**, set **Contents → Read and write**. Leave the rest as default.
5. Copy the token, open the site's **Studio**, paste it into the connect dialog and press **Connect**.

The token is kept in `sessionStorage` for the current browser tab only. It is never written to `localStorage`, the repository, or any server. Closing the tab forgets it.

### Where content lives

| Path | Purpose |
| --- | --- |
| `public/library.json` | The whole library (series, chapters and page metadata) |
| `public/uploads/<series>/cover.*` | Series covers |
| `public/uploads/<series>/<chapter>/001.*` | Chapter page images |
| `public/index.html` (built) | The site itself |

The library stores site-relative paths such as `uploads/ashfall-ronin/cover.svg`; the publish code writes the matching files under `public/uploads/...` so Vite copies them into the built site.

### Image limits

- Source files: JPG, PNG, WebP or GIF up to 25 MB each
- Covers: resized in the browser and saved as WebP, max 720 × 1080
- Pages: resized in the browser and saved as WebP, max 1600 × 8000
- Animated GIFs: kept as-is (up to 10 MB) so animation survives
- Compressed pages that stay above 8 MB are rejected; split the strip and try again

## Getting started locally

Requirements: Node.js 20 or newer (22 is used in CI) and npm.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173/. The site uses hash routing (`/#/browse`), so it works from any repository sub-path or custom domain.

```bash
npm run build     # typecheck then production build into dist/
npm run preview   # serve the production build locally
```

For local development against a real repository, copy `.env.example` to `.env` and fill in:

```
VITE_GITHUB_OWNER=Aayush-Loha-ni
VITE_GITHUB_REPO=mangashelf
VITE_GITHUB_BRANCH=main
```

The deploy workflow fills these in automatically from the repository, so no secrets are needed for deployment. The site never stores a token in the repository; each creator connects with their own token in the browser.

## Deploying on GitHub Pages

1. Push this project to a GitHub repository with `main` as the default branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`: it installs dependencies, builds with Vite, uploads the `dist` artifact and deploys it with `actions/deploy-pages`.
4. The site is available at `https://<owner>.github.io/<repo>/`.
5. For a custom domain, add the domain in **Settings → Pages**, then put the same domain in `public/CNAME`.

The workflow needs `contents: read`, `pages: write` and `id-token: write`, which are already declared in the file.

## Starting with an empty library

The repository ships with an original demo library (8 series, SVG covers and sample pages) so the site looks complete on first load. To start fresh, replace the contents of `public/library.json` with:

```json
{
  "version": 1,
  "updatedAt": "2026-01-01T00:00:00.000Z",
  "series": []
}
```

Then publish everything from Studio. You can delete `public/uploads/*` as well once your own content is in place.

## Fan-made content policy

MangaShelf is for **original fan-made work** — your own manga, manhwa, manhua and comics, or work you have explicit permission to share. Do not upload scans or translations of copyrighted commercial series. Stories and art belong to their creators; the demo titles and artwork in this repository are original placeholders made for this project.

## Tech stack

- React 18, TypeScript, Vite 5
- React Router 6 with `HashRouter` and relative asset paths (`base: './'`)
- Plain CSS with custom properties; Fontsource variable fonts (Bricolage Grotesque and Plus Jakarta Sans)
- lucide-react icons
- GitHub Git Data API for atomic multi-file commits; GitHub Pages for hosting

## Project map

```
public/
  library.json          demo library data
  uploads/              demo covers and sample pages
  favicon.svg
  CNAME                 custom domain name
src/
  components/           shared UI, dialogs, drop zones, publish feedback
  context/              library cache, GitHub connection, app actions
  hooks/                localStorage-backed state
  lib/
    format.ts           labels, dates, colors, type metadata
    github.ts           verification and atomic Git Data API commits
    images.ts           browser image compression
    libraryOps.ts       immutable library updates and id helpers
    publish.ts          commit plans for create / edit / add chapter / delete
  pages/                Home, Browse, Bookmarks, Series, Reader, Studio pages
  styles/               base, site, pages, reader, studio
docs/
  eu.org.md             backup domain plan (mangashelf.eu.org)
  eu.org-dns.txt        DNS records for the backup domain
  CNAME.eu.org          CNAME content for the backup domain
.github/workflows/deploy.yml
```
