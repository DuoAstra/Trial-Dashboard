// ============================================================
// Astro Dashboard — Weather, Clear Skies & News
// ============================================================

const DEFAULT_SETTINGS = {
    clearThreshold: 30,
    minClearHours: 2,
    windowEndHour: 2,
};

const WEATHER_MODELS = [
    'gfs_seamless',
    'ecmwf_ifs025',
    'icon_seamless',
    'ukmo_seamless',
    'metno_seamless',
    'gem_seamless',
];

const CONSENSUS_VOTES = 4;

const state = {
    lat: null,
    lon: null,
    locationName: 'Detecting…',
    weather: null,
    weatherData: null,
    forecast: null,
    settings: loadSettings(),
    redMode: false,
    sessions: loadSessions(),
    targetOpportunities: [],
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

function loadSessions() {
    try {
        const saved = JSON.parse(localStorage.getItem('astroDashSessions'));
        return Array.isArray(saved) ? saved.filter(item => item && typeof item === 'object') : [];
    } catch (e) {
        return [];
    }
}

function saveSessions() {
    try {
        localStorage.setItem('astroDashSessions', JSON.stringify(state.sessions));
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

function median(values) {
    const numeric = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!numeric.length) return null;
    const middle = Math.floor(numeric.length / 2);
    return numeric.length % 2
        ? numeric[middle]
        : (numeric[middle - 1] + numeric[middle]) / 2;
}

function medianText(values) {
    const present = values.filter(Boolean).sort();
    return present.length ? present[Math.floor(present.length / 2)] : null;
}

function normalizeModelData(data) {
    const modelKeys = WEATHER_MODELS.map(model => `cloud_cover_${model}`);
    data.modelClouds = data.hourly.time.map((_, index) =>
        modelKeys.map(key => data.hourly[key]?.[index]).filter(Number.isFinite)
    );
    data.modelCount = WEATHER_MODELS.length;
    data.hourly.cloud_cover = data.modelClouds.map(values => median(values) ?? 100);

    const aggregateDaily = (key, text = false) => data.daily.time.map((_, index) => {
        const values = WEATHER_MODELS
            .map(model => data.daily[`${key}_${model}`]?.[index])
            .filter(value => value != null);
        return text ? medianText(values) : median(values);
    });

    data.daily.sunrise = aggregateDaily('sunrise', true);
    data.daily.sunset = aggregateDaily('sunset', true);
    data.daily.uv_index_max = aggregateDaily('uv_index_max');
    return data;
}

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
    url.searchParams.set('models', WEATHER_MODELS.join(','));
    url.searchParams.set('timezone', 'auto');
    url.searchParams.set('forecast_days', '8');

    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather fetch failed');
    return normalizeModelData(await res.json());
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
    const confident = night.bestWindow;
    const possible = !confident && night.possibleWindow ? night.possibleWindow : null;
    const window = confident || possible;

    if (!window) {
        return {
            label: night.clearRunHours > 0 ? `${night.clearRunHours}h max` : 'Cloudy',
            class: 'rating-poor',
            barClass: 'cloudy',
            hours: night.clearRunHours,
        };
    }

    if (possible) {
        return { label: 'Possible', class: 'rating-possible', barClass: 'partly', hours: possible.hours };
    }

    let label, cls;
    if (window.hours >= 4 && window.avgCloud <= 20) { label = 'Excellent'; cls = 'rating-excellent'; }
    else if (window.hours >= 3 || window.avgCloud <= 15) { label = 'Good'; cls = 'rating-good'; }
    else { label = 'Fair'; cls = 'rating-fair'; }
    return { label, class: cls, barClass: 'clear', hours: window.hours };
}

function renderForecast(nights, best, settings) {
    const container = document.getElementById('forecast-grid');
    container.innerHTML = '';

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

    document.getElementById('forecast-subtitle').textContent =
        `Model confidence · sunset → ${settings.windowEndHour} AM`;

    nights.forEach((night, idx) => {
        const date = new Date(`${night.date}T12:00:00`);
        const rating = windowRating(night);
        const dayName = idx === 0 ? 'Tonight' : dayNames[date.getDay()];
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const isBest = best && best.date === night.date;
        const isPossible = !night.bestWindow && night.possibleWindow;
        const w = night.bestWindow || night.possibleWindow;
        const tooltip = w
            ? `${formatAgreement(w)} · ${w.hours}h ${isPossible ? 'possible' : 'clear'} · ${fmtTime(w.start)}–${fmtTime(w.end)} · median cloud ${w.avgCloud}%`
            : night.clearRunHours > 0
                ? `Best supported run only ${night.clearRunHours}h (need ${settings.minClearHours}h+)`
                : `No model-supported hours between sunset and ${settings.windowEndHour} AM`;

        const el = document.createElement('div');
        el.className = 'forecast-day' + (isBest ? ' recommended' : '') + (isPossible ? ' possible' : '');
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

function renderHeatmap(nights, best, data) {
    const container = document.getElementById('heatmap');
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const now = new Date(data.current.time);
    const hourSet = new Set();

    nights.forEach(night => {
        (night.heatmapHours || night.hours || []).forEach(hour => hourSet.add(hour.time.getHours()));
    });

    const order = hour => hour >= 12 ? hour - 24 : hour;
    const hours = Array.from(hourSet).sort((a, b) => order(a) - order(b));

    if (!hours.length) {
        container.innerHTML = '<div class="loading-spinner">No hourly night data available.</div>';
        return;
    }

    let html = `<div class="heatmap-grid" style="--hour-count: ${hours.length}">`;
    html += '<div class="heatmap-corner">Night \\ hour</div>';
    hours.forEach(hour => {
        html += `<div class="heatmap-hour">${String(hour).padStart(2, '0')}:00</div>`;
    });

    nights.forEach((night, idx) => {
        const date = new Date(`${night.date}T12:00:00`);
        const dayName = idx === 0 ? 'Tonight' : dayNames[date.getDay()];
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const isBest = best && best.date === night.date;
        const byHour = new Map((night.heatmapHours || night.hours || []).map(hour => [hour.time.getHours(), hour]));

        html += `<div class="heatmap-night${isBest ? ' recommended' : ''}">${isBest ? '⭐ ' : ''}${dayName}<span>${dateStr}</span></div>`;

        hours.forEach(hour => {
            const sample = byHour.get(hour);
            if (!sample) {
                html += '<div class="heatmap-cell empty"></div>';
                return;
            }

            const cloud = sample.cloud == null ? 100 : Math.round(sample.cloud);
            const level = cloud <= 20 ? 0 : cloud <= 40 ? 1 : cloud <= 60 ? 2 : cloud <= 80 ? 3 : 4;
            const inWindow = night.bestWindow && sample.time >= night.bestWindow.start && sample.time < night.bestWindow.end;
            const inPossible = !night.bestWindow && night.possibleWindow && sample.time >= night.possibleWindow.start && sample.time < night.possibleWindow.end;
            const past = idx === 0 && sample.time < now;
            const classes = ['heatmap-cell', `cloud-${level}`, inWindow ? 'in-window' : '', inPossible ? 'possible-window' : '', past ? 'past' : ''].filter(Boolean).join(' ');
            const timeLabel = sample.iso.slice(11, 16);
            const voteText = sample.modelCount > 1 ? ` · ${sample.clearVotes}/${sample.modelCount} models below threshold` : '';
            const windowText = inWindow
                ? ` · ${formatAgreement(night.bestWindow)}`
                : inPossible
                    ? ` · possible: ${formatAgreement(night.possibleWindow)}`
                    : '';
            const tooltip = `${night.date} ${timeLabel} · ${cloud}% median cloud${voteText}${windowText}`;
            html += `<div class="${classes}" title="${tooltip}">${cloud}</div>`;
        });
    });

    html += '</div>';
    container.innerHTML = html;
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

const TARGET_CATALOG = [
    {
        name: 'Rosette Nebula', id: 'NGC 2237', raHours: 6.5625, decDeg: 4.998,
        key: 'rosette', image: 'assets/nebulae/rosette.jpg',
        imageTitle: 'Rosette Nebula Captured with DECam',
        imageNote: 'DECam optical image · processed color',
        imageCredit: 'CTIO/NOIRLab/DOE/NSF/AURA · Image Processing: T.A. Rector (University of Alaska Anchorage/NSF NOIRLab), D. de Martin & M. Zamani (NSF NOIRLab)',
        imageSource: 'https://noirlab.edu/public/images/noirlab2424a/',
        imageLicense: 'CC BY 4.0', imageLicenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    {
        name: 'California Nebula', id: 'NGC 1499', raHours: 4.0117, decDeg: 36.422,
        key: 'california', image: 'assets/nebulae/california.jpg',
        imageTitle: 'Menkhib and the California Nebula (WISE)',
        imageNote: 'WISE infrared image · representative color',
        imageCredit: 'NASA/JPL-Caltech/UCLA',
        imageSource: 'https://science.nasa.gov/photojournal/menkhib-and-the-california-nebula/',
        imageLicense: 'NASA image-use guidelines', imageLicenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    },
    {
        name: 'Heart Nebula', id: 'IC 1805', raHours: 2.545, decDeg: 61.44,
        key: 'heart', image: 'assets/nebulae/heart.jpg',
        imageTitle: 'Heart and Soul (WISE)',
        imageNote: 'WISE infrared mosaic · Heart is on the right · representative color',
        imageCredit: 'NASA/JPL-Caltech/UCLA',
        imageSource: 'https://science.nasa.gov/photojournal/heart-and-soul/',
        imageLicense: 'NASA image-use guidelines', imageLicenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    },
    {
        name: 'Soul Nebula', id: 'IC 1848', raHours: 2.8567, decDeg: 60.42,
        key: 'soul', image: 'assets/nebulae/soul.jpg',
        imageTitle: 'Soul Nebula (WISE)',
        imageNote: 'WISE infrared image · representative color',
        imageCredit: 'NASA/JPL-Caltech/UCLA',
        imageSource: 'https://science.nasa.gov/photojournal/soul-nebula/',
        imageLicense: 'NASA image-use guidelines', imageLicenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    },
    {
        name: 'Horsehead Nebula', id: 'Barnard 33', raHours: 5.683, decDeg: -2.458,
        key: 'horsehead', image: 'assets/nebulae/horsehead.jpg',
        imageTitle: 'New infrared view of the Horsehead Nebula',
        imageNote: 'Hubble infrared image · processed color',
        imageCredit: 'NASA, ESA, and the Hubble Heritage Team (AURA/STScI)',
        imageSource: 'https://esahubble.org/images/heic1307a/',
        imageLicense: 'CC BY 4.0 · ESA/Hubble', imageLicenseUrl: 'https://esahubble.org/copyright/',
    },
    {
        name: 'Orion Nebula', id: 'M42', raHours: 5.588, decDeg: -5.391,
        key: 'orion', image: 'assets/nebulae/orion.jpg',
        imageTitle: "Hubble's sharpest view of the Orion Nebula",
        imageNote: 'Hubble optical mosaic · processed color',
        imageCredit: 'NASA, ESA, M. Robberto ( Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team',
        imageSource: 'https://esahubble.org/images/heic0601a/',
        imageLicense: 'CC BY 4.0 · ESA/Hubble', imageLicenseUrl: 'https://esahubble.org/copyright/',
    },
    {
        name: 'Veil Nebula', id: 'NGC 6960/6992', raHours: 20.85, decDeg: 31.0,
        key: 'veil', image: 'assets/nebulae/veil.jpg',
        imageTitle: 'Return to the Veil Nebula',
        imageNote: 'Hubble optical image · processed color',
        imageCredit: 'ESA/Hubble & NASA, Z. Levay',
        imageSource: 'https://esahubble.org/images/potw2113a/',
        imageLicense: 'CC BY 4.0 · ESA/Hubble', imageLicenseUrl: 'https://esahubble.org/copyright/',
    },
    {
        name: 'North America Nebula', id: 'NGC 7000', raHours: 20.98, decDeg: 44.53,
        key: 'north-america', image: 'assets/nebulae/north-america.jpg',
        imageTitle: 'North America Nebula in Different Lights',
        imageNote: 'Digitized Sky Survey visible light + Spitzer infrared · representative color',
        imageCredit: 'NASA/JPL-Caltech',
        imageSource: 'https://science.nasa.gov/photojournal/north-america-nebula-in-different-lights/',
        imageLicense: 'NASA image-use guidelines', imageLicenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    },
    {
        name: 'Crescent Nebula', id: 'NGC 6888', raHours: 20.201, decDeg: 38.36,
        key: 'crescent', image: 'assets/nebulae/crescent.jpg',
        imageTitle: 'Mgławica Półksiężyc NGC 6888',
        imageNote: 'Ground-based astrophotograph · processed color',
        imageCredit: 'Wojciech Mazur',
        imageSource: 'https://commons.wikimedia.org/wiki/File:Mg%C5%82awica_P%C3%B3%C5%82ksi%C4%99%C5%BCyc_NGC_6888.jpg',
        imageLicense: 'CC BY 4.0', imageLicenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    {
        name: 'Lagoon Nebula', id: 'M8', raHours: 18.061, decDeg: -24.387,
        key: 'lagoon', image: 'assets/nebulae/lagoon.jpg',
        imageTitle: "Hubble's 28th birthday picture: The Lagoon Nebula",
        imageNote: 'Hubble optical image · processed color',
        imageCredit: 'NASA, ESA, STScI',
        imageSource: 'https://esahubble.org/images/heic1808a/',
        imageLicense: 'CC BY 4.0 · ESA/Hubble', imageLicenseUrl: 'https://esahubble.org/copyright/',
    },
    {
        name: 'Eagle Nebula', id: 'M16', raHours: 18.313, decDeg: -13.83,
        key: 'eagle', image: 'assets/nebulae/eagle.jpg',
        imageTitle: 'New view of the Pillars of Creation — visible',
        imageNote: 'Hubble visible-light image · Pillars of Creation within M16',
        imageCredit: 'NASA, ESA/Hubble and the Hubble Heritage Team',
        imageSource: 'https://esahubble.org/images/heic1501a/',
        imageLicense: 'CC BY 4.0 · ESA/Hubble', imageLicenseUrl: 'https://esahubble.org/copyright/',
    },
    {
        name: 'Flaming Star Nebula', id: 'IC 405', raHours: 5.272, decDeg: 34.157,
        key: 'flaming-star', image: 'assets/nebulae/flaming-star.jpg',
        imageTitle: 'WISE Catches a Runaway Star in Flames',
        imageNote: 'WISE infrared image · representative color',
        imageCredit: 'NASA/JPL-Caltech/UCLA',
        imageSource: 'https://science.nasa.gov/photojournal/wise-catches-a-runaway-star-in-flames/',
        imageLicense: 'NASA image-use guidelines', imageLicenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    },
];

const MIN_TARGET_ALTITUDE = 30;

function normalizeDegrees(value) {
    return ((value % 360) + 360) % 360;
}

function locationTimeToDate(iso, offsetSeconds) {
    const normalized = iso.endsWith('Z') ? iso : `${iso}Z`;
    return new Date(Date.parse(normalized) - offsetSeconds * 1000);
}

function siderealDegrees(date, longitude) {
    const julianDate = date.getTime() / 86400000 + 2440587.5;
    const centuries = (julianDate - 2451545.0) / 36525;
    const gmst = 280.46061837
        + 360.98564736629 * (julianDate - 2451545.0)
        + 0.000387933 * centuries * centuries
        - centuries * centuries * centuries / 38710000;
    return normalizeDegrees(gmst + longitude);
}

function targetAltitude(target, latitude, longitude, date) {
    const latRad = latitude * Math.PI / 180;
    const decRad = target.decDeg * Math.PI / 180;
    const hourAngle = normalizeDegrees(siderealDegrees(date, longitude) - target.raHours * 15) * Math.PI / 180;
    const sinAltitude = Math.sin(latRad) * Math.sin(decRad)
        + Math.cos(latRad) * Math.cos(decRad) * Math.cos(hourAngle);
    return Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * 180 / Math.PI;
}

function longestAltitudeRun(samples) {
    let best = [];
    let run = [];
    for (const sample of samples) {
        if (sample.altitude >= MIN_TARGET_ALTITUDE) {
            run.push(sample);
            if (run.length > best.length) best = run.slice();
        } else {
            run = [];
        }
    }
    return best;
}

function findTargetOpportunities(nights, data, location, settings, catalog = TARGET_CATALOG) {
    const offset = data.utc_offset_seconds || 0;
    const opportunities = [];

    nights.forEach(night => {
        const window = night.bestWindow || night.possibleWindow;
        const clearHours = window?.clearHours || [];
        if (!clearHours.length) return;

        catalog.forEach(target => {
            const samples = clearHours.map(hour => {
                const date = locationTimeToDate(hour.iso, offset);
                return {
                    ...hour,
                    date,
                    altitude: targetAltitude(target, location.lat, location.lon, date),
                };
            });
            const run = longestAltitudeRun(samples);
            if (run.length < settings.minClearHours) return;

            opportunities.push({
                target,
                night,
                start: run[0].date,
                end: new Date(run[run.length - 1].date.getTime() + 3600000),
                hours: run.length,
                maxAltitude: Math.max(...run.map(sample => sample.altitude)),
                avgCloud: Math.round(run.reduce((sum, sample) => sum + sample.cloud, 0) / run.length),
                confidence: window.confidence,
                legacy: window.legacy,
                minVotes: window.minVotes,
                maxVotes: window.maxVotes,
                modelCount: window.modelCount,
                timezone: data.timezone,
            });
        });
    });

    const confidenceRank = { confident: 0, possible: 1, legacy: 2 };
    return opportunities.sort((a, b) =>
        confidenceRank[a.confidence] - confidenceRank[b.confidence] ||
        b.hours - a.hours ||
        b.agreementLevel - a.agreementLevel ||
        b.maxAltitude - a.maxAltitude ||
        a.avgCloud - b.avgCloud
    );
}

function formatLocationTime(date, timeZone) {
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: timeZone || undefined,
    });
}

function renderTargetPlanner(opportunities, data) {
    const container = document.getElementById('target-list');
    state.targetOpportunities = opportunities.slice(0, 6);

    if (!opportunities.length) {
        container.innerHTML = '<div class="target-empty">No catalog targets reach 30° altitude during the confident or possible windows. Try reducing the minimum clear hours or check back after the next forecast update.</div>';
        return;
    }

    container.innerHTML = state.targetOpportunities.map((opportunity, index) => {
        const date = new Date(`${opportunity.night.date}T12:00:00`);
        const dayName = opportunity.night.dayIndex === 0
            ? 'Tonight'
            : opportunity.night.dayIndex === 1
                ? 'Tomorrow night'
                : date.toLocaleDateString('en-US', { weekday: 'long' });
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const start = formatLocationTime(opportunity.start, data.timezone);
        const end = formatLocationTime(opportunity.end, data.timezone);

        const confidenceLabel = opportunity.confidence === 'possible'
            ? 'Possible'
            : opportunity.confidence === 'legacy'
                ? 'Single-source estimate'
                : 'Confident';

        return `
            <article class="target-item ${opportunity.confidence}">
                <div class="target-heading">
                    <div>
                        <div class="target-name">${escapeHtml(opportunity.target.name)}</div>
                        <div class="target-id">${escapeHtml(opportunity.target.id)}</div>
                    </div>
                    <span class="target-hours">${opportunity.hours}h</span>
                </div>
                <div class="target-night">${dayName} · ${dateStr}</div>
                <div class="target-time">${start}–${end}</div>
                <div class="target-meta"><span class="target-confidence ${opportunity.confidence}">${confidenceLabel}</span> · ${formatAgreement(opportunity)} · max altitude ${Math.round(opportunity.maxAltitude)}° · median cloud ${opportunity.avgCloud}%</div>
                <div class="target-actions">
                    <button class="target-view-button" type="button" data-nebula-target="${escapeHtml(opportunity.target.key)}" data-opportunity-index="${index}" aria-label="Open HD parallax image of ${escapeHtml(opportunity.target.name)}">✦ HD parallax</button>
                </div>
            </article>
        `;
    }).join('');
}

// ------------------------------------------------------------
// Clear windows — consecutive clear hours between sunset & 2 AM
// ------------------------------------------------------------
function makeWindow(run, confidence, legacy = false, agreementLevel = null) {
    const votes = run.map(hour => hour.clearVotes);
    return {
        start: run[0].time,
        end: new Date(run[run.length - 1].time.getTime() + 3600000),
        hours: run.length,
        avgCloud: Math.round(run.reduce((sum, hour) => sum + hour.cloud, 0) / run.length),
        clearHours: run,
        confidence,
        legacy,
        agreementLevel: agreementLevel ?? Math.min(...votes),
        minVotes: Math.min(...votes),
        maxVotes: Math.max(...votes),
        modelCount: Math.max(...run.map(hour => hour.modelCount)),
    };
}

function formatAgreement(window) {
    if (!window) return '';
    if (window.legacy) return 'single-source estimate';
    const total = window.modelCount || 1;
    const level = window.agreementLevel ?? window.minVotes;
    return `${level}/${total} models agree throughout`;
}

function longestRunAtVoteLevel(hours, level) {
    let best = [];
    let run = [];
    for (const hour of hours) {
        if (hour.clearVotes >= level) {
            run.push(hour);
            if (run.length > best.length) best = run.slice();
        } else {
            run = [];
        }
    }
    return best;
}

function bestWindowFromLevels(hours, levels, minHours, confidence, legacy, prioritizeAgreement) {
    let best = null;
    for (const level of levels) {
        const run = longestRunAtVoteLevel(hours, level);
        if (run.length < minHours) continue;
        const candidate = makeWindow(run, confidence, legacy, level);
        if (prioritizeAgreement) return candidate;
        if (!best || candidate.hours > best.hours ||
            (candidate.hours === best.hours && candidate.agreementLevel > best.agreementLevel)) {
            best = candidate;
        }
    }
    return best;
}

function voteLevels(maximum, minimum) {
    const levels = [];
    for (let level = maximum; level >= minimum; level -= 1) levels.push(level);
    return levels;
}

function analyzeClearWindows(data, settings) {
    const times = data.hourly.time;
    const clouds = data.hourly.cloud_cover;
    const daily = data.daily;
    const now = new Date(data.current.time);
    const hasModels = Array.isArray(data.modelClouds);
    const consensusLevel = hasModels ? CONSENSUS_VOTES : 1;
    const maxVotes = hasModels ? data.modelCount : 1;

    const nights = [];
    const nightCount = Math.min(7, daily.time.length - 1);

    for (let d = 0; d < nightCount; d++) {
        const night = { date: daily.time[d], dayIndex: d, bestWindow: null, possibleWindow: null, clearRunHours: 0, hours: [], heatmapHours: [] };

        if (daily.sunset[d] && daily.time[d + 1]) {
            const windowStart = new Date(daily.sunset[d]);
            const windowEnd = new Date(
                `${daily.time[d + 1]}T${String(settings.windowEndHour).padStart(2, '0')}:00:00`
            );
            const sunrise = new Date(daily.sunrise[d + 1]);
            const hasSunrise = Number.isFinite(sunrise.getTime()) && sunrise > windowStart;

            const hours = [];
            const heatmapHours = [];
            for (let i = 0; i < times.length; i++) {
                const t = new Date(times[i]);
                if (t < windowStart) continue;
                const inWindow = t < windowEnd;
                const inHeatmap = hasSunrise ? t <= sunrise : t < windowEnd;
                if (!inWindow && !inHeatmap) continue;
                const modelClouds = (hasModels ? data.modelClouds[i] : [clouds[i]]).filter(Number.isFinite);
                const sample = {
                    time: t,
                    iso: times[i],
                    cloud: clouds[i],
                    modelClouds,
                    clearVotes: modelClouds.filter(value => value <= settings.clearThreshold).length,
                    modelCount: modelClouds.length,
                };
                if (inWindow) hours.push(sample);
                if (inHeatmap) heatmapHours.push(sample);
            }
            night.hours = hours;
            night.heatmapHours = heatmapHours;

            const analysisHours = d === 0 ? hours.filter(h => h.time >= now) : hours;
            const confidentLevels = voteLevels(maxVotes, consensusLevel);
            const possibleLevels = voteLevels(consensusLevel - 1, 1);

            night.clearRunHours = longestRunAtVoteLevel(analysisHours, 1).length;
            night.bestWindow = bestWindowFromLevels(
                analysisHours,
                confidentLevels,
                settings.minClearHours,
                hasModels ? 'confident' : 'legacy',
                !hasModels,
                false
            );
            night.possibleWindow = bestWindowFromLevels(
                analysisHours,
                possibleLevels,
                settings.minClearHours,
                'possible',
                !hasModels,
                true
            );
        }
        nights.push(night);
    }
    return nights;
}

// ------------------------------------------------------------
// Astrophotography recommendation
// ------------------------------------------------------------
function pickBestNight(nights) {
    const qualifying = nights.filter(night => night.bestWindow);
    qualifying.sort((a, b) =>
        b.bestWindow.hours - a.bestWindow.hours ||
        b.bestWindow.agreementLevel - a.bestWindow.agreementLevel ||
        a.bestWindow.avgCloud - b.bestWindow.avgCloud
    );
    return qualifying[0] || null;
}

function pickPossibleNight(nights) {
    const possible = nights.filter(night => !night.bestWindow && night.possibleWindow);
    possible.sort((a, b) =>
        b.possibleWindow.agreementLevel - a.possibleWindow.agreementLevel ||
        b.possibleWindow.hours - a.possibleWindow.hours ||
        a.possibleWindow.avgCloud - b.possibleWindow.avgCloud
    );
    return possible[0] || null;
}

function renderAstroRecommendation(nights, weatherData, bestDay, settings) {
    const moon = getMoonPhase(new Date());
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
    const possibleDay = bestDay ? null : pickPossibleNight(nights);
    const selectedDay = bestDay || possibleDay;
    treatEl.hidden = true;

    if (!selectedDay) {
        msgEl.className = 'astro-message none';
        const modelText = weatherData.modelClouds
            ? `None of the ${weatherData.modelCount} models offers`
            : 'The available single-source estimate offers';
        msgEl.innerHTML = `
            <strong>No clear windows indicated</strong> in the next ${nights.length} nights —
            ${modelText} at least ${settings.minClearHours} consecutive hours at or below ${settings.clearThreshold}% cloud
            between sunset and ${settings.windowEndHour} AM. As a consolation, enjoy these instead 👇
        `;
        treatEl.hidden = false;
        loadApodTreat();
        return;
    }

    const isPossible = !bestDay;
    const window = isPossible ? possibleDay.possibleWindow : bestDay.bestWindow;
    const dayDate = new Date(`${selectedDay.date}T12:00:00`);
    const dayName = selectedDay.dayIndex === 0
        ? 'tonight'
        : selectedDay.dayIndex === 1
            ? 'tomorrow night'
            : dayDate.toLocaleDateString('en-US', { weekday: 'long' });
    const dateStr = dayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    const fmtTime = date => date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const clearOutsideUrl = document.getElementById('clearoutside-link').href;
    msgEl.className = `astro-message ${window.confidence}`;

    if (isPossible) {
        msgEl.innerHTML = `
            <strong>Some sources suggest a chance of clear skies</strong> — possible <strong>${dayName}</strong>
            (<span class="highlight">${dateStr}</span>): a ${window.hours}-hour window from ${fmtTime(window.start)} to ${fmtTime(window.end)}.
            <div class="source-note">${formatAgreement(window)} · low confidence · <a href="${clearOutsideUrl}" target="_blank" rel="noopener">check Clear Outside</a> before setting up</div>
        `;
        return;
    }

    const recommendationLead = window.legacy
        ? 'Single-source estimate — next clear night is'
        : 'Next clear night for astrophotography should be';
    msgEl.innerHTML = `
        ${recommendationLead} <strong>${dayName}</strong>
        (<span class="highlight">${dateStr}</span>): a <span class="highlight">${window.hours}-hour clear window
        from ${fmtTime(window.start)} to ${fmtTime(window.end)}</span> between sunset and ${settings.windowEndHour} AM
        (median cloud cover ${window.avgCloud}%).
        <div class="source-note">${formatAgreement(window)} · <a href="${clearOutsideUrl}" target="_blank" rel="noopener">cross-check Clear Outside</a></div>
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
function todayInputValue() {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
}

function renderSessions() {
    const container = document.getElementById('session-list');

    if (!state.sessions.length) {
        container.innerHTML = '<div class="session-empty">No saved sessions yet. Plan one above; entries stay in this browser only.</div>';
        return;
    }

    container.innerHTML = state.sessions.map((session, index) => {
        const subSeconds = Number(session.subSeconds) || 0;
        const subCount = Number(session.subCount) || 0;
        const totalMinutes = subSeconds * subCount / 60;
        const integration = totalMinutes >= 60
            ? `${(totalMinutes / 60).toFixed(1)} h`
            : `${totalMinutes.toFixed(1)} min`;
        const notes = session.notes
            ? `<div class="session-notes">${escapeHtml(session.notes)}</div>`
            : '';

        return `
            <article class="session-item">
                <div class="session-heading">
                    <div>
                        <div class="session-target">${escapeHtml(session.target || 'Untitled session')}</div>
                        <div class="session-meta">${escapeHtml(session.date || '')} · ${escapeHtml(session.filter || 'Other')}</div>
                    </div>
                    <button class="session-delete" type="button" data-index="${index}" aria-label="Delete session">Delete</button>
                </div>
                <div class="session-integration">${subCount} × ${subSeconds}s · ${integration} total</div>
                ${notes}
            </article>
        `;
    }).join('');

    container.querySelectorAll('.session-delete').forEach(button => {
        button.addEventListener('click', () => {
            state.sessions.splice(Number(button.dataset.index), 1);
            saveSessions();
            renderSessions();
        });
    });
}

function initSessionPlanner() {
    const form = document.getElementById('session-form');
    const dateInput = document.getElementById('session-date');
    dateInput.value = todayInputValue();
    document.getElementById('target-options').innerHTML = TARGET_CATALOG
        .map(target => `<option value="${escapeHtml(target.name)}"></option>`)
        .join('');

    form.addEventListener('submit', event => {
        event.preventDefault();
        const target = document.getElementById('session-target').value.trim();
        const date = dateInput.value;
        const subSeconds = Number(document.getElementById('session-sub-seconds').value);
        const subCount = Number(document.getElementById('session-sub-count').value);

        if (!target || !date || !Number.isFinite(subSeconds) || !Number.isFinite(subCount) || subSeconds <= 0 || subCount <= 0) return;

        state.sessions.unshift({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            target,
            date,
            filter: document.getElementById('session-filter').value,
            subSeconds,
            subCount,
            notes: document.getElementById('session-notes').value.trim(),
            createdAt: Date.now(),
        });
        saveSessions();
        renderSessions();
        form.reset();
        dateInput.value = todayInputValue();
    });

    renderSessions();
}

function useTargetInSession(target, opportunity) {
    if (!target) return;
    const targetInput = document.getElementById('session-target');
    const dateInput = document.getElementById('session-date');
    const notesInput = document.getElementById('session-notes');
    targetInput.value = target.name;
    dateInput.value = opportunity?.night?.date || todayInputValue();
    document.getElementById('session-filter').value = 'Duo-narrowband';
    if (opportunity && !notesInput.value.trim()) {
        const start = formatLocationTime(opportunity.start, opportunity.timezone);
        const end = formatLocationTime(opportunity.end, opportunity.timezone);
        const confidenceLabel = opportunity.confidence === 'possible'
            ? 'Possible'
            : opportunity.confidence === 'legacy'
                ? 'Single-source estimate'
                : 'Clear';
        notesInput.value = `${confidenceLabel} window ${start}–${end} · ${opportunity.hours}h · max altitude ${Math.round(opportunity.maxAltitude)}° · ${formatAgreement(opportunity)}`;
    }
    const form = document.getElementById('session-form');
    const reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    form.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    targetInput.focus({ preventScroll: true });
}

function initTargetViewer() {
    if (!window.NebulaViewer) return;
    window.NebulaViewer.init({
        targets: TARGET_CATALOG,
        getOpportunity: (key, index) => {
            const opportunity = state.targetOpportunities[index];
            return opportunity && opportunity.target.key === key ? opportunity : null;
        },
        onUseInSession: useTargetInSession,
    });
}

function applyRedMode() {
    document.body.classList.toggle('red-mode', state.redMode);
    const button = document.getElementById('red-mode-btn');
    button.setAttribute('aria-pressed', String(state.redMode));
    button.title = state.redMode ? 'Switch to normal colors' : 'Toggle dim red night-vision theme';
    document.getElementById('red-mode-label').textContent = state.redMode ? 'Normal mode' : 'Red mode';
}

function initRedMode() {
    try {
        state.redMode = localStorage.getItem('astroDashRedMode') === 'true';
    } catch (e) {}
    applyRedMode();

    document.getElementById('red-mode-btn').addEventListener('click', () => {
        state.redMode = !state.redMode;
        try {
            localStorage.setItem('astroDashRedMode', String(state.redMode));
        } catch (e) {}
        applyRedMode();
    });
}

function renderAll() {
    if (!state.weatherData) return;
    const nights = analyzeClearWindows(state.weatherData, state.settings);
    const best = pickBestNight(nights);
    const opportunities = findTargetOpportunities(
        nights,
        state.weatherData,
        { lat: state.lat, lon: state.lon },
        state.settings
    );
    renderForecast(nights, best, state.settings);
    renderHeatmap(nights, best, state.weatherData);
    renderAstroRecommendation(nights, state.weatherData, best, state.settings);
    renderTargetPlanner(opportunities, state.weatherData);
}

function initSettings() {
    const threshold = document.getElementById('setting-threshold');
    const minHours = document.getElementById('setting-minhours');
    const endHour = document.getElementById('setting-endhour');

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

    document.getElementById('setting-reset').addEventListener('click', () => {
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

function initPwa() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') return;
    navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Init
createStarfield();
initSettings();
initRedMode();
initSessionPlanner();
initTargetViewer();
initPwa();
detectLocation();
loadNews();
