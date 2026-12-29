const labels = require('./weatherLabels.json');
async function load(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('weather unavailable');
  return response.json();
}

function conditions(code) {
  if (code === 0) return 'clear';
  if ([1, 2].includes(code)) return 'cloud';
  if (code === 3) return 'overcast';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 99].includes(code)) return 'storm';
}

function createWeather(request = load, now = Date.now) {
  const cache = new Map();
  let budget = 0,
    windowStart = 0;
  return async function weather(grid, search, signal) {
    let url;
    if (search !== undefined) {
      const name = search;
      if (typeof name !== 'string' || !/^[\u4e00-\u9fffa-zA-Z ·-]{2,24}$/u.test(name)) return;
      url =
        'https://geocoding-api.open-meteo.com/v1/search?language=zh&count=5&name=' +
        encodeURIComponent(name);
    } else {
      if (typeof grid !== 'string' || !/^-?\d{1,2}\.\d,-?\d{1,3}\.\d$/.test(grid)) return;
      const [lat, lon] = grid.split(',').map(Number);
      if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
      url =
        'https://api.open-meteo.com/v1/forecast?latitude=' +
        lat +
        '&longitude=' +
        lon +
        '&current=temperature_2m,weather_code,is_day&daily=sunrise,sunset&forecast_days=1&timezone=auto&timeformat=unixtime';
    }
    const time = now();
    const saved = cache.get(url);
    if (saved && time < saved.expires) return saved.data;
    if (time - windowStart >= 60000) {
      budget = 0;
      windowStart = time;
    }
    if (++budget > 6) return;
    const result = await request(url, signal);
    if (signal?.aborted) return;
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    if (search !== undefined) {
      const data = (result.results ?? [])
        .filter(
          (place) =>
            Number.isFinite(place.latitude) && Number.isFinite(place.longitude) && place.name,
        )
        .map((place) => ({
          id: place.id,
          name: place.name,
          region: [place.admin1, place.country].filter(Boolean).join(' · '),
          grid: place.latitude.toFixed(1) + ',' + place.longitude.toFixed(1),
        }));
      cache.set(url, { data, expires: time + 86400000 });
      return data;
    }
    const current = result.current;
    const kind = conditions(current?.weather_code);
    const at = current?.time * 1000;
    if (
      !kind ||
      !Number.isFinite(current.temperature_2m) ||
      !Number.isFinite(at) ||
      at > time + 60000 ||
      time - at >= 1800000
    )
      return;
    const data = { kind, label: labels[kind], temperature: Math.round(current.temperature_2m), at };
    const sunrise = result.daily?.sunrise?.[0];
    const sunset = result.daily?.sunset?.[0];
    if (Number.isFinite(sunrise) && Number.isFinite(sunset) && sunrise < sunset) {
      data.sunrise = sunrise * 1000;
      data.sunset = sunset * 1000;
    }
    if (current.is_day === 0 || current.is_day === 1) data.isDay = current.is_day === 1;
    const expires = Math.min(time + 600000, at + 1800000);
    cache.set(url, { data, expires });
    return data;
  };
}

const weather = createWeather();
module.exports = { createWeather, weather };
