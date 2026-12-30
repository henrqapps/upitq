const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
});

function base64urlToBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

function bytesToBase64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function verifyGoogleCredential(credential, clientId) {
  const parts = credential.split(".");
  if (parts.length !== 3) throw new Error("Credencial Google inválida.");

  const header = JSON.parse(new TextDecoder().decode(base64urlToBytes(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(base64urlToBytes(parts[1])));
  if (header.alg !== "RS256" || !header.kid) throw new Error("Assinatura Google inválida.");

  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    headers: { "Accept": "application/json" },
    cf: { cacheTtl: 300, cacheEverything: true }
  });
  if (!response.ok) throw new Error("Não foi possível validar a conta Google.");
  const { keys = [] } = await response.json();
  const jwk = keys.find(key => key.kid === header.kid);
  if (!jwk) throw new Error("Chave de assinatura Google não encontrada.");

  const publicKey = await crypto.subtle.importKey(
    "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    base64urlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  const now = Math.floor(Date.now() / 1000);
  if (!valid || !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss) ||
      claims.aud !== clientId || !claims.sub || !claims.exp || claims.exp < now ||
      (claims.iat && claims.iat > now + 300)) {
    throw new Error("Não foi possível confirmar sua identidade Google.");
  }
  return claims;
}

async function signSession(payload, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const body = bytesToBase64url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return body + "." + bytesToBase64url(signature);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.GOOGLE_CLIENT_ID || !env.SESSION_SECRET) {
    return json({ error: "Autenticação ainda não configurada no Cloudflare." }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Solicitação inválida." }, 400); }
  const credential = typeof body.credential === "string" ? body.credential : "";
  if (!credential || credential.length > 10000) return json({ error: "Credencial Google ausente ou inválida." }, 400);

  try {
    const claims = await verifyGoogleCredential(credential, env.GOOGLE_CLIENT_ID);
    const email = String(claims.email || "").slice(0, 320);
    const name = String(claims.name || "").slice(0, 160);
    if (!email || claims.email_verified !== true) return json({ error: "A conta Google precisa ter um e-mail verificado." }, 401);

    await env.DB.prepare(
      "INSERT INTO upitq_users (google_sub, email, display_name) VALUES (?, ?, ?) " +
      "ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email, display_name=excluded.display_name, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')"
    ).bind(claims.sub, email, name).run();

    const session = await signSession({
      sub: claims.sub,
      email,
      name,
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7
    }, env.SESSION_SECRET);

    return json({ user: { email, name } }, 200, {
      "Set-Cookie": "__Host-upitq_session=" + session + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800"
    });
  } catch (error) {
    return json({ error: error.message || "Falha na autenticação Google." }, 401);
  }
}
