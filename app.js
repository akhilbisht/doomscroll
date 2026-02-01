const STORAGE_KEYS = {
  checkins: "mindshift.checkins",
  schedule: "mindshift.schedule",
  settings: "mindshift.settings",
  chat: "mindshift.chat",
};

const DEFAULT_RESETS = [
  {
    title: "2-minute breathing",
    detail: "Inhale 4s, hold 4s, exhale 6s. Repeat 6 times.",
  },
  {
    title: "Posture reset",
    detail: "Roll shoulders back, chin tucked, feet grounded.",
  },
  {
    title: "Eye relief",
    detail: "20-20-20: Look 20 feet away for 20 seconds.",
  },
  {
    title: "Hydration check",
    detail: "Drink a glass of water before your next coffee.",
  },
  {
    title: "Micro walk",
    detail: "Stand up and take 25 slow steps.",
  },
  {
    title: "Meeting decompression",
    detail: "Write 1 line: what matters next. Close the loop.",
  },
];

const DEFAULT_SETTINGS = {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4.1-mini",
  mockMode: true,
};

const SHUTDOWN_STEPS = [
  "List the top 1-2 outcomes from today.",
  "Write the first task for tomorrow.",
  "Close work tabs and mute work notifications.",
  "Do one calming action: breath, stretch, or walk.",
];

const elements = {
  checkinForm: document.getElementById("checkin-form"),
  scheduleForm: document.getElementById("schedule-form"),
  scheduleList: document.getElementById("schedule-list"),
  forecast: document.getElementById("forecast-result"),
  resetActions: document.getElementById("reset-actions"),
  shutdownBtn: document.getElementById("shutdown-btn"),
  shutdownSteps: document.getElementById("shutdown-steps"),
  insightPanel: document.getElementById("insight-panel"),
  chatForm: document.getElementById("chat-form"),
  chatWindow: document.getElementById("chat-window"),
  settingsPanel: document.getElementById("settings-panel"),
  openSettings: document.getElementById("open-settings"),
  closeSettings: document.getElementById("close-settings"),
  settingsForm: document.getElementById("settings-form"),
  installBtn: document.getElementById("install-btn"),
};

const state = {
  checkins: [],
  schedule: [],
  chat: [],
  settings: { ...DEFAULT_SETTINGS },
  deferredPrompt: null,
};

const loadState = () => {
  state.checkins = JSON.parse(localStorage.getItem(STORAGE_KEYS.checkins) || "[]");
  state.schedule = JSON.parse(localStorage.getItem(STORAGE_KEYS.schedule) || "[]");
  state.chat = JSON.parse(localStorage.getItem(STORAGE_KEYS.chat) || "[]");
  state.settings = {
    ...DEFAULT_SETTINGS,
    ...(JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || "{}")),
  };
};

const saveState = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const renderResets = () => {
  elements.resetActions.innerHTML = "";
  DEFAULT_RESETS.forEach((reset) => {
    const card = document.createElement("div");
    card.className = "chip";
    card.innerHTML = `
      <strong>${reset.title}</strong>
      <span class="subtle">${reset.detail}</span>
      <button class="secondary-btn">Log completed</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      addChatMessage(
        "bot",
        `Nice work. "${reset.title}" is logged. Small resets build big resilience.`
      );
    });
    elements.resetActions.appendChild(card);
  });
};

const renderSchedule = () => {
  elements.scheduleList.innerHTML = "";
  if (!state.schedule.length) {
    elements.scheduleList.innerHTML = "<li>No windows added yet.</li>";
    elements.forecast.innerHTML =
      "<p>No forecast yet. Add a window to see guidance.</p>";
    return;
  }

  state.schedule.forEach((item, index) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span>${item.label || "Focus window"}: ${item.start} - ${item.end}</span>
      <button data-index="${index}" class="ghost-btn">Remove</button>
    `;
    li.querySelector("button").addEventListener("click", (event) => {
      const idx = Number(event.currentTarget.dataset.index);
      state.schedule.splice(idx, 1);
      saveState(STORAGE_KEYS.schedule, state.schedule);
      renderSchedule();
      renderForecast();
    });
    elements.scheduleList.appendChild(li);
  });

  renderForecast();
};

const renderForecast = () => {
  if (!state.schedule.length) {
    return;
  }

  const sorted = [...state.schedule].sort((a, b) =>
    a.start.localeCompare(b.start)
  );
  const peak = sorted[0];
  const guidance = `Your earliest busy window is ${peak.start} - ${peak.end}. Try a 2-minute reset at ${
    peak.start
  } minus 10 minutes, and hydrate right after.`;
  elements.forecast.innerHTML = `<p>${guidance}</p>`;
};

const renderInsights = () => {
  if (!state.checkins.length) {
    elements.insightPanel.innerHTML =
      "<p>No check-ins yet. Your weekly insight appears here.</p>";
    return;
  }

  const last7 = state.checkins.slice(-7);
  const avgEnergy =
    last7.reduce((sum, entry) => sum + Number(entry.energy), 0) / last7.length;
  const avgStress =
    last7.reduce((sum, entry) => sum + Number(entry.stress), 0) / last7.length;
  const moodCounts = last7.reduce((acc, entry) => {
    acc[entry.mood] = (acc[entry.mood] || 0) + 1;
    return acc;
  }, {});
  const topMood = Object.keys(moodCounts).sort(
    (a, b) => moodCounts[b] - moodCounts[a]
  )[0];

  elements.insightPanel.innerHTML = `
    <div><strong>Average energy:</strong> ${avgEnergy.toFixed(1)} / 10</div>
    <div><strong>Average stress:</strong> ${avgStress.toFixed(1)} / 10</div>
    <div><strong>Most common mood:</strong> ${topMood}</div>
    <div class="subtle">Tip: Try one micro-reset before your first busy window.</div>
  `;
};

