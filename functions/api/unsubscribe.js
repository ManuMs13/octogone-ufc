import { cleAbonnement, json, lireJson } from "../_lib/webpush.js";

export async function onRequestPost({ request, env }) {
  if (!env.ABONNEMENTS) return json({ ok: false }, 503);
  const corps = await lireJson(request);
  if (!corps || typeof corps.endpoint !== "string") return json({ ok: false }, 400);
  await env.ABONNEMENTS.delete(await cleAbonnement(corps.endpoint));
  return json({ ok: true });
}
