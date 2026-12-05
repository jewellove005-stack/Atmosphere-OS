
// ============================================================
// ATMOSPHERE OS
// COMPLETE MAIN APPLICATION JAVASCRIPT
// Weather Intelligence • Location Awareness • Offline Support
// ============================================================


// ============================================================
// 1. API CONFIGURATION
// ============================================================

// IMPORTANT: Replace this with your NEW OpenWeather API key.
const API_KEY = '1b5dc90dcc784d0ce2af480f5b4851d4';

const WEATHER_URL =
    'https://api.openweathermap.org/data/2.5/weather';

const FORECAST_URL =
    'https://api.openweathermap.org/data/2.5/forecast';

const CACHE_KEY = 'atmosphereWeather';

// Optional: Ticketmaster Discovery API key.
const EVENTS_API_KEY = '';


// ============================================================
// 2. APP STATE
// ============================================================

let currentTimezoneOffset = 0;
let currentLocationMode = 'unknown';
let currentCoordinates = null;
let currentLocationLabel = null;
let latestForecastData = null;


// ============================================================
// 3. DOM ELEMENTS
// ============================================================

const locationName = document.getElementById('location-name');
const currentTime = document.getElementById('current-time');
const temperature = document.getElementById('temperature');
const feelsLike = document.getElementById('feels-like');
const weatherCondition = document.getElementById('weather-condition');
const weatherIcon = document.getElementById('weather-icon');
const weatherDate = document.getElementById('weather-date');
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('wind-speed');
const cloudCover = document.getElementById('cloud-cover');
const visibility = document.getElementById('visibility');
const weatherExplanation = document.getElementById('weather-explanation');
const dailyAdvice = document.getElementById('daily-advice');
const outdoorStatus = document.getElementById('outdoor-status');
const rainStatus = document.getElementById('rain-status');
const hourlyForecast = document.getElementById('hourly-forecast');
const sunrise = document.getElementById('sunrise');
const sunset = document.getElementById('sunset');
const nearbyWeather = document.getElementById('nearby-weather');
const locationStatus = document.getElementById('location-status');
const offlineCard = document.getElementById('offline-card');
const lastUpdated = document.getElementById('last-updated');
const cityInput = document.getElementById('city-input');
const searchForm = document.getElementById('search-form');
const locationBtn = document.getElementById('location-btn');
const refreshBtn = document.getElementById('refresh-btn');


// ============================================================
// 4. APP START
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

    console.log('Atmosphere OS starting...');

    registerServiceWorker();
    setupEventListeners();
    updateOnlineStatus();
    startClock();

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', updateOnlineStatus);

    // Automatically detect the visitor's location.
    initializeLocation();

});


// ============================================================
// 5. EVENT LISTENERS
// ============================================================

function setupEventListeners() {

    // CITY SEARCH
    if (searchForm) {

        searchForm.addEventListener('submit', async (event) => {

            event.preventDefault();

            const city = cityInput?.value.trim();

            if (!city) {
                cityInput?.focus();
                return;
            }

            await getWeatherByCity(city);

        });
    }


    // USE MY LOCATION
    if (locationBtn) {

        locationBtn.addEventListener('click', () => {
            getUserLocation();
        });

    }


    // REFRESH WEATHER
    if (refreshBtn) {

        refreshBtn.addEventListener('click', () => {
            refreshWeather();
        });

    }

}


// ============================================================
// 6. SERVICE WORKER
// ============================================================

async function registerServiceWorker() {

    if (!('serviceWorker' in navigator)) {
        console.warn('Service workers are not supported.');
        return;
    }

    try {

        const registration =
            await navigator.serviceWorker.register('./sw.js');

        console.log('Atmosphere OS service worker registered.');
        console.log('Service worker scope:', registration.scope);

    } catch (error) {

        console.error('Service worker registration failed:', error);

    }

}


// ============================================================
// 7. ONLINE / OFFLINE STATUS
// ============================================================

