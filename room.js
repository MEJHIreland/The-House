const id = new URLSearchParams(location.search).get("room");
const room = ROOMS.find(r => r.id === id) || ROOMS[0];
const $ = i => document.getElementById(i);
const DAY = 24 * 60 * 60 * 1000;
let readings = [], chart;

document.title = `${room.name} · Home sensors`;
$("name").textContent = room.name;

// Fetch 20 days from ThingSpeak.
async function load() {
  try {
    readings = await getReadings(room.field, { days: 20 });
    render();
    const last = readings.at(-1);
    $("status").textContent = last ? `Last data received: ${formatTime(last.x)}` : "No temperature data available.";
  } catch (err) {
    $("status").textContent = "Unable to load temperature data.";
    console.error(err);
  }
}

// Redraw for the slider's window, without fetching again.
function render() {
  const days = Number($("days").value);
  $("daysLabel").textContent = days === 1 ? "1 day" : `${days} days`;

  const now = Date.now();
  const points = readings.filter(p => p.x >= now - days * DAY);
  const temps = points.map(p => p.y);
  $("latest").textContent = points.length ? formatTemp(temps.at(-1)) : "–";
  $("low").textContent = points.length ? formatTemp(Math.min(...temps)) : "–";
  $("high").textContent = points.length ? formatTemp(Math.max(...temps)) : "–";

  if (!chart) chart = createChart();
  chart.data.datasets[0].data = points;
  const x = chart.options.scales.x;
  x.min = now - days * DAY;
  x.max = now;
  x.time.unit = days <= 2 ? "hour" : "day";
  chart.update("none");
}

function createChart() {
  return new Chart($("chart"), {
    type: "line",
    data: { datasets: [{ label: `${room.name} Temperature`, data: [], borderColor: room.colour, backgroundColor: "transparent", borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0.15 }] },
    options: {
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "nearest", intersect: false },
      scales: {
        x: {
          type: "time",
          time: { unit: "day", tooltipFormat: "dd/MM/yyyy HH:mm", displayFormats: { hour: "HH:mm", day: "dd MMM" } },
          title: { display: true, text: "Date" },
          ticks: { maxTicksLimit: 7 },
        },
        y: {
          suggestedMin: -10,
          title: { display: true, text: "Temperature (°C)" },
          ticks: { callback: v => `${v} °C` },
        },
      },
      plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y} °C` } } },
    },
  });
}

$("days").addEventListener("input", render);
load();
setInterval(load, 5 * 60 * 1000);
