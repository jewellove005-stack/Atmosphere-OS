// ============================================
// ATMOSPHERE OS
// Main Application JavaScript
// ============================================

// Atmosphere OS
// Weather intelligence + location awareness + offline support

// ============================================================
// API CONFIGURATION
// ============================================================

const API_KEY = '1b5dc90dcc784d0ce2af480f5b4851d4';

const WEATHER_URL =
    'https://api.openweathermap.org/data/2.5/weather';

const FORECAST_URL =
    'https://api.openweathermap.org/data/2.5/forecast';

const CACHE_KEY =
    'atmosphereWeather';

// Add a Ticketmaster Discovery API key to enable nearby live events.
const EVENTS_API_KEY = '';


// ============================================================
// APP STATE
// ============================================================

let currentTimezoneOffset = 0;

let currentLocationMode = 'unknown';

let currentCoordinates = null;

let currentLocationLabel = null;

let latestForecastData = null;


// ============================================================
// DOM ELEMENTS
// ============================================================

const locationName =
    document.getElementById('location-name');

const currentTime =
    document.getElementById('current-time');

const temperature =
    document.getElementById('temperature');

const feelsLike =
    document.getElementById('feels-like');

const weatherCondition =
    document.getElementById('weather-condition');

const weatherIcon =
    document.getElementById('weather-icon');

const weatherDate =
    document.getElementById('weather-date');

const humidity =
    document.getElementById('humidity');

const windSpeed =
    document.getElementById('wind-speed');

const cloudCover =
    document.getElementById('cloud-cover');

const visibility =
    document.getElementById('visibility');

const weatherExplanation =
    document.getElementById('weather-explanation');

const dailyAdvice =
    document.getElementById('daily-advice');

const outdoorStatus =
    document.getElementById('outdoor-status');

const rainStatus =
    document.getElementById('rain-status');

const hourlyForecast =
    document.getElementById('hourly-forecast');

const sunrise =
    document.getElementById('sunrise');

const sunset =
    document.getElementById('sunset');

const nearbyWeather =
    document.getElementById('nearby-weather');

const locationStatus =
    document.getElementById('location-status');

const offlineCard =
    document.getElementById('offline-card');

const lastUpdated =
    document.getElementById('last-updated');

const cityInput =
    document.getElementById('city-input');

const searchForm =
    document.getElementById('search-form');

const locationBtn =
    document.getElementById('location-btn');

const refreshBtn =
    document.getElementById('refresh-btn');


// ============================================================
// APP START
// ============================================================

document.addEventListener('DOMContentLoaded', () => {

    console.log('Atmosphere OS starting...');

    registerServiceWorker();

    setupEventListeners();

    initializeLocation();

    updateOnlineStatus();

    startClock();

    window.addEventListener(
        'online',
        updateOnlineStatus
    );

    window.addEventListener(
        'offline',
        updateOnlineStatus
    );
});


// ============================================================
// EVENT LISTENERS
// ============================================================

function setupEventListeners() {

    // CITY SEARCH
    if (searchForm) {

        searchForm.addEventListener(
            'submit',
            async (event) => {

                event.preventDefault();

                const city =
                    cityInput.value.trim();

                if (!city) {

                    cityInput.focus();

                    return;
                }

                await getWeatherByCity(city);
            }
        );
    }


    // USE MY LOCATION
    if (locationBtn) {

        locationBtn.addEventListener(
            'click',
            () => {

                getUserLocation();
            }
        );
    }


    // REFRESH
    if (refreshBtn) {

        refreshBtn.addEventListener(
            'click',
            () => {

                refreshWeather();
            }
        );
    }
}


// ============================================================
// SERVICE WORKER
// ============================================================

async function registerServiceWorker() {

    if (!('serviceWorker' in navigator)) {

        console.warn(
            'Service workers are not supported.'
        );

        return;
    }

    try {

        const registration =
            await navigator.serviceWorker.register(
                './sw.js'
            );

        console.log(
            'Atmosphere OS service worker registered.'
        );

        console.log(
            'Service worker scope:',
            registration.scope
        );

    } catch (error) {

        console.error(
            'Atmosphere OS service worker registration failed:',
            error
        );
    }
}


// ============================================================
// ONLINE / OFFLINE STATUS
// ============================================================

