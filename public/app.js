const state = { supabase: null, session: null, tasks: [], plans: [], view: "overview", authMode: "login" };

const $ = (id) => document.getElementById(id);

async function initialize() {
  const response = await fetch("/api/config");
  const config = await response.json();

  if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase) {
    $("auth-message").textContent = "Supabase is not configured. Add your project URL and publishable key to Vercel.";
    $("auth-submit").disabled = true;
    return;
  }

  state.supabase = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  const { data } = await state.supabase.auth.getSession();
  state.session = data.session;
  renderAuth();
  if (state.session) await loadWorkspace();

  state.supabase.auth.onAuthStateChange((_event, session) => {
    state.session = session;
    if (session) {
      renderAuth();
      loadWorkspace();
    } else {
      state.tasks = [];
      state.plans = [];
      renderAuth();
    }
  });
}

function renderAuth() {
  $("auth-view").classList.toggle("hidden", Boolean(state.session));
  $("app-view").classList.toggle("hidden", !state.session);
  if (state.session) {
    $("user-email").textContent = state.session.user.email || "Your account";
    $("user-avatar").textContent = (state.session.user.email || "U").slice(0, 1).toUpperCase();
  }
}

function showMessage(element, message, error = true) {
  element.textContent = message;
  element.classList.toggle("success", !error);
}

function toast(message) {
  const element = $("toast");
  element.textContent = message;
  element.classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("visible"), 2800);
}

async function api(url, options = {}) {
  const token = state.session?.access_token;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {})
    }
  });

  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

