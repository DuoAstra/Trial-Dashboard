# 🔭 Astro Dashboard

A beautiful, dark-themed dashboard for astrophotography planning. Get today's weather, a 7-day clear skies forecast, the next best night for astrophotography, and a summary of key global news — all in one place.

## Features

| Feature | Description |
|---------|-------------|
| 🌤️ **Today's Weather** | Current temperature, conditions, humidity, wind, cloud cover, precipitation, and UV index |
| ☁️ **Clear Skies Forecast** | 7-night cloud cover forecast averaged between each day's actual sunset and sunrise, with color-coded ratings (Excellent / Good / Fair / Poor) |
| 🔭 **Clear Outside** | The official [Clear Outside](https://clearoutside.com) forecast image for your location — full astro table with cloud cover, transparency, seeing, and darkness. Updates hourly; click through for the interactive forecast |
| 🌌 **Astrophotography Outlook** | Picks the next night with a **≥2-hour clear window between sunset and 2 AM** (longest window wins, then clearest skies, then least moonlight) and states the exact window times. If no night qualifies, says so and shows a consolation APOD image + links to the APOD, JWST & Roman galleries |
| 📰 **Global News** | Latest headlines from BBC World, Reuters, AP News, NPR, and Al Jazeera |

## Live Demo

Once deployed via GitHub Pages, your dashboard will be available at:
`https://<your-username>.github.io/Trial-Dashboard/`

## Setup

### Option 1: GitHub Pages (Recommended)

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

### Clear Skies Forecast
Analyzes hourly cloud cover data between each day's **actual sunset and the following sunrise** (from Open-Meteo daily data) for the next 7 nights — so the window shifts with the seasons and your latitude instead of using fixed hours. For the current night, only remaining hours are counted. Nights are rated:
- **Excellent** (0–10% cloud cover) — pristine dark skies
- **Good** (11–30%) — minor cloud interference
- **Fair** (31–60%) — partial cloud cover
- **Poor** (61–100%) — mostly cloudy

### Clear Outside Embed
Displays the official [Clear Outside](https://clearoutside.com) forecast image (`forecast_image_large/{lat}/{lon}/forecast.png`, coordinates rounded to 2 decimal places), which refreshes hourly. Clear Outside offers no public JSON API, so this is an embedded image — the automatic calculations on this dashboard are powered by Open-Meteo. Clicking the image opens the full interactive Clear Outside forecast.

### Astrophotography Night Prediction
Each night is scanned for the longest run of consecutive hours with cloud cover **≤ 30%** within the **sunset → 2 AM** window. A night only qualifies if it contains a clear window of **at least 2 consecutive hours**. The recommended night is the qualifying night with the **longest clear window** (ties broken by lower average cloud cover, then less moonlight), and the message states the exact window times and average cloud cover within the window.

If **no night** in the next 7 qualifies, the dashboard reports that no clear skies are coming up and shows a consolation treat: a recent **APOD** image (fetched via NASA's APOD RSS feed through rss2json) plus links to the APOD page, the **James Webb** image gallery, and the **Nancy Grace Roman** image gallery.

The thresholds are constants in `app.js` and easy to tweak:
- `CLEAR_THRESHOLD` (default `30`) — max cloud cover % for an hour to count as clear
- `MIN_CLEAR_HOURS` (default `2`) — minimum consecutive clear hours required
- `WINDOW_END_HOUR` (default `2`) — the window runs from sunset until this hour (2 AM)

### Moon Phase
Calculated using the synodic month (29.53 days) from a known new moon reference point (January 6, 2000).

### News Feed
Aggregates top stories from multiple RSS feeds via the [rss2json](https://rss2json.com/) API:
- BBC World News
- Reuters World
- AP Top News
- NPR News
- Al Jazeera

## Project Structure

```
Trial-Dashboard/
├── index.html      # Main HTML structure
├── styles.css      # Dark theme styling with animated starfield
├── app.js          # All logic: weather, forecast, astro calc, news
└── README.md       # This file
```

## Technologies

- **HTML5** — Semantic markup
- **CSS3** — Custom properties, Grid, Flexbox, animations
- **Vanilla JavaScript** — No frameworks, no build step
- **Open-Meteo API** — Weather data (free, no key)
- **Clear Outside** — Official embeddable astro forecast image (updated hourly)
- **BigDataCloud API** — Reverse geocoding (free, no key)
- **rss2json API** — RSS feed parsing (free tier)

## Browser Support

Works in all modern browsers (Chrome, Firefox, Safari, Edge). Requires JavaScript enabled.

## License

MIT — feel free to use and modify for your own astrophotography planning.