function updateOnlineStatus() {

    if (!offlineCard) return;

    if (navigator.onLine) {

        offlineCard.hidden = true;

    } else {

        offlineCard.hidden = false;
        loadSavedWeather();

        if (locationStatus) {
            locationStatus.textContent =
                'You are offline. Showing saved weather.';
        }

    }

}


function handleOnline() {

    updateOnlineStatus();

    // Re-check location when the visitor reconnects.
    if (currentLocationMode === 'unknown') {
        initializeLocation();
    }

}


// ============================================================
// 8. API HELPER
// ============================================================

async function fetchJSON(url) {

    const response = await fetch(url);

    if (!response.ok) {

        if (response.status === 401) {
            throw new Error(
                'OpenWeather API key is invalid or unavailable.'
            );
        }

        if (response.status === 404) {
            throw new Error('Requested location was not found.');
        }

        throw new Error(
            `Request failed with status ${response.status}.`
        );

    }

    return await response.json();

}


// ============================================================
// 9. GET WEATHER BY CITY
// ============================================================

async function getWeatherByCity(city) {

    if (!navigator.onLine) {

        alert(
            'You are offline. Connect to the internet to search for a new city.'
        );

        return;
    }

    try {

        setLoadingState();

        const cleanCity = city
            .replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        const url = new URL(WEATHER_URL);

        url.searchParams.set('q', cleanCity);
        url.searchParams.set('appid', API_KEY);
        url.searchParams.set('units', 'metric');

        const weatherData = await fetchJSON(url);

        const forecastData =
            await getForecastByCoordinates(
                weatherData.coord.lat,
                weatherData.coord.lon
            );

        currentLocationMode = 'city';

        currentCoordinates = {
            latitude: weatherData.coord.lat,
            longitude: weatherData.coord.lon
        };

        currentLocationLabel = [
            weatherData.name,
            weatherData.sys?.country
        ].filter(Boolean).join(', ');

        displayWeather(weatherData, currentLocationLabel);
        displayForecast(forecastData);

        saveWeatherData(weatherData, forecastData);

        loadNearbyEvents(
            weatherData.coord.lat,
            weatherData.coord.lon
        );

        if (cityInput) {
            cityInput.value = '';
        }

        if (locationStatus) {
            locationStatus.textContent =
                `Showing searched location • ${currentLocationLabel}`;
        }

    } catch (error) {

        console.error('City weather error:', error);

        alert(error.message || 'Unable to load weather.');

    }

}


// ============================================================
// 10. GET FORECAST BY COORDINATES
// ============================================================

async function getForecastByCoordinates(latitude, longitude) {

    const url = new URL(FORECAST_URL);

    url.searchParams.set('lat', latitude);
    url.searchParams.set('lon', longitude);
    url.searchParams.set('appid', API_KEY);
    url.searchParams.set('units', 'metric');

    return await fetchJSON(url);

}


// ============================================================
// 11. GET WEATHER BY COORDINATES
// ============================================================

async function getWeatherByCoordinates(
    latitude,
    longitude,
    locationMode = 'coordinates'
) {

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        throw new Error('Invalid location coordinates.');
    }

    try {

        currentLocationMode = locationMode;

        currentCoordinates = {
            latitude,
            longitude
        };

        currentLocationLabel = null;

        console.log('LOCATION MODE:', locationMode);
        console.log('LATITUDE:', latitude);
        console.log('LONGITUDE:', longitude);

        setLoadingState();

        const weatherUrl = new URL(WEATHER_URL);

        weatherUrl.searchParams.set('lat', latitude);
        weatherUrl.searchParams.set('lon', longitude);
        weatherUrl.searchParams.set('appid', API_KEY);
        weatherUrl.searchParams.set('units', 'metric');

        const weatherData = await fetchJSON(weatherUrl);

        const forecastData =
            await getForecastByCoordinates(
                latitude,
                longitude
            );

        const readableLocation =
            await getReadableLocation(
                latitude,
                longitude,
                weatherData
            );

        currentLocationLabel = readableLocation;

        displayWeather(weatherData, readableLocation);
        displayForecast(forecastData);

        saveWeatherData(weatherData, forecastData);

        loadNearbyEvents(latitude, longitude);

    } catch (error) {

        console.error('Coordinate weather error:', error);

        throw error;

    }

}


