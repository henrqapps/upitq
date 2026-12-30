const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

function decode(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return new TextDecoder().decode(Uint8Array.from(atob(padded), c => c.charCodeAt(0)));
}

export async function onRequestGet({ request, env }) {
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/(?:^|; )__Host-upitq_session=([^;]+)/);
  if (!match || !env.SESSION_SECRET) return json({ user: null }, 200);

  try {
    const [body, signature] = match[1].split(".");
    if (!body || !signature) throw new Error("Sessão inválida.");
    const key = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(env.SESSION_SECRET),
      { name: "HMAC", hash: "SHA-256" }, false, ["verify"]
    );
    const normalized = signature.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const sig = Uint8Array.from(atob(padded), c => c.charCodeAt(0));
    const valid = await crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(body));
    if (!valid) throw new Error("Sessão inválida.");
    const payload = JSON.parse(decode(body));
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) throw new Error("Sessão expirada.");
    return json({ user: { email: payload.email, name: payload.name } });
  } catch {
    return json({ user: null }, 401);
  }
}
