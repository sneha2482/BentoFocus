const USERS_KEY = "bentofocus_users";
const SESSION_KEY = "bentofocus_current_user";
const RADIUS = 82;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const defaultState = {
  theme: "midnight",
  mode: "work",
  totalSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  tasks: [
    { id: 1, title: "Write core timer & storage logic", done: false, active: true },
    { id: 2, title: "Test responsive layout on mobile", done: false, active: false }
  ],
  stats: {
    sessions: 0,
    focusMinutes: 0,
    streak: 1
  }
};

let currentUser = JSON.parse(localStorage.getItem(SESSION_KEY)) || null;
let authMode = "login"; // "login" | "signup"

function getStorageKey() {
  return currentUser ? `bentofocus_data_${currentUser.email}` : "bentofocus_guest";
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(getStorageKey()));
    return saved
      ? { ...defaultState, ...saved, stats: { ...defaultState.stats, ...saved.stats } }
      : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(getStorageKey(), JSON.stringify(state));
}

let state = loadState();
let timerId = null;

// Dashboard DOM refs
const timeDisplay = document.getElementById("time-display");
const sessionLabel = document.getElementById("session-label");
const activeTaskLabel = document.getElementById("active-task-label");
const ringProgress = document.getElementById("ring-progress");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const resetBtn = document.getElementById("reset-btn");
const modeButtons = document.querySelectorAll(".mode-btn[data-mode]");
const themeToggle = document.getElementById("theme-toggle");
const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskList = document.getElementById("task-list");
const taskCounter = document.getElementById("task-counter");
const statSessions = document.getElementById("stat-sessions");
const statMinutes = document.getElementById("stat-minutes");
const statCompletedTasks = document.getElementById("stat-completed-tasks");
const streakCount = document.getElementById("streak-count");
const clockGreeting = document.getElementById("clock-greeting");

// Auth DOM refs
const authModal = document.getElementById("auth-modal");
const authForm = document.getElementById("auth-form");
const tabLogin = document.getElementById("tab-login");
const tabSignup = document.getElementById("tab-signup");
const authTitle = document.getElementById("auth-title");
const authSubtitle = document.getElementById("auth-subtitle");
const nameFieldGroup = document.getElementById("name-field-group");
const authNameInput = document.getElementById("auth-name");
const authEmailInput = document.getElementById("auth-email");
const authPasswordInput = document.getElementById("auth-password");
const authError = document.getElementById("auth-error");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const guestBtn = document.getElementById("guest-btn");
const openAuthBtn = document.getElementById("open-auth-btn");
const userBadge = document.getElementById("user-badge");
const userEmailDisplay = document.getElementById("user-email-display");
const logoutBtn = document.getElementById("logout-btn");

ringProgress.style.strokeDasharray = CIRCUMFERENCE;

function updateClock() {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  const userName = currentUser ? `, ${currentUser.name}` : "";
  clockGreeting.textContent = `${timeStr} · ${dateStr} — ${greeting}${userName}. Let's focus.`;
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function renderTimer() {
  const formatted = formatTime(state.remainingSeconds);
  timeDisplay.textContent = formatted;
  document.title = timerId ? `(${formatted}) BentoFocus` : "BentoFocus";

  const progress = state.totalSeconds > 0 ? state.remainingSeconds / state.totalSeconds : 0;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  const labels = {
    work: "WORK SESSION",
    short: "SHORT BREAK",
    long: "LONG BREAK"
  };
  sessionLabel.textContent = labels[state.mode] || "FOCUS";

  modeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === state.mode);
  });

  const activeTask = state.tasks.find((t) => t.active && !t.done);
  activeTaskLabel.textContent = activeTask ? `Active: ${activeTask.title}` : "No active task selected";
}

function completeSession() {
  clearInterval(timerId);
  timerId = null;

  if (state.mode === "work") {
    const completedMins = Math.round(state.totalSeconds / 60);
    state.stats.sessions += 1;
    state.stats.focusMinutes += completedMins;
  }

  state.remainingSeconds = state.totalSeconds;
  saveState();
  renderTimer();
  renderStats();
}

function startTimer() {
  if (timerId) return;
  timerId = setInterval(() => {
    if (state.remainingSeconds > 0) {
      state.remainingSeconds -= 1;
      renderTimer();
    } else {
      completeSession();
    }
  }, 1000);
  renderTimer();
}

function pauseTimer() {
  clearInterval(timerId);
  timerId = null;
  renderTimer();
}