// ============================================================
// 12. REVERSE GEOCODING
// ============================================================

async function getReadableLocation(
    latitude,
    longitude,
    weatherData = null
) {

    const fallback = weatherData
        ? [
            weatherData.name,
            weatherData.sys?.country
        ].filter(Boolean).join(', ')
        : 'Location unavailable';

    try {

        const reverseUrl = new URL(
            'https://api.openweathermap.org/geo/1.0/reverse'
        );

        reverseUrl.searchParams.set('lat', latitude);
        reverseUrl.searchParams.set('lon', longitude);
        reverseUrl.searchParams.set('limit', '1');
        reverseUrl.searchParams.set('appid', API_KEY);

        const places = await fetchJSON(reverseUrl);

        if (!Array.isArray(places) || !places[0]) {
            return fallback;
        }

        const place = places[0];

        const parts = [
            place.name,
            place.state,
            place.country
        ].filter(Boolean);

        return [...new Set(parts)].join(', ') || fallback;

    } catch (error) {

        console.warn('Reverse geocoding unavailable:', error);

        return fallback;

    }

}


// ============================================================
// 13. IP-BASED LOCATION FALLBACK
// ============================================================

async function getWeatherByIPLocation() {

    if (!navigator.onLine) {

        loadSavedWeather();

        if (locationStatus) {
            locationStatus.textContent =
                'You are offline. Showing saved weather.';
        }

        return;

    }

    if (locationStatus) {
        locationStatus.textContent =
            'GPS unavailable. Detecting approximate location...';
    }

    try {

        const response = await fetch(
            'https://ipapi.co/json/'
        );

        if (!response.ok) {
            throw new Error('IP location service unavailable.');
        }

        const location = await response.json();

        const latitude = Number(location.latitude);
        const longitude = Number(location.longitude);

        if (
            location.error ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            throw new Error(
                'Unable to determine your approximate location.'
            );
        }

        console.log('IP LOCATION:', location);

        await getWeatherByCoordinates(
            latitude,
            longitude,
            'ip'
        );

        if (locationStatus) {

            locationStatus.textContent =
                `Approximate location • ${[
                    location.city,
                    location.country_name
                ].filter(Boolean).join(', ')}`;

        }

    } catch (error) {

        console.error(
            'IP location fallback failed:',
            error
        );

        const hasSavedWeather =
            Boolean(localStorage.getItem(CACHE_KEY));

        if (hasSavedWeather) {

            loadSavedWeather();

            if (locationStatus) {
                locationStatus.textContent =
                    'Location unavailable. Showing your last saved weather.';
            }

        } else {

            if (locationStatus) {
                locationStatus.textContent =
                    'Location unavailable. Search for your city to continue.';
            }

            if (temperature) {
                temperature.textContent = '—';
            }

            if (weatherCondition) {
                weatherCondition.textContent =
                    'Weather unavailable';
            }

            if (weatherExplanation) {
                weatherExplanation.textContent =
                    'We could not determine your location. Please search for your city.';
            }

        }

    }

}


// ============================================================
// 14. GET USER LOCATION
// ============================================================