function updateOnlineStatus() {

    if (!offlineCard) {
        return;
    }

    if (navigator.onLine) {

        offlineCard.hidden = true;

    } else {

        offlineCard.hidden = false;

        loadSavedWeather();
    }
}


// ============================================================
// GET WEATHER BY CITY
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


        // Clean city name.
        const cleanCity =
            city
                .replace(/[_-]+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();


        const url =
            new URL(WEATHER_URL);


        url.searchParams.set(
            'q',
            cleanCity
        );

        url.searchParams.set(
            'appid',
            API_KEY
        );

        url.searchParams.set(
            'units',
            'metric'
        );


        const response =
            await fetch(url);


        if (!response.ok) {

            if (response.status === 404) {

                throw new Error(
                    'City not found.'
                );
            }

            if (response.status === 401) {

                throw new Error(
                    'OpenWeather API key is invalid or unavailable.'
                );
            }

            throw new Error(
                'Unable to retrieve weather data.'
            );
        }


        const weatherData =
            await response.json();


        console.log(
            'CITY WEATHER:',
            weatherData
        );


        // Get forecast using exact coordinates.
        const forecastData =
            await getForecastByCoordinates(
                weatherData.coord.lat,
                weatherData.coord.lon
            );


        // City-search mode.
        currentLocationMode =
            'city';


        currentCoordinates = {

            latitude:
                weatherData.coord.lat,

            longitude:
                weatherData.coord.lon
        };


        currentLocationLabel = [

            weatherData.name,

            weatherData.sys?.country

        ]
            .filter(Boolean)
            .join(', ');


        displayWeather(
            weatherData,
            currentLocationLabel
        );


        displayForecast(
            forecastData
        );


        saveWeatherData(
            weatherData,
            forecastData
        );


        if (cityInput) {

            cityInput.value = '';
        }


    } catch (error) {

        console.error(
            'City weather error:',
            error
        );


        alert(
            error.message ||
            'Unable to load weather.'
        );
    }
}


// ============================================================
// GET FORECAST BY COORDINATES
// ============================================================

async function getForecastByCoordinates(
    latitude,
    longitude
) {

    const url =
        new URL(FORECAST_URL);


    url.searchParams.set(
        'lat',
        latitude
    );

    url.searchParams.set(
        'lon',
        longitude
    );

    url.searchParams.set(
        'appid',
        API_KEY
    );

    url.searchParams.set(
        'units',
        'metric'
    );


    const response =
        await fetch(url);


    if (!response.ok) {

        if (response.status === 401) {

            throw new Error(
                'OpenWeather API key is invalid or unavailable.'
            );
        }

        throw new Error(
            'Unable to retrieve forecast data.'
        );
    }


    return await response.json();
}


// ============================================================
// GET WEATHER BY GPS COORDINATES
// ============================================================

async function getWeatherByCoordinates(
    latitude,
    longitude
) {

    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
    ) {

        throw new Error(
            'Invalid location coordinates.'
        );
    }


    try {

        // GPS mode.
        currentLocationMode =
            'coordinates';


        currentCoordinates = {

            latitude,
            longitude
        };


        // IMPORTANT:
        // Clear old city label before reverse geocoding.
        currentLocationLabel =
            null;


        console.log(
            'GPS LATITUDE:',
            latitude
        );

        console.log(
            'GPS LONGITUDE:',
            longitude
        );


        setLoadingState();


        // ====================================================
        // CURRENT WEATHER
        // ====================================================

        const weatherUrl =
            new URL(WEATHER_URL);


        weatherUrl.searchParams.set(
            'lat',
            latitude
        );

        weatherUrl.searchParams.set(
            'lon',
            longitude
        );

        weatherUrl.searchParams.set(
            'appid',
            API_KEY
        );

        weatherUrl.searchParams.set(
            'units',
            'metric'
        );


        const weatherResponse =
            await fetch(weatherUrl);


        if (!weatherResponse.ok) {

            if (weatherResponse.status === 401) {

                throw new Error(
                    'OpenWeather API key is invalid or unavailable.'
                );
            }

            throw new Error(
                'Unable to retrieve weather for your location.'
            );
        }


        const weatherData =
            await weatherResponse.json();


        console.log(
            'OPENWEATHER LOCATION:',
            weatherData.name
        );

        console.log(
            'OPENWEATHER COUNTRY:',
            weatherData.sys?.country
        );

        console.log(
            'OPENWEATHER COORDINATES:',
            weatherData.coord
        );


        // ====================================================
        // FORECAST
        // ====================================================

        const forecastData =
            await getForecastByCoordinates(
                latitude,
                longitude
            );


        // ====================================================
        // REVERSE GEOCODE
        // ====================================================

        const readableLocation =
            await getReadableLocation(
                latitude,
                longitude,
                weatherData
            );


        console.log(
            'REVERSE GEOCODE LOCATION:',
            readableLocation
        );


        currentLocationLabel =
            readableLocation;


        loadNearbyEvents(
            latitude,
            longitude
        );


        // ====================================================
        // DISPLAY
        // ====================================================

        displayWeather(
            weatherData,
            readableLocation
        );


        displayForecast(
            forecastData
        );


        // ====================================================
        // SAVE
        // ====================================================

        saveWeatherData(
            weatherData,
            forecastData
        );


    } catch (error) {

        console.error(
            'Coordinate weather error:',
            error
        );

        throw error;
    }
}


