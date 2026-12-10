# Clef

## Source structure

The standalone app keeps its HTML, SCSS, JavaScript, and assets in `src/`.
Parcel builds the site into `docs/`; `src/js/build-offline.mjs` follows the
resulting asset graph to generate offline support. Edit source files rather
than generated bundles.

- `src/css/main.scss`: the stylesheet entry point and explicit cascade order.
- `src/css/abstracts/`: variables, breakpoints, and mixins; these emit no CSS.
- `src/css/base/`: reset, fonts, theme tokens, page defaults, and animations.
- `src/css/layout/`: page structure, practice layout, and ambient background.
- `src/css/components/`: staff, piano, keys, controls, results, and hover effects.
- `src/js/main.js`: initializes the app.
- `src/js/trainer.js`: practice sessions, score rendering, and controls.
- `src/js/notes.js`: note generation, answer matching, and notation calculations.
- `src/js/piano.js`: compact sampled piano playback.
- `src/js/control-hints.js`, `hover.js`, and `theme.js`: interface behavior.
- `src/js/install.js`: installation prompts and offline readiness.
- `src/js/build-offline.mjs`: runs locally after Parcel to generate the service worker.
- `src/js/migrate-settings.js`: restores settings from the old portfolio URL.

JavaScript modules sit directly in `src/js/`: a `components/clef/` wrapper is
unnecessary when the whole project is Clef. SCSS stays grouped by responsibility.
Relative image URLs in SCSS are resolved from `main.scss` by the Parcel build.

## Build and deployment

Run `npm install` once, then `npm run dev` for local development.
`npm run build` compiles the site into `docs/` and generates offline support.
`npm run publish` creates the production build for https://clef.alanjyu.com.
Both build commands regenerate the service worker, `docs/CNAME`, and
`docs/.nojekyll` locally.

Before publishing changes, run `npm run publish` and commit the updated `docs/`
output along with the source. In the repository's Settings → Pages, select
**Deploy from a branch**, choose **main** and **/docs**, and save. Set the custom
domain to **clef.alanjyu.com**.

GitHub publishes the committed `docs/` output directly. No custom workflow or
root `scripts/` folder is needed. Keep `docs/CNAME` for the custom domain and the
empty `docs/.nojekyll` file to skip Jekyll processing of the prebuilt site.

## Central fonts

Basier Square and Basier Circle use WOFF2 files from
https://pub.alanjyu.com/fonts/basier/ instead of bundled font copies. The unused
Novela face and legacy WOFF/TTF copies were removed. Font weights and family
names are unchanged, and each page preconnects to the font host.

The font folder allows anonymous CORS from https://alanjyu.com (including www),
https://clef.alanjyu.com, and https://waves.alanjyu.com, with `Vary: Origin`.
Localhost is intentionally excluded; local previews use system fallback fonts.

Clef downloads all eight central fonts before reporting offline readiness. Its
service worker uses saved fonts immediately and refreshes them when online.
Font requests from an allowed origin remain usable offline, including responses
with `Vary: Origin`; no opaque cross-origin responses are cached. Offline font
precaching requires an allowed origin, rather than a localhost preview.
