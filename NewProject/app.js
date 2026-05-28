// WMO Weather Codes to Korean description and Icon name Mapping
const weatherCodes = {
    0: { desc: '맑음', icon: 'sun', theme: 'sunny' },
    1: { desc: '대체로 맑음', icon: 'cloud-sun', theme: 'cloudy' },
    2: { desc: '구름 조금', icon: 'cloud-sun', theme: 'cloudy' },
    3: { desc: '흐림', icon: 'cloud', theme: 'cloudy' },
    45: { desc: '안개', icon: 'cloud-fog', theme: 'cloudy' },
    48: { desc: '침적 안개', icon: 'cloud-fog', theme: 'cloudy' },
    51: { desc: '가벼운 이슬비', icon: 'cloud-drizzle', theme: 'rainy' },
    53: { desc: '이슬비', icon: 'cloud-drizzle', theme: 'rainy' },
    55: { desc: '강한 이슬비', icon: 'cloud-drizzle', theme: 'rainy' },
    56: { desc: '가벼운 얼어붙는 이슬비', icon: 'cloud-snow', theme: 'snowy' },
    57: { desc: '얼어붙는 이슬비', icon: 'cloud-snow', theme: 'snowy' },
    61: { desc: '약한 비', icon: 'cloud-rain', theme: 'rainy' },
    63: { desc: '보통 비', icon: 'cloud-rain', theme: 'rainy' },
    65: { desc: '강한 비', icon: 'cloud-rain', theme: 'rainy' },
    66: { desc: '가벼운 얼어붙는 비', icon: 'cloud-hail', theme: 'rainy' },
    67: { desc: '강한 얼어붙는 비', icon: 'cloud-hail', theme: 'rainy' },
    71: { desc: '약한 눈', icon: 'snowflake', theme: 'snowy' },
    73: { desc: '보통 눈', icon: 'snowflake', theme: 'snowy' },
    75: { desc: '강한 눈', icon: 'snowflake', theme: 'snowy' },
    77: { desc: '싸락눈', icon: 'snowflake', theme: 'snowy' },
    80: { desc: '약한 소나기', icon: 'cloud-showers-heavy', theme: 'rainy' },
    81: { desc: '보통 소나기', icon: 'cloud-showers-heavy', theme: 'rainy' },
    82: { desc: '강한 소나기', icon: 'cloud-showers-heavy', theme: 'rainy' },
    85: { desc: '약한 소낙눈', icon: 'cloud-snow', theme: 'snowy' },
    86: { desc: '강한 소낙눈', icon: 'cloud-snow', theme: 'snowy' },
    95: { desc: '뇌우', icon: 'cloud-lightning', theme: 'rainy' },
    96: { desc: '우박을 동반한 약한 뇌우', icon: 'cloud-lightning', theme: 'rainy' },
    99: { desc: '우박을 동반한 강한 뇌우', icon: 'cloud-lightning', theme: 'rainy' }
};

// State Variables
let currentWeatherData = null;
let currentCityName = '서울, 대한민국';
let isFahrenheit = false;
let searchTimeout = null;

// DOM Elements
const searchInput = document.getElementById('search-input');
const suggestionsBox = document.getElementById('suggestions-box');
const locationBtn = document.getElementById('location-btn');
const unitToggle = document.getElementById('unit-toggle');
const loadingOverlay = document.getElementById('loading-overlay');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');

const cityNameEl = document.getElementById('city-text');
const dateTextEl = document.getElementById('date-text');
const tempValueEl = document.getElementById('temp-value');
const weatherDescEl = document.getElementById('weather-desc');
const weatherIconContainer = document.getElementById('weather-icon-container');

const feelsLikeEl = document.getElementById('feels-like-value');
const humidityEl = document.getElementById('humidity-value');
const windEl = document.getElementById('wind-value');
const rainEl = document.getElementById('rain-value');
const sunriseEl = document.getElementById('sunrise-value');
const sunsetEl = document.getElementById('sunset-value');
const forecastContainer = document.getElementById('forecast-days-container');

// App Initialization
window.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Lucide Icons
    lucide.createIcons();
    
    // 2. Load User's current location weather or default to Seoul
    loadUserLocationWeather();

    // 3. Register Event Listeners
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    // Geolocation button
    locationBtn.addEventListener('click', () => {
        loadUserLocationWeather(true);
    });

    // Temp unit conversion toggle
    unitToggle.addEventListener('change', (e) => {
        isFahrenheit = e.target.checked;
        if (currentWeatherData) {
            updateWeatherUI(currentWeatherData, currentCityName);
        }
    });

    // Search input typing (Debounced for autocomplete)
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        const query = searchInput.value.trim();

        if (query.length < 2) {
            suggestionsBox.style.display = 'none';
            return;
        }

        searchTimeout = setTimeout(() => {
            fetchCitySuggestions(query);
        }, 300);
    });

    // Search Input Enter Key
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const query = searchInput.value.trim();
            if (query.length >= 2) {
                // If there are autocomplete options, pick the first one
                const firstOption = suggestionsBox.querySelector('.suggestion-item');
                if (firstOption) {
                    firstOption.click();
                } else {
                    // Fallback to searching the query directly
                    searchCityWeatherDirectly(query);
                }
            }
        }
    });

    // Close suggestions box when clicking outside
    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
            suggestionsBox.style.display = 'none';
        }
    });
}

