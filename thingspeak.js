// Fetch one field's readings. Pass { results: 100 } or { days: 7, average: 10 }.
// Averaging is done here, using only entries that actually contain a reading.
const MAX_PER_REQUEST = 8000; // ThingSpeak's limit

async function getReadings(field, { average, ...options }) {
  let feeds = await requestFeeds(field, options);

  // A full response means there may be older readings, so fetch those too.
  if (options.days) {
    const start = Date.now() - options.days * 24 * 60 * 60 * 1000;
    let page = feeds;
    for (let n = 0; n < 40 && page.length >= MAX_PER_REQUEST; n++) {
      page = await requestFeeds(field, {
        start: toThingSpeakTime(start),
        end: toThingSpeakTime(Date.parse(page[0].created_at) - 1000),
      });
      feeds = page.concat(feeds);
    }
  }

  const points = feeds
    .map(f => ({ x: Date.parse(f.created_at), y: parseFloat(f[`field${field}`]) }))
    .filter(p => Number.isFinite(p.y));

  return average ? averagePoints(points, average) : points;
}

async function requestFeeds(field, options) {
  const params = new URLSearchParams({ api_key: READ_API_KEY, ...options });
  const res = await fetch(`https://api.thingspeak.com/channels/${CHANNEL_ID}/fields/${field}.json?${params}`);
  if (!res.ok) throw new Error(`ThingSpeak returned ${res.status}`);
  const data = await res.json();
  if (!data.feeds) throw new Error("ThingSpeak refused the request");
  return data.feeds;
}

// ThingSpeak expects UTC as "YYYY-MM-DD HH:MM:SS".
const toThingSpeakTime = t => new Date(t).toISOString().slice(0, 19).replace("T", " ");

// Average the readings in each block of so many minutes.
function averagePoints(points, minutes) {
  const size = minutes * 60 * 1000;
  const blocks = new Map();
  for (const p of points) {
    const key = Math.floor(p.x / size) * size;
    const block = blocks.get(key) || { sum: 0, count: 0 };
    block.sum += p.y;
    block.count += 1;
    blocks.set(key, block);
  }
  return [...blocks].map(([x, b]) => ({ x, y: b.sum / b.count }));
}

const formatTemp = v => `${v.toFixed(1)} °C`;
const formatTime = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
