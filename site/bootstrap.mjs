import {acceptSnapshot, decodeSnapshot} from "./snapshot.mjs";

const url = new URL("./snapshot.json", import.meta.url);
const cacheName = "km-pwa-verified-snapshots";
const status = document.getElementById("load-status");
const kind = document.documentElement.dataset.snapshotKind;

async function update() {
  let cache;
  let previous;
  try {
    cache = await caches.open(cacheName);
    const saved = await cache.match(url);
    if (saved) previous = await decodeSnapshot(await saved.text());
    if (previous?.data.kind !== kind) previous = undefined;
  } catch {
    // The preview also runs when the browser denies persistent storage.
  }
  try {
    const response = await fetch(url, {cache:"no-store", redirect:"error"});
    if (!response.ok) throw new Error("Снимок недоступен");
    const raw = await response.text();
    const incoming = await decodeSnapshot(raw);
    if (incoming.data.kind !== kind) throw new Error("Неверный тип снимка для этого сайта");
    const selected = acceptSnapshot(previous, incoming);
    if (selected !== previous && cache) {
      try { await cache.put(url, new Response(raw)); } catch {}
    }
    return {selected, fallback:false};
  } catch (error) {
    if (!previous) throw error;
    return {selected:previous, fallback:true};
  }
}

try {
  const {selected, fallback} = navigator.locks
    ? await navigator.locks.request("km-pwa-snapshot:" + url.href, update)
    : await update();
  document.getElementById("snapshot").textContent = JSON.stringify(selected.data);
  const stamp = new Intl.DateTimeFormat("ru-RU", {
    dateStyle:"short", timeStyle:"medium", timeZone:"Europe/Moscow"
  }).format(selected.time);
  status.textContent = (fallback ? "Последний проверенный снимок · " : "Обновлено · ") + stamp + " МСК";
  await import("./portal.js");
} catch (error) {
  status.textContent = "Не удалось открыть проверенный снимок. " + error.message;
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then(registration=>{
    registration.addEventListener("updatefound", ()=>{
      const worker = registration.installing;
      worker?.addEventListener("statechange", ()=>{
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          status.append(" · Новая версия приложения будет доступна после закрытия открытых вкладок.");
        }
      });
    });
  }).catch(console.warn);
}