function getUserLocation() {

    if (!navigator.onLine) {

        loadSavedWeather();

        if (locationStatus) {
            locationStatus.textContent =
                'You are offline. Showing saved weather.';
        }

        return;

    }

    if (locationBtn) {
        locationBtn.disabled = true;
        locationBtn.textContent = 'Locating...';
    }

    // If browser GPS is unavailable, use IP fallback.
    if (!navigator.geolocation) {

        getWeatherByIPLocation().finally(() => {

            if (locationBtn) {
                locationBtn.disabled = false;
                locationBtn.textContent = 'Use my location';
            }

        });

        return;

    }

    if (locationStatus) {
        locationStatus.textContent =
            'Requesting your location...';
    }

    navigator.geolocation.getCurrentPosition(

        async position => {

            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;
            const accuracy = position.coords.accuracy;

            try {

                await getWeatherByCoordinates(
                    latitude,
                    longitude,
                    'coordinates'
                );

                if (locationStatus) {
                    locationStatus.textContent =
                        `Live GPS location • Accuracy ±${Math.round(accuracy)}m`;
                }

            } catch (error) {

                console.error('GPS weather failed:', error);

                await getWeatherByIPLocation();

            } finally {

                if (locationBtn) {
                    locationBtn.disabled = false;
                    locationBtn.textContent = 'Use my location';
                }

            }

        },

        async error => {

            console.warn('GPS location unavailable:', error);

            if (locationStatus) {

                locationStatus.textContent =
                    error.code === 1
                        ? 'Permission denied. Trying approximate location...'
                        : error.code === 2
                            ? 'GPS unavailable. Trying approximate location...'
                            : 'Location timed out. Trying approximate location...';

            }

            try {

                await getWeatherByIPLocation();

            } finally {

                if (locationBtn) {
                    locationBtn.disabled = false;
                    locationBtn.textContent = 'Use my location';
                }

            }

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 300000
        }

    );

}


// ============================================================
// 15. INITIALIZE LOCATION
// ============================================================

function initializeLocation() {

    console.log(
        'Atmosphere OS: Starting automatic location detection.'
    );

    getUserLocation();

}


// ============================================================
// 16. DISPLAY WEATHER
// ============================================================

function displayWeather(data, locationLabel = null) {

    if (!data) return;

    setCityTimezone(data.timezone);

    const displayLocation =
        locationLabel ||
        currentLocationLabel ||
        [
            data.name,
            data.sys?.country
        ].filter(Boolean).join(', ') ||
        'Location unavailable';

    if (locationName) {
        locationName.textContent = displayLocation;
    }

    if (temperature) {
        temperature.textContent =
            Math.round(data.main?.temp ?? 0);
    }

    if (feelsLike) {
        feelsLike.textContent =
            Math.round(data.main?.feels_like ?? 0);
    }

    if (weatherCondition) {
        weatherCondition.textContent =
            capitalize(
                data.weather?.[0]?.description || 'Unknown'
            );
    }

    if (weatherIcon) {
        weatherIcon.textContent =
            getWeatherEmoji(
                data.weather?.[0]?.id,
                data.weather?.[0]?.main
            );
    }

    if (humidity) {
        humidity.textContent =
            `${Math.round(data.main?.humidity ?? 0)}%`;
    }

    if (windSpeed) {

        const windKmh =
            (data.wind?.speed || 0) * 3.6;

        windSpeed.textContent =
            `${Math.round(windKmh)} km/h`;

    }

    if (cloudCover) {
        cloudCover.textContent =
            `${Math.round(data.clouds?.all ?? 0)}%`;
    }

    if (visibility) {

        const visibilityKm =
            (data.visibility || 0) / 1000;

        visibility.textContent =
            `${visibilityKm.toFixed(1)} km`;

    }

    if (weatherDate) {
        weatherDate.textContent =
            formatDateForTimezone(
                Date.now(),
                currentTimezoneOffset
            );
    }

    if (sunrise) {
        sunrise.textContent =
            formatTime(
                data.sys?.sunrise,
                currentTimezoneOffset
            );
    }

    if (sunset) {
        sunset.textContent =
            formatTime(
                data.sys?.sunset,
                currentTimezoneOffset
            );
    }

    updateWeatherExplanation(data);
    updateDailyAdvice(data);
    updateNearbyWeather(data);

    if (lastUpdated) {
        lastUpdated.textContent =
            `Last updated: ${formatTime(
                Math.floor(Date.now() / 1000),
                currentTimezoneOffset
            )}`;
    }

}


// ============================================================
// 17. TIMEZONE
// ============================================================

