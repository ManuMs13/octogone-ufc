/* Alarmes de l'appareil, notifications du site et calendrier */
import { memo, QUAND, moment } from "./pronos.js";
let minuteurs = [];
export const alarmes = () => memo.get("alarms", []).filter((a) => a && a.t > Date.now());
export function basculer(G, q) { const L = alarmes(), i = L.findIndex((a) => a.ev === G.id && a.when === q); i >= 0 ? L.splice(i, 1) : L.push({ ev: G.id, when: q, t: moment(G, q) }); memo.set("alarms", L); return i < 0; }
export function armer(GS, dire) { minuteurs.forEach(clearTimeout); minuteurs = alarmes().filter((a) => a.t - Date.now() < 2147e6).map((a) => setTimeout(() => { const G = GS.find((g) => g.id === a.ev), m = (G ? G.n : "Gala") + " : " + ((QUAND.find((x) => x[0] === a.when) || ["", "rappel"])[1]).toLowerCase(); dire(m, 9000); sonner(); if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => r.showNotification("OCTOGONE", { body: m, icon: "/icon-192.png", data: { url: "/#galas/" + a.ev } })).catch(() => 0); }, a.t - Date.now())); }
function sonner() { try { const x = new AudioContext(); for (let i = 0; i < 4; i++) { const o = x.createOscillator(), g = x.createGain(), d = x.currentTime + i * .35; o.connect(g); g.connect(x.destination); o.frequency.value = i % 2 ? 880 : 660; g.gain.setValueAtTime(.16, d); g.gain.exponentialRampToValueAtTime(.001, d + .3); o.start(d); o.stop(d + .3); } } catch { /* son refusé par le navigateur */ } }
/* Fichier calendrier : servi par /api/ics dans l'appli iPhone, téléchargé ailleurs */
export function calendrier(G, natif) {
  const d = new Date(G.u).getTime(), nom = G.n + (G.m[0] ? " : " + G.m[0][0] + " contre " + G.m[0][1] : ""), lieu = G.s + ", " + G.l, a = document.createElement("a");
  if (natif) { a.href = location.origin + "/api/ics?" + new URLSearchParams({ id: G.id, name: nom, start: d, loc: lieu, label: "Carte principale" }); a.target = "_blank"; a.rel = "noopener"; }
  else { const f = (x) => new Date(x).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""), e = (s) => s.replace(/([,;\\])/g, "\\$1"); a.href = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Octogone//FR", "BEGIN:VEVENT", "UID:" + G.id + "-" + d + "@octogone", "DTSTAMP:" + f(Date.now()), "DTSTART:" + f(d), "DTEND:" + f(d + 108e5), "SUMMARY:" + e(nom), "LOCATION:" + e(lieu), "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:" + e(G.n) + " dans 30 minutes", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" })); a.download = "octogone-" + G.id + ".ics"; }
  document.body.append(a); a.click(); a.remove(); setTimeout(() => a.href.startsWith("blob:") && URL.revokeObjectURL(a.href), 5000);
}
/* Notifications : seulement si le serveur a ses clés et si l'appareil sait les recevoir */
let cleServeur; const sait = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export async function etatNotif(natif) { if (natif || !sait()) return "non"; if (cleServeur === undefined) try { const r = await fetch("/api/push-config"); cleServeur = r.ok ? (await r.json()).cle || null : null; } catch { return "non"; } return !cleServeur ? "non" : Notification.permission === "denied" ? "refus" : localStorage.octogone_push_enabled === "1" ? "oui" : "pret"; }
export async function notifier() {
  const json = (o) => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }), reg = await navigator.serviceWorker.ready;
  if (localStorage.octogone_push_enabled === "1") { const s = await reg.pushManager.getSubscription(); if (s) { await fetch("/api/unsubscribe", json({ endpoint: s.endpoint })).catch(() => 0); await s.unsubscribe(); } localStorage.octogone_push_enabled = "0"; return "Notifications coupées."; }
  if (await Notification.requestPermission() !== "granted") return "Autorisation refusée. Tu peux la changer dans les réglages du navigateur.";
  const b = atob((cleServeur + "=".repeat((4 - cleServeur.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(b, (c) => c.charCodeAt(0)) }), r = await fetch("/api/subscribe", json(s));
  if (!r.ok) { await s.unsubscribe(); throw new Error("refus"); } localStorage.octogone_push_enabled = "1"; return "Notifications activées.";
}
