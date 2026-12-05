# relsirc.github.io

Personal site and public pages for Crisler Chee's iOS apps. GitHub Pages publishes the repository from `main`; there is no local build step.

## iOS app URL map

| App | App Store | Marketing URL | Support URL | Privacy URL |
|---|---|---|---|---|
| ORATI | `https://apps.apple.com/us/app/orati-rehearsal-timer/id6805661407` | `https://relsirc.github.io/orati/` | `https://relsirc.github.io/orati/support/` | `https://relsirc.github.io/orati/privacy/` |
| Train Nap | `https://apps.apple.com/us/app/trainnap-transit-alarm/id6804350906` | `https://relsirc.github.io/train-nap/` | `https://relsirc.github.io/train-nap/support/` | `https://relsirc.github.io/train-nap/privacy/` |
| Hanabi Finder | `https://apps.apple.com/us/app/hanabi-finder-japan-fireworks/id6792519666` | `https://relsirc.github.io/hanabi-finder/` | `https://relsirc.github.io/hanabi-finder/support/` | `https://relsirc.github.io/hanabi-finder/privacy/` |

The portfolio index is at `https://relsirc.github.io/apps/`.

These paths are deliberately independent of the hostname, so a future custom domain can keep `/orati/`, `/train-nap/`, and `/hanabi-finder/` unchanged. When a custom domain is adopted, update canonical and Open Graph URLs in the HTML files plus `sitemap.xml`.

## Local preview

```sh
python3 -m http.server 8765
```

Then open `http://localhost:8765/apps/`.