// Show/Hide Loading Overlay
function showLoading(show) {
    if (show) {
        loadingOverlay.style.opacity = '1';
        loadingOverlay.style.visibility = 'visible';
    } else {
        loadingOverlay.style.opacity = '0';
        loadingOverlay.style.visibility = 'hidden';
    }
}

// Show/Hide Error Panel
function showError(message) {
    if (message) {
        errorText.textContent = message;
        errorMessage.style.display = 'flex';
        // Auto scroll to error if mobile
        errorMessage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
        errorMessage.style.display = 'none';
    }
}

// Geolocation based loading
function loadUserLocationWeather(explicitRequest = false) {
    showLoading(true);
    showError(null);

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                // Fetch reverse geocoded city name, then weather
                reverseGeocode(lat, lon);
            },
            (error) => {
                console.warn('Geolocation error:', error);
                showLoading(false);
                if (explicitRequest) {
                    showError('현재 위치를 가져올 수 없습니다. 브라우저 위치 권한을 확인해주세요.');
                }
                // Fallback to Seoul
                loadDefaultCity();
            },
            { timeout: 8000 }
        );
    } else {
        showLoading(false);
        if (explicitRequest) {
            showError('이 브라우저는 위치 정보 조회를 지원하지 않습니다.');
        }
        loadDefaultCity();
    }
}

// Load default city (Seoul)
function loadDefaultCity() {
    currentCityName = '서울, 대한민국';
    fetchWeatherData(37.566, 126.9784, currentCityName);
}

// Reverse Geocoding using free Nominatim OpenStreetMap API
// Since Open-Meteo doesn't have reverse geocoding, OpenStreetMap Nominatim is perfect, fast and free.
async function reverseGeocode(lat, lon) {
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=ko`);
        if (!response.ok) throw new Error('Reverse geocoding failed');
        const data = await response.json();
        
        // Extract city/county and country
        const address = data.address;
        const city = address.city || address.town || address.village || address.borough || address.county || '알 수 없는 지역';
        const country = address.country || '대한민국';
        
        currentCityName = `${city}, ${country}`;
        fetchWeatherData(lat, lon, currentCityName);
    } catch (err) {
        console.error('Reverse Geocode error:', err);
        // Fallback name if reverse geocoding fails but we have lat/lon
        currentCityName = `내 위치 (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
        fetchWeatherData(lat, lon, currentCityName);
    }
}

// Fetch City Suggestions from Open-Meteo Geocoding API
async function fetchCitySuggestions(query) {
    try {
        const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=ko&format=json`);
        if (!response.ok) throw new Error('Suggestions fetch failed');
        const data = await response.json();

        if (data.results && data.results.length > 0) {
            displaySuggestions(data.results);
        } else {
            suggestionsBox.style.display = 'none';
        }
    } catch (err) {
        console.error('Fetch suggestions error:', err);
    }
}

// Display Suggestions UI
function displaySuggestions(results) {
    suggestionsBox.innerHTML = '';
    
    results.forEach((city) => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        
        const cityName = city.name;
        const country = city.country || '';
        const admin1 = city.admin1 || '';
        const subText = [admin1, country].filter(Boolean).join(', ');
        
        item.innerHTML = `
            <div>
                <strong>${cityName}</strong>
                <div class="suggestion-sub">${subText}</div>
            </div>
            <i data-lucide="map-pin" style="width: 14px; height: 14px; opacity: 0.6;"></i>
        `;
        
        item.addEventListener('click', () => {
            const formattedName = `${cityName}${subText ? ', ' + subText : ''}`;
            currentCityName = formattedName;
            searchInput.value = '';
            suggestionsBox.style.display = 'none';
            showLoading(true);
            showError(null);
            fetchWeatherData(city.latitude, city.longitude, formattedName);
        });
        
        suggestionsBox.appendChild(item);
    });
    
    lucide.createIcons();
    suggestionsBox.style.display = 'block';
}

// Handle direct search without autocomplete click
async function searchCityWeatherDirectly(query) {
    showLoading(true);
    showError(null);
    try {
        const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=ko&format=json`);
        if (!response.ok) throw new Error('Geocoding failed');
        const data = await response.json();
        
        if (data.results && data.results.length > 0) {
            const city = data.results[0];
            const country = city.country || '';
            const admin1 = city.admin1 || '';
            const subText = [admin1, country].filter(Boolean).join(', ');
            currentCityName = `${city.name}${subText ? ', ' + subText : ''}`;
            fetchWeatherData(city.latitude, city.longitude, currentCityName);
        } else {
            showLoading(false);
            showError(`'${query}'에 해당하는 도시를 찾을 수 없습니다. 영문 또는 한글 이름을 확인해주세요.`);
        }
    } catch (err) {
        console.error('Direct search error:', err);
        showLoading(false);
        showError('도시 검색 중 오류가 발생했습니다.');
    }
}

