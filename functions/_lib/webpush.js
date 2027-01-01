/* Envoi Web Push sans dépendance, avec WebCrypto (la bibliothèque web-push
   s'appuie sur des modules Node absents de Cloudflare).
   Chiffrement : RFC 8291 (aes128gcm). Identification du serveur : RFC 8292 (VAPID). */
const enc = new TextEncoder();

export function b64urlDecode(s) {
  const t = atob(String(s).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(t, (c) => c.charCodeAt(0));
}
export function b64urlEncode(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
async function hkdf(salt, ikm, info, longueur) {
  const cle = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, cle, longueur * 8));
}

/* Seuls les services de notification des navigateurs sont acceptés : sans cette
   liste, n'importe qui pourrait nous faire appeler l'adresse de son choix. */
const SERVICES = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function abonnementValide(sub) {
  try {
    const u = new URL(sub.endpoint);
    return sub.endpoint.length <= 2000 && u.protocol === "https:" && !u.port && !u.username &&
      SERVICES.some((r) => r.test(u.hostname)) &&
      b64urlDecode(sub.keys.p256dh).length === 65 && b64urlDecode(sub.keys.auth).length === 16;
  } catch { return false; }
}
export async function cleAbonnement(endpoint) {
  const h = await crypto.subtle.digest("SHA-256", enc.encode(endpoint));
  return "abo:" + b64urlEncode(h);
}

export async function chiffrer(sub, texte) {
  const uaPub = b64urlDecode(sub.keys.p256dh);
  const auth = b64urlDecode(sub.keys.auth);
  const ephemere = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", ephemere.publicKey));
  const clePub = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: clePub }, ephemere.privateKey, 256));
  const ikm = await hkdf(auth, secret, concat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, concat(enc.encode(texte), new Uint8Array([2]))));
  const entete = new Uint8Array(21);
  entete.set(salt, 0);
  new DataView(entete.buffer).setUint32(16, 4096);
  entete[20] = asPub.length;
  return concat(entete, asPub, corps);
}

export async function enteteVapid(origine, env) {
  const pub = b64urlDecode(env.VAPID_PUBLIC_KEY);
  const jwk = {
    kty: "EC", crv: "P-256", d: env.VAPID_PRIVATE_KEY,
    x: b64urlEncode(pub.slice(1, 33)), y: b64urlEncode(pub.slice(33, 65)),
  };
  const cle = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const j = (o) => b64urlEncode(enc.encode(JSON.stringify(o)));
  const base = j({ typ: "JWT", alg: "ES256" }) + "." +
    j({ aud: origine, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://octogone-tracker.pages.dev/contact" });
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, enc.encode(base));
  return `vapid t=${base}.${b64urlEncode(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
}

export const pret = (env) => Boolean(env.ABONNEMENTS && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
export const json = (objet, status = 200) => new Response(JSON.stringify(objet), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store" },
});
/* Lecture bornée : ces adresses sont publiques. */
export async function lireJson(request, max = 4096) {
  const t = await request.text();
  if (t.length > max) return null;
  try { return JSON.parse(t); } catch { return null; }
}
