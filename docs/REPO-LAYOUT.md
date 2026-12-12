# Mapping the repo to the deployed site

The Vercel project `rstmc` has **Root Directory = `profile-site`**. Everything
served publicly comes from that folder and nothing outside it, so the repo root
holds only the GitHub profile README and its assets.

```
.
├── README.md                  GitHub profile README (rendered on github.com/rstmcsoch)
├── docs/
│   └── profile-assets/        SVGs used only by README.md
├── profile-site/              ← the Vercel root; this folder IS the website
│   ├── index.html
│   ├── styles.css
│   ├── script.js
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── site.webmanifest
│   ├── google45888b9962357a20.html   Search Console file verification
│   └── assets/
│       ├── fonts/             self-hosted Lexend 600 + Viga 400
│       ├── *.png *.jpg *.webp *.ico
│       └── og-image.png       1200x630 social preview
└── .gitignore
```

## Why the profile SVGs moved out of `assets/`

They are not part of the website — they are images the GitHub profile README
loads from `raw.githubusercontent.com`. They previously sat in a repo-root
`assets/` folder that sat next to `profile-site/assets/`, which is two
different folders with the same name and different owners. Moving them under
`docs/profile-assets/` makes it obvious which is which.

**Important:** the README references them by absolute raw URL, so moving them
required editing the README too. Any future move has to update both.

## Adding things later

| What | Where | Why |
|---|---|---|
| A new page or section | `profile-site/` | Only this folder is deployed |
| An image used by the site | `profile-site/assets/` | Served relative to the document |
| An image used by the README | `docs/profile-assets/` | Not deployed; raw.githubusercontent only |
| Anything else | outside `profile-site/` | Keeps the deploy payload minimal |

Keep `profile-site/` deployable on its own: no `../` references out of it.
Right now there are none.

## Files that must stay at the site root

- `robots.txt`, `sitemap.xml`, `site.webmanifest` — crawlers and browsers look
  for these at `/`, not in a subfolder.
- `google45888b9962357a20.html` — Search Console fetches the exact path
  `https://rstmc.vercel.app/google45888b9962357a20.html`. Moving or renaming it
  breaks file-based verification. It must also stay byte-identical: the file
  body is the verification token and a trailing newline is tolerated, but any
  other edit is not.

Verification is set up twice on purpose — the file above and the
`google-site-verification` meta tag in `index.html`. Either alone is enough.