function resetTimer() {
  pauseTimer();
  state.remainingSeconds = state.totalSeconds;
  saveState();
  renderTimer();
}

function setMode(mode, minutes) {
  pauseTimer();
  state.mode = mode;
  state.totalSeconds = minutes * 60;
  state.remainingSeconds = minutes * 60;
  saveState();
  renderTimer();
}

function renderTasks() {
  taskList.innerHTML = "";
  let doneCount = 0;

  state.tasks.forEach((task) => {
    if (task.done) doneCount += 1;

    const li = document.createElement("li");
    li.className = `task-item ${task.active && !task.done ? "active-task" : ""}`;

    const left = document.createElement("div");
    left.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      if (task.done) task.active = false;
      saveState();
      renderTasks();
      renderTimer();
      renderStats();
    });

    const title = document.createElement("span");
    title.className = `task-title ${task.done ? "done" : ""}`;
    title.textContent = task.title;

    left.append(checkbox, title);

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "6px";

    if (!task.done) {
      const activeBtn = document.createElement("button");
      activeBtn.className = "mini-btn";
      activeBtn.type = "button";
      activeBtn.textContent = task.active ? "Active" : "Focus";
      activeBtn.addEventListener("click", () => {
        state.tasks.forEach((t) => (t.active = t.id === task.id));
        saveState();
        renderTasks();
        renderTimer();
      });
      actions.appendChild(activeBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.className = "mini-btn";
    delBtn.type = "button";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
      saveState();
      renderTasks();
      renderTimer();
      renderStats();
    });
    actions.appendChild(delBtn);

    li.append(left, actions);
    taskList.appendChild(li);
  });

  taskCounter.textContent = `${doneCount}/${state.tasks.length} done`;
}

function renderStats() {
  const doneCount = state.tasks.filter((t) => t.done).length;
  statSessions.textContent = state.stats.sessions;
  statMinutes.textContent = state.stats.focusMinutes;
  statCompletedTasks.textContent = doneCount;
  streakCount.textContent = state.stats.streak;
}

// Ambient noise generator using Web Audio API
const soundListEl = document.getElementById("sound-list");
const soundPresets = [
  { id: "rain", label: "🌧️ Rain", type: "pink" },
  { id: "cafe", label: "☕ Cafe Hum", type: "brown" },
  { id: "forest", label: "🌲 Forest Breeze", type: "white" }
];

let audioCtx = null;
const activeSounds = {};

