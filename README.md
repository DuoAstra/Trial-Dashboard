# 🔭 Astro Dashboard

A beautiful, dark-themed dashboard for astrophotography planning. Get today's weather, a 7-night clear-window forecast, the next best night for astrophotography, and the latest popular astronomy news — all in one place.

## Features

| Feature | Description |
|---------|-------------|
| 🌤️ **Today's Weather** | Current temperature, conditions, humidity, wind, cloud cover, precipitation, and UV index |
| ☁️ **Clear Window Forecast** | 7-night forecast built on the **same metric as the recommendation**: each night's longest clear stretch (sunset → 2 AM by default), with hours, color-coded ratings, and a ⭐ on the recommended night. Hover any row for exact window times |
| 🔭 **Clear Outside** | The official [Clear Outside](https://clearoutside.com) forecast image for your location — detailed hourly astro data (cloud layers, visibility, dew risk, wind). The embed covers **~48 hours**; click through for their full 7-day interactive forecast |
| 🌌 **Astrophotography Outlook** | Picks the next night with a **≥2-hour clear window between sunset and 2 AM** (longest window wins, then clearest skies, then least moonlight) and states the exact window times. If no night qualifies, says so and shows a consolation APOD image + links to the APOD, JWST & Roman galleries |
| 🗓️ **Hourly Heatmap** | Seven nights of hourly cloud cover in a scrollable grid, with past hours dimmed and qualifying clear windows outlined |
| 🎯 **Narrowband Target Planner** | Ranks popular emission-nebula targets by their usable clear windows, hourly altitude (≥30°), and cloud cover — no moon weighting |
| 🔴 **Red Night Mode** | A persistent, dim-red theme for preserving dark adaptation, including dimmed forecast images and heatmap colors |
| 📝 **Session Planner** | Save target, date, filter, sub-exposure length/count and notes locally, with automatic total-integration calculations and deletion |
| 📱 **Field PWA** | Installable standalone app with generated icons, larger touch targets and an offline static shell; API data remains network-only |
| ⚙️ **Tweakable Knobs** | A collapsible settings panel to adjust the clear threshold (% cloud), minimum clear hours, and window end hour — saved in `localStorage` and applied live |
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
Powered by [Open-Meteo](https://open-meteo.com/) — a free, open-source weather API that requires no API key. Provides current conditions and 7-day hourly forecasts.

### Clear Window Forecast
Uses the **same clear-window analysis as the recommendation**, so the card and the "next clear night" message can never disagree. Each row shows the night's longest run of consecutive clear hours within the sunset → 2 AM window (bar length ∝ hours, 6h = full bar), a rating, and a ⭐ on the recommended night. Hover a row for the exact window times and average cloud cover. Nights whose best clear run is shorter than the minimum show e.g. "1h max" so it's clear why they weren't picked.

### Clear Outside Embed
Displays the official [Clear Outside](https://clearoutside.com) forecast image (`forecast_image_large/{lat}/{lon}/forecast.png`, coordinates rounded to 2 decimal places), which refreshes hourly. **The embed image only covers ~48 hours** (verified against the live image) — for the 7-night outlook use the Clear Window Forecast card, and click the image to open Clear Outside's full 7-day interactive forecast (which adds seeing, transparency and darkness rows). Clear Outside offers no public JSON API, so this is an embedded image — the automatic calculations on this dashboard are powered by Open-Meteo.

### Astrophotography Night Prediction
Each night is scanned for the longest run of consecutive hours with cloud cover **≤ 30%** within the **sunset → 2 AM** window. A night only qualifies if it contains a clear window of **at least 2 consecutive hours**. The recommended night is the qualifying night with the **longest clear window** (ties broken by lower average cloud cover, then less moonlight), and the message states the exact window times and average cloud cover within the window.

If **no night** in the next 7 qualifies, the dashboard reports that no clear skies are coming up and shows a consolation treat: a recent **APOD** image (fetched via NASA's APOD RSS feed through rss2json) plus links to the APOD page, the **James Webb** image gallery, and the **Nancy Grace Roman** image gallery.

### Tweakable Knobs
The **⚙️ Tweak forecast knobs** panel (in the Astrophotography Outlook card) adjusts the thresholds live — the forecast card and recommendation recompute instantly, and settings persist in `localStorage`:
- **Clear threshold** (default `30`) — max cloud cover % for an hour to count as clear
- **Min clear hours** (default `2`) — minimum consecutive clear hours required
- **Window ends** (default `2`) — the window runs from sunset until this AM hour

"Reset defaults" restores the defaults. Defaults live in `DEFAULT_SETTINGS` in `app.js`.

### Hourly Heatmap
Uses the same hourly samples and settings as the clear-window analysis. Columns are ordered from evening through the morning cutoff, cells show cloud-cover percentages, past hours on the current night are dimmed, and the qualifying clear windows are outlined. The grid scrolls horizontally on small screens.

### Narrowband Target Planner
Ships with a small catalog of popular emission-nebula targets and approximate J2000 coordinates. For each qualifying clear hour it computes local sidereal time and target altitude from the current in-memory latitude/longitude. Only runs at or above **30° altitude** that also meet the configured minimum clear-hour count are ranked. Results are sorted by usable hours, maximum altitude, then average cloud cover; moon illumination is not used. The top six opportunities are shown with location-local times.

### Red Night Mode
The header toggle applies a dim-red theme and reduces the brightness of images and heatmap colors. The preference is stored under `astroDashRedMode` in `localStorage`; it contains no location data.

### Session Planner
Stores target, date, filter/mode, sub-exposure seconds, sub count, notes and a creation timestamp under `astroDashSessions` in `localStorage`. Total integration is calculated as `subSeconds × subCount`. Saved text is escaped before rendering, entries can be deleted, and there is deliberately **no location or address field**.

### Field PWA
`manifest.webmanifest`, generated 192/512 PNG icons and `sw.js` make the dashboard installable. The service worker uses network-first loading for same-origin static assets and falls back to the cached app shell offline. Cross-origin weather, news and image requests are not cached. Cache cleanup is limited to this app’s `astro-dashboard-` prefix. Service workers require HTTPS or localhost; bump `CACHE_NAME` in `sw.js` when changing the cached shell.

### Privacy & Local Storage
There is **no saved-locations feature and no location history**. Current coordinates are used in memory for forecasts and target-altitude calculations. As before, optional browser geolocation and city search send coordinates to the relevant weather/geocoding providers, and the resolved city name is displayed; the dashboard does not publish a home address. Only forecast knobs, the red-mode preference and location-free session entries are persisted in `localStorage`.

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
├── index.html            # Main HTML structure
├── styles.css            # Dark/red themes, heatmap, planner and field layout
├── app.js                # Weather, clear windows, targets, sessions and news
├── manifest.webmanifest  # Installable PWA metadata
├── sw.js                 # Same-origin offline app-shell caching
├── icon-192.png          # Generated app icon
├── icon-512.png          # Generated high-resolution app icon
└── README.md             # This file
```

## Technologies

- **HTML5** — Semantic markup
- **CSS3** — Custom properties, Grid, Flexbox, animations
- **Vanilla JavaScript** — No frameworks, no build step
- **PWA / Service Worker** — Installable app and same-origin offline shell
- **localStorage** — Forecast knobs, red-mode preference and location-free sessions
- **Open-Meteo API** — Weather data (free, no key)
- **Clear Outside** — Official embeddable astro forecast image (updated hourly)
- **BigDataCloud API** — Reverse geocoding (free, no key)
- **rss2json API** — RSS feed parsing (free tier)

## Browser Support

Works in all modern browsers (Chrome, Firefox, Safari, Edge). Requires JavaScript enabled. The core dashboard also works from `file://`; service-worker installation and offline caching require HTTPS or localhost.

## License

MIT — feel free to use and modify for your own astrophotography planning.
