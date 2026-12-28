// ============================================================
// Astro Dashboard — Weather, Clear Skies & News
// ============================================================

const DEFAULT_SETTINGS = {
    clearThreshold: 30,
    minClearHours: 2,
    windowEndHour: 2,
};

const state = {
    lat: null,
    lon: null,
    locationName: 'Detecting…',
    weather: null,
    weatherData: null,
    forecast: null,
    settings: loadSettings(),
};

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem('astroDashSettings'));
        if (saved && typeof saved === 'object') {
            return { ...DEFAULT_SETTINGS, ...saved };
        }
    } catch (e) {}
    return { ...DEFAULT_SETTINGS };
}

function saveSettings() {
    try {
        localStorage.setItem('astroDashSettings', JSON.stringify(state.settings));
    } catch (e) {}
}

// ------------------------------------------------------------
// Starfield background
// ------------------------------------------------------------
function createStarfield() {
    const container = document.getElementById('stars');
    const starCount = 150;
    for (let i = 0; i < starCount; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        const size = Math.random() * 2 + 0.5;
        star.style.width = `${size}px`;
        star.style.height = `${size}px`;
        star.style.left = `${Math.random() * 100}%`;
        star.style.top = `${Math.random() * 100}%`;
        star.style.setProperty('--duration', `${Math.random() * 3 + 2}s`);
        star.style.setProperty('--min-opacity', Math.random() * 0.5 + 0.1);
        star.style.animationDelay = `${Math.random() * 5}s`;
        container.appendChild(star);
    }
}

// ------------------------------------------------------------
// Geolocation
// ------------------------------------------------------------
function detectLocation() {
    if (!navigator.geolocation) {
        setLocation(51.5074, -0.1278, 'London, UK');
        return;
    }
    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const { latitude, longitude } = pos.coords;
            const name = await reverseGeocode(latitude, longitude);
            setLocation(latitude, longitude, name);
        },
        () => {
            setLocation(51.5074, -0.1278, 'London, UK');
        },
        { timeout: 10000 }
    );
}

async function reverseGeocode(lat, lon) {
    try {
        const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
        );
        const data = await res.json();
        const city = data.city || data.locality || '';
        const country = data.countryName || '';
        return [city, country].filter(Boolean).join(', ') || 'Your location';
    } catch {
        return 'Your location';
    }
}