function createNoiseNode(ctx, type) {
  const bufferSize = 2 * ctx.sampleRate;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;

  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (type === "white") {
      data[i] = white * 0.12;
    } else if (type === "brown") {
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 0.8;
    } else {
      data[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = data[i];
      data[i] *= 0.45;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const gain = ctx.createGain();
  gain.gain.value = 0.5;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  return { src, gain };
}

function renderSounds() {
  soundPresets.forEach((preset) => {
    const row = document.createElement("div");
    row.className = "sound-row";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sound-toggle";
    btn.textContent = preset.label;

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "1";
    slider.step = "0.05";
    slider.value = "0.5";

    btn.addEventListener("click", () => {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();

      if (activeSounds[preset.id]) {
        activeSounds[preset.id].src.stop();
        delete activeSounds[preset.id];
        btn.classList.remove("playing");
      } else {
        const node = createNoiseNode(audioCtx, preset.type);
        node.gain.gain.value = Number(slider.value);
        activeSounds[preset.id] = node;
        btn.classList.add("playing");
      }
    });

    slider.addEventListener("input", () => {
      if (activeSounds[preset.id]) {
        activeSounds[preset.id].gain.gain.value = Number(slider.value);
      }
    });

    row.append(btn, slider);
    soundListEl.appendChild(row);
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  state.theme = theme;
  saveState();
}

// Auth logic
function setAuthMode(mode) {
  authMode = mode;
  authError.classList.add("hidden");
  tabLogin.classList.toggle("active", mode === "login");
  tabSignup.classList.toggle("active", mode === "signup");
  nameFieldGroup.classList.toggle("hidden", mode === "login");
  authTitle.textContent = mode === "login" ? "Welcome back to BentoFocus" : "Create your BentoFocus account";
  authSubtitle.textContent =
    mode === "login"
      ? "Sign in with your email to load your focus dashboard."
      : "Save your focus streaks, tasks, and theme locally.";
  authSubmitBtn.textContent = mode === "login" ? "Sign In" : "Create Account";
}

function renderAuthUI() {
  if (currentUser) {
    authModal.classList.add("hidden");
    openAuthBtn.classList.add("hidden");
    userBadge.classList.remove("hidden");
    userEmailDisplay.textContent = currentUser.email;
  } else {
    openAuthBtn.classList.remove("hidden");
    userBadge.classList.add("hidden");
  }
}

function switchAccount(user) {
  pauseTimer();
  currentUser = user;
  if (user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
  state = loadState();
  applyTheme(state.theme);
  updateClock();
  renderTimer();
  renderTasks();
  renderStats();
  renderAuthUI();
}

tabLogin.addEventListener("click", () => setAuthMode("login"));
tabSignup.addEventListener("click", () => setAuthMode("signup"));

openAuthBtn.addEventListener("click", () => {
  setAuthMode("login");
  authModal.classList.remove("hidden");
});

guestBtn.addEventListener("click", () => {
  authModal.classList.add("hidden");
});

logoutBtn.addEventListener("click", () => {
  switchAccount(null);
  authModal.classList.remove("hidden");
});

authForm.addEventListener("submit", (e) => {
  e.preventDefault();
  authError.classList.add("hidden");

  const email = authEmailInput.value.trim().toLowerCase();
  const password = authPasswordInput.value;
  const name = authNameInput.value.trim() || email.split("@")[0];
  const users = JSON.parse(localStorage.getItem(USERS_KEY)) || {};

  if (authMode === "signup") {
    if (users[email]) {
      authError.textContent = "An account with this email already exists. Try signing in.";
      authError.classList.remove("hidden");
      return;
    }
    users[email] = { name, email, password };
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    authForm.reset();
    switchAccount({ name, email });
  } else {
    const existing = users[email];
    if (!existing || existing.password !== password) {
      authError.textContent = "Invalid email or password. If you're new, click Create Account.";
      authError.classList.remove("hidden");
      return;
    }
    authForm.reset();
    switchAccount({ name: existing.name, email: existing.email });
  }
});

// Dashboard Event Listeners
startBtn.addEventListener("click", startTimer);
pauseBtn.addEventListener("click", pauseTimer);
resetBtn.addEventListener("click", resetTimer);

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => setMode(btn.dataset.mode, Number(btn.dataset.minutes)));
});

themeToggle.addEventListener("click", () => {
  applyTheme(state.theme === "midnight" ? "light" : "midnight");
});

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;
  state.tasks.unshift({
    id: Date.now(),
    title,
    done: false,
    active: state.tasks.every((t) => t.done)
  });
  taskInput.value = "";
  saveState();
  renderTasks();
  renderTimer();
  renderStats();
});

// Init
applyTheme(state.theme);
updateClock();
setInterval(updateClock, 15000);
renderTimer();
renderTasks();
renderStats();
renderSounds();
renderAuthUI();



function createNoiseNode(ctx, type) {
  const bufferSize = 2 * ctx.sampleRate;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;

  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (type === "white") {
      data[i] = white * 0.35;
    } else if (type === "brown") {
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 1.8;
    } else {
      data[i] = (lastOut + 0.1 * white) / 1.1;
      lastOut = data[i];
      data[i] *= 1.2;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const gain = ctx.createGain();
  gain.gain.value = 0.6;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  return { src, gain };
}

function renderSounds() {
  soundPresets.forEach((preset) => {
    const row = document.createElement("div");
    row.className = "sound-row";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sound-toggle";
    btn.textContent = preset.label;

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "1";
    slider.step = "0.05";
    slider.value = "0.6";

    function startSound() {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();

      if (!activeSounds[preset.id]) {
        const node = createNoiseNode(audioCtx, preset.type);
        node.gain.gain.value = Number(slider.value);
        activeSounds[preset.id] = node;
        btn.classList.add("playing");
      }
    }

    function stopSound() {
      if (activeSounds[preset.id]) {
        activeSounds[preset.id].src.stop();
        delete activeSounds[preset.id];
        btn.classList.remove("playing");
      }
    }

    btn.addEventListener("click", () => {
      if (activeSounds[preset.id]) {
        stopSound();
      } else {
        if (Number(slider.value) === 0) slider.value = "0.6";
        startSound();
      }
    });

    slider.addEventListener("input", () => {
      const vol = Number(slider.value);
      if (vol === 0) {
        stopSound();
      } else {
        startSound();
        activeSounds[preset.id].gain.gain.value = vol;
      }
    });

    row.append(btn, slider);
    soundListEl.appendChild(row);
  });
}