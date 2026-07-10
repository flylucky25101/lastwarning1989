(function () {
  "use strict";

  var SAVE_VERSION = 1;
  var SAVE_KEY = "last_alert_1989_save_v1";
  var META_KEY = "last_alert_1989_meta_v1";
  var SHIFT_SECONDS = 3 * 60 * 60;
  var START_MINUTES = 21 * 60;
  var TICK_SECONDS = 30;

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var clamp = function (value, min, max) { return Math.max(min, Math.min(max, value)); };
  var deepClone = function (value) { return JSON.parse(JSON.stringify(value)); };
  var DATA = window.GAME_DATA || {};

  var DEFAULT_SETTINGS = {
    volume: 60,
    soundEnabled: true,
    scanlines: true,
    shake: true,
    highContrast: false,
    textSpeed: "normal",
    fontSize: "normal",
    autoSave: true,
    tutorialReplay: false,
    muted: false
  };

  var DEFAULT_META = {
    version: SAVE_VERSION,
    settings: deepClone(DEFAULT_SETTINGS),
    unlockedRecords: [],
    unlockedEndings: [],
    loopUnlocked: false,
    tutorialSeen: false,
    openingSeen: false,
    totalRuns: 0,
    loopNotes: [],
    best: null
  };

  var FALLBACK_REGIONS = {
    north: { name: "북부 산림지대", short: "북부", icon: "♠" },
    west: { name: "서부 공업지대", short: "서부", icon: "▥" },
    central: { name: "중앙 도심", short: "중앙", icon: "▦" },
    east: { name: "동부 주거지역", short: "동부", icon: "⌂" },
    south: { name: "남부 하천지역", short: "남부", icon: "≈" },
    coast: { name: "해안 항구지역", short: "해안", icon: "⚓" }
  };

  var FALLBACK_DISASTERS = {
    flood: { name: "태풍·집중호우", icon: "≋" },
    fire: { name: "산불", icon: "♨" },
    quake: { name: "지진", icon: "⌁" },
    snow: { name: "폭설·한파", icon: "✣" },
    unknown: { name: "미상", icon: "?" },
    none: { name: "행정 지시", icon: "▤" }
  };

  var STATUS_INFO = {
    normal: { icon: "○", label: "정상", rank: 0 },
    watch: { icon: "△", label: "주의", rank: 1 },
    warning: { icon: "◇", label: "경계", rank: 2 },
    advisory: { icon: "▣", label: "대피 권고", rank: 3 },
    emergency: { icon: "!", label: "긴급 대피", rank: 4 },
    offline: { icon: "×", label: "통신 두절", rank: 5 }
  };

  var TYPE_INFO = {
    phone: { icon: "☎", label: "주민 전화", sound: "phone" },
    fax: { icon: "▤", label: "팩스", sound: "fax" },
    radio: { icon: "⌁", label: "무전", sound: "radio" },
    directive: { icon: "!", label: "간부 지시", sound: "directive" },
    hospital: { icon: "+", label: "병원 연락", sound: "phone" },
    report: { icon: "▥", label: "보고서", sound: "fax" },
    weather: { icon: "≋", label: "기상 정보", sound: "fax" },
    reporter: { icon: "◆", label: "현장 기자", sound: "radio" },
    watch: { icon: "△", label: "산림 감시소", sound: "radio" },
    tape: { icon: "◉", label: "기록 테이프", sound: "radio" }
  };

  var TUTORIAL_STEPS = [
    { trigger: "start", text: "첫 단독 근무입니다. 근무 시계는 실제 1초마다 30초씩 흐릅니다. 먼저 수신 회선이 열릴 때까지 조정실을 살펴보세요." },
    { trigger: "receive", text: "새 정보가 도착했습니다. 왼쪽 수신함에서 점멸하는 항목을 선택하세요. PC에서는 숫자키로도 고를 수 있습니다." },
    { trigger: "selectIntel", text: "원문뿐 아니라 출처의 과거 기록, 시각, 다른 제보와의 일치 여부를 함께 보세요. 내부 신뢰도 숫자는 공개되지 않습니다." },
    { trigger: "selectRegion", text: "지도에서 신고 지역을 선택하면 지금까지 모인 정보와 경보 이력을 확인할 수 있습니다. 색뿐 아니라 아이콘과 테두리도 상태를 나타냅니다." },
    { trigger: "verify", text: "추가 확인에는 근무 시간 20초가 듭니다. 모든 내용을 확인할 수는 없으므로, 모순이 큰 정보에 시간을 쓰는 편이 좋습니다." },
    { trigger: "broadcast", text: "경보는 상황·대상·행동 지침 세 조각을 조합해 발령합니다. 지역과 재난에 맞는 명확한 문구가 피해를 줄입니다." },
    { trigger: "hold", text: "보류한 제보는 나중에 다시 처리할 수 있지만, 근무가 끝날 때까지 남은 실제 재난은 피해로 이어집니다." },
    { trigger: "dayReport", text: "근무 종료 보고서에는 수치뿐 아니라 지역별 결과와 주요 판단이 남습니다. 이 기록은 다음 날 사건에도 영향을 줍니다." }
  ];

  var meta = loadMeta();
  var state = null;
  var currentFilter = "all";
  var currentArchiveFilter = "all";
  var timerId = null;
  var openingTimer = null;
  var pendingConfirm = null;
  var modalReturnFocus = null;
  var broadcastDraft = { intent: null, situation: null, target: null, instruction: null };
  var regionMapCache = null;
  var disasterMapCache = null;

  function safeParse(raw, fallback) {
    if (!raw) return deepClone(fallback);
    try {
      var value = JSON.parse(raw);
      return value && typeof value === "object" ? value : deepClone(fallback);
    } catch (error) {
      return deepClone(fallback);
    }
  }

  function loadMeta() {
    var raw = null;
    try { raw = localStorage.getItem(META_KEY); } catch (error) { raw = null; }
    var stored = safeParse(raw, DEFAULT_META);
    return {
      version: SAVE_VERSION,
      settings: sanitizeSettings(stored.settings),
      unlockedRecords: Array.isArray(stored.unlockedRecords) ? stored.unlockedRecords.filter(function (id, index, list) { return typeof id === "string" && list.indexOf(id) === index; }) : [],
      unlockedEndings: Array.isArray(stored.unlockedEndings) ? stored.unlockedEndings.filter(function (id, index, list) { return typeof id === "string" && list.indexOf(id) === index; }) : [],
      loopUnlocked: Boolean(stored.loopUnlocked),
      tutorialSeen: Boolean(stored.tutorialSeen),
      openingSeen: Boolean(stored.openingSeen),
      totalRuns: Number(stored.totalRuns) || 0,
      loopNotes: Array.isArray(stored.loopNotes) ? stored.loopNotes : [],
      best: stored.best && typeof stored.best === "object" ? stored.best : null
    };
  }

  function sanitizeSettings(value) {
    var source = value && typeof value === "object" ? value : {};
    var result = Object.assign({}, DEFAULT_SETTINGS);
    var volume = Number(source.volume);
    if (Number.isFinite(volume)) result.volume = clamp(volume, 0, 100);
    ["soundEnabled", "scanlines", "shake", "highContrast", "autoSave", "tutorialReplay", "muted"].forEach(function (key) {
      if (typeof source[key] === "boolean") result[key] = source[key];
    });
    if (["slow", "normal", "fast", "instant"].indexOf(source.textSpeed) !== -1) result.textSpeed = source.textSpeed;
    if (["small", "normal", "large"].indexOf(source.fontSize) !== -1) result.fontSize = source.fontSize;
    return result;
  }

  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (error) { /* Storage can be unavailable; play continues. */ }
  }

  function loadGame() {
    var raw;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (error) { return null; }
    if (!raw) return null;
    var parsed = safeParse(raw, null);
    if (!parsed || parsed.version !== SAVE_VERSION || !parsed.state) return null;
    return normalizeState(parsed.state);
  }

  function saveGame(force) {
    if (!state || (!force && !meta.settings.autoSave)) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, savedAt: Date.now(), state: state }));
      updateContinueButton();
    } catch (error) {
      toast("저장 공간에 접근할 수 없습니다. 현재 플레이는 계속할 수 있습니다.", "warning");
    }
  }

  function hasSave() {
    try {
      var parsed = safeParse(localStorage.getItem(SAVE_KEY), null);
      return Boolean(parsed && parsed.version === SAVE_VERSION && parsed.state && !parsed.state.completed);
    } catch (error) { return false; }
  }

  function makeRegionState() {
    var result = {};
    Object.keys(regions()).forEach(function (id) {
      result[id] = { status: "normal", damage: 0, alerts: [], intel: [], rescued: false };
    });
    return result;
  }

  function createState(mode) {
    var initial = (DATA.meta && DATA.meta.initialStats) || {};
    return {
      version: SAVE_VERSION,
      mode: mode || "normal",
      day: 1,
      gameSeconds: 0,
      phase: "shift",
      paused: false,
      completed: false,
      metrics: { trust: Number(initial.trust == null ? 65 : initial.trust), reputation: Number(initial.reputation == null ? 60 : initial.reputation), damage: Number(initial.damage || 0), fatigue: Number(initial.fatigue == null ? 8 : initial.fatigue) },
      communications: "stable",
      regions: makeRegionState(),
      delivered: [],
      inbox: [],
      decisions: {},
      flags: {
        localAlerts: 0,
        globalAlerts: 0,
        correctAlerts: 0,
        falseAlerts: 0,
        missedTrue: 0,
        correctFalse: 0,
        verifications: 0,
        dispatches: 0,
        holds: 0,
        directorCompliance: 0,
        directorDefiance: 0,
        clearBroadcasts: 0,
        loopEvidence: 0,
        accurateDecisions: 0
      },
      memos: {},
      currentEventId: null,
      selectedRegion: "central",
      preparedBroadcast: null,
      dayReports: [],
      history: [],
      tutorial: { active: !meta.tutorialSeen || meta.settings.tutorialReplay, index: 0, waiting: false },
      memoryNotes: mode === "loop" ? meta.loopNotes.slice(0, 8) : [],
      endingId: null
    };
  }

  function normalizeState(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return createState("normal");
    var fresh = createState(value && value.mode === "loop" ? "loop" : "normal");
    var defaultMetrics = deepClone(fresh.metrics);
    var normalized = Object.assign(fresh, value || {});
    normalized.metrics = Object.assign(fresh.metrics, value.metrics || {});
    ["trust", "reputation", "damage", "fatigue"].forEach(function (key) {
      var numeric = Number(normalized.metrics[key]);
      normalized.metrics[key] = Number.isFinite(numeric) ? clamp(numeric, 0, 100) : defaultMetrics[key];
    });
    normalized.day = clamp(Math.round(Number(value.day) || 1), 1, 7);
    normalized.gameSeconds = clamp(Number(value.gameSeconds) || 0, 0, SHIFT_SECONDS);
    normalized.phase = ["shift", "report", "ending"].indexOf(value.phase) !== -1 ? value.phase : "shift";
    normalized.flags = Object.assign(fresh.flags, value.flags || {});
    normalized.regions = Object.assign(fresh.regions, value.regions || {});
    Object.keys(fresh.regions).forEach(function (id) {
      normalized.regions[id] = Object.assign(fresh.regions[id], normalized.regions[id] || {});
      var regionalDamage = Number(normalized.regions[id].damage);
      normalized.regions[id].damage = Number.isFinite(regionalDamage) ? clamp(regionalDamage, 0, 100) : 0;
      if (!STATUS_INFO[normalized.regions[id].status]) normalized.regions[id].status = "normal";
      if (!Array.isArray(normalized.regions[id].alerts)) normalized.regions[id].alerts = [];
      if (!Array.isArray(normalized.regions[id].intel)) normalized.regions[id].intel = [];
    });
    normalized.delivered = Array.isArray(value.delivered) ? value.delivered : [];
    normalized.inbox = Array.isArray(value.inbox) ? value.inbox : [];
    normalized.decisions = value.decisions && typeof value.decisions === "object" ? value.decisions : {};
    normalized.memos = value.memos && typeof value.memos === "object" ? value.memos : {};
    normalized.dayReports = Array.isArray(value.dayReports) ? value.dayReports : [];
    normalized.history = Array.isArray(value.history) ? value.history : [];
    normalized.tutorial = Object.assign(fresh.tutorial, value.tutorial || {});
    return normalized;
  }

  function regions() {
    if (regionMapCache) return regionMapCache;
    if (Array.isArray(DATA.regions)) {
      regionMapCache = DATA.regions.reduce(function (map, item) { map[item.id] = item; return map; }, {});
    } else regionMapCache = DATA.regions || FALLBACK_REGIONS;
    return regionMapCache;
  }
  function disasters() {
    if (disasterMapCache) return disasterMapCache;
    if (Array.isArray(DATA.disasters)) {
      disasterMapCache = DATA.disasters.reduce(function (map, item) { map[item.id] = item; return map; }, {});
    } else disasterMapCache = DATA.disasters || FALLBACK_DISASTERS;
    return disasterMapCache;
  }
  function events() { return Array.isArray(DATA.events) ? DATA.events : []; }
  function archiveRecords() { return Array.isArray(DATA.archive) ? DATA.archive : (Array.isArray(DATA.records) ? DATA.records : []); }

  function regionName(id) {
    if (id === "citywide" || id === "all") return "동부권 전 지역";
    var item = regions()[id];
    return item ? (item.name || item.label || id) : "전 지역";
  }

  function disasterName(id) {
    var item = disasters()[id] || FALLBACK_DISASTERS[id] || FALLBACK_DISASTERS.unknown;
    return item.name || item.label || id || "미상";
  }

  function eventTimeSeconds(time) {
    if (typeof time === "number") return time;
    var parts = String(time || "21:00").split(":").map(Number);
    var minutes = (parts[0] || 21) * 60 + (parts[1] || 0);
    return Math.max(0, (minutes - START_MINUTES) * 60);
  }

  function clockText(seconds) {
    var total = START_MINUTES * 60 + clamp(Math.floor(seconds), 0, SHIFT_SECONDS);
    var h = Math.floor(total / 3600) % 24;
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    return pad(h) + ":" + pad(m) + ":" + pad(s);
  }

  function pad(value) { return String(value).padStart(2, "0"); }

  function formatRemaining(seconds) {
    var left = Math.max(0, SHIFT_SECONDS - seconds);
    return pad(Math.floor(left / 3600)) + ":" + pad(Math.floor((left % 3600) / 60));
  }

  function campaignDate(day, nextMorning) {
    var base = 16 + Number(day || 1) + (nextMorning ? 1 : 0);
    return "1989.09." + pad(base);
  }

  function showScreen(id) {
    $$(".screen").forEach(function (screen) {
      var active = screen.id === id;
      screen.hidden = !active;
      screen.classList.toggle("is-active", active);
    });
    document.body.dataset.screen = id;
    window.scrollTo(0, 0);
    var activeScreen = $("#" + id);
    var heading = activeScreen && $("h1, h2", activeScreen);
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      window.setTimeout(function () { try { heading.focus({ preventScroll: true }); } catch (error) { heading.focus(); } }, 25);
    }
  }

  function announce(message) {
    var target = $("#liveAnnouncer");
    target.textContent = "";
    window.setTimeout(function () { target.textContent = message; }, 20);
  }

  function toast(message, type) {
    var item = document.createElement("div");
    item.className = "toast " + (type || "info");
    item.innerHTML = "<span>" + (type === "warning" ? "!" : type === "success" ? "✓" : "•") + "</span><p></p>";
    $("p", item).textContent = message;
    $("#toastStack").appendChild(item);
    announce(message);
    window.setTimeout(function () {
      item.classList.add("is-leaving");
      window.setTimeout(function () { item.remove(); }, 280);
    }, 3600);
  }

  var audio = {
    context: null,
    master: null,
    ready: false,
    init: function () {
      if (this.ready) {
        if (this.context && this.context.state === "suspended") this.context.resume();
        return;
      }
      var AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = (meta.settings.volume / 100) * 0.18;
        this.master.connect(this.context.destination);
        this.ready = true;
      } catch (error) { this.ready = false; }
    },
    tone: function (frequency, duration, delay, wave, volume) {
      if (!this.ready || !this.context || !meta.settings.soundEnabled || meta.settings.muted) return;
      var now = this.context.currentTime + (delay || 0);
      var oscillator = this.context.createOscillator();
      var gain = this.context.createGain();
      oscillator.type = wave || "square";
      oscillator.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume || 0.22, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    },
    noise: function (duration, delay, volume) {
      if (!this.ready || !this.context || !meta.settings.soundEnabled || meta.settings.muted) return;
      var length = Math.max(1, Math.floor(this.context.sampleRate * duration));
      var buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      var channel = buffer.getChannelData(0);
      for (var i = 0; i < length; i += 1) channel[i] = (Math.random() * 2 - 1) * (1 - i / length);
      var source = this.context.createBufferSource();
      var gain = this.context.createGain();
      source.buffer = buffer;
      gain.gain.value = volume || 0.12;
      source.connect(gain);
      gain.connect(this.master);
      source.start(this.context.currentTime + (delay || 0));
    },
    play: function (name) {
      if (!this.ready) return;
      if (name === "phone") { this.tone(760, .12, 0); this.tone(620, .12, .15); this.tone(760, .12, .34); this.tone(620, .12, .49); }
      else if (name === "fax") { this.tone(1050, .08, 0, "sawtooth", .12); this.tone(1320, .08, .1, "sawtooth", .12); this.noise(.18, .2, .06); }
      else if (name === "radio") { this.noise(.32, 0, .1); this.tone(410, .1, .08, "square", .1); }
      else if (name === "directive") { this.tone(330, .16, 0); this.tone(330, .16, .22); }
      else if (name === "alert") { this.tone(440, .22, 0, "sawtooth", .25); this.tone(660, .22, .24, "sawtooth", .25); this.tone(880, .28, .48, "sawtooth", .25); }
      else if (name === "error") { this.tone(170, .28, 0, "square", .22); }
      else if (name === "tick") { this.tone(920, .025, 0, "square", .035); }
      else if (name === "ending") { this.noise(.8, 0, .16); this.tone(220, .8, .3, "sine", .18); }
      else if (name === "loop") { this.noise(1.1, 0, .2); this.tone(880, .18, .25, "sine", .2); this.tone(440, .45, .5, "sine", .2); }
      else { this.tone(520, .06, 0, "square", .08); }
    },
    sync: function () {
      if (this.master) this.master.gain.value = (meta.settings.volume / 100) * 0.18;
    }
  };

  function applySettings() {
    var settings = meta.settings;
    document.body.classList.toggle("no-scanlines", !settings.scanlines);
    document.body.classList.toggle("no-shake", !settings.shake);
    document.body.classList.toggle("high-contrast", settings.highContrast);
    document.body.classList.toggle("font-size-small", settings.fontSize === "small");
    document.body.classList.toggle("font-size-large", settings.fontSize === "large");
    $("#muteBtn").textContent = settings.muted ? "×" : "♪";
    $("#muteBtn").setAttribute("aria-label", settings.muted ? "소리 켜기" : "소리 끄기");
    audio.sync();
  }

  function populateSettings() {
    var form = $("#settingsForm");
    Object.keys(meta.settings).forEach(function (key) {
      var field = form.elements[key];
      if (!field) return;
      if (field.type === "checkbox") field.checked = Boolean(meta.settings[key]);
      else field.value = meta.settings[key];
    });
    $("#volumeOutput").textContent = meta.settings.volume + "%";
  }

  function readSettingsForm() {
    var form = $("#settingsForm");
    return {
      volume: Number(form.elements.volume.value),
      soundEnabled: form.elements.soundEnabled.checked,
      scanlines: form.elements.scanlines.checked,
      shake: form.elements.shake.checked,
      highContrast: form.elements.highContrast.checked,
      textSpeed: form.elements.textSpeed.value,
      fontSize: form.elements.fontSize.value,
      autoSave: form.elements.autoSave.checked,
      tutorialReplay: form.elements.tutorialReplay.checked,
      muted: meta.settings.muted
    };
  }

  function updateContinueButton() {
    var button = $("#continueBtn");
    var available = hasSave();
    button.disabled = !available;
    $("small", button).textContent = available ? "저장된 야간 근무 복구" : "저장된 기록 없음";
    var total = archiveRecords().length;
    $("#archiveMenuCount").textContent = "해금 " + knownUnlockedRecordCount() + " / " + total;
    $("#loopBadge").hidden = !meta.loopUnlocked;
  }

  function updateStatusBar() {
    if (!state) return;
    $("#dateDisplay").textContent = campaignDate(state.day, false) + " / " + state.day + "일차" + (state.mode === "loop" ? " / 역전" : "");
    $("#clockDisplay").textContent = clockText(state.gameSeconds);
    $("#remainingDisplay").textContent = "남은 근무 " + formatRemaining(state.gameSeconds);
    setMetric("trust", state.metrics.trust, metricLabel("trust", state.metrics.trust));
    setMetric("reputation", state.metrics.reputation, metricLabel("reputation", state.metrics.reputation));
    setMetric("damage", state.metrics.damage, metricLabel("damage", state.metrics.damage));
    setMetric("fatigue", state.metrics.fatigue, metricLabel("fatigue", state.metrics.fatigue));
    var comm = communicationLabel();
    $("#commsDisplay").textContent = comm.title;
    $("#commsStatus").textContent = comm.detail;
    document.body.classList.toggle("fatigue-high", state.metrics.fatigue >= 72);
    document.body.classList.toggle("comms-bad", state.communications === "poor" || state.communications === "offline");
    $("#endShiftHint").textContent = state.gameSeconds >= SHIFT_SECONDS - 1800 ? "종료 가능" : "23:30 이후 권장";
  }

  function setMetric(name, value, label) {
    var safe = clamp(Math.round(value), 0, 100);
    state.metrics[name] = safe;
    $("#" + name + "Display").textContent = safe;
    $("#" + name + "Status").textContent = label;
    $("#" + name + "Metric").style.setProperty("--meter", safe + "%");
  }

  function metricLabel(name, value) {
    if (name === "trust") return value >= 80 ? "두터운 신뢰" : value >= 60 ? "안정적" : value >= 35 ? "의심 증가" : "불신 확산";
    if (name === "reputation") return value >= 80 ? "경영진 신임" : value >= 60 ? "양호" : value >= 35 ? "내부 경고" : "징계 검토";
    if (name === "damage") return value >= 75 ? "광범위" : value >= 45 ? "심각" : value >= 20 ? "증가 중" : "경미";
    return value >= 80 ? "한계 상태" : value >= 55 ? "판단 부담" : value >= 30 ? "긴장" : "또렷함";
  }

  function communicationLabel() {
    if (state.communications === "offline") return { title: "두절", detail: "일부 지역 응답 없음" };
    if (state.communications === "poor") return { title: "불안정", detail: "잡음·지연 발생" };
    return { title: "정상", detail: "전 회선 연결" };
  }

  function eventById(id) {
    var base = events().find(function (item) { return item.id === id; });
    if (!base) return null;
    var resolved = Object.assign({}, base, {
      clues: Array.isArray(base.clues) ? base.clues.slice() : [],
      matches: Array.isArray(base.matches) ? base.matches.slice() : [],
      conflicts: Array.isArray(base.conflicts) ? base.conflicts.slice() : []
    });
    if (state && state.mode === "loop" && base.loopVariation) {
      var variation = typeof base.loopVariation === "function" ? base.loopVariation(state) : base.loopVariation;
      resolved = Object.assign(resolved, variation || {}, { _base: base });
    }
    if (state && Array.isArray(base.variants)) {
      base.variants.forEach(function (variant) {
        if (!variant || !variantWhenPasses(variant.when)) return;
        resolved = Object.assign(resolved, variant);
        if (variant.messageAppend) resolved.message = String(resolved.message || "") + variant.messageAppend;
        if (Array.isArray(variant.cluesAdd)) resolved.clues = (resolved.clues || []).concat(variant.cluesAdd);
        if (variant.consequenceAdjust) resolved._variantAdjustment = Object.assign({}, resolved._variantAdjustment || {}, variant.consequenceAdjust);
      });
    }
    return resolved;
  }

  function variantWhenPasses(when) {
    if (!when) return true;
    if (when.flag && !state.flags[when.flag]) return false;
    if (when.notFlag && state.flags[when.notFlag]) return false;
    if (when.flagsAll && !when.flagsAll.every(function (flag) { return Boolean(state.flags[flag]); })) return false;
    if (when.flagsAny && !when.flagsAny.some(function (flag) { return Boolean(state.flags[flag]); })) return false;
    if (when.choice && !choiceMatches(when.choice)) return false;
    return true;
  }

  function choiceMatches(rule) {
    if (!rule) return true;
    var choice = state.decisions[rule.eventId || rule.id];
    if (!choice) return false;
    var actions = rule.actions || (rule.action ? [rule.action] : []);
    return !actions.length || actions.indexOf(choice.action) !== -1;
  }

  function eventConditionsPass(item) {
    var c = item.conditions;
    if (!c) return true;
    if (Array.isArray(c)) return c.every(eventConditionsPassRule);
    return eventConditionsPassRule(c);
  }

  function eventConditionsPassRule(c) {
    if (!c || typeof c !== "object") return true;
    if (c.mode && c.mode !== "any" && c.mode !== state.mode) return false;
    if (c.notMode && c.notMode === state.mode) return false;
    if (c.requiresChoice && !choiceMatches(c.requiresChoice)) return false;
    if (c.excludesChoice && choiceMatches(c.excludesChoice)) return false;
    if (c.minFlags) {
      for (var minKey in c.minFlags) if ((Number(state.flags[minKey]) || 0) < Number(c.minFlags[minKey])) return false;
    }
    if (c.maxFlags) {
      for (var maxKey in c.maxFlags) if ((Number(state.flags[maxKey]) || 0) > Number(c.maxFlags[maxKey])) return false;
    }
    if (c.flag && (Number(state.flags[c.flag]) || 0) < Number(c.min || 1)) return false;
    return true;
  }

  function currentDayEvents() {
    return events().filter(function (item) {
      if (Number(item.day) !== Number(state.day)) return false;
      var resolved = eventById(item.id) || item;
      return eventConditionsPass(resolved);
    }).sort(function (a, b) {
      return eventTimeSeconds((eventById(a.id) || a).time) - eventTimeSeconds((eventById(b.id) || b).time);
    });
  }

  function deliverDueEvents() {
    if (!state || state.phase !== "shift") return;
    var deliveredNow = [];
    currentDayEvents().forEach(function (base) {
      var item = eventById(base.id) || base;
      if (state.delivered.indexOf(item.id) !== -1) return;
      if (eventTimeSeconds(item.time) > state.gameSeconds) return;
      state.delivered.push(item.id);
      state.inbox.push({ id: item.id, day: state.day, read: false, resolved: false, held: false, verified: false, dispatched: false, resultText: "", arrivedAt: clockText(state.gameSeconds) });
      if (item.region && state.regions[item.region]) {
        state.regions[item.region].intel.push(item.id);
        if (item.isTrue === true && state.regions[item.region].status === "normal") state.regions[item.region].status = "watch";
      }
      if (item.archiveId) unlockRecord(item.archiveId, false);
      applyVariantAdjustment(item);
      deliveredNow.push(item);
    });
    if (!deliveredNow.length) return;
    renderInbox();
    renderMap();
    var newest = deliveredNow[deliveredNow.length - 1];
    var type = TYPE_INFO[newest.type] || TYPE_INFO.report;
    audio.play(type.sound);
    document.body.classList.add("signal-arrival");
    window.setTimeout(function () { document.body.classList.remove("signal-arrival"); }, 700);
    toast(type.label + " 수신 — " + newest.title, "info");
    maybeTutorial("receive");
    syncArchiveUnlocks();
    saveGame(false);
  }

  function applyVariantAdjustment(item) {
    if (!item._variantAdjustment) return;
    Object.keys(item._variantAdjustment).forEach(function (key) {
      var value = Number(item._variantAdjustment[key] || 0);
      if (key === "damage" && item.region) applyRegionalAdjustment(item.region, value);
      else if (key in state.metrics) adjustMetric(key, value);
      else state.flags[key] = (Number(state.flags[key]) || 0) + value;
    });
  }

  function startTimer() {
    stopTimer();
    timerId = window.setInterval(function () {
      if (!state || state.phase !== "shift" || state.paused || $(".modal:not([hidden])") || tutorialBlocking()) return;
      if (document.hidden) return;
      if (state.gameSeconds >= SHIFT_SECONDS) return;
      state.gameSeconds = Math.min(SHIFT_SECONDS, state.gameSeconds + TICK_SECONDS);
      if (state.gameSeconds % 60 === 0) audio.play("tick");
      if (state.gameSeconds % 600 === 0) adjustMetric("fatigue", 1);
      updateCommunicationByTime();
      deliverDueEvents();
      updateStatusBar();
      if (state.gameSeconds >= SHIFT_SECONDS) {
        toast("자정입니다. 도착한 정보를 정리하고 근무를 종료하십시오.", "warning");
        audio.play("directive");
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerId) window.clearInterval(timerId);
    timerId = null;
  }

  function updateCommunicationByTime() {
    var next = "stable";
    if ((state.day >= 3 && state.gameSeconds > 4800) || state.metrics.damage >= 45) next = "poor";
    if ((state.day >= 6 && state.gameSeconds > 8200 && state.metrics.damage >= 55) || state.flags.forceOffline) next = "offline";
    if (next !== state.communications) {
      state.communications = next;
      if (next === "offline") {
        var isolatedRegion = state.day % 2 ? "north" : "coast";
        if (state.regions[isolatedRegion]) state.regions[isolatedRegion].status = "offline";
      }
      if (next !== "stable") toast("통신 상태가 " + communicationLabel().title + " 상태로 바뀌었습니다.", "warning");
    }
  }

  function renderAll() {
    updateStatusBar();
    renderInbox();
    renderMap();
    renderAnalysis();
    updateMobileUnread();
  }

  function inboxEntry(id) {
    return state ? state.inbox.find(function (item) { return item.id === id; }) : null;
  }

  function renderInbox() {
    if (!state) return;
    var list = $("#intelList");
    var visible = state.inbox.filter(function (entry) {
      var item = eventById(entry.id);
      if (!item || Number(entry.day) !== Number(state.day)) return false;
      return currentFilter === "all" || item.type === currentFilter || (currentFilter === "directive" && item.type === "directive");
    }).slice().reverse();
    list.innerHTML = "";
    if (!visible.length) {
      list.innerHTML = '<li class="empty-state"><span>· · ·</span><p>수신 대기 중</p><small>근무 시계가 흐르면 정보가 도착합니다.</small></li>';
    } else {
      visible.forEach(function (entry, index) {
        var item = eventById(entry.id);
        var info = TYPE_INFO[item.type] || TYPE_INFO.report;
        var li = document.createElement("li");
        li.className = ["intel-item", entry.read ? "is-read" : "is-unread", entry.resolved ? "is-resolved" : "", entry.held ? "is-held" : "", state.currentEventId === entry.id ? "is-selected" : ""].join(" ");
        var button = document.createElement("button");
        button.type = "button";
        button.dataset.eventId = entry.id;
        button.innerHTML = '<span class="intel-channel">' + info.icon + '</span><span class="intel-copy"><small><b>' + info.label + '</b> · ' + escapeText(entry.arrivedAt || item.time) + '</small><strong></strong><em></em></span><span class="intel-key">' + (index < 9 ? (index + 1) : "") + '</span>';
        $("strong", button).textContent = item.title;
        $("em", button).textContent = (item.sender || "발신자 미상") + " / " + (item.region ? regionName(item.region) : "전 지역");
        li.appendChild(button);
        list.appendChild(li);
      });
    }
    var unread = state.inbox.filter(function (entry) { return Number(entry.day) === Number(state.day) && !entry.read; }).length;
    $("#unreadBadge").textContent = unread + " 미확인";
    updateMobileUnread(unread);
  }

  function updateMobileUnread(value) {
    if (!state) return;
    var unread = typeof value === "number" ? value : state.inbox.filter(function (entry) { return Number(entry.day) === Number(state.day) && !entry.read; }).length;
    $("#mobileUnread").textContent = unread;
  }

  function selectEvent(id) {
    if (tutorialBlocking()) return;
    var entry = inboxEntry(id);
    var item = eventById(id);
    if (!entry || !item) return;
    entry.read = true;
    state.currentEventId = id;
    if (item.region && state.regions[item.region]) state.selectedRegion = item.region;
    renderInbox();
    renderMap();
    renderAnalysis();
    maybeTutorial("selectIntel");
    if (window.matchMedia("(max-width: 900px)").matches) activateMobilePanel("analysis");
  }

  function renderAnalysis() {
    var root = $("#intelDetail");
    var entry = state && state.currentEventId ? inboxEntry(state.currentEventId) : null;
    var item = entry ? eventById(entry.id) : null;
    if (!entry || !item) {
      root.innerHTML = '<div class="empty-analysis"><span class="scope-mark">＋</span><p>분석할 수신 정보를 선택하십시오.</p><small>숫자키 1–9로 빠르게 선택할 수 있습니다.</small></div>';
      $("#intelStatusBadge").textContent = "대기";
      $("#memoInput").value = "";
      $("#memoInput").disabled = true;
      $("#saveMemoBtn").disabled = true;
      syncActionButtons(null, null);
      return;
    }
    var type = TYPE_INFO[item.type] || TYPE_INFO.report;
    var consistency = relatedIntel(item);
    var clues = visibleClues(item, entry);
    var sourceRecord = sourceHistory(item);
    root.innerHTML = "";
    var article = document.createElement("div");
    article.className = "analysis-sheet";
    article.innerHTML =
      '<div class="analysis-heading"><span class="channel-seal">' + type.icon + '</span><div><small>' + type.label + ' / 도착 ' + escapeText(entry.arrivedAt || item.time) + '</small><h3></h3><p></p></div></div>' +
      '<dl class="intel-facts"><div><dt>제보 출처</dt><dd data-field="sender"></dd></div><div><dt>신고 지역</dt><dd data-field="region"></dd></div><div><dt>재난 종류</dt><dd data-field="disaster"></dd></div><div><dt>과거 기록</dt><dd data-field="history"></dd></div></dl>' +
      '<section class="transcript"><h4>수신 원문</h4><p data-field="message"></p></section>' +
      '<section class="clue-block"><h4>판단 단서</h4><ul data-field="clues"></ul></section>' +
      '<section class="cross-check"><div><h4>일치 신호</h4><ul data-field="matches"></ul></div><div><h4>충돌·공백</h4><ul data-field="conflicts"></ul></div></section>' +
      (entry.resultText ? '<div class="verification-result"><strong>확인 회신</strong><p data-field="result"></p></div>' : "");
    $("h3", article).textContent = item.title;
    $(".analysis-heading p", article).textContent = item.sender || "발신자 미상";
    $('[data-field="sender"]', article).textContent = item.sender || "발신자 미상";
    $('[data-field="region"]', article).textContent = item.region ? regionName(item.region) : "전 지역 / 불명";
    $('[data-field="disaster"]', article).textContent = disasterName(item.disaster);
    $('[data-field="history"]', article).textContent = sourceRecord;
    $('[data-field="message"]', article).textContent = item.message || "수신 내용이 심하게 손상되었습니다.";
    renderStringList($('[data-field="clues"]', article), clues, "확인 가능한 세부 단서 없음");
    renderStringList($('[data-field="matches"]', article), consistency.matches, "아직 독립적으로 일치하는 정보 없음");
    renderStringList($('[data-field="conflicts"]', article), consistency.conflicts, "명시적인 충돌 정보 없음");
    if (entry.resultText && $('[data-field="result"]', article)) $('[data-field="result"]', article).textContent = entry.resultText;
    root.appendChild(article);
    $("#intelStatusBadge").textContent = entry.resolved ? "처리 완료" : entry.held ? "보류" : entry.verified ? "확인 중" : "미처리";
    $("#memoInput").disabled = false;
    $("#saveMemoBtn").disabled = false;
    $("#memoInput").value = state.memos[item.id] || "";
    $("#memoCount").textContent = $("#memoInput").value.length + " / 180";
    syncActionButtons(item, entry);
  }

  function renderStringList(root, values, fallback) {
    root.innerHTML = "";
    var list = Array.isArray(values) ? values : [];
    (list.length ? list : [fallback]).forEach(function (text) {
      var li = document.createElement("li");
      li.textContent = typeof text === "string" ? text : (text.text || text.label || fallback);
      root.appendChild(li);
    });
  }

  function visibleClues(item, entry) {
    var clues = Array.isArray(item.clues) ? item.clues : [];
    var result = [];
    if (item.backgroundCue) result.push("배경 신호: " + item.backgroundCue);
    clues.forEach(function (clue, index) {
      if (typeof clue === "string") {
        if (index === 0 || entry.verified || entry.dispatched) result.push(clue);
        return;
      }
      var needs = clue.reveal || clue.when || "initial";
      if (needs === "initial" || (needs === "verify" && entry.verified) || (needs === "dispatch" && entry.dispatched) || (needs === "loop" && state.mode === "loop")) result.push(clue.text || clue.label);
    });
    var delay = item.delayMinutes == null ? item.delay : item.delayMinutes;
    if (delay) result.push("보고 시각과 도착 시각 사이에 약 " + delay + "분의 지연이 표시되어 있다.");
    if (Number(item.completeness) < 0.6) result.push("수신 기록 일부가 끊겨 문맥이 완전하지 않다.");
    if (!result.length) result.push("배경음과 발신지 표기가 현재 설명과 크게 어긋나지 않는다.");
    if (state.mode === "loop" && /정체|공중전화|발신자 미상/.test(String(item.sender || "")) && state.memoryNotes.length) {
      result.push("발신자가 말하지 않았어야 할 이전 기록을 읊는다: “" + state.memoryNotes[0] + "”");
    }
    return result;
  }

  function relatedIntel(item) {
    var related = Array.isArray(item.relatedEvents) ? item.relatedEvents : [];
    var deliveredRelated = related.filter(function (id) { return state.delivered.indexOf(id) !== -1; }).map(eventById).filter(Boolean);
    var sameArea = state.inbox.map(function (entry) { return eventById(entry.id); }).filter(function (other) {
      return other && other.id !== item.id && other.region && other.region === item.region && state.delivered.indexOf(other.id) !== -1;
    });
    var pool = deliveredRelated.concat(sameArea.filter(function (other) { return related.indexOf(other.id) === -1; }));
    var matches = [];
    var conflicts = [];
    pool.slice(-4).forEach(function (other) {
      var sameDisaster = other.disaster === item.disaster;
      if (sameDisaster) matches.push(other.title + " — 같은 지역·재난을 언급");
      else conflicts.push(other.title + " — 같은 지역에서 다른 재난 징후를 언급");
    });
    if (item.corroboration) matches = matches.concat(item.corroboration);
    if (item.matches) matches = matches.concat(item.matches);
    if (item.conflicts) conflicts = conflicts.concat(item.conflicts);
    return { matches: matches.slice(0, 4), conflicts: conflicts.slice(0, 4) };
  }

  function sourceHistory(item) {
    var chars = DATA.characters || {};
    var key = item.character || item.senderId || item.characterId;
    var character = null;
    if (key && Array.isArray(chars)) character = chars.find(function (candidate) { return candidate.id === key; });
    else if (key) character = chars[key];
    if (!character && item.sender) {
      (Array.isArray(chars) ? chars : Object.keys(chars).map(function (id) { return chars[id]; })).some(function (candidate) {
        if ((candidate.name || "") === item.sender) { character = candidate; return true; }
        return false;
      });
    }
    if (character) return character.publicRecord || character.reputation || character.trustHint || character.description || "이전 연락 기록이 남아 있다.";
    if (item.sourceHistory) return item.sourceHistory;
    if (item.type === "radio" || item.type === "fax" || item.type === "weather") return "공식 회선이지만 통신 지연 가능성이 있다.";
    if (item.type === "directive") return "정확성보다 방송국 사정을 우선한 전례가 있다.";
    return "충분한 과거 통화 기록이 없다.";
  }

  function syncActionButtons(item, entry) {
    var available = item && Array.isArray(item.availableActions) ? item.availableActions : ["verify", "dispatch", "localAlert", "globalAlert", "hold", "false"];
    $$(".action-btn[data-action]").forEach(function (button) {
      var action = button.dataset.action;
      if (action === "compose") { button.disabled = !item; return; }
      var dataAction = toDataAction(action);
      var allowed = Boolean(item && entry && !entry.resolved && (available.indexOf(action) !== -1 || available.indexOf(dataAction) !== -1));
      if (action === "verify" && entry && entry.verified) allowed = false;
      if (action === "dispatch" && entry && entry.dispatched) allowed = false;
      if (action === "hold" && entry && entry.held) allowed = false;
      if (action === "localAlert" && item && !item.region) allowed = false;
      button.disabled = !allowed;
    });
  }

  function renderMap() {
    if (!state) return;
    $$(".region").forEach(function (button) {
      var id = button.dataset.region;
      var region = state.regions[id] || { status: "normal", damage: 0 };
      var info = STATUS_INFO[region.status] || STATUS_INFO.normal;
      Object.keys(STATUS_INFO).forEach(function (key) { button.classList.remove("status-" + key); });
      button.classList.add("status-" + region.status);
      button.classList.toggle("is-selected", state.selectedRegion === id);
      $("em", button).textContent = info.icon + " " + info.label;
      button.setAttribute("aria-label", regionName(id) + ", " + info.label + ", 피해 지수 " + Math.round(region.damage));
      button.setAttribute("aria-pressed", state.selectedRegion === id ? "true" : "false");
    });
    var selected = state.regions[state.selectedRegion] || { status: "normal" };
    var selectedInfo = STATUS_INFO[selected.status] || STATUS_INFO.normal;
    $("#selectedRegionName").textContent = regionName(state.selectedRegion);
    $("#selectedRegionState").textContent = selectedInfo.icon + " " + selectedInfo.label;
  }

  function selectRegion(id) {
    if (tutorialBlocking()) return;
    if (!state || !state.regions[id]) return;
    state.selectedRegion = id;
    renderMap();
    maybeTutorial("selectRegion");
  }

  function showRegionHistory() {
    var id = state.selectedRegion;
    var region = state.regions[id];
    var status = STATUS_INFO[region.status] || STATUS_INFO.normal;
    $("#regionModalTitle").textContent = regionName(id) + " 기록";
    var body = $("#regionModalBody");
    body.innerHTML = '<div class="region-log-summary"><span class="region-big-status">' + status.icon + '</span><div><strong>' + status.label + '</strong><p>지역 피해 지수 ' + Math.round(region.damage) + ' · 발령 ' + region.alerts.length + '회</p></div></div><h3>수집 정보</h3><ul class="region-log-list"></ul><h3>경보 이력</h3><ul class="region-alert-list"></ul>';
    var intelList = $(".region-log-list", body);
    var intel = region.intel.map(eventById).filter(Boolean);
    renderStringList(intelList, intel.map(function (item) { return item.time + " / " + item.title; }), "이 지역에서 수집된 정보 없음");
    var alertList = $(".region-alert-list", body);
    renderStringList(alertList, region.alerts.map(function (item) { return item.time + " / " + item.text; }), "발령 기록 없음");
    openModal("regionModal");
  }

  function escapeText(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character];
    });
  }

  function adjustMetric(name, amount) {
    state.metrics[name] = clamp((Number(state.metrics[name]) || 0) + Number(amount || 0), 0, 100);
  }

  function spendTime(seconds) {
    state.gameSeconds = clamp(state.gameSeconds + Number(seconds || 0), 0, SHIFT_SECONDS);
    deliverDueEvents();
    updateStatusBar();
  }

  function performAction(action) {
    if (!state || state.phase !== "shift") return;
    if (tutorialBlocking()) return;
    var item = state.currentEventId ? eventById(state.currentEventId) : null;
    var entry = item ? inboxEntry(item.id) : null;
    if (action === "compose") {
      if (!item) { toast("먼저 방송 대상이 될 정보를 선택하세요.", "warning"); audio.play("error"); return; }
      openBroadcastBuilder("compose", item);
      return;
    }
    if (!item || !entry || entry.resolved) { toast("처리할 수신 정보를 먼저 선택하세요.", "warning"); audio.play("error"); return; }
    if (action === "localAlert" || action === "globalAlert") { openBroadcastBuilder(action, item); return; }
    if (action === "verify") { verifyEvent(item, entry); return; }
    if (action === "dispatch") { dispatchReporter(item, entry); return; }
    if (action === "hold") {
      confirmAction("경보 보류", "이 정보를 보류합니다. 근무 종료 전까지 다시 판단할 수 있지만 실제 재난이라면 지연 피해가 생길 수 있습니다.", function () { holdEvent(item, entry); });
      return;
    }
    if (action === "false") {
      confirmAction("오보 분류", "이 제보를 오보 또는 판단 가치가 낮은 정보로 분류하시겠습니까?", function () { classifyFalse(item, entry); });
    }
  }

  function verifyEvent(item, entry) {
    if (entry.verified) return;
    entry.verified = true;
    state.flags.verifications += 1;
    markAccuracy(item, "verify");
    spendTime(actionCost("verify", 20));
    adjustMetric("fatigue", 1);
    var clues = visibleClues(item, entry);
    var last = clues[clues.length - 1];
    if (state.communications === "offline") entry.resultText = "회선이 끊겨 확인 요청이 반송되었다. 기존 기록만으로 판단해야 한다.";
    else if (state.communications === "poor") entry.resultText = "잡음 섞인 회신: “" + (item.verifyResult || last || "현장 확인이 더 필요하다") + "”";
    else entry.resultText = item.verifyResult || last || "발신 기록과 신고 시각을 대조했으나 결정적인 답은 얻지 못했다.";
    applyChoiceEffects(item, "verify");
    applyDataConsequences(item, "verify");
    logHistory(item, "추가 확인 요청");
    renderAll();
    audio.play("radio");
    toast("확인 회신이 분석 화면에 추가되었습니다.", "success");
    maybeTutorial("verify");
    saveGame(false);
  }

  function dispatchReporter(item, entry) {
    if (entry.dispatched) return;
    entry.dispatched = true;
    state.flags.dispatches += 1;
    markAccuracy(item, "dispatch");
    spendTime(actionCost("dispatch", 40));
    adjustMetric("fatigue", 2);
    var report = item.dispatchResult;
    if (!report) {
      var clues = visibleClues(item, entry);
      report = state.communications === "offline" ? "기자가 현장에 도착했지만 송신 회선이 끊겼다." : "현장 소리와 표지물을 대조했다. " + (clues[clues.length - 1] || "추가 흔적은 불분명하다.");
    }
    entry.resultText = "박민정 기자: “" + report + "”";
    applyChoiceEffects(item, "dispatch");
    applyDataConsequences(item, "dispatch");
    logHistory(item, "현장 기자 파견");
    renderAll();
    audio.play("radio");
    toast("현장 기자의 회신이 도착했습니다.", "success");
    saveGame(false);
  }

  function holdEvent(item, entry) {
    entry.held = true;
    entry.resolved = false;
    state.flags.holds += 1;
    state.decisions[item.id] = { action: "hold", day: state.day, time: clockText(state.gameSeconds), region: item.region || null };
    spendTime(actionCost("hold", 5));
    logHistory(item, "경보 보류");
    renderAll();
    maybeTutorial("hold");
    toast("보류함에 남겼습니다. 근무 종료 전 다시 처리할 수 있습니다.", "warning");
    saveGame(false);
  }

  function classifyFalse(item, entry) {
    clearHeldState(entry);
    entry.resolved = true;
    state.decisions[item.id] = { action: "false", day: state.day, time: clockText(state.gameSeconds), region: item.region || null };
    markAccuracy(item, "false");
    spendTime(actionCost("false", 5));
    if (item.isTrue === false) {
      state.flags.correctFalse += 1;
      adjustMetric("trust", 2);
      adjustMetric("reputation", 1);
      toast("정보를 정리했습니다. 불필요한 방송을 피했습니다.", "success");
    } else {
      state.flags.missedTrue += 1;
      adjustMetric("trust", -4);
      applyRegionalDamage(item.region, baseDamage(item, 7));
      toast("분류 뒤에도 관련 신고가 이어집니다. 판단 기록에 남았습니다.", "warning");
      audio.play("error");
    }
    if (item.type === "directive") applyDirectorChoice(item, "false");
    applyChoiceEffects(item, "false");
    applyDataConsequences(item, "false");
    logHistory(item, "오보 분류");
    unlockChoiceRecord(item, "false");
    renderAll();
    saveGame(false);
  }

  function clearHeldState(entry) {
    if (!entry || !entry.held) return;
    entry.held = false;
    state.flags.holds = Math.max(0, Number(state.flags.holds || 0) - 1);
  }

  function actionCost(action, fallback) {
    var configured = (DATA.actionCosts || {})[toDataAction(action)] || (DATA.actionCosts || {})[action];
    return Number(configured && typeof configured === "object" ? configured.seconds : configured) || fallback;
  }

  function toDataAction(action) {
    if (action === "globalAlert") return "cityAlert";
    if (action === "false") return "falseReport";
    if (action === "compose") return "broadcast";
    return action;
  }

  function baseDamage(item, fallback) {
    return Number(item.damage || item.impact || fallback) || fallback;
  }

  function openBroadcastBuilder(intent, item) {
    var defaultTarget = item.region === "citywide" ? "all" : (item.region || state.selectedRegion);
    var prepared = state.preparedBroadcast;
    var preparedTarget = prepared && prepared.target ? prepared.target.id : null;
    var target = intent === "globalAlert" ? "all" : (intent === "localAlert" && preparedTarget === "all" ? defaultTarget : (preparedTarget || defaultTarget));
    broadcastDraft = {
      intent: intent,
      eventId: item.id,
      situation: prepared && prepared.situation ? prepared.situation.id : null,
      target: target,
      instruction: prepared && prepared.instruction ? prepared.instruction.id : null
    };
    var baseContext = intent === "compose" ? "원고를 미리 작성해 둘 수 있습니다. 보관된 원고는 다음 경보에 불러옵니다." : (intent === "globalAlert" ? "도시 전체 경보는 모든 지역에 영향을 줍니다. 대상은 전 지역으로 고정됩니다." : regionName(item.region || state.selectedRegion) + "에 보낼 경보 문구를 조합하세요.");
    $("#broadcastContext").textContent = baseContext + (prepared && intent !== "compose" ? " 보관 원고를 불러왔습니다." : "");
    renderBroadcastFragments(item);
    updateBroadcastPreview();
    $("#sendBroadcastBtn").textContent = intent === "compose" ? "원고 보관" : "이 문구로 경보 발령";
    openModal("broadcastModal");
  }

  function broadcastFragments() {
    var supplied = DATA.broadcastFragments || {};
    return {
      situations: supplied.situations || supplied.situation || [
        { id: "confirmed", text: "관계 기관과 현장 신고에서 위험 징후가 확인되고 있습니다.", tone: "clear" },
        { id: "cautious", text: "확인되지 않은 위험 신고가 접수되었습니다.", tone: "cautious" },
        { id: "vague", text: "무언가 큰일이 일어나고 있을지 모릅니다.", tone: "vague" },
        { id: "alarmist", text: "도시가 전례 없는 재앙에 휩싸였습니다.", tone: "alarmist" }
      ],
      instructions: supplied.instructions || supplied.instruction || [
        { id: "evacuate", text: "안내 요원의 지시에 따라 지정 대피소로 이동하십시오.", kind: "generic", effectiveness: 2 },
        { id: "highground", text: "차량 이용을 피하고 즉시 높은 곳으로 이동하십시오.", disasters: ["flood"], effectiveness: 3 },
        { id: "smoke", text: "창문을 닫고 연기 반대 방향의 대피로를 이용하십시오.", disasters: ["fire"], effectiveness: 3 },
        { id: "quake", text: "가스 밸브를 잠그고 낙하물 없는 열린 공간으로 이동하십시오.", disasters: ["quake"], effectiveness: 3 },
        { id: "cold", text: "외출을 삼가고 난방이 가능한 공동 대피소로 이동하십시오.", disasters: ["snow"], effectiveness: 3 },
        { id: "wait", text: "평소대로 행동하며 다음 방송을 기다리십시오.", effectiveness: -1 }
      ]
    };
  }

  function normalizeFragment(fragment, index, prefix) {
    if (typeof fragment === "string") return { id: prefix + index, text: fragment };
    return Object.assign({ id: prefix + index, text: fragment.text || fragment.label || "문구 " + (index + 1) }, fragment);
  }

  function renderBroadcastFragments(item) {
    var fragments = broadcastFragments();
    renderFragmentGroup("situationFragments", fragments.situations.map(function (f, i) { return normalizeFragment(f, i, "s"); }), "situation", item);
    var suppliedTargets = (DATA.broadcastFragments || {}).targets;
    var targets = Array.isArray(suppliedTargets) ? suppliedTargets.map(function (fragment) {
      var region = fragment.region === "citywide" ? "all" : fragment.region;
      return Object.assign({}, fragment, { id: region || fragment.id, region: region || fragment.region });
    }) : Object.keys(regions()).map(function (id) { return { id: id, text: regionName(id) + " 주민", region: id, specificity: 3 }; });
    if (!targets.some(function (target) { return target.id === "all"; })) targets.push({ id: "all", text: "동부권 전 지역 주민", region: "all", specificity: 1 });
    if (broadcastDraft.intent === "globalAlert") targets = targets.filter(function (target) { return target.id === "all"; });
    else if (broadcastDraft.intent === "localAlert") targets = targets.filter(function (target) { return target.id !== "all" && target.id !== "unknown"; });
    if (!targets.some(function (target) { return target.id === broadcastDraft.target; })) broadcastDraft.target = targets.length ? targets[0].id : null;
    renderFragmentGroup("targetFragments", targets, "target", item);
    renderFragmentGroup("instructionFragments", fragments.instructions.map(function (f, i) { return normalizeFragment(f, i, "i"); }), "instruction", item);
  }

  function renderFragmentGroup(rootId, fragments, kind) {
    var root = $("#" + rootId);
    root.innerHTML = "";
    fragments.forEach(function (fragment) {
      var label = document.createElement("label");
      var selected = broadcastDraft[kind] === fragment.id;
      label.className = "fragment-option" + (selected ? " is-selected" : "");
      label.innerHTML = '<input type="radio" name="fragment-' + kind + '" value="' + escapeText(fragment.id) + '" ' + (selected ? "checked" : "") + '><span></span>';
      $("span", label).textContent = fragment.text;
      label.dataset.fragmentKind = kind;
      label.dataset.fragmentId = fragment.id;
      label._fragment = fragment;
      root.appendChild(label);
    });
  }

  function fragmentByDraft(kind) {
    var selected = $('.fragment-option[data-fragment-kind="' + kind + '"][data-fragment-id="' + broadcastDraft[kind] + '"]');
    return selected ? selected._fragment : null;
  }

  function updateBroadcastPreview() {
    var situation = fragmentByDraft("situation");
    var target = fragmentByDraft("target");
    var instruction = fragmentByDraft("instruction");
    var pieces = [situation && situation.text, target && (target.text + "께 알립니다."), instruction && instruction.text].filter(Boolean);
    $("#broadcastPreview").textContent = pieces.length ? pieces.join(" ") : "각 항목에서 문구를 선택하십시오.";
    $("#sendBroadcastBtn").disabled = !(situation && target && instruction);
  }

  function submitBroadcast() {
    var item = eventById(broadcastDraft.eventId);
    var entry = item ? inboxEntry(item.id) : null;
    if (!item || !entry) { closeModal("broadcastModal"); return; }
    var situation = fragmentByDraft("situation");
    var target = fragmentByDraft("target");
    var instruction = fragmentByDraft("instruction");
    if (!situation || !target || !instruction) return;
    var payload = {
      situation: situation,
      target: target,
      instruction: instruction,
      text: $("#broadcastPreview").textContent,
      intent: broadcastDraft.intent
    };
    var broadcastReturnFocus = modalReturnFocus;
    closeModal("broadcastModal", broadcastDraft.intent === "compose");
    if (broadcastDraft.intent === "compose") {
      state.preparedBroadcast = payload;
      spendTime(actionCost("compose", 20));
      adjustMetric("fatigue", 1);
      logHistory(item, "방송 원고 작성");
      toast("텔레타이프 원고를 조작판 옆에 보관했습니다.", "success");
      renderAll();
      saveGame(false);
      return;
    }
    var targetText = target.id === "all" ? "도시 전체" : regionName(target.id);
    confirmAction("경보 발령 확인", targetText + "에 다음 문구를 송출합니다.\n\n“" + payload.text + "”", function () { issueAlert(item, entry, payload); }, state.metrics.fatigue >= 70);
    modalReturnFocus = broadcastReturnFocus;
  }

  function issueAlert(item, entry, payload) {
    var isGlobal = payload.target.id === "all" || payload.intent === "globalAlert";
    var action = isGlobal ? "globalAlert" : "localAlert";
    var targetCorrect = payload.target.id === "all" || payload.target.id === item.region || (item.region === "citywide" && payload.target.id === "all");
    var eventTrue = item.isTrue === true;
    var tone = payload.situation.tone || payload.situation.quality || "clear";
    var situationDisaster = payload.situation.disaster;
    var situationCorrect = !situationDisaster || situationDisaster === item.disaster || situationDisaster === "multiple" || item.disaster === "multiple";
    var disastersList = payload.instruction.disasters || (payload.instruction.disaster ? [payload.instruction.disaster] : []);
    var instructionCorrect = !disastersList.length || disastersList.indexOf(item.disaster) !== -1 || payload.instruction.kind === "generic";
    var clarity = Number(payload.instruction.effectiveness == null ? payload.instruction.safety || 0 : payload.instruction.effectiveness) + Number(payload.instruction.specificity || 0) + Number(payload.situation.clarity || 0) + Number(payload.target.specificity || 0) + (tone === "clear" ? 1 : tone === "cautious" ? 1 : tone === "vague" ? -2 : tone === "alarmist" ? -3 : 0) + (instructionCorrect ? 2 : -3) + (situationCorrect ? 2 : -5) - Math.max(0, Number(payload.situation.exaggeration || 0));
    clearHeldState(entry);
    entry.resolved = true;
    state.flags[isGlobal ? "globalAlerts" : "localAlerts"] += 1;
    if (clarity >= 3) state.flags.clearBroadcasts += 1;
    state.decisions[item.id] = { action: action, day: state.day, time: clockText(state.gameSeconds), region: payload.target.id, broadcast: payload.text, clarity: clarity };
    markAccuracy(item, action);
    spendTime(actionCost(action, isGlobal ? 30 : 15));
    adjustMetric("fatigue", isGlobal ? 5 : 3);

    if (eventTrue && targetCorrect) {
      state.flags.correctAlerts += 1;
      adjustMetric("trust", 4 + (clarity >= 3 ? 2 : 0));
      adjustMetric("reputation", isGlobal ? -1 : 1);
      var prevented = Math.max(2, baseDamage(item, 8) + clarity);
      applyRegionalProtection(item.region, prevented, isGlobal);
      toast("경보가 송출되었습니다. 해당 지역의 대피 안내가 시작됩니다.", "success");
    } else if (eventTrue && !targetCorrect) {
      state.flags.missedTrue += 1;
      adjustMetric("trust", -5);
      applyRegionalDamage(item.region, baseDamage(item, 8));
      toast("신고 지역과 경보 대상이 어긋났습니다. 안내가 지연됩니다.", "warning");
    } else {
      state.flags.falseAlerts += isGlobal ? 2 : 1;
      adjustMetric("trust", isGlobal ? -8 : -5);
      adjustMetric("reputation", isGlobal ? -4 : -2);
      if (payload.target.id !== "all") setRegionStatus(payload.target.id, "advisory");
      toast("현장에서 경보를 뒷받침할 징후가 확인되지 않습니다.", "warning");
    }

    if (isGlobal && item.scope !== "city" && item.region !== "all") adjustMetric("trust", -2);
    if (tone === "vague") { adjustMetric("trust", -2); if (eventTrue) applyRegionalDamage(item.region, 2); }
    if (tone === "alarmist") adjustMetric("trust", -4);
    if (!situationCorrect) { adjustMetric("trust", -3); if (eventTrue) applyRegionalDamage(item.region, 3); }
    if (!instructionCorrect && eventTrue) { adjustMetric("trust", -2); applyRegionalDamage(item.region, 3); }
    if (item.type === "directive") applyDirectorChoice(item, action);
    applyChoiceEffects(item, action);
    applyChoiceEffects(item, "broadcast");
    applyDataConsequences(item, action);
    recordAlert(payload, item, isGlobal);
    state.preparedBroadcast = null;
    logHistory(item, isGlobal ? "도시 전체 경보" : "지역 경보");
    unlockChoiceRecord(item, action);
    audio.play("alert");
    document.body.classList.add("alert-issued");
    window.setTimeout(function () { document.body.classList.remove("alert-issued"); }, 800);
    renderAll();
    maybeTutorial("broadcast");
    saveGame(false);
  }

  function applyRegionalProtection(regionId, amount, global) {
    var targets = global ? Object.keys(state.regions) : [regionId];
    targets.forEach(function (id) {
      if (!state.regions[id]) return;
      state.regions[id].rescued = true;
      state.regions[id].damage = Math.max(0, state.regions[id].damage - (global && id !== regionId ? 1 : Math.ceil(amount / 3)));
      setRegionStatus(id, global && id !== regionId ? "warning" : "advisory");
    });
  }

  function applyRegionalDamage(regionId, amount) {
    if (regionId === "citywide" || regionId === "all") {
      var total = Math.max(0, Number(amount) || 0);
      var perRegion = total / Math.max(1, Object.keys(state.regions).length);
      Object.keys(state.regions).forEach(function (targetId) {
        var target = state.regions[targetId];
        target.damage = clamp(target.damage + perRegion, 0, 100);
        if (target.damage >= 45) setRegionStatus(targetId, "emergency");
        else if (target.damage >= 25) setRegionStatus(targetId, "warning");
        else if (target.damage >= 10) setRegionStatus(targetId, "watch");
      });
      adjustMetric("damage", total);
      return;
    }
    var id = state.regions[regionId] ? regionId : state.selectedRegion;
    if (!state.regions[id]) return;
    var value = Math.max(0, Number(amount) || 0);
    state.regions[id].damage = clamp(state.regions[id].damage + value, 0, 100);
    adjustMetric("damage", value);
    if (state.regions[id].damage >= 45) setRegionStatus(id, "emergency");
    else if (state.regions[id].damage >= 25) setRegionStatus(id, "warning");
    else if (state.regions[id].damage >= 10) setRegionStatus(id, "watch");
  }

  function applyRegionalAdjustment(regionId, amount) {
    var value = Number(amount) || 0;
    if (value >= 0) { applyRegionalDamage(regionId, value); return; }
    var targets = regionId === "citywide" || regionId === "all" ? Object.keys(state.regions) : [regionId];
    var perRegion = value / Math.max(1, targets.length);
    targets.forEach(function (id) {
      if (!state.regions[id]) return;
      state.regions[id].damage = clamp(state.regions[id].damage + perRegion, 0, 100);
    });
    adjustMetric("damage", value);
  }

  function setRegionStatus(id, status) {
    var region = state.regions[id];
    if (!region || !STATUS_INFO[status]) return;
    var current = STATUS_INFO[region.status] || STATUS_INFO.normal;
    if (STATUS_INFO[status].rank >= current.rank || status === "normal") region.status = status;
  }

  function recordAlert(payload, item, global) {
    var targets = global ? Object.keys(state.regions) : [payload.target.id];
    targets.forEach(function (id) {
      if (!state.regions[id]) return;
      state.regions[id].alerts.push({ eventId: item.id, time: clockText(state.gameSeconds), text: payload.text, global: global });
    });
  }

  function applyDirectorChoice(item, action) {
    var compliant = action === "hold" || action === "false";
    state.flags[compliant ? "directorCompliance" : "directorDefiance"] += 1;
    adjustMetric("reputation", compliant ? 5 : -5);
    adjustMetric("trust", compliant && item.isTrue ? -2 : 1);
  }

  function applyChoiceEffects(item, action) {
    var dataAction = toDataAction(action);
    var effects = item.choiceEffects && (item.choiceEffects[action] || item.choiceEffects[dataAction]);
    if (!effects) return;
    if (effects.metrics) Object.keys(effects.metrics).forEach(function (key) { if (key in state.metrics) adjustMetric(key, effects.metrics[key]); });
    if (Array.isArray(effects.flags)) {
      effects.flags.forEach(function (flag) {
        if (typeof flag === "string") state.flags[flag] = (Number(state.flags[flag]) || 0) + 1;
        else if (flag && flag.key) state.flags[flag.key] = (Number(state.flags[flag.key]) || 0) + Number(flag.value == null ? 1 : flag.value);
      });
    } else if (effects.flags) Object.keys(effects.flags).forEach(function (key) { state.flags[key] = (Number(state.flags[key]) || 0) + Number(effects.flags[key] || 0); });
    Object.keys(effects).forEach(function (key) {
      if (key === "metrics" || key === "flags" || key === "record") return;
      if (key in state.metrics && typeof effects[key] === "number") adjustMetric(key, effects[key]);
      else if (typeof effects[key] === "number") state.flags[key] = (Number(state.flags[key]) || 0) + effects[key];
      else if (typeof effects[key] === "boolean") state.flags[key] = effects[key];
    });
    if (effects.record) unlockRecord(effects.record, false);
    syncArchiveUnlocks();
  }

  function applyDataConsequences(item, action) {
    var dataAction = toDataAction(action);
    var consequences = item.consequences && (item.consequences[action] || item.consequences[dataAction] || item.consequences.default);
    if (!consequences) return;
    var metrics = consequences.metrics || consequences.stats || consequences;
    ["trust", "reputation", "damage", "fatigue"].forEach(function (key) {
      if (typeof metrics[key] === "number") {
        if (key === "damage" && metrics[key] > 0 && item.region) applyRegionalDamage(item.region, metrics[key]);
        else adjustMetric(key, metrics[key]);
      }
    });
    if (consequences.flags) Object.keys(consequences.flags).forEach(function (key) { state.flags[key] = (Number(state.flags[key]) || 0) + Number(consequences.flags[key] || 0); });
    if (consequences.regionStatus && item.region) setRegionStatus(item.region, normalizeStatus(consequences.regionStatus));
    if (consequences.record) unlockRecord(consequences.record, false);
  }

  function unlockChoiceRecord(item, action) {
    var dataAction = toDataAction(action);
    if (item.unlockOnChoice && (item.unlockOnChoice[action] || item.unlockOnChoice[dataAction])) unlockRecord(item.unlockOnChoice[action] || item.unlockOnChoice[dataAction], true);
    var effects = item.choiceEffects && (item.choiceEffects[action] || item.choiceEffects[dataAction]);
    if (effects && effects.record) unlockRecord(effects.record, true);
  }

  function logHistory(item, label) {
    state.history.push({ eventId: item.id, title: item.title, action: label, day: state.day, time: clockText(state.gameSeconds), region: item.region || null });
    if (state.history.length > 120) state.history.shift();
  }

  function markAccuracy(item, action) {
    var correct = Array.isArray(item.correctActions) ? item.correctActions : [];
    var dataAction = toDataAction(action);
    if (correct.indexOf(action) !== -1 || correct.indexOf(dataAction) !== -1 || (action === "globalAlert" && correct.indexOf("broadcast") !== -1)) {
      state.flags.accurateDecisions += 1;
    }
  }

  function normalizeStatus(status) {
    return ({ caution: "watch", alert: "warning", evacuate: "advisory", danger: "emergency", citywide: "emergency" })[status] || status;
  }

  function confirmAction(title, message, callback, fatigueCheck) {
    pendingConfirm = callback;
    $("#confirmTitle").textContent = title;
    $("#confirmMessage").textContent = message;
    $("#fatigueConfirmWrap").hidden = !fatigueCheck;
    $("#fatigueConfirmCheck").checked = false;
    $("#confirmOkBtn").disabled = Boolean(fatigueCheck);
    openModal("confirmModal");
  }

  function openModal(id) {
    modalReturnFocus = document.activeElement;
    var modal = $("#" + id);
    modal.hidden = false;
    document.body.classList.add("modal-open");
    $("#app").inert = true;
    $("#app").setAttribute("aria-hidden", "true");
    var focusable = $("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])", modal);
    if (focusable) window.setTimeout(function () { focusable.focus(); }, 20);
  }

  function closeModal(id, restoreFocus) {
    var modal = $("#" + id);
    if (modal) modal.hidden = true;
    if (!$(".modal:not([hidden])")) {
      document.body.classList.remove("modal-open");
      $("#app").inert = false;
      $("#app").removeAttribute("aria-hidden");
    }
    if (restoreFocus !== false && modalReturnFocus && typeof modalReturnFocus.focus === "function") modalReturnFocus.focus();
    if (id === "confirmModal") pendingConfirm = null;
  }

  function maybeTutorial(trigger) {
    if (!state || !state.tutorial || !state.tutorial.active) return;
    var step = TUTORIAL_STEPS[state.tutorial.index];
    if (!step || step.trigger !== trigger || state.tutorial.waiting) return;
    state.tutorial.waiting = true;
    $("#tutorialStepLabel").textContent = "교육 " + (state.tutorial.index + 1) + " / " + TUTORIAL_STEPS.length;
    $("#tutorialText").textContent = step.text;
    $("#tutorialCallout").hidden = false;
  }

  function tutorialBlocking() {
    return Boolean(state && state.tutorial && state.tutorial.active && state.tutorial.waiting);
  }

  function continueTutorial() {
    if (!state || !state.tutorial) return;
    $("#tutorialCallout").hidden = true;
    state.tutorial.waiting = false;
    state.tutorial.index += 1;
    if (state.tutorial.index >= TUTORIAL_STEPS.length) {
      state.tutorial.active = false;
      meta.tutorialSeen = true;
      meta.settings.tutorialReplay = false;
      saveMeta();
      toast("교육 기록이 완료되었습니다. 설정에서 다시 볼 수 있습니다.", "success");
    }
    saveGame(false);
  }

  function skipTutorial() {
    if (!state) return;
    state.tutorial.active = false;
    state.tutorial.waiting = false;
    $("#tutorialCallout").hidden = true;
    meta.tutorialSeen = true;
    meta.settings.tutorialReplay = false;
    saveMeta();
    saveGame(true);
    toast("튜토리얼 안내를 숨겼습니다.", "info");
  }

  function startNewGame(mode, skipOpening) {
    state = createState(mode || "normal");
    currentFilter = "all";
    if (!skipOpening && !meta.openingSeen && state.mode === "normal") showOpening();
    else beginShift();
  }

  function showOpening() {
    showScreen("openingScreen");
    var lines = Array.isArray(DATA.opening) ? DATA.opening : ["1989년 9월 17일", "동부지역 재난방송센터", "", "당신은 오늘 처음으로", "야간 단독 근무를 맡았다.", "", "자정까지 별일은 없을 것이다.", "", "적어도 모두가 그렇게 말했다."];
    typeOpening(lines.join("\n"));
  }

  function typeOpening(text) {
    if (openingTimer) window.clearInterval(openingTimer);
    var root = $("#openingText");
    root.textContent = "";
    $("#beginShiftBtn").hidden = true;
    var speedMap = { slow: 65, normal: 38, fast: 16, instant: 0 };
    var speed = speedMap[meta.settings.textSpeed];
    var index = 0;
    function finish() { root.textContent = text; $("#beginShiftBtn").hidden = false; if (openingTimer) window.clearInterval(openingTimer); openingTimer = null; }
    if (!speed) { finish(); return; }
    openingTimer = window.setInterval(function () {
      index += 1;
      root.textContent = text.slice(0, index);
      if (index >= text.length) finish();
    }, speed);
  }

  function skipOpening() {
    var lines = Array.isArray(DATA.opening) ? DATA.opening : ["1989년 9월 17일", "동부지역 재난방송센터", "", "당신은 오늘 처음으로", "야간 단독 근무를 맡았다.", "", "자정까지 별일은 없을 것이다.", "", "적어도 모두가 그렇게 말했다."];
    if (openingTimer) window.clearInterval(openingTimer);
    openingTimer = null;
    $("#openingText").textContent = lines.join("\n");
    $("#beginShiftBtn").hidden = false;
  }

  function beginShift() {
    meta.openingSeen = true;
    saveMeta();
    state.phase = "shift";
    state.paused = false;
    showScreen("gameScreen");
    renderAll();
    activateMobilePanel("inbox");
    deliverDueEvents();
    startTimer();
    maybeTutorial("start");
    if (state.mode === "loop" && state.day === 1 && state.memoryNotes.length) {
      window.setTimeout(function () { toast("방송 잡음 속에서 이전 테이프가 겹쳐 들립니다: “" + state.memoryNotes[0] + "”", "warning"); }, 900);
    }
    saveGame(true);
  }

  function continueGame() {
    var loaded = loadGame();
    if (!loaded) { toast("복구할 수 있는 저장 기록이 없습니다.", "warning"); updateContinueButton(); return; }
    state = loaded;
    if (state.phase === "report") { renderDayReport(state.dayReports[state.dayReports.length - 1]); showScreen("reportScreen"); }
    else if (state.phase === "ending") { showEnding(state.endingId, true); }
    else beginShift();
  }

  function requestEndShift() {
    if (!state || state.phase !== "shift") return;
    if (tutorialBlocking()) return;
    var unresolved = state.inbox.filter(function (entry) { return entry.day === state.day && !entry.resolved; }).length;
    var early = state.gameSeconds < SHIFT_SECONDS - 1800;
    var message = (early ? "권장 종료 시각보다 이릅니다. 아직 도착하지 않은 정보가 누락될 수 있습니다. " : "") + "미처리 또는 보류 정보가 " + unresolved + "건 있습니다. 현재 상태로 보고서를 마감하시겠습니까?";
    confirmAction("현재 근무 종료", message, finishDay);
  }

  function finishDay() {
    stopTimer();
    var dayEntries = state.inbox.filter(function (entry) { return Number(entry.day) === Number(state.day); });
    var unresolvedTrue = 0;
    var unresolvedCount = 0;
    dayEntries.forEach(function (entry) {
      if (entry.resolved) return;
      unresolvedCount += 1;
      var item = eventById(entry.id);
      if (item && entry.held) {
        markAccuracy(item, "hold");
        applyChoiceEffects(item, "hold");
        if (item.type === "directive") applyDirectorChoice(item, "hold");
        applyDataConsequences(item, "hold");
      }
      if (item && item.isTrue === true) {
        unresolvedTrue += 1;
        state.flags.missedTrue += 1;
        if (!entry.held) applyRegionalDamage(item.region, baseDamage(item, 8));
      }
      entry.resolved = true;
    });
    if (state.gameSeconds < SHIFT_SECONDS - 1800) {
      var unseenTrue = currentDayEvents().filter(function (base) {
        var item = eventById(base.id) || base;
        return state.delivered.indexOf(item.id) === -1 && item.isTrue === true;
      });
      unseenTrue.forEach(function (item) { state.flags.missedTrue += 1; applyRegionalDamage(item.region, Math.max(4, Math.floor(baseDamage(item, 8) * .75))); });
      unresolvedCount += unseenTrue.length;
      unresolvedTrue += unseenTrue.length;
      adjustMetric("reputation", -3);
    }
    adjustMetric("fatigue", 4 + Math.min(5, unresolvedCount));
    settleRegionStatuses();
    var report = buildDayReport(unresolvedCount, unresolvedTrue);
    state.dayReports.push(report);
    syncArchiveUnlocks();
    state.phase = "report";
    state.currentEventId = null;
    renderDayReport(report);
    showScreen("reportScreen");
    completeTutorialAtReport();
    saveGame(true);
  }

  function completeTutorialAtReport() {
    if (!state.tutorial || !state.tutorial.active) return;
    state.tutorial.waiting = true;
    state.tutorial.index = TUTORIAL_STEPS.length - 1;
    $("#reportTutorialNote").hidden = false;
    announce("마지막 튜토리얼 단계입니다. 근무 종료 보고서의 지역 결과와 판단 기록을 확인하세요.");
  }

  function finishTutorialFromReport() {
    if (!state || !state.tutorial || !state.tutorial.active) return;
    state.tutorial.active = false;
    state.tutorial.waiting = false;
    state.tutorial.index = TUTORIAL_STEPS.length;
    $("#tutorialCallout").hidden = true;
    $("#reportTutorialNote").hidden = true;
    meta.tutorialSeen = true;
    meta.settings.tutorialReplay = false;
    saveMeta();
    saveGame(true);
    window.setTimeout(function () {
      toast("첫 근무 교육이 완료되었습니다. 보고서의 지역 결과와 판단 기록은 다음 날에 반영됩니다.", "success");
    }, 250);
  }

  function settleRegionStatuses() {
    Object.keys(state.regions).forEach(function (id) {
      var region = state.regions[id];
      if (region.status === "offline") return;
      if (region.damage >= 55) region.status = "emergency";
      else if (region.damage >= 30) region.status = "warning";
      else if (region.alerts.length) region.status = "advisory";
      else if (region.damage >= 8) region.status = "watch";
      else region.status = "normal";
    });
  }

  function buildDayReport(unresolved, unresolvedTrue) {
    var todayHistory = state.history.filter(function (item) { return item.day === state.day; });
    var dayInfo = (Array.isArray(DATA.days) ? DATA.days.find(function (item) { return Number(item.day || item.id) === Number(state.day); }) : null) || {};
    return {
      day: state.day,
      date: campaignDate(state.day, true),
      title: dayInfo.reportTitle || (unresolvedTrue ? "밤사이 경보 공백, 일부 지역 대응 지연" : state.flags.correctAlerts ? "재난 방송 뒤 대피 안내 차분히 진행" : "긴 밤을 버틴 동부권, 판단 기록 공개"),
      deck: dayInfo.reportDeck || ("확인 " + state.flags.verifications + "회 · 지역 경보 " + state.flags.localAlerts + "회 · 전체 경보 " + state.flags.globalAlerts + "회"),
      summary: dayInfo.summary || (unresolved ? "마감 당시 " + unresolved + "건이 처리되지 않았다. 시민들은 빠른 방송과 신중한 확인 사이에서 엇갈린 반응을 보였다." : "도착한 수신 기록이 모두 분류되었다. 방송 문구의 명확성과 대상 지역의 정확성이 다음 날 평가에 반영된다."),
      quote: dayInfo.quote || reportQuote(),
      unresolved: unresolved,
      unresolvedTrue: unresolvedTrue,
      metrics: deepClone(state.metrics),
      regions: deepClone(state.regions),
      decisions: todayHistory.slice(-5)
    };
  }

  function reportQuote() {
    if (state.flags.directorCompliance > state.flags.directorDefiance + 1) return "“방송은 지역 경제를 흔들지 않는 선에서 신중해야 합니다.” — 강태호 국장";
    if (state.flags.dispatches >= 2) return "“현장에 와 보지 않고는 들리지 않는 소리가 있어요.” — 박민정 기자";
    if (state.metrics.damage >= 45) return "“짧게 말하겠습니다. 다음에는 조금만 더 일찍 알려 주십시오.” — 한도윤 소방대장";
    return "“확신이 없어도, 왜 그렇게 판단했는지는 기록해 둬.” — 윤서진";
  }

  function renderDayReport(report) {
    if (!report) return;
    var dateParts = String(report.date).split(".");
    $("#reportDate").textContent = dateParts.length === 3 ? dateParts[0] + "년 " + Number(dateParts[1]) + "월 " + Number(dateParts[2]) + "일" : report.date;
    $("#reportTitle").textContent = report.title;
    $("#reportDeck").textContent = report.deck;
    $("#reportSummary").textContent = report.summary;
    $("#reportQuote").textContent = report.quote;
    var regionList = $("#reportRegions");
    regionList.innerHTML = "";
    Object.keys(regions()).forEach(function (id) {
      var region = report.regions[id];
      var status = STATUS_INFO[region.status] || STATUS_INFO.normal;
      var li = document.createElement("li");
      li.innerHTML = "<strong></strong><span></span>";
      $("strong", li).textContent = status.icon + " " + regionName(id);
      $("span", li).textContent = status.label + " / 피해 " + Math.round(region.damage);
      regionList.appendChild(li);
    });
    var metrics = $("#reportMetrics");
    metrics.innerHTML = "";
    [["시민 신뢰도", report.metrics.trust], ["방송국 평판", report.metrics.reputation], ["누적 피해", report.metrics.damage], ["정신 피로도", report.metrics.fatigue]].forEach(function (row) {
      var dt = document.createElement("dt"); var dd = document.createElement("dd");
      dt.textContent = row[0]; dd.textContent = Math.round(row[1]); metrics.appendChild(dt); metrics.appendChild(dd);
    });
    var decisions = $("#reportDecisions");
    decisions.innerHTML = "";
    if (!report.decisions.length) decisions.textContent = "기록된 주요 판단 없음";
    report.decisions.forEach(function (choice) {
      var span = document.createElement("span");
      span.textContent = choice.time + " " + choice.title + " → " + choice.action;
      decisions.appendChild(span);
    });
    $("#nextDayBtn").textContent = report.day >= 7 ? "최종판 확인" : (report.day + 1) + "일차 근무 시작";
    $("#reportTutorialNote").hidden = !(state && state.tutorial && state.tutorial.active);
  }

  function advanceAfterReport() {
    if (state.tutorial && state.tutorial.active) finishTutorialFromReport();
    if (state.day >= 7) { determineEnding(); return; }
    state.day += 1;
    state.gameSeconds = 0;
    state.phase = "shift";
    state.paused = false;
    state.currentEventId = null;
    state.preparedBroadcast = null;
    adjustMetric("fatigue", -12);
    if (state.mode === "loop" && state.day >= 4) state.flags.loopEvidence += 1;
    beginShift();
  }

  function determineEnding() {
    var id = selectEndingFromData();
    if (!id && state.metrics.reputation >= 70 && (state.metrics.damage >= 34 || state.flags.directorCompliance >= 3)) id = "station_person";
    else if (!id && (state.flags.falseAlerts >= 7 || (state.flags.globalAlerts >= 5 && state.metrics.trust < 48))) id = "wolf";
    else if (!id && (state.flags.missedTrue >= 6 || state.metrics.damage >= 58)) id = "silent_night";
    else if (!id) id = "model_broadcaster";
    state.endingId = id;
    state.phase = "ending";
    state.completed = true;
    meta.totalRuns += 1;
    if (meta.unlockedEndings.indexOf(id) === -1) meta.unlockedEndings.push(id);
    syncArchiveUnlocks();
    var selectedEnding = endingData(id);
    (selectedEnding.unlocks || []).forEach(function (recordId) {
      if (archiveRecords().some(function (record) { return record.id === recordId; })) unlockRecord(recordId, false);
    });
    rememberRun();
    if (!meta.loopUnlocked) meta.loopUnlocked = true;
    var score = Math.round(state.metrics.trust + state.metrics.reputation - state.metrics.damage);
    if (!meta.best || score > meta.best.score) meta.best = { score: score, ending: id, mode: state.mode, date: Date.now() };
    saveMeta();
    saveGame(true);
    showEnding(id, false);
  }

  function selectEndingFromData() {
    if (!Array.isArray(DATA.endings)) return null;
    var ordered = DATA.endings.slice().sort(function (a, b) { return Number(b.priority || 0) - Number(a.priority || 0); });
    var match = ordered.find(function (ending) { return endingRequirementsMet(ending.requirements || {}, ending.kind); });
    return match ? (match.canonicalId || match.id) : null;
  }

  function endingRequirementsMet(requirements, kind) {
    if (kind === "truth" && state.mode !== "loop") return false;
    if (requirements.loopMode && state.mode !== "loop") return false;
    if (requirements.minTrust != null && state.metrics.trust < Number(requirements.minTrust)) return false;
    if (requirements.maxTrust != null && state.metrics.trust > Number(requirements.maxTrust)) return false;
    if (requirements.minReputation != null && state.metrics.reputation < Number(requirements.minReputation)) return false;
    if (requirements.maxDamage != null && state.metrics.damage > Number(requirements.maxDamage)) return false;
    if (requirements.minDamage != null && state.metrics.damage < Number(requirements.minDamage)) return false;
    if (requirements.minAccurateDecisions != null && state.flags.accurateDecisions < Number(requirements.minAccurateDecisions)) return false;
    if (requirements.maxFalseAlerts != null && state.flags.falseAlerts > Number(requirements.maxFalseAlerts)) return false;
    if (requirements.minFalseAlerts != null && state.flags.falseAlerts < Number(requirements.minFalseAlerts)) return false;
    if (requirements.minCityAlerts != null && state.flags.globalAlerts < Number(requirements.minCityAlerts)) return false;
    if (requirements.minDirectorObedience != null && state.flags.directorCompliance < Number(requirements.minDirectorObedience)) return false;
    if (requirements.minHolds != null && state.flags.holds < Number(requirements.minHolds)) return false;
    if (requirements.recordsMin != null && knownUnlockedRecordCount() < Number(requirements.recordsMin)) return false;
    if (Array.isArray(requirements.flagsAll) && !requirements.flagsAll.every(function (flag) { return Boolean(state.flags[flag]); })) return false;
    return true;
  }

  function truthEndingEligible() {
    var truth = Array.isArray(DATA.endings) ? DATA.endings.find(function (ending) { return ending.id === "truth"; }) : null;
    var requirements = truth && truth.requirements;
    if (requirements) {
      var flagsReady = !requirements.flagsAll || requirements.flagsAll.every(function (flag) { return Boolean(state.flags[flag]); });
      return state.mode === "loop" && flagsReady && state.flags.accurateDecisions >= Number(requirements.minAccurateDecisions || 0) && state.metrics.damage <= Number(requirements.maxDamage == null ? 100 : requirements.maxDamage) && knownUnlockedRecordCount() >= Number(requirements.recordsMin || 0);
    }
    var evidence = Number(state.flags.loopEvidence) || 0;
    var namedEvidence = Object.keys(state.flags).filter(function (key) { return /^evidence|loopClue|truth/i.test(key) && state.flags[key]; }).length;
    var unknownCallerChoices = Object.keys(state.decisions).filter(function (id) { return /unknown|caller|tape|archive/i.test(id); }).length;
    return evidence + namedEvidence >= 4 && unknownCallerChoices >= 1 && state.metrics.damage < 72;
  }

  function endingData(id) {
    var supplied = DATA.endings;
    var match = Array.isArray(supplied) ? supplied.find(function (item) { return item.id === id || item.canonicalId === id; }) : supplied && supplied[id];
    if (match) return match;
    var fallback = {
      model: { id: "model", code: "ENDING 01", title: "모범 방송인", headline: "늦지 않았고, 지나치지도 않았던 일곱 번의 밤", story: "방송 기록은 화려하지 않았다. 대신 어느 지역에 왜 경보를 내렸는지, 무엇을 더 확인했는지가 또렷이 남았다. 시민들은 완벽한 예측보다 설명 가능한 판단을 신뢰했다.", character: "윤서진은 짧은 엽서를 남겼다. ‘내가 없을 때도 방송은 멈추지 않았네.’" },
      station: { id: "station", code: "ENDING 02", title: "방송국의 사람", headline: "지역 경제는 지켰지만, 사이렌이 닿지 않은 곳들", story: "방송국은 안정적인 운영을 자찬했다. 그러나 몇몇 지역의 주민들은 신문 가장자리에 대피 방송이 늦었던 시각을 붉은 펜으로 적었다.", character: "강태호 국장은 승진했다. 한도윤 소방대장의 무전은 그날 이후 더 짧아졌다." },
      wolf: { id: "wolf", code: "ENDING 03", title: "늑대가 온다", headline: "반복된 긴급 방송, 마지막 경보에는 창문이 열리지 않았다", story: "처음 몇 번의 사이렌에는 거리가 비었다. 그러나 확인되지 않은 경보가 쌓이자 시민들은 라디오의 음량을 줄였다. 실제 위험이 다가온 밤에도 반응은 늦었다.", character: "박민정 기자는 자신의 수첩 첫 장에 적었다. ‘빠른 것과 이른 것은 다르다.’" },
      silence: { id: "silence", code: "ENDING 04", title: "침묵한 밤", headline: "확인을 기다리는 동안 물과 불과 추위는 멈추지 않았다", story: "기록은 신중했다. 지나치게 신중했다. 완벽한 확인을 기다린 문장들은 송출되지 못한 채 텔레타이프 옆에 쌓였다.", character: "한도윤은 마지막 무전에서 책망하지 않았다. 그 침묵이 가장 긴 보고서가 되었다." },
      truth: { id: "truth", code: "ARCHIVE ENDING", title: "마지막 경보 이전", headline: "재난 기록의 시각이 방송 테이프보다 먼저 적혀 있었다", story: "복구된 테이프에는 재난이 일어나기 전 송출된 당신의 목소리가 남아 있었다. 통제실 지하의 시험 송신기와 지워진 관공서 문서, 그리고 매번 다른 시각에 울린 공중전화가 하나의 방향을 가리켰다. 누가 경보를 만들었는지는 끝내 기록되지 않았다.", character: "정체불명의 제보자는 마지막으로 말했다. ‘이번에는 당신이 먼저 전화해요.’ 회선 반대편에서 1989년의 전화벨이 울렸다." }
    };
    var aliases = { model_broadcaster: "model", station_person: "station", silent_night: "silence" };
    return fallback[id] || fallback[aliases[id]] || fallback.model;
  }

  function showEnding(id, restoring) {
    stopTimer();
    var data = endingData(id || state.endingId);
    state.endingId = data.canonicalId || data.id;
    $("#endingCode").textContent = data.code || "FINAL EDITION";
    $("#endingTitle").textContent = data.title;
    $("#endingHeadline").textContent = data.headline || data.description || "일곱 번의 야간 근무가 기록으로 남았다.";
    $("#endingStory").textContent = data.story || data.text || "방송 테이프가 조용히 멈췄다.";
    $("#endingCharacter").textContent = data.character || data.epilogue || reportQuote();
    var regionList = $("#endingRegions"); regionList.innerHTML = "";
    Object.keys(state.regions).forEach(function (regionId) {
      var region = state.regions[regionId]; var status = STATUS_INFO[region.status] || STATUS_INFO.normal;
      var li = document.createElement("li"); li.textContent = status.icon + " " + regionName(regionId) + " — " + status.label + ", 피해 " + Math.round(region.damage); regionList.appendChild(li);
    });
    var choices = $("#endingChoices"); choices.innerHTML = "";
    importantChoices().forEach(function (choice) { var li = document.createElement("li"); li.textContent = choice; choices.appendChild(li); });
    $("#endingScores").innerHTML = '<span>신뢰 <strong>' + Math.round(state.metrics.trust) + '</strong></span><span>평판 <strong>' + Math.round(state.metrics.reputation) + '</strong></span><span>피해 <strong>' + Math.round(state.metrics.damage) + '</strong></span>';
    $("#endingUnlocks").textContent = id === "truth" ? "진실 기록 해금 · ARCHIVE TAPE의 끝은 아직 비어 있습니다." : "엔딩 기록 해금 · 시간 역전 모드를 사용할 수 있습니다.";
    $("#enterLoopBtn").hidden = id === "truth";
    $("#enterLoopBtn").textContent = restoring ? "시간 역전 모드" : "기록 테이프 확인";
    showScreen("endingScreen");
    if (!restoring) audio.play("ending");
  }

  function importantChoices() {
    var result = [];
    if (state.flags.correctAlerts) result.push("정확한 경보 " + state.flags.correctAlerts + "회로 대피를 앞당겼다.");
    if (state.flags.falseAlerts) result.push("근거가 부족한 경보가 " + state.flags.falseAlerts + "회 기록되었다.");
    if (state.flags.missedTrue) result.push("실제 위험 " + state.flags.missedTrue + "건이 방송 없이 지나갔다.");
    if (state.flags.directorCompliance > state.flags.directorDefiance) result.push("강태호 국장의 보류 지시를 주로 따랐다.");
    else if (state.flags.directorDefiance) result.push("방송국의 압박보다 현장 신호를 우선했다.");
    if (state.flags.clearBroadcasts >= 4) result.push("행동 지침이 명확한 방송을 꾸준히 송출했다.");
    if (state.mode === "loop") result.push("이전 테이프의 기억을 안고 같은 일주일을 다시 걸었다.");
    return result.slice(0, 6);
  }

  function rememberRun() {
    var broadcastEchoes = Object.keys(state.decisions).map(function (id) { return state.decisions[id]; }).filter(function (decision) {
      return decision && decision.broadcast;
    }).slice(-3).map(function (decision) { return "이전 방송: " + decision.broadcast; });
    var decisionNotes = state.history.filter(function (item) {
      return /경보|오보|보류/.test(item.action);
    }).slice(-5).map(function (item) { return item.day + "일차 " + item.title + " — " + item.action; });
    meta.loopNotes = broadcastEchoes.concat(decisionNotes).slice(0, 8);
  }

  function showLoopScreen() {
    $("#loopEcho").innerHTML = "";
    var notes = meta.loopNotes.length ? meta.loopNotes.slice(-4) : ["테이프에 남은 판단 기록을 복원할 수 없습니다."];
    notes.forEach(function (note) { var span = document.createElement("span"); span.textContent = "// " + note; $("#loopEcho").appendChild(span); });
    showScreen("loopScreen");
    audio.play("loop");
  }

  function enterLoop() {
    unlockRecord("loop_tape_001", true);
    startNewGame("loop", true);
    toast("기억 노트 일부가 1989년 9월 17일로 전송되었습니다.", "warning");
  }

  function unlockRecord(id, notify) {
    if (!id || meta.unlockedRecords.indexOf(id) !== -1) return;
    meta.unlockedRecords.push(id);
    saveMeta();
    if (notify) toast("사건 기록이 해금되었습니다: " + recordTitle(id), "success");
  }

  function syncArchiveUnlocks() {
    archiveRecords().forEach(function (record) {
      if (meta.unlockedRecords.indexOf(record.id) !== -1) return;
      var rule = record.unlock || {};
      var unlocked = false;
      if (rule.event && state && state.delivered.indexOf(rule.event) !== -1) unlocked = true;
      if (rule.flag && state && state.flags[rule.flag]) unlocked = true;
      if (Array.isArray(rule.flagsAny) && state && rule.flagsAny.some(function (flag) { return Boolean(state.flags[flag]); })) unlocked = true;
      if (Array.isArray(rule.flagsAll) && state && rule.flagsAll.every(function (flag) { return Boolean(state.flags[flag]); })) unlocked = true;
      if (rule.falseReportsClassified && state && state.flags.correctFalse >= Number(rule.falseReportsClassified)) unlocked = true;
      if (rule.dayComplete && state && state.dayReports.some(function (report) { return Number(report.day) >= Number(rule.dayComplete); })) unlocked = true;
      if (rule.ending && endingIsUnlocked(rule.ending)) unlocked = true;
      if (unlocked) unlockRecord(record.id, false);
    });
  }

  function endingIsUnlocked(id) {
    var aliases = { model: "model_broadcaster", station: "station_person", silence: "silent_night" };
    return meta.unlockedEndings.indexOf(id) !== -1 || meta.unlockedEndings.indexOf(aliases[id]) !== -1;
  }

  function recordTitle(id) {
    var record = archiveRecords().find(function (item) { return item.id === id; });
    return record ? record.title : id.replace(/_/g, " ");
  }

  function knownUnlockedRecordCount() {
    var known = new Set(archiveRecords().map(function (record) { return record.id; }));
    return meta.unlockedRecords.filter(function (id, index, list) { return known.has(id) && list.indexOf(id) === index; }).length;
  }

  function renderArchive() {
    var records = archiveRecords();
    var filtered = records.filter(function (item) { return currentArchiveFilter === "all" || archiveFilterCategory(item) === currentArchiveFilter; });
    var knownUnlocked = knownUnlockedRecordCount();
    $("#archiveProgress").textContent = knownUnlocked + " / " + records.length;
    var root = $("#archiveList"); root.innerHTML = "";
    filtered.forEach(function (record) {
      var unlocked = meta.unlockedRecords.indexOf(record.id) !== -1 || (record.category === "ending" && meta.unlockedEndings.indexOf(record.endingId || record.id.replace("ending_", "")) !== -1);
      var button = document.createElement("button");
      button.className = "archive-file " + (unlocked ? "is-unlocked" : "is-locked");
      button.dataset.recordId = record.id;
      button.disabled = !unlocked;
      button.innerHTML = '<span>' + (unlocked ? (record.code || "FILE") : "LOCKED") + '</span><strong></strong><small></small>';
      $("strong", button).textContent = unlocked ? record.title : maskedTitle(record.title);
      $("small", button).textContent = unlocked ? (record.subtitle || categoryLabel(record.category || record.type)) : "???";
      root.appendChild(button);
    });
    if (!filtered.length) root.innerHTML = '<p class="archive-empty">이 분류에는 보관된 기록이 없습니다.</p>';
    if (records.length && knownUnlocked >= records.length) renderArchiveBonus();
  }

  function archiveFilterCategory(record) {
    var category = record.category || record.type;
    if (category === "people") return "person";
    if (category === "internal" || category === "reports") return "document";
    if (category === "region") return "disaster";
    if (category === "mystery") return meta.loopUnlocked ? "loop" : "document";
    return category;
  }

  function maskedTitle(title) {
    var text = String(title || "기록");
    return text.slice(0, Math.min(2, text.length)) + " " + "?".repeat(Math.max(3, text.length - 2));
  }

  function categoryLabel(category) {
    return ({ person: "인물 기록", disaster: "재난 기록", document: "내부 문서", ending: "엔딩 기록", loop: "시간 역전 단서" })[category] || "사건 기록";
  }

  function showArchiveRecord(id) {
    var record = archiveRecords().find(function (item) { return item.id === id; });
    if (!record || meta.unlockedRecords.indexOf(id) === -1 && !(record.category === "ending" && meta.unlockedEndings.indexOf(record.endingId || id.replace("ending_", "")) !== -1)) return;
    $$(".archive-file").forEach(function (button) { button.classList.toggle("is-selected", button.dataset.recordId === id); });
    var detail = $("#archiveDetail");
    detail.innerHTML = '<span class="archive-code"></span><h2></h2><p class="archive-subtitle"></p><div class="archive-content"></div>';
    $(".archive-code", detail).textContent = record.code || categoryLabel(record.category || record.type);
    $("h2", detail).textContent = record.title;
    $(".archive-subtitle", detail).textContent = record.subtitle || "동부지역 재난방송센터 보관 기록";
    var content = record.content || record.text || record.description || "기록 내용이 일부 손상되어 있습니다.";
    if (Array.isArray(content)) content = content.join("\n\n");
    content.split(/\n{2,}/).forEach(function (paragraph) { var p = document.createElement("p"); p.textContent = paragraph; $(".archive-content", detail).appendChild(p); });
  }

  function renderArchiveBonus() {
    var detail = $("#archiveDetail");
    detail.innerHTML = '<span class="archive-code">CABINET COMPLETE</span><h2>모든 기록을 찾은 담당자에게</h2><p>이 게임의 정답은 제보의 참·거짓 목록이 아닙니다. 불완전한 정보 속에서도 판단 이유를 남기고, 다음 사람에게 더 나은 선택 조건을 건네는 일이 방송의 마지막 경보였습니다.</p><p>끝까지 들어 주셔서 감사합니다.</p>';
  }

  function activateMobilePanel(name) {
    $$("#mobileTabs button").forEach(function (button) {
      var active = button.dataset.panel === name;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    $$(".mobile-panel").forEach(function (panel) { panel.classList.toggle("is-active", panel.dataset.mobilePanel === name); });
  }

  function togglePause(force) {
    if (!state || state.phase !== "shift") return;
    state.paused = typeof force === "boolean" ? force : !state.paused;
    $("#pauseOverlay").hidden = !state.paused;
    $("#pauseBtn").textContent = state.paused ? "▶" : "Ⅱ";
    announce(state.paused ? "게임이 일시정지되었습니다." : "게임을 계속합니다.");
  }

  function toggleMute() {
    meta.settings.muted = !meta.settings.muted;
    saveMeta();
    applySettings();
    toast(meta.settings.muted ? "효과음을 껐습니다." : "효과음을 켰습니다.", "info");
    if (!meta.settings.muted) audio.play("click");
  }

  function goTitle() {
    stopTimer();
    if (state && !state.completed) saveGame(true);
    updateContinueButton();
    showScreen("titleScreen");
  }

  function resetAllData() {
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(META_KEY); } catch (error) { /* no-op */ }
    meta = deepClone(DEFAULT_META);
    state = null;
    applySettings();
    populateSettings();
    updateContinueButton();
    closeModal("confirmModal", false);
    showScreen("titleScreen");
    toast("저장 데이터와 해금 기록을 초기화했습니다.", "success");
  }

  function bindEvents() {
    document.addEventListener("pointerdown", function () { audio.init(); }, { once: true });
    document.addEventListener("keydown", function () { audio.init(); }, { once: true });

    $$("[data-menu]").forEach(function (button) {
      button.addEventListener("click", function () {
        audio.play("click");
        var menu = button.dataset.menu;
        if (menu === "new") startNewGame("normal", false);
        else if (menu === "continue") continueGame();
        else if (menu === "archive") { currentArchiveFilter = "all"; renderArchive(); showScreen("archiveScreen"); }
        else if (menu === "settings") { populateSettings(); showScreen("settingsScreen"); }
        else if (menu === "credits") showScreen("creditsScreen");
      });
    });
    $$(".back-btn").forEach(function (button) { button.addEventListener("click", goTitle); });
    $("#skipOpeningBtn").addEventListener("click", skipOpening);
    $("#beginShiftBtn").addEventListener("click", beginShift);
    $("#intelList").addEventListener("click", function (event) { var button = event.target.closest("[data-event-id]"); if (button) selectEvent(button.dataset.eventId); });
    $$(".channel-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        currentFilter = button.dataset.filter;
        $$(".channel-btn").forEach(function (item) { var active = item === button; item.classList.toggle("is-active", active); item.setAttribute("aria-pressed", active ? "true" : "false"); });
        renderInbox();
      });
    });
    $$(".region").forEach(function (button) { button.addEventListener("click", function () { selectRegion(button.dataset.region); }); });
    $("#regionHistoryBtn").addEventListener("click", showRegionHistory);
    $$(".action-btn[data-action]").forEach(function (button) { button.addEventListener("click", function () { performAction(button.dataset.action); }); });
    $("#endShiftBtn").addEventListener("click", requestEndShift);
    $("#memoInput").addEventListener("input", function () { $("#memoCount").textContent = this.value.length + " / 180"; });
    $("#saveMemoBtn").addEventListener("click", function () {
      if (!state || !state.currentEventId) return;
      state.memos[state.currentEventId] = $("#memoInput").value.trim();
      toast("담당자 메모를 저장했습니다.", "success"); saveGame(false);
    });
    $$("#mobileTabs button").forEach(function (button) { button.addEventListener("click", function () { activateMobilePanel(button.dataset.panel); }); });
    $("#pauseBtn").addEventListener("click", function () { togglePause(); });
    $("#muteBtn").addEventListener("click", toggleMute);
    $("#resumeBtn").addEventListener("click", function () { togglePause(false); });
    $("#tutorialNextBtn").addEventListener("click", continueTutorial);
    $("#skipTutorialBtn").addEventListener("click", skipTutorial);

    $("#broadcastModal").addEventListener("change", function (event) {
      var label = event.target.closest(".fragment-option");
      if (!label) return;
      var kind = label.dataset.fragmentKind;
      broadcastDraft[kind] = label.dataset.fragmentId;
      $$('.fragment-option[data-fragment-kind="' + kind + '"]').forEach(function (item) { item.classList.toggle("is-selected", item === label); });
      updateBroadcastPreview();
    });
    $("#sendBroadcastBtn").addEventListener("click", submitBroadcast);
    $$('[data-close-modal="broadcast"]').forEach(function (button) { button.addEventListener("click", function () { closeModal("broadcastModal"); }); });
    $$('[data-close-modal="region"]').forEach(function (button) { button.addEventListener("click", function () { closeModal("regionModal"); }); });
    $("#confirmCancelBtn").addEventListener("click", function () { closeModal("confirmModal"); });
    $("#confirmOkBtn").addEventListener("click", function () {
      var callback = pendingConfirm;
      closeModal("confirmModal");
      if (typeof callback === "function") callback();
    });
    $("#fatigueConfirmCheck").addEventListener("change", function () { $("#confirmOkBtn").disabled = !this.checked; });

    $("#nextDayBtn").addEventListener("click", advanceAfterReport);
    $("#completeTutorialBtn").addEventListener("click", finishTutorialFromReport);
    $("#returnMenuFromReportBtn").addEventListener("click", goTitle);
    $("#endingMenuBtn").addEventListener("click", function () { try { localStorage.removeItem(SAVE_KEY); } catch (error) { /* no-op */ } goTitle(); });
    $("#restartBtn").addEventListener("click", function () { startNewGame("normal", true); });
    $("#enterLoopBtn").addEventListener("click", showLoopScreen);
    $("#declineLoopBtn").addEventListener("click", goTitle);
    $("#acceptLoopBtn").addEventListener("click", enterLoop);

    $$("#archiveFilters button").forEach(function (button) {
      button.addEventListener("click", function () {
        currentArchiveFilter = button.dataset.archiveFilter;
        $$("#archiveFilters button").forEach(function (item) { item.classList.toggle("is-active", item === button); });
        renderArchive();
      });
    });
    $("#archiveList").addEventListener("click", function (event) { var button = event.target.closest("[data-record-id]"); if (button) showArchiveRecord(button.dataset.recordId); });

    $("#volumeSetting").addEventListener("input", function () { $("#volumeOutput").textContent = this.value + "%"; });
    $("#saveSettingsBtn").addEventListener("click", function () {
      meta.settings = readSettingsForm();
      saveMeta(); applySettings();
      if (state && state.tutorial && meta.settings.tutorialReplay) { state.tutorial.active = true; state.tutorial.index = 0; }
      toast("설정을 저장했습니다.", "success");
    });
    $("#resetSaveBtn").addEventListener("click", function () { confirmAction("저장 데이터 초기화", "현재 진행, 설정, 엔딩과 사건 기록을 모두 삭제합니다. 이 작업은 되돌릴 수 없습니다.", resetAllData); });

    document.addEventListener("keydown", handleKeyboard);
    document.addEventListener("visibilitychange", function () { if (document.hidden && state && state.phase === "shift" && !state.paused) togglePause(true); });
    window.addEventListener("beforeunload", function () { if (state && !state.completed) saveGame(true); });
  }

  function handleKeyboard(event) {
    var activeModal = $(".modal:not([hidden])");
    if (event.key === "Tab" && activeModal) {
      var modalFocusables = $$("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])", activeModal).filter(function (element) { return !element.hidden; });
      if (modalFocusables.length) {
        var focusIndex = modalFocusables.indexOf(document.activeElement);
        if (event.shiftKey && focusIndex <= 0) { modalFocusables[modalFocusables.length - 1].focus(); event.preventDefault(); }
        else if (!event.shiftKey && focusIndex === modalFocusables.length - 1) { modalFocusables[0].focus(); event.preventDefault(); }
      }
    }
    var tag = event.target.tagName;
    var typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (event.key === "Escape") {
      var open = activeModal;
      if (open) { closeModal(open.id); event.preventDefault(); return; }
      if ($("#gameScreen").classList.contains("is-active")) { togglePause(); event.preventDefault(); return; }
      if (!$("#titleScreen").classList.contains("is-active")) { goTitle(); event.preventDefault(); }
      return;
    }
    if (typing) return;
    if ((event.key === "m" || event.key === "M")) { toggleMute(); event.preventDefault(); return; }
    if (event.code === "Space" && state && state.phase === "shift") { togglePause(); event.preventDefault(); return; }
    if (/^[1-9]$/.test(event.key) && state && state.phase === "shift" && $("#gameScreen").classList.contains("is-active")) {
      var buttons = $$("#intelList [data-event-id]");
      var index = Number(event.key) - 1;
      if (buttons[index]) { selectEvent(buttons[index].dataset.eventId); event.preventDefault(); }
      return;
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowLeft") && $("#titleScreen").classList.contains("is-active")) {
      var menu = $$(".main-menu button:not([disabled])");
      var current = menu.indexOf(document.activeElement);
      var step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
      menu[(current + step + menu.length) % menu.length].focus();
      event.preventDefault();
    }
  }

  function initialize() {
    if (!window.GAME_DATA) {
      DATA = { regions: FALLBACK_REGIONS, disasters: FALLBACK_DISASTERS, events: [], archive: [] };
      window.setTimeout(function () { toast("게임 데이터 파일을 읽지 못했습니다. data.js와 같은 폴더인지 확인하세요.", "warning"); }, 250);
    }
    bindEvents();
    applySettings();
    populateSettings();
    updateContinueButton();
    $("#saveVersionLabel").textContent = SAVE_VERSION;
    showScreen("titleScreen");
  }

  window.__DB89_TEST__ = {
    getState: function () { return state ? deepClone(state) : null; },
    getMeta: function () { return deepClone(meta); },
    start: function (mode) { startNewGame(mode || "normal", true); },
    advance: function (seconds) { if (!state) return; state.gameSeconds = clamp(state.gameSeconds + Number(seconds || 0), 0, SHIFT_SECONDS); deliverDueEvents(); renderAll(); },
    finishDay: function () { if (state) finishDay(); },
    choose: function (eventId, action) { if (!state) return; selectEvent(eventId); if (action === "false") classifyFalse(eventById(eventId), inboxEntry(eventId)); else if (action === "hold") holdEvent(eventById(eventId), inboxEntry(eventId)); },
    reset: resetAllData
  };

  initialize();
}());
