const id = new URLSearchParams(location.search).get("room");
const room = ROOMS.find(r => r.id === id) || ROOMS[0];
const $ = i => document.getElementById(i);
const DAY = 24 * 60 * 60 * 1000;
// Longer views use averages (in minutes) to stay under ThingSpeak's 8,000-reading limit.
const AVERAGE = { 7: 10, 14: 10, 28: 30 };
let days = 7, chart;

document.title = `${room.name} · Home sensors`;
$("name").textContent = room.name;

async function load() {
  const wanted = days;
  $("status").textContent = "Loading temperature data...";
  try {
    const options = { days: wanted };
    if (AVERAGE[wanted]) options.average = AVERAGE[wanted];
    const [points, recent] = await Promise.all([
      getReadings(room.field, options),
      getReadings(room.field, { results: 100 }),
    ]);
    if (wanted !== days) return; // another button was pressed while loading
    render(points);
    const last = recent.at(-1);
    $("latest").textContent = last ? formatTemp(last.y) : "–";
    $("status").textContent = last ? `Last data received: ${formatTime(last.x)}` : "No temperature data available.";
  } catch (err) {
    $("status").textContent = "Unable to load temperature data.";
    console.error(err);
  }
}

function render(points) {
  const now = Date.now();
  const temps = points.map(p => p.y);
  $("low").textContent = points.length ? formatTemp(Math.min(...temps)) : "–";
  $("high").textContent = points.length ? formatTemp(Math.max(...temps)) : "–";

  if (!chart) chart = createChart();
  chart.data.datasets[0].data = points;
  const x = chart.options.scales.x;
  x.min = now - days * DAY;
  x.max = now;
  x.time.unit = days === 1 ? "hour" : "day";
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
      plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(1)} °C` } } },
    },
  });
}

document.querySelectorAll(".ranges button").forEach(button => {
  button.addEventListener("click", () => {
    days = Number(button.dataset.days);
    document.querySelectorAll(".ranges button").forEach(b => b.classList.toggle("active", b === button));
    load();
  });
});

load();
setInterval(load, 5 * 60 * 1000);