const renderChat = () => {
  elements.chatWindow.innerHTML = "";
  state.chat.forEach((message) => {
    addChatBubble(message.role, message.content);
  });
};

const addChatBubble = (role, content) => {
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role === "user" ? "user" : "bot"}`;
  bubble.textContent = content;
  elements.chatWindow.appendChild(bubble);
  elements.chatWindow.scrollTop = elements.chatWindow.scrollHeight;
};

const addChatMessage = (role, content) => {
  state.chat.push({ role, content });
  if (state.chat.length > 12) {
    state.chat.shift();
  }
  saveState(STORAGE_KEYS.chat, state.chat);
  renderChat();
};

const renderShutdown = () => {
  elements.shutdownSteps.innerHTML = "";
  SHUTDOWN_STEPS.forEach((step, index) => {
    const row = document.createElement("label");
    row.className = "row";
    row.innerHTML = `
      <input type="checkbox" data-step="${index}" />
      <span>${step}</span>
    `;
    elements.shutdownSteps.appendChild(row);
  });
};

const getSettings = () => ({ ...state.settings });

const applySettingsToForm = () => {
  elements.settingsForm.baseUrl.value = state.settings.baseUrl;
  elements.settingsForm.apiKey.value = state.settings.apiKey;
  elements.settingsForm.model.value = state.settings.model;
  elements.settingsForm.mockMode.checked = state.settings.mockMode;
};

const openSettings = () => {
  elements.settingsPanel.classList.add("active");
  elements.settingsPanel.setAttribute("aria-hidden", "false");
};

const closeSettings = () => {
  elements.settingsPanel.classList.remove("active");
  elements.settingsPanel.setAttribute("aria-hidden", "true");
};

const mockAiResponse = (prompt) => {
  const hints = [
    "Try a 2-minute breath reset before your next call.",
    "Write a 1-line boundary script and paste it in chat.",
    "Stand up, roll your shoulders, and drink water.",
    "Pick one thing you can control right now.",
  ];
  return `I hear you. ${hints[Math.floor(Math.random() * hints.length)]} If you want, tell me when your next meeting is.`;
};

const buildSystemPrompt = () => `
You are an AI mental wellness coach for India IT professionals.
Offer brief, practical suggestions for stress regulation, boundaries,
and micro-recovery rituals. Avoid clinical diagnosis. Keep responses
under 120 words. Always include one small action step.
`;

const callOpenAi = async (prompt) => {
  const settings = getSettings();
  if (!settings.apiKey || settings.mockMode) {
    return mockAiResponse(prompt);
  }

  const response = await fetch(`${settings.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      messages: [
        { role: "system", content: buildSystemPrompt() },
        { role: "user", content: prompt },
      ],
      temperature: 0.6,
      max_tokens: 220,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI request failed (${response.status})`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || mockAiResponse(prompt);
};

const registerServiceWorker = () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
};

const setupInstallPrompt = () => {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredPrompt = event;
    elements.installBtn.hidden = false;
  });

  elements.installBtn.addEventListener("click", async () => {
    if (!state.deferredPrompt) return;
    state.deferredPrompt.prompt();
    await state.deferredPrompt.userChoice;
    state.deferredPrompt = null;
    elements.installBtn.hidden = true;
  });
};

elements.checkinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.checkinForm);
  const entry = {
    id: Date.now(),
    date: new Date().toISOString(),
    mood: formData.get("mood"),
    energy: formData.get("energy"),
    stress: formData.get("stress"),
    note: formData.get("note"),
  };
  state.checkins.push(entry);
  saveState(STORAGE_KEYS.checkins, state.checkins);
  renderInsights();
  elements.checkinForm.reset();
  addChatMessage(
    "bot",
    "Check-in saved. Consider a short reset before your next task."
  );
});

elements.scheduleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.scheduleForm);
  const item = {
    label: formData.get("label"),
    start: formData.get("start"),
    end: formData.get("end"),
  };
  state.schedule.push(item);
  saveState(STORAGE_KEYS.schedule, state.schedule);
  elements.scheduleForm.reset();
  renderSchedule();
});

elements.shutdownBtn.addEventListener("click", () => {
  renderShutdown();
});

elements.chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(elements.chatForm);
  const prompt = formData.get("prompt");
  addChatMessage("user", prompt);
  elements.chatForm.reset();

  try {
    const reply = await callOpenAi(prompt);
    addChatMessage("bot", reply);
  } catch (error) {
    addChatMessage(
      "bot",
      "Sorry, the AI request failed. Check your API settings."
    );
  }
});

elements.openSettings.addEventListener("click", openSettings);
elements.closeSettings.addEventListener("click", closeSettings);

elements.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.settingsForm);
  state.settings = {
    baseUrl: formData.get("baseUrl") || DEFAULT_SETTINGS.baseUrl,
    apiKey: formData.get("apiKey") || "",
    model: formData.get("model") || DEFAULT_SETTINGS.model,
    mockMode: formData.get("mockMode") === "on",
  };
  saveState(STORAGE_KEYS.settings, state.settings);
  closeSettings();
});

loadState();
renderResets();
renderSchedule();
renderInsights();
renderChat();
applySettingsToForm();
registerServiceWorker();
setupInstallPrompt();
