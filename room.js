const id = new URLSearchParams(location.search).get("room");
const room = ROOMS.find(r => r.id === id) || ROOMS[0];
const $ = i => document.getElementById(i);
let days = 1, chart;

document.title = `${room.name} · Home sensors`;
$("name").textContent = room.name;

async function refresh() {
  const wanted = days;
  try {
    const points = await getReadings(room.field, { days: wanted });
    if (wanted !== days) return; // the range changed while loading
    const temps = points.map(p => p.y);
    const last = points.at(-1);
    $("latest").textContent = last ? formatTemp(last.y) : "–";
    $("low").textContent = last ? formatTemp(Math.min(...temps)) : "–";
    $("high").textContent = last ? formatTemp(Math.max(...temps)) : "–";
    $("status").textContent = last ? `Last reading ${formatTime(last.x)}` : "No readings in this period";
    draw(points);
  } catch (err) {
    $("status").textContent = "Could not load data. Check the channel ID and Read key.";
    console.error(err);
  }
}

function draw(points) {
  if (chart) {
    chart.data.datasets[0].data = points;
    chart.update();
    return;
  }
  chart = new Chart($("chart"), {
    type: "line",
    data: { datasets: [{ label: "Temperature (°C)", data: points, borderColor: room.colour, borderWidth: 2, pointRadius: points.length > 100 ? 0 : 3, tension: 0.2 }] },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      scales: { x: { type: "linear", ticks: { maxTicksLimit: 6, callback: v => formatTime(v) } } },
      plugins: { tooltip: { callbacks: { title: items => formatTime(items[0].parsed.x), label: item => formatTemp(item.parsed.y) } } },
    },
  });
}

document.querySelectorAll(".ranges button").forEach(button => {
  button.addEventListener("click", () => {
    days = Number(button.dataset.days);
    document.querySelectorAll(".ranges button").forEach(b => b.classList.toggle("active", b === button));
    refresh();
  });
});

refresh();
setInterval(refresh, 60000);