function setCityTimezone(offsetSeconds) {

    const normalizedOffset = Number(offsetSeconds);

    currentTimezoneOffset =
        Number.isFinite(normalizedOffset)
            ? normalizedOffset
            : 0;

    console.log(
        'CITY UTC OFFSET:',
        currentTimezoneOffset
    );

}


// ============================================================
// 18. LIVE CLOCK
// ============================================================

function startClock() {

    updateClock();

    setInterval(updateClock, 1000);

}


function updateClock() {

    if (!currentTime) return;

    const cityMilliseconds =
        Date.now() + currentTimezoneOffset * 1000;

    const cityDate = new Date(cityMilliseconds);

    const hours = cityDate.getUTCHours();
    const minutes = cityDate.getUTCMinutes();
    const seconds = cityDate.getUTCSeconds();

    const displayHours = hours % 12 || 12;

    const ampm = hours >= 12 ? 'PM' : 'AM';

    currentTime.textContent =
        `${displayHours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} ${ampm}`;

}


// ============================================================
// 19. FORMAT DATE
// ============================================================

function formatDateForTimezone(timestamp, timezoneOffset) {

    const safeOffset =
        Number.isFinite(Number(timezoneOffset))
            ? Number(timezoneOffset)
            : 0;

    const shiftedDate = new Date(
        timestamp + safeOffset * 1000
    );

    const weekday = shiftedDate.toLocaleDateString(
        'en-US',
        {
            weekday: 'long',
            timeZone: 'UTC'
        }
    );

    const day = shiftedDate.getUTCDate();

    const month = shiftedDate.toLocaleDateString(
        'en-US',
        {
            month: 'long',
            timeZone: 'UTC'
        }
    );

    const year = shiftedDate.getUTCFullYear();

    return `${weekday}, ${day} ${month} ${year}`;

}


// ============================================================
// 20. FORMAT TIME
// ============================================================

function formatTime(unixSeconds, timezoneOffset = 0) {

    if (!unixSeconds) return '--:--';

    const safeOffset =
        Number.isFinite(Number(timezoneOffset))
            ? Number(timezoneOffset)
            : 0;

    const shiftedDate = new Date(
        unixSeconds * 1000 + safeOffset * 1000
    );

    const hours = shiftedDate.getUTCHours();
    const minutes = shiftedDate.getUTCMinutes();

    const displayHours = hours % 12 || 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';

    return `${displayHours}:${String(minutes).padStart(2, '0')} ${ampm}`;

}


// ============================================================
// 21. WEATHER EMOJI
// ============================================================

function getWeatherEmoji(weatherId, weatherMain) {

    if (weatherId >= 200 && weatherId < 300) return '⛈️';
    if (weatherId >= 300 && weatherId < 400) return '🌦️';
    if (weatherId >= 500 && weatherId < 600) return '🌧️';
    if (weatherId >= 600 && weatherId < 700) return '❄️';
    if (weatherId >= 700 && weatherId < 800) return '🌫️';
    if (weatherId === 800) return '☀️';
    if (weatherId > 800) return '☁️';

    const fallback =
        String(weatherMain || '').toLowerCase();

    if (fallback.includes('rain')) return '🌧️';
    if (fallback.includes('cloud')) return '☁️';
    if (fallback.includes('clear')) return '☀️';
    if (fallback.includes('storm')) return '⛈️';

    return '🌤️';

}


// ============================================================
// 22. WEATHER EXPLANATION
// ============================================================

