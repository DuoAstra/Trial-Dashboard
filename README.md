# 🔭 Astro Dashboard

A beautiful, dark-themed dashboard for astrophotography planning. Get today's weather, a 7-night clear-window forecast, the next best night for astrophotography, and the latest popular astronomy news — all in one place.

## Features

| Feature | Description |
|---------|-------------|
| 🌤️ **Today's Weather** | Current temperature, conditions, humidity, wind, cloud cover, precipitation, and UV index |
| ☁️ **Clear Window Forecast** | 7-night forecast built on **six-model agreement**: confident windows require at least 4/6 models throughout, while lower-support windows are labeled **Possible**. Includes quality ratings, a ⭐ on the recommended night, and exact agreement/times on hover |
| 🔭 **Clear Outside** | The official [Clear Outside](https://clearoutside.com) forecast image for your location — detailed hourly astro data (cloud layers, visibility, dew risk, wind). The embed covers **~48 hours**; click through for their full 7-day interactive forecast |
| 🌌 **Astrophotography Outlook** | Three explicit states: **Confident** (≥4/6 models agree throughout), **Possible** (only some models suggest a window, with exact agreement and a Clear Outside cross-check), or **None** (no model qualifies, with the APOD consolation treat) |
| 🗓️ **Hourly Heatmap** | Seven nights of median hourly cloud cover, with past hours dimmed, confident windows outlined in cyan, possible windows in amber, and per-hour model votes on hover |
| 🎯 **Narrowband Target Planner** | Ranks popular emission-nebula targets by confidence, usable clear windows, hourly altitude (≥30°), and median cloud cover — no moon weighting |
| 🌌 **Immersive Nebula Flights** | Explore all 12 targets with real local imagery, dense, richly colored fly-through cloudscapes, glittering parallax stars, a 2D fallback, visible credits, and a session-planner handoff |
| 🔴 **Red Night Mode** | A persistent, dim-red theme for preserving dark adaptation, including dimmed forecast images and heatmap colors |
| 📝 **Session Planner** | Save target, date, filter, sub-exposure length/count and notes locally, with automatic total-integration calculations and deletion |
| 📱 **Field PWA** | Installable standalone app with generated icons, larger touch targets and an offline static shell; API data remains network-only |
| ⚙️ **Forecast Settings** | A collapsible panel inside the Clear Window Forecast card for clear threshold, minimum clear hours and window end hour — saved in `localStorage` and applied live |
| 🔭 **Astronomy News** | Latest headlines from NASA Universe, Space.com, and Universe Today — popular astronomy and space news, not academic journals |

## Deployment

Vercel auto-deploys the `main` branch. GitHub Pages also works; when enabled there, the dashboard is available at:
`https://<your-username>.github.io/Trial-Dashboard/`

## Setup

### Option 1: GitHub Pages

1. Go to your repository **Settings** → **Pages**
2. Under **Source**, select **Deploy from a branch**
3. Select the `main` branch and `/ (root)` folder
4. Click **Save**
5. Your dashboard will be live at `https://<your-username>.github.io/Trial-Dashboard/` in a few minutes

### Option 2: Local Development

Simply open `index.html` in any modern web browser. No build step or dependencies required.

```bash
# Clone the repo
git clone https://github.com/DuoAstra/Trial-Dashboard.git
cd Trial-Dashboard

# Open in browser (macOS)
open index.html

# Or (Linux)
xdg-open index.html

# Or (Windows)
start index.html
```

## How It Works

### Weather Data
Powered by [Open-Meteo](https://open-meteo.com/) — a free, open-source weather API that requires no API key. In addition to current conditions, the dashboard requests six models: **NOAA GFS, ECMWF IFS, DWD ICON, UK Met Office, MET Norway and Environment Canada GEM**. Each model’s hourly cloud value is retained for voting; the median is used for display, and daily sunrise/sunset/UV values are normalized across the models.

Clear Outside independently states that it statistically combines several providers. Its forecasts can therefore legitimately disagree with any individual model or median. The dashboard shows model agreement explicitly and links to Clear Outside for cross-checking rather than claiming the sources are identical.

### Clear Window Forecast
Uses the **same confidence analysis as the recommendation**. A model hour votes “clear” when its cloud cover is at or below the configured threshold. A **confident** window requires at least **4/6 models to agree throughout**; a **possible** window uses the strongest lower agreement level that still meets the minimum duration. Rows show quality ratings or **Possible**, with a ⭐ only on the confident recommendation. Hover for exact agreement, window times and median cloud cover. The morning cutoff is **exclusive**: a 2 AM setting cannot include the 02:00–03:00 hour.

### Clear Outside Embed
Displays the official [Clear Outside](https://clearoutside.com) forecast image (`forecast_image_large/{lat}/{lon}/forecast.png`, coordinates rounded to 2 decimal places), which refreshes hourly. **The embed image only covers ~48 hours** (verified against the live image) — for the 7-night outlook use the Clear Window Forecast card, and click the image to open Clear Outside's full 7-day interactive forecast (which adds seeing, transparency and darkness rows). Clear Outside offers no public JSON API, so this is an embedded image — the automatic calculations on this dashboard are powered by Open-Meteo.

### Astrophotography Night Prediction
The recommendation has three explicit states:
- **Confident:** at least **4/6 models agree throughout** a qualifying window. The message states the exact times, median cloud cover and agreement level. Windows are ranked by duration, agreement, then median cloud cover; moon phase does not affect ranking.
- **Possible:** no confident window exists, but some models support a qualifying window. The dashboard says **“Some sources suggest a chance of clear skies”**, shows the strongest sustained agreement level and marks it low confidence with a Clear Outside cross-check link.
- **None:** no model supports a qualifying window. Only this state shows the consolation treat: a recent **APOD** image plus links to APOD, James Webb and Nancy Grace Roman galleries.

Every reported window has one minimum agreement level throughout; the dashboard does not combine hours with wildly different support into a vague range. Legacy single-source data is labeled as an estimate rather than consensus.

### Forecast Settings
The **⚙️ Forecast settings** panel is inside the **Clear Window Forecast** card, next to the forecast and heatmap it controls. Changes recompute all confidence states instantly and persist in `localStorage`:
- **Clear threshold** (default `30`) — max cloud cover % for a model hour to vote clear
- **Min clear hours** (default `2`) — minimum consecutive hours required
- **Window ends** (default `2`) — exclusive AM cutoff; the window runs from sunset until this hour

"Reset defaults" restores the defaults. Defaults and the consensus requirement live in `DEFAULT_SETTINGS`, `WEATHER_MODELS` and `CONSENSUS_VOTES` in `app.js`.

### Hourly Heatmap
Uses the same hourly samples and confidence analysis as the recommendation. Columns are ordered from evening through the exclusive morning cutoff, cells show median cloud-cover percentages, and past hours on the current night are dimmed. Confident windows have cyan outlines; possible windows have amber dashed outlines. Hovering a cell shows its model vote count, model-cloud median and window agreement. The grid scrolls horizontally on small screens.

### Narrowband Target Planner
Ships with a small catalog of popular emission-nebula targets and approximate J2000 coordinates. For each confident or possible clear hour it computes local sidereal time and target altitude from the current in-memory latitude/longitude. Only runs at or above **30° altitude** that also meet the configured minimum clear-hour count are ranked. Confident opportunities appear first, followed by possible opportunities with amber styling and exact agreement labels. Moon illumination is not used. The top six opportunities are shown with location-local times.

### Immersive Nebula Flights
Every catalog target has a **Fly through** action, and the full catalog remains available even when no forecast opportunity qualifies. On WebGL2 browsers, the viewer builds an adaptive 48–64³ image-guided cloud field inside a bounded ellipsoid, with denser billowing structure, saturated color, emission, absorption, cinematic tone mapping, and four world-space sparkling star layers. The camera **starts outside the nebula**, approaches and crosses it, then exits into open starfield; automatic flight stops outside with a **Fly again** option. **Reset approach** returns to the exterior starting point. Scroll, pinch, `W`/`S`, or `+`/`-` to fly; drag or use arrow keys to look around; press `F` or use the flight button to toggle automatic forward motion. This is an **artistic deep-space experience, not measured geometry**. A WebGL1 particle renderer with fixed subtle depth remains as a fallback, and the original 2D image is always available. Escape closes the dialog and focus returns to the invoking button. Rendering stops while closed, and reduced-motion preferences disable automatic flight and twinkle.

“Use in session planner” prefills the existing target/date/filter form and, when available, adds the observing window to previously empty notes. It does not save a session until the existing **Save session** button is submitted. All imagery is local and credited in `CREDITS.md`; the modal shows the object-specific credit, source, license, and alteration note. See [CREDITS.md](CREDITS.md) for the complete attribution and accuracy details.

### Red Night Mode
The header toggle applies a dim-red theme and reduces the brightness of images and heatmap colors. The preference is stored under `astroDashRedMode` in `localStorage`; it contains no location data.

### Session Planner
Stores target, date, filter/mode, sub-exposure seconds, sub count, notes and a creation timestamp under `astroDashSessions` in `localStorage`. Total integration is calculated as `subSeconds × subCount`. Saved text is escaped before rendering, entries can be deleted, and there is deliberately **no location or address field**.

### Field PWA
`manifest.webmanifest`, generated 192/512 PNG icons and `sw.js` make the dashboard installable. The service worker uses network-first loading for same-origin static assets and falls back to the cached app shell offline. The `astro-dashboard-trial-v7` shell includes the viewer script, credits, and all 12 local nebula images. Cross-origin weather, news and image requests are not cached. Cache cleanup is limited to this app’s `astro-dashboard-` prefix. Service workers require HTTPS or localhost; bump `CACHE_NAME` in `sw.js` when changing the cached shell.

### Privacy & Local Storage
There is **no saved-locations feature and no location history**. Current coordinates are used in memory for forecasts and target-altitude calculations. As before, optional browser geolocation and city search send coordinates to the relevant weather/geocoding providers, and the resolved city name is displayed; the dashboard does not publish a home address. Only forecast settings, the red-mode preference and location-free session entries are persisted in `localStorage`.

### Moon Phase
Calculated using the synodic month (29.53 days) from a known new moon reference point (January 6, 2000).

### Astronomy News Feed
Aggregates top stories from popular astronomy and space news RSS feeds. NASA Universe is fetched directly because it allows browser CORS; Space.com and Universe Today use the [rss2json](https://rss2json.com/) API. All three were verified end-to-end:
- **NASA Universe** — NASA astronomy, Webb, Hubble, Roman and universe discoveries
- **Space.com** — spaceflight, astronomy and skywatching news
- **Universe Today** — astronomy and space exploration headlines

## Project Structure

```
Trial-Dashboard/
├── index.html            # Main HTML structure and accessible viewer modal
├── styles.css            # Dark/red themes, heatmap, planner, viewer and field layout
├── app.js                # Weather, clear windows, targets, sessions and news
├── nebula-viewer.js      # Local WebGL immersive flight renderer and accessible modal
├── manifest.webmanifest  # Installable PWA metadata
├── sw.js                 # Same-origin offline app-shell caching (v7)
├── CREDITS.md            # Image credits, licenses and accuracy notes
├── assets/nebulae/       # Twelve optimized local nebula images
├── icon-192.png          # Generated app icon
├── icon-512.png          # Generated high-resolution app icon
└── README.md             # This file
```

## Technologies

- **HTML5** — Semantic markup
- **CSS3** — Custom properties, Grid, Flexbox, animations
- **Vanilla JavaScript** — No frameworks, no build step
- **WebGL / Canvas** — WebGL2 raymarched cloud flights with image-guided color/density, moving-camera parallax and procedural stars; WebGL1 particle fallback; no external 3D library
- **PWA / Service Worker** — Installable app and same-origin offline shell
- **localStorage** — Forecast settings, red-mode preference and location-free sessions
- **Open-Meteo API** — Weather data (free, no key)
- **Clear Outside** — Official embeddable astro forecast image (updated hourly)
- **BigDataCloud API** — Reverse geocoding (free, no key)
- **rss2json API** — RSS feed parsing (free tier)

## Browser Support

Works in all modern browsers (Chrome, Firefox, Safari, Edge). Requires JavaScript enabled. The core dashboard also works from `file://`; service-worker installation and offline caching require HTTPS or localhost.

## License

The dashboard code is MIT — feel free to use and modify it for your own astrophotography planning. Nebula images retain their individual credits and licenses; see [CREDITS.md](CREDITS.md) before reusing those assets. The immersive flight is an artistic image-derived visualization, not a scientific geometry product.
