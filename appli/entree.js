/* Page d'arrivée : une image 3D, un appui, et la porte s'ouvre sur l'appli.
   Une fois par jour, jamais quand on arrive par un lien précis (gala, combattant, notification). */
import { son } from "/appli/sons.js";
const H = document.documentElement, calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
export function entree(scene, base = "/appli/m/entree_") {
  const f = innerWidth > innerHeight ? "l" : "p", E = document.createElement("div"); E.id = "en"; E.className = scene;
  E.innerHTML = `<div class="sc3"><img src="${base}${scene}_${f}.webp" alt="" fetchpriority="high"><video muted playsinline preload="auto"></video><i class="lu"></i></div><div class="tx"><h1>L'octogone est à toi.</h1><button class="bt">Entrer</button></div>`;
  document.body.append(E); const S = E.querySelector(".sc3"), V = E.querySelector("video"), B = E.querySelector("button"); let parti = false;
  /* Chargée en entier puis lue depuis la mémoire : aucun à-coup, et l'iPhone la lit même si le serveur refuse les lectures partielles */
  const prete = calme ? null : fetch(`${base}${scene}_${f}.mp4`).then((r) => { if (!r.ok) throw Error(r.status); return r.blob(); }).then((b) => { V.src = URL.createObjectURL(b); return 1; }).catch(() => 0); B.focus({ preventScroll: true });
  const fini = () => { if (E.classList.contains("fin")) return; E.classList.add("fin"); H.classList.add("arrive"); H.classList.remove("en"); setTimeout(() => { E.remove(); V.src && URL.revokeObjectURL(V.src); H.classList.remove("arrive"); }, 750); };
  const suit = (e) => { if (!parti && e.pointerType === "mouse") S.style.transform = `scale(1.045) translate(${(.5 - e.clientX / innerWidth) * 1.9}%,${(.5 - e.clientY / innerHeight) * 1.9}%)`; }; if (!calme) addEventListener("pointermove", suit, { passive: true });
  const part = async () => {
    if (parti) return; parti = true; removeEventListener("pointermove", suit); E.classList.add("va"); S.style.transform = ""; try { localStorage.octogone_entree = new Date().toDateString(); } catch { /* stockage refusé */ } try { son.cloche(); } catch { /* sans son */ }
    if (calme) return fini(); const secours = setTimeout(fini, 4200);
    try { V.onplaying = () => E.classList.add("joue"); V.ontimeupdate = () => { if (V.duration && V.currentTime > V.duration - .5) fini(); }; V.onended = fini; if (!await Promise.race([prete, new Promise((r) => setTimeout(r, 1500))])) throw 0; await V.play(); } catch { clearTimeout(secours); fini(); }
  };
  E.addEventListener("click", part); E.addEventListener("keydown", (e) => { if (e.key === "Escape") { parti = true; fini(); } });
}