async function loadWorkspace() {
  try {
    const [tasks, plans] = await Promise.all([api("/api/tasks"), api("/api/plans")]);
    state.tasks = tasks;
    state.plans = plans;
    renderWorkspace();
  } catch (error) {
    toast(error.message);
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDate(value) {
  if (!value) return "No date";
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function emptyState(title, description) {
  return '<div class="empty-state"><span>✦</span><strong>' + escapeHtml(title) + '</strong><p>' + escapeHtml(description) + '</p></div>';
}

function renderWorkspace() {
  $("stat-total").textContent = state.tasks.length;
  $("stat-completed").textContent = state.tasks.filter((task) => task.completed).length;
  $("stat-pending").textContent = state.tasks.filter((task) => !task.completed).length;
  $("stat-plans").textContent = state.plans.filter((plan) => plan.status === "in_progress").length;

  const recent = [...state.tasks].slice(0, 5);
  $("recent-tasks").innerHTML = recent.length ? recent.map(taskRow).join("") : emptyState("No tasks yet", "Add your first task to get started.");
  const upcoming = [...state.plans].filter((plan) => plan.status !== "completed").slice(0, 4);
  $("upcoming-plans").innerHTML = upcoming.length ? upcoming.map(planRow).join("") : emptyState("No upcoming plans", "Your next big idea starts here.");

  renderTasks();
  renderPlans();
}

function taskRow(task) {
  return '<article class="task-row"><button class="check-button ' + (task.completed ? "checked" : "") + '" data-action="toggle-task" data-id="' + task.id + '" aria-label="Toggle task completion">' + (task.completed ? "✓" : "") + '</button><div class="item-main"><strong class="' + (task.completed ? "completed-text" : "") + '">' + escapeHtml(task.title) + '</strong><small>' + escapeHtml(task.due_date ? "Due " + formatDate(task.due_date) : "No due date") + '</small></div><span class="priority ' + task.priority + '">' + escapeHtml(task.priority) + '</span><button class="icon-button" data-action="edit-task" data-id="' + task.id + '" aria-label="Edit task">···</button><button class="icon-button delete-icon" data-action="delete-task" data-id="' + task.id + '" aria-label="Delete task">×</button></article>';
}

function planRow(plan) {
  return '<article class="plan-row"><span class="plan-symbol">▦</span><div class="item-main"><strong>' + escapeHtml(plan.title) + '</strong><small>' + escapeHtml(plan.start_date ? formatDate(plan.start_date) : "No start date") + '</small></div><span class="status ' + plan.status + '">' + escapeHtml(plan.status.replace("_", " ")) + '</span><button class="icon-button" data-action="edit-plan" data-id="' + plan.id + '" aria-label="Edit plan">···</button></article>';
}

function renderTasks() {
  const query = $("task-search").value.toLowerCase();
  const filter = $("task-filter").value;
  const tasks = state.tasks.filter((task) => task.title.toLowerCase().includes(query) && (filter === "all" || (filter === "completed" ? task.completed : !task.completed)));
  $("tasks-list").innerHTML = tasks.length ? tasks.map(taskRow).join("") : emptyState("Nothing here yet", "Tasks matching your filters will appear here.");
}

function renderPlans() {
  const query = $("plan-search").value.toLowerCase();
  const filter = $("plan-filter").value;
  const plans = state.plans.filter((plan) => plan.title.toLowerCase().includes(query) && (filter === "all" || plan.status === filter));
  $("plans-list").innerHTML = plans.length ? plans.map((plan) => '<article class="plan-card"><div class="plan-card-top"><span class="plan-symbol">▦</span><span class="status ' + plan.status + '">' + escapeHtml(plan.status.replace("_", " ")) + '</span></div><h3>' + escapeHtml(plan.title) + '</h3><p>' + escapeHtml(plan.description || "No description added.") + '</p><div class="plan-dates">' + escapeHtml(formatDate(plan.start_date)) + ' — ' + escapeHtml(formatDate(plan.end_date)) + '</div><div class="plan-card-actions"><button class="secondary small" data-action="edit-plan" data-id="' + plan.id + '">Edit</button><button class="danger small" data-action="delete-plan" data-id="' + plan.id + '">Delete</button></div></article>').join("") : emptyState("No plans yet", "Create a plan to organize your next goal.");
}

function switchView(view) {
  state.view = view;
  document.querySelectorAll(".view").forEach((element) => element.classList.add("hidden"));
  $(view + "-view").classList.remove("hidden");
  document.querySelectorAll(".nav-link[data-view]").forEach((element) => element.classList.toggle("active", element.dataset.view === view));
  $("page-title").textContent = view === "overview" ? "Overview" : view[0].toUpperCase() + view.slice(1);
}

function openTask(task = null) {
  $("task-form").reset();
  $("task-id").value = task?.id || "";
  $("task-dialog-title").textContent = task ? "Edit task" : "New task";
  $("task-title").value = task?.title || "";
  $("task-description").value = task?.description || "";
  $("task-due").value = task?.due_date || "";
  $("task-priority").value = task?.priority || "medium";
  $("task-error").textContent = "";
  $("task-dialog").showModal();
}

function openPlan(plan = null) {
  $("plan-form").reset();
  $("plan-id").value = plan?.id || "";
  $("plan-dialog-title").textContent = plan ? "Edit plan" : "New plan";
  $("plan-title").value = plan?.title || "";
  $("plan-description").value = plan?.description || "";
  $("plan-start").value = plan?.start_date || "";
  $("plan-end").value = plan?.end_date || "";
  $("plan-status").value = plan?.status || "planned";
  $("plan-error").textContent = "";
  $("plan-dialog").showModal();
}

async function handleAuth(event) {
  event.preventDefault();
  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;
  const button = $("auth-submit");
  button.disabled = true;
  showMessage($("auth-message"), "");

  try {
    if (state.authMode === "signup") {
      const { data, error } = await state.supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        showMessage($("auth-message"), "Account created. If email confirmation is enabled in Supabase, disable it in your project settings before signing in.", true);
      } else {
        toast("Your account is ready.");
      }
    } else {
      const { error } = await state.supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (error) {
    showMessage($("auth-message"), error.message);
  } finally {
    button.disabled = false;
  }
}

$("login-tab").addEventListener("click", () => setAuthMode("login"));
$("signup-tab").addEventListener("click", () => setAuthMode("signup"));

function setAuthMode(mode) {
  state.authMode = mode;
  $("login-tab").classList.toggle("active", mode === "login");
  $("signup-tab").classList.toggle("active", mode === "signup");
  $("auth-submit").textContent = mode === "login" ? "Log in" : "Create account";
  $("auth-password").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("auth-message").textContent = "";
}

$("auth-form").addEventListener("submit", handleAuth);
$("signout-button").addEventListener("click", async () => {
  await state.supabase.auth.signOut();
  toast("Signed out.");
});

$("add-task").addEventListener("click", () => openTask());
$("quick-task").addEventListener("click", () => openTask());
$("add-plan").addEventListener("click", () => openPlan());
$("quick-plan").addEventListener("click", () => openPlan());

$("task-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("task-id").value;
  const body = {
    title: $("task-title").value,
    description: $("task-description").value,
    due_date: $("task-due").value || null,
    priority: $("task-priority").value
  };
  try {
    if (id) await api("/api/tasks/" + id, { method: "PATCH", body: JSON.stringify(body) });
    else await api("/api/tasks", { method: "POST", body: JSON.stringify(body) });
    $("task-dialog").close();
    await loadWorkspace();
    toast(id ? "Task updated." : "Task created.");
  } catch (error) {
    showMessage($("task-error"), error.message);
  }
});

$("plan-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("plan-id").value;
  const body = {
    title: $("plan-title").value,
    description: $("plan-description").value,
    start_date: $("plan-start").value || null,
    end_date: $("plan-end").value || null,
    status: $("plan-status").value
  };
  try {
    if (id) await api("/api/plans/" + id, { method: "PATCH", body: JSON.stringify(body) });
    else await api("/api/plans", { method: "POST", body: JSON.stringify(body) });
    $("plan-dialog").close();
    await loadWorkspace();
    toast(id ? "Plan updated." : "Plan created.");
  } catch (error) {
    showMessage($("plan-error"), error.message);
  }
});

document.addEventListener("click", async (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) switchView(viewButton.dataset.view);

  const closeButton = event.target.closest("[data-close]");
  if (closeButton) $(closeButton.dataset.close).close();

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;

  const { action, id } = actionButton.dataset;
  try {
    if (action === "toggle-task") {
      const task = state.tasks.find((item) => item.id === id);
      await api("/api/tasks/" + id, { method: "PATCH", body: JSON.stringify({ completed: !task.completed }) });
      await loadWorkspace();
    }
    if (action === "edit-task") openTask(state.tasks.find((item) => item.id === id));
    if (action === "delete-task" && confirm("Delete this task?")) {
      await api("/api/tasks/" + id, { method: "DELETE" });
      await loadWorkspace();
      toast("Task deleted.");
    }
    if (action === "edit-plan") openPlan(state.plans.find((item) => item.id === id));
    if (action === "delete-plan" && confirm("Delete this plan?")) {
      await api("/api/plans/" + id, { method: "DELETE" });
      await loadWorkspace();
      toast("Plan deleted.");
    }
  } catch (error) {
    toast(error.message);
  }
});

$("task-search").addEventListener("input", renderTasks);
$("task-filter").addEventListener("change", renderTasks);
$("plan-search").addEventListener("input", renderPlans);
$("plan-filter").addEventListener("change", renderPlans);

document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => $(button.dataset.close).close()));

initialize().catch((error) => showMessage($("auth-message"), error.message));
