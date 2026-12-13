"use strict";

{
  const byId = id => document.getElementById(id);
  const map = window.__apartment;
  const pinLayer = byId("monster-pins");
  const stage = byId("stage");
  const list = byId("home-list");
  const profile = byId("monster-home");
  const roomFilter = byId("home-room-filter");
  const rooms = DATA.rooms;
  const entries = GALLERY.monsters
    .filter(monster => MONSTER_HOMES[monster.id])
    .map(monster => {
      const [room, position, place] = MONSTER_HOMES[monster.id];
      return { monster, room, position, place };
    });

  function showHome(entry) {
    const { monster, room, position, place } = entry;
    if (list.open) list.close();
    if (map && map.selected !== room) map.choose(room);
    map?.focusPosition(position);
    const thumb = byId("monster-home-thumb");
    thumb.src = monster.thumb;
    thumb.alt = monster.name;
    byId("monster-home-name").textContent = monster.name;
    byId("monster-home-place").textContent = place;
    byId("monster-home-profile").href = `collection.html#monster-${String(monster.id).padStart(2, "0")}`;
    if (!profile.open) profile.showModal();
  }

  function makeButton(entry, isPin) {
    const button = document.createElement("button");
    button.type = "button";
    if (isPin) {
      button.className = "monster-pin";
      button.setAttribute("aria-label", `הבית של ${entry.monster.name}`);
      button.title = entry.monster.name;
    } else {
      button.textContent = entry.monster.name;
    }
    button.addEventListener("click", () => showHome(entry));
    return button;
  }

  function renderList() {
    const matching = entries.filter(entry => roomFilter.value === "all" || entry.room === roomFilter.value);
    byId("home-list-items").replaceChildren(...matching.map(entry => {
      const li = document.createElement("li");
      li.append(makeButton(entry, false));
      return li;
    }));
  }

  rooms.forEach(room => roomFilter.add(new Option(room.name, room.key)));
  roomFilter.addEventListener("change", renderList);
  byId("home-list-open").addEventListener("click", () => {
    roomFilter.value = map?.selected || "all";
    renderList();
    list.showModal();
  });

  if (map) {
    const pins = entries.map(entry => {
      const el = makeButton(entry, true);
      pinLayer.append(el);
      return { el, room: entry.room, position: new THREE.Vector3(...entry.position) };
    });
    const projected = new THREE.Vector3();

    function updatePins() {
      const selected = map.selected;
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      for (const pin of pins) {
        projected.copy(pin.position).project(map.camera);
        const inRoom = selected === "all" || selected === pin.room;
        const visible = inRoom && Math.abs(projected.x) < 0.96 &&
          Math.abs(projected.y) < 0.93 && Math.abs(projected.z) < 1;
        pin.el.hidden = !visible;
        if (visible) {
          pin.el.style.left = `${(projected.x / 2 + 0.5) * width}px`;
          pin.el.style.top = `${(0.5 - projected.y / 2) * height}px`;
        }
      }
      requestAnimationFrame(updatePins);
    }
    requestAnimationFrame(updatePins);
  }

  const id = /^#monster-(\d+)$/.exec(location.hash)?.[1];
  const entry = entries.find(item => item.monster.id === Number(id));
  if (entry) showHome(entry);
}