// Fetch Weather Data from Open-Meteo
async function fetchWeatherData(lat, lon, cityName) {
    try {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto`);
        if (!response.ok) throw new Error('Weather API request failed');
        const data = await response.json();
        
        currentWeatherData = data;
        updateWeatherUI(data, cityName);
    } catch (err) {
        console.error('Fetch weather error:', err);
        showError('날씨 데이터를 가져오는 도중 네트워크 에러가 발생했습니다.');
    } finally {
        showLoading(false);
    }
}

// Temperature Conversion Utility
function formatTemp(celsius) {
    if (isFahrenheit) {
        const f = (celsius * 9/5) + 32;
        return `${Math.round(f)}°F`;
    }
    return `${Math.round(celsius)}°C`;
}

// Update UI elements with data
function updateWeatherUI(data, cityName) {
    const current = data.current;
    const daily = data.daily;
    const isDay = current.is_day === 1;
    const code = current.weather_code;
    
    // Map Weather Info
    const weatherInfo = weatherCodes[code] || { desc: '알 수 없음', icon: 'cloud-question', theme: 'cloudy' };
    
    // 1. Dynamic Theme Application (Sunny, Cloudy, Rainy, Snowy, Night)
    document.body.className = '';
    if (!isDay) {
        document.body.classList.add('theme-night');
    } else {
        document.body.classList.add(`theme-${weatherInfo.theme}`);
    }

    // 2. Set Header Information
    cityNameEl.textContent = cityName;
    
    // Dynamic Icon (Replace sun with moon at night if sky is clear)
    let iconName = weatherInfo.icon;
    if (!isDay) {
        if (iconName === 'sun') iconName = 'moon';
        else if (iconName === 'cloud-sun') iconName = 'cloud-moon';
    }
    
    weatherIconContainer.innerHTML = `<i data-lucide="${iconName}" style="width: 100%; height: 100%;"></i>`;
    
    // 3. Set Current Weather Large Card
    // Just the numeric value for the big display
    const rawTemp = current.temperature_2m;
    tempValueEl.textContent = Math.round(isFahrenheit ? (rawTemp * 9/5) + 32 : rawTemp);
    weatherDescEl.textContent = weatherInfo.desc;
    
    // Format Date beautifully (e.g. 2026년 5월 28일 목요일)
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    dateTextEl.textContent = new Date().toLocaleDateString('ko-KR', options);

    // 4. Set Details Panel
    feelsLikeEl.textContent = formatTemp(current.apparent_temperature);
    humidityEl.textContent = `${current.relative_humidity_2m}%`;
    windEl.textContent = `${current.wind_speed_10m.toFixed(1)} m/s`;
    
    // Precipitation displays rain amount if any, otherwise precipitation
    const totalRain = current.precipitation || 0;
    rainEl.textContent = `${totalRain.toFixed(1)} mm`;

    // Sunrise & Sunset formatting
    if (daily.sunrise && daily.sunrise[0]) {
        const sunriseTime = new Date(daily.sunrise[0]).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
        sunriseEl.textContent = sunriseTime;
    }
    if (daily.sunset && daily.sunset[0]) {
        const sunsetTime = new Date(daily.sunset[0]).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
        sunsetEl.textContent = sunsetTime;
    }

    // 5. Render 5-Day Forecast
    renderForecast(daily);

    // 6. Refresh Lucide Icons in newly inserted DOM elements
    lucide.createIcons();
}

// Render 5-day Forecast list
function renderForecast(daily) {
    forecastContainer.innerHTML = '';
    
    // We get 7 days from API, let's take days 1 to 5 (day 0 is today)
    for (let i = 1; i <= 5; i++) {
        const date = new Date(daily.time[i]);
        const dayName = date.toLocaleDateString('ko-KR', { weekday: 'short' });
        const dateString = date.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
        
        const code = daily.weather_code[i];
        const forecastInfo = weatherCodes[code] || { desc: '흐림', icon: 'cloud' };
        
        const maxTemp = daily.temperature_2m_max[i];
        const minTemp = daily.temperature_2m_min[i];

        const card = document.createElement('div');
        card.className = 'forecast-day-card';
        
        card.innerHTML = `
            <div class="forecast-day-name">${dayName}</div>
            <div class="forecast-day-date">${dateString}</div>
            <div class="forecast-icon">
                <i data-lucide="${forecastInfo.icon}" style="width: 100%; height: 100%;"></i>
            </div>
            <div class="forecast-temp-range">
                <span class="forecast-temp-max">${formatTemp(maxTemp)}</span>
                <span class="forecast-temp-min">${formatTemp(minTemp)}</span>
            </div>
        `;
        
        forecastContainer.appendChild(card);
    }
}
