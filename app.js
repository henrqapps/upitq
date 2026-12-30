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
let youtubeTokenClient = null;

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
          notify("Não foi possível autorizar o YouTube: " + (tokenResponse.error_description || tokenResponse.error || "tente novamente."));
          return;
        }
        youtubeAccessToken = tokenResponse.access_token;
        updateYouTubeStatus(true);
        notify("YouTube conectado nesta sessão! A autorização está pronta para o próximo passo.");
      },
      error_callback: error => notify("Falha na autorização Google: " + (error.type || "erro desconhecido"))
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

function statusText(post) { return post.scheduled_at ? "Agendado" : "Preparado"; }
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
    title.textContent = post.title || post.file_name;
    const meta = document.createElement("small");
    const networks = (post.networks || []).join(", ");
    meta.textContent = post.file_name + (networks ? " · " + networks : "") +
      (post.scheduled_at ? " · " + new Date(post.scheduled_at).toLocaleString("pt-BR") : "");
    info.append(title, meta);
    const status = document.createElement("span");
    status.className = "record-status";
    status.textContent = statusText(post);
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
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser) { notify("Entre com Google para continuar."); startGoogleLogin(); return; }
  if (!selectedFile) { notify("Selecione um vídeo antes de continuar."); return; }

  const title = $("postTitle").value.trim();
  const networks = [...document.querySelectorAll('input[name="network"]:checked')].map(input => input.value);
  const mode = document.querySelector('input[name="publishMode"]:checked')?.value || "now";
  const scheduleValue = $("scheduleAt").value;
  if (!title) { notify("Informe um título para o vídeo."); return; }
  if (!networks.length) { notify("Escolha pelo menos uma rede social."); return; }
  if (mode === "schedule" && !scheduleValue) { notify("Escolha a data e o horário do agendamento."); return; }

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const response = await fetch("/api/library", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        file_name: selectedFile.name,
        networks,
        caption: caption.value,
        privacy_status: $("privacyStatus").value,
        scheduled_at: mode === "schedule" ? new Date(scheduleValue).toISOString() : null
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar no histórico.");
    await loadPosts();
    form.reset();
    selectedFile = null;
    fileName.textContent = "";
    $("captionCount").textContent = "0";
    $("scheduleWrap").hidden = true;
    notify("Salvo no histórico! O arquivo de vídeo ainda não foi enviado.");
    goTo("history");
  } catch (error) {
    notify(error.message || "Falha ao salvar no histórico.");
  } finally {
    submitButton.disabled = false;
  }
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