function updateWeatherExplanation(data) {

    if (!weatherExplanation) return;

    const condition =
        String(data.weather?.[0]?.main || '').toLowerCase();

    const description =
        String(data.weather?.[0]?.description || '').toLowerCase();

    const clouds = data.clouds?.all ?? 0;
    const humidityValue = data.main?.humidity ?? 0;
    const temperatureValue = data.main?.temp ?? 0;

    const rainAmount =
        data.rain?.['1h'] ||
        data.rain?.['3h'] ||
        0;

    const forecastItems =
        Array.isArray(latestForecastData?.list)
            ? latestForecastData.list.slice(0, 8)
            : [];

    const rainProbabilities = forecastItems.map(
        item => (item.pop || 0) * 100
    );

    const highestRainChance =
        rainProbabilities.length
            ? Math.max(...rainProbabilities)
            : 0;

    const currentlyRaining =
        condition.includes('rain') || rainAmount > 0;

    const storm =
        condition.includes('storm') ||
        condition.includes('thunder');

    let explanation = '';

    if (storm) {

        explanation =
            'Thunderstorm conditions are currently present or nearby. The atmosphere is unstable, so outdoor plans should be made carefully and the forecast should be monitored.';

    } else if (currentlyRaining) {

        explanation =
            highestRainChance >= 60
                ? `Rain is currently part of the weather pattern, and the upcoming hours also show a significant chance of more precipitation, reaching about ${Math.round(highestRainChance)}%.`
                : 'Rain is currently part of the weather pattern. The air is carrying enough moisture for precipitation, so outdoor plans may need some flexibility.';

    } else if (clouds >= 70) {

        if (highestRainChance >= 60) {

            explanation =
                `The sky is heavily covered by clouds. The upcoming hours show a significant chance of precipitation, reaching about ${Math.round(highestRainChance)}%.`;

        } else if (highestRainChance >= 30) {

            explanation =
                `The sky is heavily covered by clouds. There is a moderate chance of precipitation in the coming hours, reaching about ${Math.round(highestRainChance)}%.`;

        } else {

            explanation =
                'The sky is heavily covered by clouds, but the upcoming forecast shows a relatively low chance of rain. Overcast skies do not automatically mean rain.';

        }

    } else if (
        condition.includes('clear') ||
        clouds < 25
    ) {

        explanation =
            highestRainChance >= 60
                ? `The sky is relatively clear right now, but the upcoming forecast shows a significant chance of rain, reaching about ${Math.round(highestRainChance)}%.`
                : 'The sky is relatively clear right now, with only a small amount of cloud cover. Expect more direct sunlight and generally clearer outdoor conditions.';

    } else {

        explanation =
            `Current conditions are ${description || condition || 'mixed'}. Humidity is around ${humidityValue}% and the temperature is about ${Math.round(temperatureValue)}°C.`;

    }

    weatherExplanation.textContent = explanation;

}


// ============================================================
// 23. DAILY ADVICE
// ============================================================

function updateDailyAdvice(data) {

    if (!dailyAdvice) return;

    const temperatureValue = data.main?.temp ?? 0;
    const humidityValue = data.main?.humidity ?? 0;
    const clouds = data.clouds?.all ?? 0;

    const weatherMain =
        String(data.weather?.[0]?.main || '').toLowerCase();

    const rainAmount =
        data.rain?.['1h'] ||
        data.rain?.['3h'] ||
        0;

    let advice =
        'Conditions look fairly manageable today. Keep an eye on the forecast as the day changes.';

    if (
        weatherMain.includes('rain') ||
        rainAmount > 0
    ) {

        advice =
            'Rain is part of the current weather pattern. If you are heading outside, keep a rain jacket or umbrella nearby and allow extra time for your plans.';

    } else if (temperatureValue >= 32) {

        advice =
            'It is quite warm today. Stay hydrated, take breaks from direct heat, and plan outdoor activities around the cooler parts of the day.';

    } else if (temperatureValue <= 18) {

        advice =
            'It is relatively cool today. A light extra layer may make outdoor activities more comfortable.';

    } else if (clouds >= 70 && humidityValue >= 70) {

        advice =
            'The atmosphere is cloudy and humid. It may feel warmer than the temperature suggests, so breathable clothing and water can help.';

    } else {

        advice =
            'Conditions are generally suitable for normal outdoor activities. Keep checking Atmosphere OS if the weather changes.';

    }

    dailyAdvice.textContent = advice;


    // OUTDOOR STATUS
    if (outdoorStatus) {

        const difficultWeather =
            weatherMain.includes('rain') ||
            weatherMain.includes('storm');

        outdoorStatus.textContent =
            difficultWeather
                ? '🚶 Outdoor activity: Plan carefully'
                : '🚶 Outdoor activity: Generally suitable';

    }


    // RAIN STATUS
    if (rainStatus) {

        const rainy =
            weatherMain.includes('rain') ||
            weatherMain.includes('storm') ||
            rainAmount > 0;

        rainStatus.textContent =
            rainy
                ? '🌧️ Rain: Possible / active'
                : '🌧️ Rain: No current rain detected';

    }

}


