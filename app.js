const GOOGLE_CLIENT_ID = "959852347103-vu8baandomqobvkgoervp0v07fi0t7ef.apps.googleusercontent.com";
const $ = id => document.getElementById(id);
const form = $("postForm"), videoInput = $("videoInput"), dropZone = $("dropZone");
const fileName = $("fileName"), caption = $("caption"), toast = $("toast");
let currentUser = null, selectedFile = null, posts = [], toastTimer = 0, loadVersion = 0;

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 4200);
}
function updateAuth() {
  if (currentUser) {
    $("authButton").textContent = "Sair";
    $("profileName").textContent = currentUser.name || currentUser.email || "Minha conta";
    $("profileEmail").textContent = currentUser.email || "Conectado";
    $("profileAvatar").textContent = (currentUser.email || "U").slice(0, 1).toUpperCase();
    $("saveHint").textContent = "Sua conta Google está conectada.";
  } else {
    $("authButton").textContent = "Entrar com Google";
    $("profileName").textContent = "Visitante";
    $("profileEmail").textContent = "Faça login para começar";
    $("profileAvatar").textContent = "U";
    $("saveHint").textContent = "Entre na sua conta para continuar.";
  }
}
async function checkSession() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin" });
    const data = await response.json();
    currentUser = data.user || null;
  } catch { currentUser = null; }
  updateAuth();
  await loadPosts();
}
async function handleGoogleCredential(response) {
  try {
    const result = await fetch("/api/auth/google", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: response.credential })
    });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error || "Não foi possível entrar.");
    currentUser = data.user;
    updateAuth();
    await loadPosts();
    notify("Login realizado com sucesso!");
  } catch (error) {
    notify(error.message || "Falha no login Google.");
  }
}
function startGoogleLogin() {
  if (!window.google?.accounts?.id) {
    notify("O login Google ainda está carregando. Tente novamente em instantes.");
    return;
  }
  google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleCredential });
  google.accounts.id.prompt();
}

let youtubeAccessToken = null;
let youtubeTokenExpiresAt = 0;
let youtubeTokenClient = null;
let youtubeTokenWaiter = null;

function updateYouTubeStatus(connected) {
  const status = $("youtubeStatus");
  if (!status) return;
  status.textContent = connected ? "YouTube autorizado nesta sessão" : "Canal ainda não conectado";
  status.classList.toggle("connected", connected);
  $("connectYouTubeButton").textContent = connected ? "Reconectar YouTube" : "Conectar YouTube";
}

function connectYouTube() {
  if (!currentUser) {
    notify("Entre primeiro com sua conta Google.");
    startGoogleLogin();
    return;
  }
  if (!window.google?.accounts?.oauth2) {
    notify("A autorização Google ainda está carregando. Tente novamente.");
    return;
  }
  if (!youtubeTokenClient) {
    youtubeTokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "https://www.googleapis.com/auth/youtube.upload",
      include_granted_scopes: true,
      callback: tokenResponse => {
        if (tokenResponse.error || !tokenResponse.access_token) {
          const message = "Não foi possível autorizar o YouTube: " + (tokenResponse.error_description || tokenResponse.error || "tente novamente.");
          if (youtubeTokenWaiter) { youtubeTokenWaiter.reject(new Error(message)); youtubeTokenWaiter = null; }
          notify(message);
          return;
        }
        youtubeAccessToken = tokenResponse.access_token;
        youtubeTokenExpiresAt = Date.now() + Math.max(60, Number(tokenResponse.expires_in || 3600) - 60) * 1000;
        updateYouTubeStatus(true);
        if (youtubeTokenWaiter) { youtubeTokenWaiter.resolve(youtubeAccessToken); youtubeTokenWaiter = null; }
        notify("YouTube conectado nesta sessão!");
      },
      error_callback: error => {
        const message = "Falha na autorização Google: " + (error.type || "erro desconhecido");
        if (youtubeTokenWaiter) { youtubeTokenWaiter.reject(new Error(message)); youtubeTokenWaiter = null; }
        notify(message);
      }
    });
  }
  youtubeTokenClient.requestAccessToken({ prompt: "" });
}
$("connectYouTubeButton")?.addEventListener("click", connectYouTube);
$("authButton").addEventListener("click", async () => {
  if (!currentUser) { startGoogleLogin(); return; }
  try {
    const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    if (!response.ok) throw new Error("Não foi possível encerrar a sessão.");
    currentUser = null;
    posts = [];
    updateAuth();
    renderPosts();
    notify("Você saiu da sua conta.");
  } catch (error) { notify(error.message); }
});

function requestYouTubeToken() {
  if (youtubeAccessToken && Date.now() < youtubeTokenExpiresAt) return Promise.resolve(youtubeAccessToken);
  if (!window.google?.accounts?.oauth2) return Promise.reject(new Error("A autorização Google ainda está carregando. Atualize a página e tente novamente."));
  if (!youtubeTokenClient) return Promise.reject(new Error("Clique em Conectar YouTube antes de enviar o vídeo."));
  return new Promise((resolve, reject) => {
    youtubeTokenWaiter = { resolve, reject };
    try { youtubeTokenClient.requestAccessToken({ prompt: "" }); }
    catch (error) { youtubeTokenWaiter = null; reject(error); }
  });
}

