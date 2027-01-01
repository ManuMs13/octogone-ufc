import { abonnementValide, chiffrer, enteteVapid, json, lireJson, pret } from "../_lib/webpush.js";

/* Cloudflare gratuit limite chaque appel (50 requêtes, 10 ms de calcul) : on envoie par
   lots, et l'appelant rappelle avec "suite" tant qu'il en reste. */
const LOT = 8;

async function memeSecret(a, b) {
  const h = async (t) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  const [x, y] = [await h(a), await h(b)];
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function onRequestPost({ request, env }) {
  const secret = request.headers.get("x-notify-secret") || "";
  if (!env.NOTIFY_SECRET || !(await memeSecret(secret, env.NOTIFY_SECRET))) return json({ erreur: "non autorisé" }, 401);
  if (!pret(env)) return json({ erreur: "notifications non configurées" }, 503);

  const corps = await lireJson(request);
  const titre = String(corps?.title || "").trim().slice(0, 80);
  const message = String(corps?.body || "").trim().slice(0, 240);
  if (!titre || !message) return json({ erreur: "titre et message obligatoires" }, 400);
  /* Lien interne seulement : une notification ne doit jamais mener hors de l'app. */
  const url = /^\/(?!\/)/.test(corps.url || "") ? String(corps.url).slice(0, 200) : "/";
  const texte = JSON.stringify({ title: titre, body: message, url });

  const page = await env.ABONNEMENTS.list({ prefix: "abo:", limit: LOT, cursor: corps.suite || undefined });
  const signatures = new Map();
  const bilan = { envoyees: 0, echecs: 0, retirees: 0 };

  await Promise.all(page.keys.map(async ({ name }) => {
    try {
      const sub = await env.ABONNEMENTS.get(name, "json");
      if (!sub || !abonnementValide(sub)) return;
      const origine = new URL(sub.endpoint).origin;
      if (!signatures.has(origine)) signatures.set(origine, enteteVapid(origine, env));
      const r = await fetch(sub.endpoint, {
        method: "POST",
        redirect: "manual",
        headers: {
          authorization: await signatures.get(origine),
          "content-encoding": "aes128gcm",
          "content-type": "application/octet-stream",
          ttl: "43200",
          urgency: "normal",
        },
        body: await chiffrer(sub, texte),
      });
      if (r.ok) bilan.envoyees++;
      else {
        bilan.echecs++;
        if (r.status === 404 || r.status === 410) { await env.ABONNEMENTS.delete(name); bilan.retirees++; }
      }
    } catch { bilan.echecs++; }
  }));

  return json({ ...bilan, suite: page.list_complete ? null : page.cursor });
}