// ============================================================
// REVERSE GEOCODING
// ============================================================

async function getReadableLocation(
    latitude,
    longitude,
    weatherData = null
) {

    // Fallback if reverse geocoding fails.
    const fallback =
        weatherData
            ? [
                weatherData.name,
                weatherData.sys?.country
            ]
                .filter(Boolean)
                .join(', ')
            : 'Location unavailable';


    try {

        const reverseUrl =
            new URL(
                'https://api.openweathermap.org/geo/1.0/reverse'
            );


        reverseUrl.searchParams.set(
            'lat',
            latitude
        );

        reverseUrl.searchParams.set(
            'lon',
            longitude
        );

        reverseUrl.searchParams.set(
            'limit',
            '1'
        );

        reverseUrl.searchParams.set(
            'appid',
            API_KEY
        );


        const response =
            await fetch(
                reverseUrl.toString()
            );


        if (!response.ok) {

            throw new Error(
                'Reverse geocoding request failed.'
            );
        }


        const places =
            await response.json();


        if (
            !Array.isArray(places) ||
            !places[0]
        ) {

            return fallback;
        }


        const place =
            places[0];


        console.log(
            'REVERSE GEOCODING RESULT:',
            place
        );


        const name =
            place.name || '';


        const state =
            place.state || '';


        const country =
            place.country || '';


        const parts = [

            name,
            state,
            country

        ].filter(Boolean);


        const uniqueParts =
            [...new Set(parts)];


        return uniqueParts.length
            ? uniqueParts.join(', ')
            : fallback;


    } catch (error) {

        console.warn(
            'Reverse geocoding unavailable:',
            error
        );


        return fallback;
    }
}


// ============================================================
// DISPLAY WEATHER
// ============================================================

