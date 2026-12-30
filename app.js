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
  notify("A autenticação e o histórico já usam Cloudflare. O envio de vídeos está sendo migrado e ainda não foi ativado; nenhum arquivo será enviado ao Supabase.");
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