function statusText(post) {
  if (post.status === "failed") return "Falhou";
  if (post.status === "scheduled") return "Agendado no YouTube";
  if (post.status === "uploaded") return "Publicado no YouTube";
  if (post.status === "uploading") return "Enviando…";
  return post.scheduled_at ? "Agendado" : "Preparado";
}
function renderList(targetId, emptyId, items) {
  const target = $(targetId);
  target.innerHTML = "";
  $(emptyId).hidden = items.length > 0;
  items.forEach(post => {
    const row = document.createElement("div");
    row.className = "record";
    const icon = document.createElement("div");
    icon.className = "record-icon";
    icon.textContent = "▶";

    const info = document.createElement("div");
    info.className = "record-info";
    const title = document.createElement("b");
    title.className = "record-title";
    title.textContent = post.title || post.file_name || "Vídeo sem título";

    const details = document.createElement("div");
    details.className = "record-details";
    const date = document.createElement("span");
    date.textContent = post.scheduled_at
      ? "Agendado para " + new Date(post.scheduled_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
      : "Adicionado em " + new Date(post.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    const platforms = document.createElement("span");
    platforms.className = "record-platforms";
    (post.networks || []).forEach(network => {
      const chip = document.createElement("span");
      chip.className = "platform-chip";
      chip.textContent = network === "youtube" ? "YouTube" : network === "instagram" ? "Instagram" : network === "tiktok" ? "TikTok" : network;
      platforms.append(chip);
    });
    details.append(date, platforms);

    const filename = document.createElement("small");
    filename.className = "record-filename";
    filename.textContent = post.file_name || "";
    info.append(title, details, filename);

    if (post.youtube_video_id) {
      const link = document.createElement("a");
      link.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(post.youtube_video_id);
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "record-link";
      link.textContent = "Abrir no YouTube ↗";
      info.append(link);
    }

    const status = document.createElement("span");
    status.className = "record-status";
    status.textContent = statusText(post);
    if (post.status === "uploaded") status.classList.add("is-success");
    if (post.status === "failed") status.classList.add("is-error");
    row.append(icon, info, status);
    target.append(row);
  });
}
function renderPosts() {
  const scheduled = posts.filter(p => p.scheduled_at && new Date(p.scheduled_at) > new Date());
  const ready = posts.filter(p => !p.scheduled_at);
  $("statPrepared").textContent = posts.length;
  $("statScheduled").textContent = scheduled.length;
  $("statReady").textContent = ready.length;
  $("historyCount").textContent = posts.length + " " + (posts.length === 1 ? "item" : "itens");
  renderList("historyList", "historyEmpty", posts);
  renderList("scheduleList", "scheduleEmpty", scheduled);
}
async function loadPosts() {
  const version = ++loadVersion;
  if (!currentUser) { posts = []; renderPosts(); return; }
  try {
    const response = await fetch("/api/library", { credentials: "same-origin" });
    const data = await response.json();
    if (version !== loadVersion) return;
    if (!response.ok) throw new Error(data.error || "Falha ao carregar histórico.");
    posts = data || [];
    renderPosts();
  } catch (error) { notify("Não foi possível carregar o histórico: " + error.message); }
}

function chooseFile(file) {
  if (!file) return;
  if (!file.type.startsWith("video/")) { notify("Escolha um arquivo de vídeo válido."); return; }
  selectedFile = file;
  fileName.textContent = file.name;
}
videoInput.addEventListener("change", () => chooseFile(videoInput.files[0]));
["dragenter", "dragover"].forEach(type => dropZone.addEventListener(type, e => {
  e.preventDefault(); dropZone.classList.add("dragover");
}));
["dragleave", "drop"].forEach(type => dropZone.addEventListener(type, e => {
  e.preventDefault(); dropZone.classList.remove("dragover");
}));
dropZone.addEventListener("drop", e => chooseFile(e.dataTransfer.files[0]));
caption.addEventListener("input", () => $("captionCount").textContent = caption.value.length);
document.querySelectorAll('input[name="publishMode"]').forEach(r => r.addEventListener("change", () => {
  $("scheduleWrap").hidden = r.value !== "schedule" || !r.checked;
  if (r.checked) $("scheduleAt").required = r.value === "schedule";
}));
async function updateUploadProgress(percent, message) {
  const progress = $("uploadProgress"), label = $("uploadProgressLabel");
  if (progress) { progress.hidden = false; progress.value = percent; }
  if (label) { label.hidden = false; label.textContent = message; }
}

async function uploadVideoToYouTube(file, metadata, onProgress) {
  const token = await requestYouTubeToken();
  const initResponse = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Length": String(file.size), "X-Upload-Content-Type": file.type || "application/octet-stream" },
    body: JSON.stringify(metadata)
  });
  if (!initResponse.ok) throw new Error("O YouTube não iniciou o envio (" + initResponse.status + "). " + (await initResponse.text()).slice(0, 300));
  const uploadUrl = initResponse.headers.get("Location");
  if (!uploadUrl) throw new Error("O YouTube não retornou o endereço da sessão de envio.");
  const chunkSize = 8 * 1024 * 1024;
  let offset = 0, result = null;
  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const response = await fetch(uploadUrl, { method: "PUT",
      headers: { "Authorization": "Bearer " + token, "Content-Type": file.type || "application/octet-stream",
        "Content-Range": "bytes " + offset + "-" + (end - 1) + "/" + file.size },
      body: file.slice(offset, end) });
    if (response.status === 308) {
      const range = response.headers.get("Range");
      const match = range && range.match(/(\\d+)$/);
      offset = Math.max(end, match ? Number(match[1]) + 1 : end);
      onProgress(Math.min(99, Math.round(offset / file.size * 100)));
      continue;
    }
    if (!response.ok) throw new Error("Falha no envio ao YouTube (" + response.status + "). " + (await response.text()).slice(0, 300));
    result = await response.json(); offset = end; onProgress(100);
  }
  if (!result?.id) throw new Error("O YouTube recebeu o arquivo, mas não confirmou o ID do vídeo.");
  return result;
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser) { notify("Entre com Google para continuar."); startGoogleLogin(); return; }
  if (!selectedFile) { notify("Selecione um vídeo antes de continuar."); return; }
  const title = $("postTitle").value.trim();
  const networks = [...document.querySelectorAll('input[name="network"]:checked')].map(input => input.value);
  const mode = document.querySelector('input[name="publishMode"]:checked')?.value || "now";
  const scheduleValue = $("scheduleAt").value;
  const scheduledAt = mode === "schedule" ? new Date(scheduleValue) : null;
  if (!title) { notify("Informe um título para o vídeo."); return; }
  if (!networks.includes("youtube") || networks.some(network => network !== "youtube")) {
    notify("O envio automático está disponível apenas para YouTube no momento. Selecione somente YouTube."); return;
  }
  if (mode === "schedule" && (!scheduleValue || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date())) {
    notify("Escolha uma data e horário futuros para o agendamento."); return;
  }
  if (!selectedFile.size) { notify("O arquivo selecionado está vazio."); return; }
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    await requestYouTubeToken();
    const saveResponse = await fetch("/api/library", { method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, file_name: selectedFile.name, networks, caption: caption.value,
        scheduled_at: scheduledAt ? scheduledAt.toISOString() : null }) });
    const saved = await saveResponse.json();
    if (!saveResponse.ok) throw new Error(saved.error || "Não foi possível registrar o envio.");
    const postId = saved.id;
    await updateUploadProgress(0, "Preparando envio para o YouTube…");
    const metadata = { snippet: { title, description: caption.value, categoryId: "22" },
      status: mode === "schedule" ? { privacyStatus: "private", publishAt: scheduledAt.toISOString() } : { privacyStatus: "public" } };
    try {
      const video = await uploadVideoToYouTube(selectedFile, metadata, percent => {
        updateUploadProgress(percent, "Enviando vídeo… " + percent + "%");
      });
      const newStatus = mode === "schedule" ? "scheduled" : "uploaded";
      const patch = await fetch("/api/library", { method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId, status: newStatus, youtube_video_id: video.id }) });
      const patchData = await patch.json();
      if (!patch.ok) throw new Error(patchData.error || "Vídeo enviado, mas não foi possível atualizar o histórico.");
      await updateUploadProgress(100, mode === "schedule" ? "Vídeo enviado e agendado no YouTube." : "Vídeo publicado no YouTube!");
      await loadPosts();
      notify(mode === "schedule" ? "Vídeo enviado e agendado para ficar público no horário escolhido!" : "Vídeo publicado publicamente no YouTube!");
      form.reset(); selectedFile = null; fileName.textContent = ""; $("captionCount").textContent = "0"; $("scheduleWrap").hidden = true;
      goTo("history");
    } catch (uploadError) {
      await fetch("/api/library", { method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: postId, status: "failed" }) }).catch(() => {});
      throw uploadError;
    }
  } catch (error) {
    notify(error.message || "Não foi possível enviar o vídeo.");
    await loadPosts();
  } finally { submitButton.disabled = false; }
});

function goTo(id) {
  $(id).scrollIntoView({ behavior: "smooth", block: "start" });
  document.querySelectorAll(".nav-item").forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + id));
  $("crumbTitle").textContent = ({ dashboard: "Visão geral", publish: "Nova publicação", schedule: "Agendamentos", history: "Histórico" })[id] || "Workspace";
  $("sidebar").classList.remove("open");
}
document.querySelectorAll(".nav-item").forEach(a => a.addEventListener("click", e => {
  e.preventDefault(); goTo(a.getAttribute("href").slice(1));
}));
$("newPostTop").addEventListener("click", () => goTo("publish"));
$("menuButton").addEventListener("click", () => $("sidebar").classList.toggle("open"));
checkSession();