function displayWeather(
    data,
    locationLabel = null
) {

    if (!data) {
        return;
    }


    console.log(
        'Displaying weather:',
        data
    );


    // ========================================================
    // LOCATION TIMEZONE
    // ========================================================

    setCityTimezone(
        data.timezone
    );


    // ========================================================
    // LOCATION NAME
    // ========================================================

    const displayLocation =

        locationLabel ||

        currentLocationLabel ||

        [
            data.name,
            data.sys?.country
        ]
            .filter(Boolean)
            .join(', ') ||

        'Location unavailable';


    if (locationName) {

        locationName.textContent =
            displayLocation;
    }


    // ========================================================
    // TEMPERATURE
    // ========================================================

    if (temperature) {

        temperature.textContent =
            Math.round(
                data.main?.temp ?? 0
            );
    }


    // ========================================================
    // FEELS LIKE
    // ========================================================

    if (feelsLike) {

        feelsLike.textContent =
            Math.round(
                data.main?.feels_like ?? 0
            );
    }


    // ========================================================
    // CONDITION
    // ========================================================

    if (weatherCondition) {

        weatherCondition.textContent =
            capitalize(
                data.weather?.[0]?.description ||
                'Unknown'
            );
    }


    // ========================================================
    // WEATHER ICON
    // ========================================================

    if (weatherIcon) {

        weatherIcon.textContent =
            getWeatherEmoji(
                data.weather?.[0]?.id,
                data.weather?.[0]?.main
            );
    }


    // ========================================================
    // HUMIDITY
    // ========================================================

    if (humidity) {

        humidity.textContent =
            `${Math.round(
                data.main?.humidity ?? 0
            )}%`;
    }


    // ========================================================
    // WIND
    // ========================================================

    if (windSpeed) {

        const windKmh =
            (data.wind?.speed || 0) * 3.6;


        windSpeed.textContent =
            `${Math.round(windKmh)} km/h`;
    }


    // ========================================================
    // CLOUD COVER
    // ========================================================

    if (cloudCover) {

        cloudCover.textContent =
            `${Math.round(
                data.clouds?.all ?? 0
            )}%`;
    }


    // ========================================================
    // VISIBILITY
    // ========================================================

    if (visibility) {

        const visibilityKm =
            (data.visibility || 0) / 1000;


        visibility.textContent =
            `${visibilityKm.toFixed(1)} km`;
    }


    // ========================================================
    // DATE
    // ========================================================

    if (weatherDate) {

        weatherDate.textContent =
            formatDateForTimezone(
                Date.now(),
                currentTimezoneOffset
            );
    }


    // ========================================================
    // SUNRISE
    // ========================================================

    if (sunrise) {

        sunrise.textContent =
            formatTime(
                data.sys?.sunrise,
                currentTimezoneOffset
            );
    }


    // ========================================================
    // SUNSET
    // ========================================================

    if (sunset) {

        sunset.textContent =
            formatTime(
                data.sys?.sunset,
                currentTimezoneOffset
            );
    }


    // ========================================================
    // INTELLIGENCE
    // ========================================================

    updateWeatherExplanation(
        data
    );


    updateDailyAdvice(
        data
    );


    updateNearbyWeather(
        data
    );


    // ========================================================
    // LAST UPDATED
    // ========================================================

    if (lastUpdated) {

        lastUpdated.textContent =
            `Last updated: ${formatTime(
                Math.floor(Date.now() / 1000),
                currentTimezoneOffset
            )}`;
    }
}


// ============================================================
// SET CITY TIMEZONE
// ============================================================

function setCityTimezone(
    offsetSeconds
) {

    // OpenWeather returns the UTC offset in seconds. Normalize it once and
    // always replace the previous value, so a new location cannot inherit
    // the timezone of the previous one.
    const normalizedOffset =
        Number(offsetSeconds);

    if (Number.isFinite(normalizedOffset)) {

        currentTimezoneOffset =
            normalizedOffset;


        console.log(
            'CITY UTC OFFSET:',
            currentTimezoneOffset,
            'seconds'
        );

        console.log(
            'CITY UTC OFFSET HOURS:',
            currentTimezoneOffset / 3600
        );

    } else {

        currentTimezoneOffset =
            0;
    }
}


// ============================================================
// LIVE CLOCK
// ============================================================

function startClock() {

    updateClock();


    setInterval(
        updateClock,
        1000
    );
}


function updateClock() {

    if (!currentTime) {
        return;
    }


    /*
     * IMPORTANT:
     *
     * Date.now() is already an absolute UTC timestamp.
     *
     * We add ONLY OpenWeather's timezone offset.
     *
     * We DO NOT add the browser's timezone offset.
     *
     * This prevents the +1 hour / +2 hour bug.
     */

    const utcMilliseconds =
        Date.now();


    const cityMilliseconds =
        utcMilliseconds +
        currentTimezoneOffset * 1000;


    const cityDate =
        new Date(cityMilliseconds);


    const hours =
        cityDate.getUTCHours();


    const minutes =
        cityDate.getUTCMinutes();


    const seconds =
        cityDate.getUTCSeconds();


    const displayHours =
        hours % 12 || 12;


    const ampm =
        hours >= 12
            ? 'PM'
            : 'AM';


    currentTime.textContent =
        `${displayHours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} ${ampm}`;
}


// ============================================================
// FORMAT DATE FOR WEATHER LOCATION
// ============================================================

function formatDateForTimezone(
    timestamp,
    timezoneOffset
) {

    /*
     * Timestamp is absolute UTC time.
     * Add only the location's offset.
     */

    const safeOffset =
        Number.isFinite(Number(timezoneOffset))
            ? Number(timezoneOffset)
            : 0;


    const shiftedDate =
        new Date(
            timestamp +
            safeOffset * 1000
        );


    const weekday =
        shiftedDate.toLocaleDateString(
            'en-US',
            {
                weekday: 'long',
                timeZone: 'UTC'
            }
        );


    const day =
        shiftedDate.getUTCDate();


    const month =
        shiftedDate.toLocaleDateString(
            'en-US',
            {
                month: 'long',
                timeZone: 'UTC'
            }
        );


    const year =
        shiftedDate.getUTCFullYear();


    return `${weekday}, ${day} ${month} ${year}`;
}


