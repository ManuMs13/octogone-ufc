import { json, pret } from "../_lib/webpush.js";

/* L'app affiche la cloche seulement si le serveur est réellement prêt. */
export const onRequestGet = ({ env }) => json({ cle: pret(env) ? env.VAPID_PUBLIC_KEY : null });
