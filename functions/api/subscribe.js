import { abonnementValide, cleAbonnement, json, lireJson, pret } from "../_lib/webpush.js";

export async function onRequestPost({ request, env }) {
  if (!pret(env)) return json({ ok: false }, 503);
  const sub = await lireJson(request);
  if (!sub || !abonnementValide(sub)) return json({ ok: false }, 400);
  /* On ne garde que le nécessaire à l'envoi. */
  const utile = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
  await env.ABONNEMENTS.put(await cleAbonnement(sub.endpoint), JSON.stringify(utile));
  return json({ ok: true });
}