// ============================================================
// FORMAT TIME
// ============================================================

function formatTime(
    unixSeconds,
    timezoneOffset = 0
) {

    if (!unixSeconds) {

        return '--:--';
    }


    /*
     * OpenWeather timestamps are Unix UTC timestamps.
     *
     * Add ONLY the city's UTC offset.
     */

    const safeOffset =
        Number.isFinite(Number(timezoneOffset))
            ? Number(timezoneOffset)
            : 0;


    const shiftedDate =
        new Date(
            unixSeconds * 1000 +
            safeOffset * 1000
        );


    const hours =
        shiftedDate.getUTCHours();


    const minutes =
        shiftedDate.getUTCMinutes();


    const displayHours =
        hours % 12 || 12;


    const ampm =
        hours >= 12
            ? 'PM'
            : 'AM';


    return `${displayHours}:${String(minutes).padStart(2, '0')} ${ampm}`;
}


// ============================================================
// WEATHER EMOJI
// ============================================================

function getWeatherEmoji(
    weatherId,
    weatherMain
) {

    if (
        weatherId >= 200 &&
        weatherId < 300
    ) {

        return '⛈️';
    }


    if (
        weatherId >= 300 &&
        weatherId < 400
    ) {

        return '🌦️';
    }


    if (
        weatherId >= 500 &&
        weatherId < 600
    ) {

        return '🌧️';
    }


    if (
        weatherId >= 600 &&
        weatherId < 700
    ) {

        return '❄️';
    }


    if (
        weatherId >= 700 &&
        weatherId < 800
    ) {

        return '🌫️';
    }


    if (weatherId === 800) {

        return '☀️';
    }


    if (weatherId > 800) {

        return '☁️';
    }


    const fallback =
        String(
            weatherMain || ''
        ).toLowerCase();


    if (
        fallback.includes('rain')
    ) {

        return '🌧️';
    }


    if (
        fallback.includes('cloud')
    ) {

        return '☁️';
    }


    if (
        fallback.includes('clear')
    ) {

        return '☀️';
    }


    if (
        fallback.includes('storm')
    ) {

        return '⛈️';
    }


    return '🌤️';
}


// ============================================================
// WEATHER EXPLANATION
// ============================================================

// ============================================================
// WEATHER EXPLANATION
// ============================================================

function updateWeatherExplanation(data) {

    if (!weatherExplanation) {
        return;
    }

    const condition =
        String(
            data.weather?.[0]?.main || ''
        ).toLowerCase();

    const description =
        String(
            data.weather?.[0]?.description || ''
        ).toLowerCase();

    const clouds =
        data.clouds?.all ?? 0;

    const humidityValue =
        data.main?.humidity ?? 0;

    const temperatureValue =
        data.main?.temp ?? 0;

    const rainAmount =
        data.rain?.['1h'] ||
        data.rain?.['3h'] ||
        0;

    // Check the upcoming forecast for rain probability.
    const forecastItems =
        Array.isArray(latestForecastData?.list)
            ? latestForecastData.list.slice(0, 8)
            : [];

    const rainProbabilities =
        forecastItems.map(
            item => (item.pop || 0) * 100
        );

    const highestRainChance =
        rainProbabilities.length
            ? Math.max(...rainProbabilities)
            : 0;

    const currentlyRaining =
        condition.includes('rain') ||
        rainAmount > 0;

    const storm =
        condition.includes('storm') ||
        condition.includes('thunder');

    let explanation = '';

    if (storm) {

        explanation =
            'Thunderstorm conditions are currently present or nearby. The atmosphere is unstable, so outdoor plans should be made carefully and the forecast should be monitored.';

    } else if (currentlyRaining) {

        if (highestRainChance >= 60) {

            explanation =
                `Rain is currently part of the weather pattern, and the upcoming hours also show a significant chance of more precipitation, reaching about ${Math.round(highestRainChance)}%.`;

        } else {

            explanation =
                'Rain is currently part of the weather pattern. The air is carrying enough moisture for precipitation, so outdoor plans may need some flexibility.';
        }

    } else if (clouds >= 70) {

        if (highestRainChance >= 60) {

            explanation =
                `The sky is heavily covered by clouds right now. That does not guarantee immediate rain, but the upcoming hours show a significant chance of precipitation, reaching about ${Math.round(highestRainChance)}%.`;

        } else if (highestRainChance >= 30) {

            explanation =
                `The sky is heavily covered by clouds. Rain is not necessarily falling right now, but there is a moderate chance of precipitation in the coming hours, reaching about ${Math.round(highestRainChance)}%.`;

        } else {

            explanation =
                'The sky is heavily covered by clouds right now, but the upcoming forecast shows a relatively low chance of rain. Overcast skies do not automatically mean rain.';
        }

    } else if (
        condition.includes('clear') ||
        clouds < 25
    ) {

        if (highestRainChance >= 60) {

            explanation =
                `The sky is relatively clear right now, but the upcoming forecast shows a significant chance of rain, reaching about ${Math.round(highestRainChance)}%. Conditions may change later.`;

        } else {

            explanation =
                'The sky is relatively clear right now, with only a small amount of cloud cover. Expect more direct sunlight and generally clearer outdoor conditions.';
        }

    } else {

        explanation =
            `Current conditions are ${
                description ||
                condition ||
                'mixed'
            }. Humidity is around ${
                humidityValue
            }% and the temperature is about ${
                Math.round(temperatureValue)
            }°C.`;
    }

    weatherExplanation.textContent =
        explanation;
}

