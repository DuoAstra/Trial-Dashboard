// ============================================================
// Astro Dashboard — Weather, Clear Skies & News
// ============================================================

const state = {
    lat: null,
    lon: null,
    locationName: 'Detecting…',
    weather: null,
    forecast: null,
};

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
    loadAll();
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
    url.searchParams.set('forecast_days', '7');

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

// ------------------------------------------------------------
// Clear skies forecast — analyze hourly cloud cover at night
// ------------------------------------------------------------
function analyzeNightCloudCover(data) {
    const hourly = data.hourly;
    const daily = data.daily;
    const times = hourly.time;
    const clouds = hourly.cloud_cover;

    const days = [];
    for (let d = 0; d < daily.time.length; d++) {
        const dateStr = daily.time[d];
        const sunset = new Date(daily.sunset[d]);
        const sunrise = new Date(daily.sunrise[d]);

        // Collect cloud cover values during night hours (sunset to sunrise)
        let nightClouds = [];
        for (let i = 0; i < times.length; i++) {
            const t = new Date(times[i]);
            // Night time: after sunset OR before sunrise
            if (t >= sunset || t <= sunrise) {
                // Only count hours between 21:00 and 04:00 for astrophotography
                const hour = t.getHours();
                if (hour >= 21 || hour <= 4) {
                    nightClouds.push(clouds[i]);
                }
            }
        }

        // For the first day, also look at the evening of that day
        if (d === 0) {
            for (let i = 0; i < times.length; i++) {
                const t = new Date(times[i]);
                if (t.toDateString() === new Date(dateStr).toDateString()) {
                    const hour = t.getHours();
                    if (hour >= 21 || hour <= 23) {
                        nightClouds.push(clouds[i]);
                    }
                }
            }
        }

        const avgCloud = nightClouds.length > 0
            ? nightClouds.reduce((a, b) => a + b, 0) / nightClouds.length
            : 100;

        days.push({
            date: dateStr,
            avgCloud: Math.round(avgCloud),
            sunset: daily.sunset[d],
            sunrise: daily.sunrise[d],
        });
    }
    return days;
}

function cloudRating(pct) {
    if (pct <= 10) return { label: 'Excellent', class: 'rating-excellent', barClass: 'clear' };
    if (pct <= 30) return { label: 'Good', class: 'rating-good', barClass: 'clear' };
    if (pct <= 60) return { label: 'Fair', class: 'rating-fair', barClass: 'partly' };
    return { label: 'Poor', class: 'rating-poor', barClass: 'cloudy' };
}

function renderForecast(days) {
    const container = document.getElementById('forecast-grid');
    container.innerHTML = '';

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    days.forEach((day, idx) => {
        const date = new Date(day.date);
        const rating = cloudRating(day.avgCloud);
        const dayName = idx === 0 ? 'Tonight' : dayNames[date.getDay()];
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        const el = document.createElement('div');
        el.className = 'forecast-day';
        el.innerHTML = `
            <span class="forecast-day-name">${dayName}</span>
            <span class="forecast-day-date">${dateStr}</span>
            <div class="forecast-bar-container">
                <div class="forecast-bar ${rating.barClass}" style="width: ${day.avgCloud}%"></div>
            </div>
            <span class="forecast-pct">${day.avgCloud}%</span>
            <span class="forecast-rating ${rating.class}">${rating.label}</span>
        `;
        container.appendChild(el);
    });

    state.forecast = days;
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
// Astrophotography recommendation
// ------------------------------------------------------------
function renderAstroRecommendation(forecastDays, weatherData) {
    const now = new Date();
    const moon = getMoonPhase(now);

    document.getElementById('moon-phase').textContent = `${moon.icon} ${moon.name}`;
    document.getElementById('moon-illum').textContent = `${moon.illumination}%`;

    if (weatherData?.daily) {
        const today = new Date(weatherData.daily.sunset[0]);
        const sunrise = new Date(weatherData.daily.sunrise[0]);
        document.getElementById('sunset').textContent = today.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        document.getElementById('sunrise').textContent = sunrise.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }

    // Find the best night: lowest cloud cover + lowest moon illumination
    let bestDay = null;
    let bestScore = Infinity;

    forecastDays.forEach((day, idx) => {
        const dayDate = new Date(day.date);
        dayDate.setDate(dayDate.getDate() + idx);
        const dayMoon = getMoonPhase(dayDate);
        
        // Score: cloud cover (0-100) + moon illumination penalty (0-50)
        // Lower is better. Moon matters less than clouds.
        const score = day.avgCloud + (dayMoon.illumination * 0.5);
        
        if (score < bestScore) {
            bestScore = score;
            bestDay = { ...day, moon: dayMoon, dayIndex: idx };
        }
    });

    const msgEl = document.getElementById('astro-message');
    
    if (!bestDay) {
        msgEl.innerHTML = 'Unable to calculate astrophotography forecast.';
        return;
    }

    const dayDate = new Date(bestDay.date);
    const dayName = bestDay.dayIndex === 0 ? 'tonight' : 
        bestDay.dayIndex === 1 ? 'tomorrow night' :
        dayDate.toLocaleDateString('en-US', { weekday: 'long' });
    
    const dateStr = dayDate.toLocaleDateString('en-US', { 
        weekday: 'long', month: 'long', day: 'numeric' 
    });

    let qualityMsg = '';
    if (bestDay.avgCloud <= 15) {
        qualityMsg = 'Expect <span class="highlight">exceptional</span> viewing conditions with minimal cloud cover.';
    } else if (bestDay.avgCloud <= 35) {
        qualityMsg = 'Expect <span class="highlight">good</span> conditions with some cloud cover possible.';
    } else if (bestDay.avgCloud <= 60) {
        qualityMsg = 'Expect <span class="highlight">fair</span> conditions — partial cloud cover may interfere.';
    } else {
        qualityMsg = 'Cloud cover looks <span class="highlight">challenging</span> — check again closer to the date.';
    }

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
        (<span class="highlight">${dateStr}</span>).
        ${qualityMsg}${moonMsg}
    `;
}

// ------------------------------------------------------------
// Global News — via RSS feeds through a CORS proxy
// ------------------------------------------------------------
const NEWS_FEEDS = [
    { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
    { name: 'Reuters', url: 'https://www.reutersagency.com/feed/?best-topics=world&post_type=best' },
    { name: 'AP News', url: 'https://apnews.com/hub/ap-top-news?output=rss' },
    { name: 'NPR', url: 'https://feeds.npr.org/1001/rss.xml' },
    { name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
];

async function fetchNewsFeed(feed) {
    // Use rss2json as CORS proxy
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
async function loadAll() {
    if (state.lat === null || state.lon === null) return;

    try {
        const weatherData = await fetchWeather();
        renderWeather(weatherData);
        
        const forecastDays = analyzeNightCloudCover(weatherData);
        renderForecast(forecastDays);
        renderAstroRecommendation(forecastDays, weatherData);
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
detectLocation();
loadNews();