async function searchLocation(query) {
    try {
        const res = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`
        );
        const data = await res.json();
        if (data.results && data.results.length > 0) {
            const r = data.results[0];
            const name = [r.name, r.admin1, r.country].filter(Boolean).join(', ');
            setLocation(r.latitude, r.longitude, name);
        } else {
            alert('Location not found. Try a different search.');
        }
    } catch (e) {
        console.error('Geocoding error:', e);
        alert('Failed to search location.');
    }
}

function setLocation(lat, lon, name) {
    state.lat = lat;
    state.lon = lon;
    state.locationName = name;
    document.getElementById('location-text').textContent = name;
    document.getElementById('weather-location').textContent = name;
    renderClearOutside();
    loadAll();
}

// ------------------------------------------------------------
// Clear Outside — official embed image (updated hourly)
// ------------------------------------------------------------
function renderClearOutside() {
    const lat = state.lat.toFixed(2);
    const lon = state.lon.toFixed(2);
    document.getElementById('clearoutside-img').src =
        `https://clearoutside.com/forecast_image_large/${lat}/${lon}/forecast.png`;
    document.getElementById('clearoutside-link').href =
        `https://clearoutside.com/forecast/${lat}/${lon}`;
}

// ------------------------------------------------------------
// Weather — Open-Meteo API (free, no key)
// ------------------------------------------------------------
const WMO_CODES = {
    0: { desc: 'Clear sky', icon: '☀️' },
    1: { desc: 'Mainly clear', icon: '🌤️' },
    2: { desc: 'Partly cloudy', icon: '⛅' },
    3: { desc: 'Overcast', icon: '☁️' },
    45: { desc: 'Fog', icon: '🌫️' },
    48: { desc: 'Rime fog', icon: '🌫️' },
    51: { desc: 'Light drizzle', icon: '🌦️' },
    53: { desc: 'Drizzle', icon: '🌦️' },
    55: { desc: 'Heavy drizzle', icon: '🌧️' },
    56: { desc: 'Freezing drizzle', icon: '🌧️' },
    57: { desc: 'Freezing drizzle', icon: '🌧️' },
    61: { desc: 'Light rain', icon: '🌦️' },
    63: { desc: 'Rain', icon: '🌧️' },
    65: { desc: 'Heavy rain', icon: '🌧️' },
    66: { desc: 'Freezing rain', icon: '🌧️' },
    67: { desc: 'Freezing rain', icon: '🌧️' },
    71: { desc: 'Light snow', icon: '🌨️' },
    73: { desc: 'Snow', icon: '❄️' },
    75: { desc: 'Heavy snow', icon: '❄️' },
    77: { desc: 'Snow grains', icon: '❄️' },
    80: { desc: 'Rain showers', icon: '🌦️' },
    81: { desc: 'Rain showers', icon: '🌧️' },
    82: { desc: 'Violent showers', icon: '⛈️' },
    85: { desc: 'Snow showers', icon: '🌨️' },
    86: { desc: 'Snow showers', icon: '❄️' },
    95: { desc: 'Thunderstorm', icon: '⛈️' },
    96: { desc: 'Thunderstorm + hail', icon: '⛈️' },
    99: { desc: 'Thunderstorm + hail', icon: '⛈️' },
};

async function fetchWeather() {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', state.lat);
    url.searchParams.set('longitude', state.lon);
    url.searchParams.set('current', [
        'temperature_2m', 'relative_humidity_2m', 'apparent_temperature',
        'precipitation', 'weather_code', 'cloud_cover', 'wind_speed_10m', 'uv_index'
    ].join(','));
    url.searchParams.set('daily', [
        'weather_code', 'temperature_2m_max', 'temperature_2m_min',
        'sunrise', 'sunset', 'uv_index_max'
    ].join(','));
    url.searchParams.set('hourly', 'cloud_cover');
    url.searchParams.set('timezone', 'auto');
    url.searchParams.set('forecast_days', '8');

    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather fetch failed');
    return res.json();
}

function renderWeather(data) {
    const cur = data.current;
    const code = WMO_CODES[cur.weather_code] || { desc: 'Unknown', icon: '❓' };

    document.getElementById('current-temp').textContent = `${Math.round(cur.temperature_2m)}°`;
    document.getElementById('current-desc').textContent = code.desc;
    document.getElementById('current-icon').textContent = code.icon;
    document.getElementById('feels-like').textContent = `${Math.round(cur.apparent_temperature)}°C`;
    document.getElementById('humidity').textContent = `${cur.relative_humidity_2m}%`;
    document.getElementById('wind').textContent = `${Math.round(cur.wind_speed_10m)} km/h`;
    document.getElementById('cloud-cover').textContent = `${cur.cloud_cover}%`;
    document.getElementById('precip').textContent = `${cur.precipitation} mm`;
    document.getElementById('uv-index').textContent = `${Math.round(data.daily.uv_index_max?.[0] ?? 0)}`;

    // Store sunrise/sunset for astro calc
    state.weather = data;
}

function windowRating(night) {
    const w = night.bestWindow;
    if (!w) {
        return {
            label: night.clearRunHours > 0 ? `${night.clearRunHours}h max` : 'Cloudy',
            class: 'rating-poor',
            barClass: 'cloudy',
            hours: night.clearRunHours,
        };
    }
    let label, cls;
    if (w.hours >= 4 && w.avgCloud <= 20) { label = 'Excellent'; cls = 'rating-excellent'; }
    else if (w.hours >= 3 || w.avgCloud <= 15) { label = 'Good'; cls = 'rating-good'; }
    else { label = 'Fair'; cls = 'rating-fair'; }
    return { label, class: cls, barClass: 'clear', hours: w.hours };
}

function renderForecast(nights, best, settings) {
    const container = document.getElementById('forecast-grid');
    container.innerHTML = '';

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

    document.getElementById('forecast-subtitle').textContent =
        `Longest clear stretch per night · sunset → ${settings.windowEndHour} AM`;

    nights.forEach((night, idx) => {
        const date = new Date(`${night.date}T12:00:00`);
        const rating = windowRating(night);
        const dayName = idx === 0 ? 'Tonight' : dayNames[date.getDay()];
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const isBest = best && best.date === night.date;
        const w = night.bestWindow;
        const tooltip = w
            ? `${w.hours}h clear · ${fmtTime(w.start)}–${fmtTime(w.end)} · avg cloud ${w.avgCloud}%`
            : night.clearRunHours > 0
                ? `Best clear run only ${night.clearRunHours}h (need ${settings.minClearHours}h+)`
                : `No clear hours between sunset and ${settings.windowEndHour} AM`;

        const el = document.createElement('div');
        el.className = 'forecast-day' + (isBest ? ' recommended' : '');
        el.title = tooltip;
        el.innerHTML = `
            <span class="forecast-day-name">${isBest ? '⭐ ' : ''}${dayName}</span>
            <span class="forecast-day-date">${dateStr}</span>
            <div class="forecast-bar-container">
                <div class="forecast-bar ${rating.barClass}" style="width: ${Math.min(100, Math.round(rating.hours / 6 * 100))}%"></div>
            </div>
            <span class="forecast-pct">${rating.hours > 0 ? rating.hours + 'h' : '—'}</span>
            <span class="forecast-rating ${rating.class}">${rating.label}</span>
        `;
        container.appendChild(el);
    });

    state.forecast = nights;
}

// ------------------------------------------------------------
// Moon phase calculation
// ------------------------------------------------------------
function getMoonPhase(date) {
    const synodicMonth = 29.53058867;
    const knownNewMoon = new Date('2000-01-06T18:14:00Z');
    const daysSince = (date - knownNewMoon) / (1000 * 60 * 60 * 24);
    const phase = (daysSince % synodicMonth) / synodicMonth;
    
    const illumination = Math.round((1 - Math.cos(2 * Math.PI * phase)) / 2 * 100);
    
    let name, icon;
    if (phase < 0.03 || phase > 0.97) { name = 'New Moon'; icon = '🌑'; }
    else if (phase < 0.22) { name = 'Waxing Crescent'; icon = '🌒'; }
    else if (phase < 0.28) { name = 'First Quarter'; icon = '🌓'; }
    else if (phase < 0.47) { name = 'Waxing Gibbous'; icon = '🌔'; }
    else if (phase < 0.53) { name = 'Full Moon'; icon = '🌕'; }
    else if (phase < 0.72) { name = 'Waning Gibbous'; icon = '🌖'; }
    else if (phase < 0.78) { name = 'Last Quarter'; icon = '🌗'; }
    else { name = 'Waning Crescent'; icon = '🌘'; }
    
    return { name, icon, illumination, phase };
}

// ------------------------------------------------------------
// Clear windows — consecutive clear hours between sunset & 2 AM
// ------------------------------------------------------------
function analyzeClearWindows(data, settings) {
    const times = data.hourly.time;
    const clouds = data.hourly.cloud_cover;
    const daily = data.daily;
    const now = new Date(data.current.time);

    const nights = [];
    const nightCount = Math.min(7, daily.time.length - 1);

    for (let d = 0; d < nightCount; d++) {
        const night = { date: daily.time[d], dayIndex: d, bestWindow: null, clearRunHours: 0 };

        if (daily.sunset[d] && daily.time[d + 1]) {
            const windowStart = new Date(daily.sunset[d]);
            const windowEnd = new Date(
                `${daily.time[d + 1]}T${String(settings.windowEndHour).padStart(2, '0')}:00:00`
            );

            const hours = [];
            for (let i = 0; i < times.length; i++) {
                const t = new Date(times[i]);
                if (t < windowStart || t > windowEnd) continue;
                if (d === 0 && t < now) continue;
                hours.push({ time: t, cloud: clouds[i] });
            }

            // Longest run of consecutive clear hours within the window
            let bestRun = [];
            let run = [];
            for (const h of hours) {
                if (h.cloud != null && h.cloud <= settings.clearThreshold) {
                    run.push(h);
                    if (run.length > bestRun.length) bestRun = run.slice();
                } else {
                    run = [];
                }
            }

            night.clearRunHours = bestRun.length;

            if (bestRun.length >= settings.minClearHours) {
                night.bestWindow = {
                    start: bestRun[0].time,
                    end: new Date(bestRun[bestRun.length - 1].time.getTime() + 3600000),
                    hours: bestRun.length,
                    avgCloud: Math.round(bestRun.reduce((a, h) => a + h.cloud, 0) / bestRun.length),
                };
            }
        }
        nights.push(night);
    }
    return nights;
}

// ------------------------------------------------------------
// Astrophotography recommendation
// ------------------------------------------------------------
function pickBestNight(nights) {
    const qualifying = [];
    nights.forEach((night) => {
        night.moon = getMoonPhase(new Date(`${night.date}T12:00:00`));
        if (night.bestWindow) qualifying.push(night);
    });
    qualifying.sort((a, b) =>
        b.bestWindow.hours - a.bestWindow.hours ||
        a.bestWindow.avgCloud - b.bestWindow.avgCloud ||
        a.moon.illumination - b.moon.illumination
    );
    return qualifying[0] || null;
}

function renderAstroRecommendation(nights, weatherData, bestDay, settings) {
    const now = new Date();
    const moon = getMoonPhase(now);

    document.getElementById('moon-phase').textContent = `${moon.icon} ${moon.name}`;
    document.getElementById('moon-illum').textContent = `${moon.illumination}%`;

    if (weatherData?.daily) {
        const sunset = new Date(weatherData.daily.sunset[0]);
        const sunrise = new Date(weatherData.daily.sunrise[1] ?? weatherData.daily.sunrise[0]);
        document.getElementById('sunset').textContent = sunset.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        document.getElementById('sunrise').textContent = sunrise.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }

    const msgEl = document.getElementById('astro-message');
    const treatEl = document.getElementById('astro-treat');
    treatEl.hidden = true;

    if (!bestDay) {
        msgEl.innerHTML = `
            <strong>No clear skies coming up</strong> in the next ${nights.length} nights —
            none offers at least ${settings.minClearHours} consecutive clear hours between sunset and ${settings.windowEndHour} AM.
            As a consolation, enjoy these instead 👇
        `;
        treatEl.hidden = false;
        loadApodTreat();
        return;
    }

    const dayDate = new Date(`${bestDay.date}T12:00:00`);
    const dayName = bestDay.dayIndex === 0 ? 'tonight' : 
        bestDay.dayIndex === 1 ? 'tomorrow night' :
        dayDate.toLocaleDateString('en-US', { weekday: 'long' });
    
    const dateStr = dayDate.toLocaleDateString('en-US', { 
        weekday: 'long', month: 'long', day: 'numeric' 
    });

    const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const w = bestDay.bestWindow;

    let moonMsg = '';
    if (bestDay.moon.illumination <= 15) {
        moonMsg = ' The near-new moon means <span class="highlight">dark skies</span> — perfect for deep-sky objects and the Milky Way.';
    } else if (bestDay.moon.illumination <= 40) {
        moonMsg = ' Moderate moonlight — good for lunar and planetary photography.';
    } else {
        moonMsg = ' Bright moon may wash out faint deep-sky objects.';
    }

    msgEl.innerHTML = `
        Next clear night for astrophotography should be <strong>${dayName}</strong>
        (<span class="highlight">${dateStr}</span>): a <span class="highlight">${w.hours}-hour clear window
        from ${fmtTime(w.start)} to ${fmtTime(w.end)}</span> between sunset and ${settings.windowEndHour} AM
        (avg cloud cover ${w.avgCloud}%).${moonMsg}
    `;
}

// ------------------------------------------------------------
// Consolation treat — APOD image + links, shown when no clear nights
// ------------------------------------------------------------
async function loadApodTreat() {
    const container = document.getElementById('treat-apod');
    try {
        const res = await fetch(
            'https://api.rss2json.com/v1/api.json?rss_url=' +
            encodeURIComponent('https://science.nasa.gov/media-tags/apod/feed/') + '&count=1'
        );
        const data = await res.json();
        if (data.status !== 'ok' || !data.items || !data.items.length) return;
        const item = data.items[0];

        let imgUrl = item.thumbnail || null;
        if (!imgUrl) {
            const html = item.description || item.content || '';
            const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
            if (match) imgUrl = match[1];
        }
        if (!imgUrl && item.enclosure && item.enclosure.link) imgUrl = item.enclosure.link;
        if (!imgUrl) return;
        if (!imgUrl.startsWith('http')) imgUrl = 'https://science.nasa.gov/' + imgUrl.replace(/^\//, '');

        const title = item.title.replace(/^APOD:\s*[\d-]+\s*-\s*/i, '');
        container.innerHTML = `
            <a href="${item.link}" target="_blank" rel="noopener">
                <img src="${imgUrl}" alt="${escapeHtml(title)}" loading="lazy" />
            </a>
            <div class="treat-apod-title">${escapeHtml(title)}</div>
            <div class="treat-apod-credit">Recent Astronomy Picture of the Day · science.nasa.gov/apod</div>
        `;
    } catch (e) {
        console.error('APOD treat fetch failed:', e);
    }
}

// ------------------------------------------------------------
// Astronomy News — popular feeds, direct where CORS allows
// ------------------------------------------------------------
const NEWS_FEEDS = [
    { name: 'NASA Universe', url: 'https://science.nasa.gov/category/universe/feed/', direct: true },
    { name: 'Space.com', url: 'https://www.space.com/feeds/all' },
    { name: 'Universe Today', url: 'https://www.universetoday.com/feed/' },
];

async function fetchDirectNewsFeed(feed) {
    try {
        const res = await fetch(feed.url);
        if (!res.ok) return [];
        const xml = new DOMParser().parseFromString(await res.text(), 'text/xml');
        return Array.from(xml.querySelectorAll('item')).slice(0, 5).map(item => ({
            title: item.querySelector('title')?.textContent || '',
            link: item.querySelector('link')?.textContent || '',
            pubDate: item.querySelector('pubDate')?.textContent || '',
            source: feed.name,
        })).filter(item => item.title && item.link);
    } catch {
        return [];
    }
}

async function fetchNewsFeed(feed) {
    if (feed.direct) return fetchDirectNewsFeed(feed);

    const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}&count=5`;
    try {
        const res = await fetch(proxyUrl);
        if (!res.ok) return [];
        const data = await res.json();
        if (data.status !== 'ok' || !data.items) return [];
        return data.items.map(item => ({
            title: item.title,
            link: item.link,
            pubDate: item.pubDate,
            source: feed.name,
        }));
    } catch {
        return [];
    }
}

async function loadNews() {
    const container = document.getElementById('news-list');
    container.innerHTML = '<div class="loading-spinner">Loading news…</div>';

    const results = await Promise.allSettled(NEWS_FEEDS.map(fetchNewsFeed));
    const allNews = [];

    results.forEach((result) => {
        if (result.status === 'fulfilled') {
            allNews.push(...result.value);
        }
    });

    // Sort by date, newest first
    allNews.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

    // Take top 15
    const topNews = allNews.slice(0, 15);

    if (topNews.length === 0) {
        container.innerHTML = '<div class="loading-spinner">Unable to load news. Please check your connection.</div>';
        return;
    }

    container.innerHTML = '';
    topNews.forEach(item => {
        const el = document.createElement('div');
        el.className = 'news-item';
        el.onclick = () => window.open(item.link, '_blank');
        
        const timeAgo = getTimeAgo(new Date(item.pubDate));
        
        el.innerHTML = `
            <div class="news-source">${item.source}</div>
            <div class="news-title">${escapeHtml(item.title)}</div>
            <div class="news-time">${timeAgo}</div>
        `;
        container.appendChild(el);
    });
}

function getTimeAgo(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ------------------------------------------------------------
// Main load orchestration
// ------------------------------------------------------------
function renderAll() {
    if (!state.weatherData) return;
    const nights = analyzeClearWindows(state.weatherData, state.settings);
    const best = pickBestNight(nights);
    renderForecast(nights, best, state.settings);
    renderAstroRecommendation(nights, state.weatherData, best, state.settings);
}

function initKnobs() {
    const threshold = document.getElementById('knob-threshold');
    const minHours = document.getElementById('knob-minhours');
    const endHour = document.getElementById('knob-endhour');

    threshold.value = state.settings.clearThreshold;
    minHours.value = state.settings.minClearHours;
    endHour.value = state.settings.windowEndHour;

    const apply = () => {
        const clamp = (v, min, max, fallback) => {
            const n = parseInt(v, 10);
            return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
        };
        state.settings = {
            clearThreshold: clamp(threshold.value, 0, 100, DEFAULT_SETTINGS.clearThreshold),
            minClearHours: clamp(minHours.value, 1, 12, DEFAULT_SETTINGS.minClearHours),
            windowEndHour: clamp(endHour.value, 0, 6, DEFAULT_SETTINGS.windowEndHour),
        };
        saveSettings();
        renderAll();
    };

    [threshold, minHours, endHour].forEach((el) => el.addEventListener('change', apply));

    document.getElementById('knob-reset').addEventListener('click', () => {
        state.settings = { ...DEFAULT_SETTINGS };
        saveSettings();
        threshold.value = state.settings.clearThreshold;
        minHours.value = state.settings.minClearHours;
        endHour.value = state.settings.windowEndHour;
        renderAll();
    });
}

async function loadAll() {
    if (state.lat === null || state.lon === null) return;

    try {
        const weatherData = await fetchWeather();
        state.weatherData = weatherData;
        renderWeather(weatherData);
        renderAll();
    } catch (e) {
        console.error('Failed to load weather:', e);
        document.getElementById('weather-grid').innerHTML = 
            '<div class="loading-spinner">Failed to load weather data.</div>';
    }
}

// ------------------------------------------------------------
// Event listeners & init
// ------------------------------------------------------------
document.getElementById('location-btn').addEventListener('click', detectLocation);

document.getElementById('search-btn').addEventListener('click', () => {
    const input = document.getElementById('location-input');
    if (input.value.trim()) {
        searchLocation(input.value.trim());
    }
});

document.getElementById('location-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const input = document.getElementById('location-input');
        if (input.value.trim()) {
            searchLocation(input.value.trim());
        }
    }
});

// Init
createStarfield();
initKnobs();
detectLocation();
loadNews();