// ============================================================
// DAILY ADVICE
// ============================================================

function updateDailyAdvice(
    data
) {

    if (!dailyAdvice) {
        return;
    }


    const temperatureValue =
        data.main?.temp ?? 0;


    const humidityValue =
        data.main?.humidity ?? 0;


    const clouds =
        data.clouds?.all ?? 0;


    const weatherMain =
        String(
            data.weather?.[0]?.main || ''
        ).toLowerCase();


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

    } else if (
        temperatureValue >= 32
    ) {

        advice =
            'It is quite warm today. Stay hydrated, take breaks from direct heat, and plan outdoor activities around the cooler parts of the day.';

    } else if (
        temperatureValue <= 18
    ) {

        advice =
            'It is relatively cool today. A light extra layer may make outdoor activities more comfortable.';

    } else if (
        clouds >= 70 &&
        humidityValue >= 70
    ) {

        advice =
            'The atmosphere is cloudy and humid. It may feel warmer than the temperature suggests, so breathable clothing and water can help.';

    } else {

        advice =
            'Conditions are generally suitable for normal outdoor activities. Keep checking Atmosphere OS if the weather changes.';
    }


    dailyAdvice.textContent =
        advice;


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
// HOURLY FORECAST
// ============================================================

function displayForecast(
    forecastData
) {

    if (!hourlyForecast) {
        return;
    }

    latestForecastData = forecastData;

    if (
        !forecastData ||
        !Array.isArray(
            forecastData.list
        )
    ) {

        hourlyForecast.innerHTML =
            '<div class="forecast-placeholder">Forecast unavailable.</div>';

        return;
    }


    const items =
        forecastData.list.slice(
            0,
            8
        );


    hourlyForecast.innerHTML =
        items
            .map(item => {

                const timeText =
                    formatTime(
                        item.dt,
                        currentTimezoneOffset
                    );


                const temp =
                    Math.round(
                        item.main?.temp ?? 0
                    );


                const rainChance =
                    Math.round(
                        (item.pop || 0) * 100
                    );


                const icon =
                    getWeatherEmoji(
                        item.weather?.[0]?.id,
                        item.weather?.[0]?.main
                    );


                return `
                    <div class="forecast-item">
                        <span class="forecast-time">
                            ${timeText}
                        </span>

                        <span class="forecast-icon">
                            ${icon}
                        </span>

                        <strong>
                            ${temp}°
                        </strong>

                        <span class="forecast-rain">
                            💧 ${rainChance}%
                        </span>
                    </div>
                `;

            })
            .join('');
}


// ============================================================
// AROUND YOU
// ============================================================

function updateNearbyWeather(
    data
) {

    if (!nearbyWeather) {
        return;
    }


    const description =
        data.weather?.[0]?.description ||
        'current conditions';


    const city =
        currentLocationLabel ||
        data.name ||
        'your area';


    nearbyWeather.textContent =
        `${capitalize(
            description
        )} around ${city}.`;
}


