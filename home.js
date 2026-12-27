const cards = ROOMS.map(room => {
  const card = document.createElement("a");
  card.className = "card";
  card.href = `room.html?room=${room.id}`;
  card.style.borderTopColor = room.colour;
  card.innerHTML = `<h2>${room.name}</h2><p class="value">…</p><p class="muted">Loading</p>`;
  document.getElementById("rooms").append(card);
  return { room, value: card.querySelector(".value"), note: card.querySelector(".muted") };
});

async function refresh() {
  for (const { room, value, note } of cards) {
    try {
      // Look back a few entries, since each entry may hold only one field.
      const last = (await getReadings(room.field, { results: 100 })).at(-1);
      value.textContent = last ? formatTemp(last.y) : "–";
      note.textContent = last ? `Updated ${formatTime(last.x)}` : "No readings yet";
    } catch (err) {
      note.textContent = "Could not load data";
      console.error(err);
    }
  }
}

refresh();
setInterval(refresh, 60000);