// ============================================================
// 24. HOURLY FORECAST
// ============================================================

function displayForecast(forecastData) {

    if (!hourlyForecast) return;

    latestForecastData = forecastData;

    if (
        !forecastData ||
        !Array.isArray(forecastData.list)
    ) {

        hourlyForecast.innerHTML =
            '<div class="forecast-placeholder">Forecast unavailable.</div>';

        return;

    }

    const items = forecastData.list.slice(0, 8);

    hourlyForecast.innerHTML = items.map(item => {

        const timeText =
            formatTime(item.dt, currentTimezoneOffset);

        const temp =
            Math.round(item.main?.temp ?? 0);

        const rainChance =
            Math.round((item.pop || 0) * 100);

        const icon =
            getWeatherEmoji(
                item.weather?.[0]?.id,
                item.weather?.[0]?.main
            );

        return `
            <div class="forecast-item">
                <span class="forecast-time">${timeText}</span>
                <span class="forecast-icon">${icon}</span>
                <strong>${temp}°</strong>
                <span class="forecast-rain">💧 ${rainChance}%</span>
            </div>
        `;

    }).join('');

}


// ============================================================
// 25. AROUND YOU
// ============================================================

function updateNearbyWeather(data) {

    if (!nearbyWeather) return;

    const description =
        data.weather?.[0]?.description ||
        'current conditions';

    const city =
        currentLocationLabel ||
        data.name ||
        'your area';

    nearbyWeather.textContent =
        `${capitalize(description)} around ${city}.`;

}


// ============================================================
// 26. SAVE WEATHER DATA
// ============================================================

function saveWeatherData(weather, forecast) {

    try {

        const savedData = {

            weather,
            forecast,

            savedAt: Date.now(),

            locationLabel: currentLocationLabel,
            locationMode: currentLocationMode,
            coordinates: currentCoordinates

        };

        localStorage.setItem(
            CACHE_KEY,
            JSON.stringify(savedData)
        );

        console.log('Weather data saved for offline use.');

    } catch (error) {

        console.warn('Unable to save weather data:', error);

    }

}


// ============================================================
// 27. LOAD SAVED WEATHER
// ============================================================

function loadSavedWeather() {

    try {

        const saved = localStorage.getItem(CACHE_KEY);

        if (!saved) {

            console.log('No saved weather data found.');

            return false;

        }

        const savedData = JSON.parse(saved);

        if (!savedData.weather) {
            return false;
        }

        currentLocationLabel =
            savedData.locationLabel || null;

        currentLocationMode =
            savedData.locationMode || 'unknown';

        currentCoordinates =
            savedData.coordinates || null;

        displayWeather(
            savedData.weather,
            currentLocationLabel
        );

        if (savedData.forecast) {
            displayForecast(savedData.forecast);
        }

        if (lastUpdated) {

            lastUpdated.textContent =
                `Saved weather: ${new Date(
                    savedData.savedAt
                ).toLocaleString()}`;

        }

        return true;

    } catch (error) {

        console.warn('Unable to load saved weather:', error);

        return false;

    }

}


// ============================================================
// 28. REFRESH WEATHER
// ============================================================