// ============================================================
// GET USER LOCATION
// ============================================================

function getUserLocation() {

    if (!navigator.geolocation) {

        alert(
            'Your browser does not support location services.'
        );

        return;
    }


    if (!navigator.onLine) {

        alert(
            'You are offline. Location weather needs an internet connection.'
        );

        return;
    }


    if (locationStatus) {

        locationStatus.textContent =
            'Requesting your live location...';
    }


    if (locationBtn) {

        locationBtn.disabled =
            true;

        locationBtn.textContent =
            'Locating...';
    }


    navigator.geolocation.getCurrentPosition(

        async position => {

            const latitude =
                position.coords.latitude;


            const longitude =
                position.coords.longitude;


            const accuracy =
                position.coords.accuracy;


            console.log(
                'GPS LATITUDE:',
                latitude
            );


            console.log(
                'GPS LONGITUDE:',
                longitude
            );


            console.log(
                'GPS ACCURACY:',
                `${Math.round(accuracy)} meters`
            );


            try {

                await getWeatherByCoordinates(
                    latitude,
                    longitude
                );


                if (locationStatus) {

                    locationStatus.textContent =
                        `Live location active • GPS accuracy ±${Math.round(
                            accuracy
                        )}m`;
                }


            } catch (error) {

                console.error(
                    error
                );


                if (locationStatus) {

                    locationStatus.textContent =
                        'Unable to load weather for your location.';
                }


                alert(
                    error.message ||
                    'Unable to load your location.'
                );


            } finally {

                if (locationBtn) {

                    locationBtn.disabled =
                        false;

                    locationBtn.textContent =
                        'Use my location';
                }
            }
        },


        error => {

            console.error(
                'Geolocation error:',
                error
            );


            if (locationStatus) {

                if (error.code === 1) {

                    locationStatus.textContent =
                        'Location permission was denied.';

                } else if (error.code === 2) {

                    locationStatus.textContent =
                        'Your location could not be determined.';

                } else if (error.code === 3) {

                    locationStatus.textContent =
                        'Location request timed out.';

                } else {

                    locationStatus.textContent =
                        'Unable to access your location.';
                }
            }


            if (locationBtn) {

                locationBtn.disabled =
                    false;

                locationBtn.textContent =
                    'Use my location';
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
// INITIALIZE LOCATION
// ============================================================

async function initializeLocation() {

    if (!navigator.permissions) {

        getUserLocation();

        return;
    }


    try {

        const permission =
            await navigator.permissions.query({
                name: 'geolocation'
            });


        console.log(
            'Location permission:',
            permission.state
        );


        if (
            permission.state === 'granted'
        ) {

            console.log(
                'Location permission already granted.'
            );


            getUserLocation();


        } else if (
            permission.state === 'prompt'
        ) {

            if (locationStatus) {

                locationStatus.textContent =
                    'Location permission is available.';
            }


        } else {

            if (locationStatus) {

                locationStatus.textContent =
                    'Location permission is blocked.';
            }
        }


        permission.onchange = () => {

            if (
                permission.state === 'granted'
            ) {

                getUserLocation();
            }
        };


    } catch (error) {

        console.warn(
            'Permission check failed:',
            error
        );


        getUserLocation();
    }
}


// ============================================================
// SAVE WEATHER DATA
// ============================================================

function saveWeatherData(
    weather,
    forecast
) {

    try {

        const savedData = {

            weather,

            forecast,

            savedAt:
                Date.now(),

            locationLabel:
                currentLocationLabel,

            locationMode:
                currentLocationMode,

            coordinates:
                currentCoordinates
        };


        localStorage.setItem(
            CACHE_KEY,
            JSON.stringify(savedData)
        );


        console.log(
            'Weather data saved for offline use.'
        );


    } catch (error) {

        console.warn(
            'Unable to save weather data:',
            error
        );
    }
}


// ============================================================
// LOAD SAVED WEATHER
// ============================================================

function loadSavedWeather() {

    try {

        const saved =
            localStorage.getItem(
                CACHE_KEY
            );


        if (!saved) {

            console.log(
                'No saved weather data found.'
            );

            return;
        }


        const savedData =
            JSON.parse(saved);


        if (!savedData.weather) {

            return;
        }


        currentLocationLabel =
            savedData.locationLabel ||
            null;


        currentLocationMode =
            savedData.locationMode ||
            'unknown';


        currentCoordinates =
            savedData.coordinates ||
            null;


        displayWeather(
            savedData.weather,
            currentLocationLabel
        );


        if (savedData.forecast) {

            displayForecast(
                savedData.forecast
            );
        }


        if (lastUpdated) {

            lastUpdated.textContent =
                `Saved weather: ${new Date(
                    savedData.savedAt
                ).toLocaleString()}`;
        }


    } catch (error) {

        console.warn(
            'Unable to load saved weather:',
            error
        );
    }
}


// ============================================================
// REFRESH WEATHER
// ============================================================

async function refreshWeather() {

    if (!navigator.onLine) {

        loadSavedWeather();

        return;
    }


    try {

        // ====================================================
        // GPS MODE
        // ====================================================

        if (
            currentLocationMode ===
                'coordinates' &&

            currentCoordinates
        ) {

            await getWeatherByCoordinates(

                currentCoordinates.latitude,

                currentCoordinates.longitude
            );

            return;
        }


        // ====================================================
        // CITY MODE
        // ====================================================

        if (
            currentLocationMode === 'city' &&
            currentLocationLabel
        ) {

            const city =
                currentLocationLabel
                    .split(',')[0]
                    .trim();


            await getWeatherByCity(
                city
            );


            return;
        }


        // ====================================================
        // NO LOCATION YET
        // ====================================================

        getUserLocation();


    } catch (error) {

        console.error(
            'Refresh error:',
            error
        );
    }
}


// ============================================================
// LOADING STATE
// ============================================================

function setLoadingState() {

    if (weatherCondition) {

        weatherCondition.textContent =
            'Loading weather...';
    }


    if (temperature) {

        temperature.textContent =
            '--';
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
// TEXT HELPER
// ============================================================

function capitalize(
    text
) {

    if (!text) {
        return '';
    }


    return (
        text.charAt(0).toUpperCase() +
        text.slice(1)
    );
}


// ============================================================
// NEARBY LIVE EVENTS
// ============================================================

async function loadNearbyEvents(latitude, longitude) {

    let eventsCard = document.getElementById('nearby-events');

    if (!eventsCard) {
        eventsCard = document.createElement('section');
        eventsCard.id = 'nearby-events';
        eventsCard.className = 'nearby-events';
        eventsCard.setAttribute('aria-live', 'polite');
        eventsCard.innerHTML = '<h2>Live events nearby</h2><p></p><ul></ul>';

        const anchor = nearbyWeather?.parentElement || document.body;
        anchor.appendChild(eventsCard);
    }

    const message = eventsCard.querySelector('p');
    const list = eventsCard.querySelector('ul');
    list.replaceChildren();

    if (!EVENTS_API_KEY) {
        message.textContent = 'Add a Ticketmaster Discovery API key to show upcoming events near your location.';
        return;
    }

    message.textContent = 'Finding upcoming events near you...';

    try {
        const url = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
        url.searchParams.set('apikey', EVENTS_API_KEY);
        url.searchParams.set('latlong', `${latitude},${longitude}`);
        url.searchParams.set('radius', '25');
        url.searchParams.set('unit', 'km');
        url.searchParams.set('sort', 'date,asc');
        url.searchParams.set('size', '8');
        url.searchParams.set('startDateTime', new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'));

        const response = await fetch(url);
        if (!response.ok) throw new Error('Events are temporarily unavailable.');

        const data = await response.json();
        const events = data._embedded?.events || [];

        if (!events.length) {
            message.textContent = 'No upcoming events found within 25 km.';
            return;
        }

        message.textContent = `Upcoming events within 25 km of ${currentLocationLabel || 'your location'}:`;
        events.forEach(event => {
            const item = document.createElement('li');
            const link = document.createElement('a');
            link.href = event.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = event.name || 'Event details';
            item.appendChild(link);

            const venue = event._embedded?.venues?.[0]?.name;
            const date = event.dates?.start?.localDate;
            if (venue || date) {
                item.append(` — ${[date, venue].filter(Boolean).join(' · ')}`);
            }
            list.appendChild(item);
        });
    } catch (error) {
        console.warn('Nearby events unavailable:', error);
        message.textContent = error.message || 'Unable to load nearby events.';
    }
}