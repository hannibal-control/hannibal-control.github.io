// Hannibal Control - délivrance automatique des licences (Cloudflare Pages Functions).
// Même message signé et même format de clé que le plugin (Source/License.h, format 3) et que Hannibal-Cles-RSA2048-v3.html.
// Secrets/variables du projet Pages (jamais dans ce dépôt) :
//   SIGNING_KEY_PKCS8  clé privée RSA 2048 (PKCS#8, base64), déposée par Raphaël
//   PAYPAL_RECEIVER    e-mail ou identifiant marchand PayPal qui reçoit les paiements
//   PAYPAL_ENV         "live" (défaut) ou "sandbox"
// Liaison KV : LICENCES
export const PUBLIC_MODULUS_HEX = "a1f46aa67a91c3c49259035d064969ad1d1a3900ecdb0b14975b5678eab96f729e3fff12f5de2377ced431e99834e112bffb3106324cda472d2ac5f5ab58de60ab7b7e755516c47c902a927c9f5e39fcb567f19ebd6d90788ae5c3d121466eba3606ba1bb26845209c67d3bf50f5293e09b8608969a23969b25ff7a2fa43d018b17886eaf364c8629e97385798da433f3b014e76c03b6a130bcd4ad83bb49a218629a361c84e378875cb0b29e391b376907d8c54c28f0087e0e5016ae70003142879eeae2d981b6c9f0d3bada681a1d495ef737621c48e633072c2aca6c1db881053ba38e5dd320dc629587145210ae1ac3bc619b06320f6a147b094a6128d05";
export const PRODUCTS = {
  "HC-VOCAL":  { id: "VocalChain",  name: "Hannibal Vocal Chain",     price: "25.00" },
  "HC-KICK":   { id: "KickChain",   name: "Hannibal Kick Chain",      price: "25.00" },
  "HC-MASTER": { id: "MasterChain", name: "Hannibal Mastering Chain", price: "30.00" },
};
const ALPH = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", SRC = "WBGMS";
function checkChar(t) { let s = 0; for (let i = 0; i < t.length; i++) s += (2 * i + 1) * ALPH.indexOf(t[i]); return ALPH[((s % 32) + 32) % 32]; }
// identique à canonicalCode() de Source/LicenseMachine.h
export function canonicalCode(typed) {
  let s = ""; for (let c of String(typed || "").toUpperCase()) { if (" -_\t".includes(c)) continue; if (c === "O") c = "0"; if (c === "I" || c === "L") c = "1"; s += c; }
  if (s.length !== 14 || !SRC.includes(s[0])) return "";
  for (const c of s) if (ALPH.indexOf(c) < 0) return "";
  return checkChar(s.slice(0, 13)) === s[13] ? s : "";
}
export const normEmail = e => String(e || "").trim().toLowerCase();
export const validEmail = e => /^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(e) && e.length <= 120;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const unb64 = s => Uint8Array.from(atob(s.replace(/\s+/g, "")), c => c.charCodeAt(0));
export const messageText = (email, productId, code) => normEmail(email) + "|HannibalControl|" + productId + "|" + code + "|3";
function modpow(b, e, m) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
// même contrôle que le plugin : s^e mod n == EMSA-PKCS1-v1_5(SHA-256(message))
export async function pluginCheck(email, productId, code, keyHex, modulusHex = PUBLIC_MODULUS_HEX) {
  const h = hex(await crypto.subtle.digest("SHA-256", enc.encode(messageText(email, productId, code))));
  const em = "0001" + "ff".repeat(256 - 3 - 19 - 32) + "00" + "3031300d060960864801650304020105000420" + h;
  return keyHex.length === 512 && modpow(BigInt("0x" + keyHex), 65537n, BigInt("0x" + modulusHex)) === BigInt("0x" + em);
}
export async function makeKey(pkcs8b64, email, productId, code, modulusHex = PUBLIC_MODULUS_HEX) {
  const k = await crypto.subtle.importKey("pkcs8", unb64(pkcs8b64), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const key = hex(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, enc.encode(messageText(email, productId, code))));
  if (!(await pluginCheck(email, productId, code, key, modulusHex))) throw new Error("clé non vérifiable : mauvaise clé privée ?");
  return key;
}
export const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