async function refreshWeather() {

    if (!navigator.onLine) {

        loadSavedWeather();

        return;

    }

    try {

        // GPS OR IP LOCATION
        if (
            (
                currentLocationMode === 'coordinates' ||
                currentLocationMode === 'ip'
            ) &&
            currentCoordinates
        ) {

            await getWeatherByCoordinates(
                currentCoordinates.latitude,
                currentCoordinates.longitude,
                currentLocationMode
            );

            return;

        }


        // CITY SEARCH MODE
        if (
            currentLocationMode === 'city' &&
            currentLocationLabel
        ) {

            const city =
                currentLocationLabel.split(',')[0].trim();

            await getWeatherByCity(city);

            return;

        }


        // NO LOCATION AVAILABLE
        getUserLocation();

    } catch (error) {

        console.error('Refresh error:', error);

        if (locationStatus) {
            locationStatus.textContent =
                'Refresh failed. Please try again.';
        }

    }

}


// ============================================================
// 29. LOADING STATE
// ============================================================

function setLoadingState() {

    if (weatherCondition) {
        weatherCondition.textContent = 'Loading weather...';
    }

    if (temperature) {
        temperature.textContent = '--';
    }

    if (weatherExplanation) {
        weatherExplanation.textContent =
            'Atmosphere OS is collecting the latest weather information...';
    }

    if (dailyAdvice) {
        dailyAdvice.textContent =
            'Preparing your weather advice...';
    }

}


// ============================================================
// 30. TEXT HELPER
// ============================================================

function capitalize(text) {

    if (!text) return '';

    return text.charAt(0).toUpperCase() + text.slice(1);

}


// ============================================================
// 31. NEARBY LIVE EVENTS
// ============================================================

async function loadNearbyEvents(latitude, longitude) {

    let eventsCard =
        document.getElementById('nearby-events');

    if (!eventsCard) {

        eventsCard = document.createElement('section');

        eventsCard.id = 'nearby-events';
        eventsCard.className = 'nearby-events';

        eventsCard.setAttribute('aria-live', 'polite');

        eventsCard.innerHTML = `
            <h2>Live events nearby</h2>
            <p></p>
            <ul></ul>
        `;

        const anchor =
            nearbyWeather?.parentElement || document.body;

        anchor.appendChild(eventsCard);

    }

    const message = eventsCard.querySelector('p');
    const list = eventsCard.querySelector('ul');

    list.replaceChildren();

    if (!EVENTS_API_KEY) {

        message.textContent =
            'Add a Ticketmaster Discovery API key to show upcoming events near your location.';

        return;

    }

    message.textContent =
        'Finding upcoming events near you...';

    try {

        const url = new URL(
            'https://app.ticketmaster.com/discovery/v2/events.json'
        );

        url.searchParams.set('apikey', EVENTS_API_KEY);
        url.searchParams.set(
            'latlong',
            `${latitude},${longitude}`
        );

        url.searchParams.set('radius', '25');
        url.searchParams.set('unit', 'km');
        url.searchParams.set('sort', 'date,asc');
        url.searchParams.set('size', '8');

        url.searchParams.set(
            'startDateTime',
            new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
        );

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(
                'Events are temporarily unavailable.'
            );
        }

        const data = await response.json();

        const events =
            data._embedded?.events || [];

        if (!events.length) {

            message.textContent =
                'No upcoming events found within 25 km.';

            return;

        }

        message.textContent =
            `Upcoming events within 25 km of ${currentLocationLabel || 'your location'}:`;

        events.forEach(event => {

            const item = document.createElement('li');
            const link = document.createElement('a');

            link.href = event.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';

            link.textContent =
                event.name || 'Event details';

            item.appendChild(link);

            const venue =
                event._embedded?.venues?.[0]?.name;

            const date =
                event.dates?.start?.localDate;

            if (venue || date) {

                item.append(
                    ` — ${[date, venue].filter(Boolean).join(' · ')}`
                );

            }

            list.appendChild(item);

        });

    } catch (error) {

        console.warn('Nearby events unavailable:', error);

        message.textContent =
            error.message || 'Unable to load nearby events.';

    }

}


// ============================================================
// END OF ATMOSPHERE OS APPLICATION
// ============================================================
