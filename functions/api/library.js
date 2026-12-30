import { getSession } from "../_lib/session.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: "Banco D1 não configurado." }, 503);
  const user = await getSession(request, env);
  if (!user) return json({ error: "Faça login para continuar." }, 401);
  const { results } = await env.DB.prepare(
    "SELECT id, title, file_name, networks_json, caption, scheduled_at, status, youtube_video_id, created_at " +
    "FROM upitq_posts WHERE google_sub = ? ORDER BY created_at DESC LIMIT 200"
  ).bind(user.sub).all();
  return json(results.map(post => ({
    ...post,
    networks: JSON.parse(post.networks_json || "[]")
  })));
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "Banco D1 não configurado." }, 503);
  const user = await getSession(request, env);
  if (!user) return json({ error: "Faça login para continuar." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Dados inválidos." }, 400); }
  const title = String(body.title || "").trim().slice(0, 100);
  const fileName = String(body.file_name || "").trim().slice(0, 255);
  const caption = String(body.caption || "").slice(0, 2200);
  const networks = Array.isArray(body.networks)
    ? body.networks.filter(value => ["youtube", "instagram", "tiktok"].includes(value))
    : [];
  const scheduledAt = body.scheduled_at ? String(body.scheduled_at).slice(0, 40) : null;
  if (!title || !fileName || !networks.length) return json({ error: "Preencha título, arquivo e pelo menos uma rede." }, 400);

  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO upitq_posts (id, google_sub, title, file_name, networks_json, caption, scheduled_at, status) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, 'uploading')"
  ).bind(id, user.sub, title, fileName, JSON.stringify(networks), caption, scheduledAt).run();

  return json({ success: true, id }, 201);
}

export async function onRequestPatch({ request, env }) {
  if (!env.DB) return json({ error: "Banco D1 não configurado." }, 503);
  const user = await getSession(request, env);
  if (!user) return json({ error: "Faça login para continuar." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Dados inválidos." }, 400); }
  const id = String(body.id || "");
  const status = String(body.status || "");
  const videoId = body.youtube_video_id ? String(body.youtube_video_id).slice(0, 80) : null;
  if (!id || !["uploaded", "scheduled", "failed"].includes(status)) {
    return json({ error: "Atualização inválida." }, 400);
  }
  const result = await env.DB.prepare(
    "UPDATE upitq_posts SET status = ?, youtube_video_id = COALESCE(?, youtube_video_id), updated_at = CURRENT_TIMESTAMP " +
    "WHERE id = ? AND google_sub = ?"
  ).bind(status, videoId, id, user.sub).run();
  if (!result.meta?.changes) return json({ error: "Publicação não encontrada." }, 404);
  return json({ success: true });
}
