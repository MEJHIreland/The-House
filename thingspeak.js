// Fetch one field's readings. Pass { results: 1 } or { days: 7 }.
async function getReadings(field, options) {
  const params = new URLSearchParams({ api_key: READ_API_KEY, ...options });
  const res = await fetch(`https://api.thingspeak.com/channels/${CHANNEL_ID}/fields/${field}.json?${params}`);
  if (!res.ok) throw new Error(`ThingSpeak returned ${res.status}`);
  const data = await res.json();
  if (!data.feeds) throw new Error("ThingSpeak refused the request");
  return data.feeds
    .map(f => ({ x: Date.parse(f.created_at), y: parseFloat(f[`field${field}`]) }))
    .filter(p => Number.isFinite(p.y));
}

const formatTemp = v => `${v.toFixed(1)} °C`;
const formatTime = t => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
