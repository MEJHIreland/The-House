const id = new URLSearchParams(location.search).get("room");
const showAll = id === "all";
const room = showAll ? { name: "All rooms" } : ROOMS.find(r => r.id === id) || ROOMS[0];
const shown = showAll ? ROOMS : [room]; // one line per room on the graph
const $ = i => document.getElementById(i);
const DAY = 24 * 60 * 60 * 1000;
// Longer views use averages (in minutes) to stay under ThingSpeak's 8,000-reading limit.
const AVERAGE = { 7: 10, 14: 10, 28: 30 };
let days = 7, chart;

document.title = `${room.name} · Home sensors`;
$("name").textContent = room.name;
if (showAll) $("stats").hidden = true;

async function load() {
  const wanted = days;
  $("status").textContent = "Loading temperature data...";
  try {
    const options = { days: wanted };
    if (AVERAGE[wanted]) options.average = AVERAGE[wanted];
    const [series, recent] = await Promise.all([
      Promise.all(shown.map(r => getReadings(r.field, options))),
      Promise.all(shown.map(r => getReadings(r.field, { results: 100 }))),
    ]);
    if (wanted !== days) return; // another button was pressed while loading
    render(series);
    const last = recent.map(r => r.at(-1)).filter(Boolean).sort((a, b) => a.x - b.x).at(-1);
    $("latest").textContent = last ? formatTemp(last.y) : "–";
    $("status").textContent = last ? `Last data received: ${formatTime(last.x)}` : "No temperature data available.";
  } catch (err) {
    $("status").textContent = "Unable to load temperature data.";
    console.error(err);
  }
}

// Straight line of best fit (least squares), returned as its two end points.
function trendline(points) {
  if (points.length < 2) return [];
  const mean = key => points.reduce((sum, p) => sum + p[key], 0) / points.length;
  const mx = mean("x"), my = mean("y");
  let top = 0, bottom = 0;
  for (const p of points) {
    top += (p.x - mx) * (p.y - my);
    bottom += (p.x - mx) ** 2;
  }
  if (!bottom) return [];
  return [points[0], points.at(-1)].map(p => ({ x: p.x, y: my + (top / bottom) * (p.x - mx) }));
}

// Trend datasets sit after the temperature datasets, in the same order.
function updateTrends() {
  shown.forEach((r, i) => {
    const trend = chart.data.datasets[shown.length + i];
    trend.data = trendline(chart.data.datasets[i].data);
    trend.hidden = !$("trend").checked;
  });
}

function render(series) {
  const now = Date.now();
  const temps = series.flat().map(p => p.y);
  $("low").textContent = temps.length ? formatTemp(Math.min(...temps)) : "–";
  $("high").textContent = temps.length ? formatTemp(Math.max(...temps)) : "–";

  if (!chart) chart = createChart();
  series.forEach((points, i) => { chart.data.datasets[i].data = points; });
  const x = chart.options.scales.x;
  x.min = now - days * DAY;
  x.max = now;
  x.time.unit = days === 1 ? "hour" : "day";
  updateTrends();
  chart.update("none");
}

function createChart() {
  return new Chart($("chart"), {
    type: "line",
    data: {
      datasets: [
        ...shown.map(r => ({ label: `${r.name} Temperature`, data: [], borderColor: r.colour, backgroundColor: "transparent", borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0.15 })),
        ...shown.map(r => ({ label: `${r.name} trend`, data: [], hidden: true, borderColor: r.colour, backgroundColor: "transparent", borderWidth: 1.5, borderDash: [6, 4], pointRadius: 0 })),
      ],
    },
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
      plugins: { legend: { labels: { filter: item => $("trend").checked || item.datasetIndex < shown.length } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y.toFixed(1)} °C` } } },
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

$("trend").addEventListener("change", () => {
  if (!chart) return;
  updateTrends();
  chart.update("none");
});

load();
setInterval(load, 5 * 60 * 1000);
