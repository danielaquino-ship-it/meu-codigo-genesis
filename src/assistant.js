(() => {
  if (window.__gcProCleanup) {
    try { window.__gcProCleanup(); } catch {}
  }
  if (document.getElementById('gc-pro-dock-host')) {
    document.getElementById('gc-pro-dock-host').remove();
    if (window.__gcProInterval) clearInterval(window.__gcProInterval);
    document.querySelectorAll('.gc-pro-card-timer, #gc-pro-copy-both-btn').forEach(el => el.remove());
  }

  // ===== CONFIGURAÇÕES E STORAGE (DATA LOCAL) =====
  const nowDate = new Date();
  const TODAY_STR = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const START_OF_DAY_ISO = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate(), 0, 0, 0, 0).toISOString();
  const END_OF_DAY_ISO = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() + 1, 0, 0, 0, 0).toISOString();
  const ANALYTICS_INTERACTIONS_URL = `https://${location.hostname}/directory/#/analytics/agents/interactions/me?end=${encodeURIComponent(END_OF_DAY_ISO)}&mediaType=all&start=${encodeURIComponent(START_OF_DAY_ISO)}&tabId=1`;

  const TODAY_KEY = 'gc_pro_interactions_v4_' + TODAY_STR;
  const ADJ_KEY = 'gc_pro_adjustments_v1_' + TODAY_STR;
  const CFG_KEY = 'gc_pro_config_v3';
  const METRICS_KEY = 'gc_pro_metrics_v3';

  const THRESHOLD_SEC = 70; // 1m 10s (regra de corte: >= 70s)
  const CHECKMARK_THRESHOLD_MS = THRESHOLD_SEC * 1000;
  const TARGET_TMA_SECONDS = 15 * 60; // 15 min (900s) para indicador visual ▲ / ● / ▼
  const CONVERSATION_TARGET = 45; // Meta diária padrão
  const MISSING_GRACE_TICKS = 3; // 3s ausente no DOM antes de encerrar
  const ACTIVITY_COOLDOWN_SEC = 4; // 4s sem clicar/digitar para começar a contar os 25s
  const AUTO_IDLE_SEC = 25; // 25s de espera após a carência de 4s
  const RELOAD_GRACE_MS = 20 * 60 * 1000; // 20 min de tolerância para reabrir sessão após F5
  const GENERIC_NAME_RE = /^(cliente(\s+anonimo)?|anonimo|visitante|interacao|usuario|desconhecido|sem\s+nome|nao\s+identificado)$/i;
  const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  const DASH_PIP_URL = 'https://script.google.com/a/macros/grupobrisanet.com.br/s/AKfycbysdYRZyX0strR8XbMVoc2UEKB6mHGzD8iugx1-O8_NFRkZJeiiulLpIlv4gA1fANp2/exec';

  const THEMES = {
    deepspace: {
      name: 'Deep Space', desc: 'Azul cósmico com pulso ciano orbital',
      bg: '#0b101d', surface: '#121a2d', border: '#243454', text: '#eaf2ff', muted: '#8ba3c7',
      grad: 'linear-gradient(135deg, #0f2046, #1d4ed8, #06b6d4, #0f2046)',
      accent: '#38bdf8', success: '#22c55e', danger: '#f43f5e'
    },
    nebula: {
      name: 'Nebula Pulse', desc: 'Nebulosa violeta com brilho magenta',
      bg: '#120d1d', surface: '#1b132b', border: '#352452', text: '#f3ecff', muted: '#a792c9',
      grad: 'linear-gradient(135deg, #2e1065, #7c3aed, #c026d3, #2e1065)',
      accent: '#c084fc', success: '#34d399', danger: '#fb7185'
    },
    aurora: {
      name: 'Quantum Aurora', desc: 'Luz boreal esmeralda e azul quântico',
      bg: '#091616', surface: '#102424', border: '#1f4242', text: '#e6f7f5', muted: '#7fb3ad',
      grad: 'linear-gradient(135deg, #064e3b, #059669, #0891b2, #064e3b)',
      accent: '#2dd4bf', success: '#4ade80', danger: '#f87171'
    },
    cyber: {
      name: 'Cyber Obsidian', desc: 'Grafite metálico com índigo neural',
      bg: '#111318', surface: '#191d26', border: '#2d3545', text: '#edf0f7', muted: '#8e98ad',
      grad: 'linear-gradient(135deg, #1e293b, #4f46e5, #6366f1, #1e293b)',
      accent: '#818cf8', success: '#22c55e', danger: '#ef4444'
    },
    horizon: {
      name: 'Event Horizon', desc: 'Ônix espacial com borda solar âmbar',
      bg: '#14110f', surface: '#1f1a16', border: '#3d3126', text: '#faf3eb', muted: '#b5a291',
      grad: 'linear-gradient(135deg, #451a03, #d97706, #ea580c, #451a03)',
      accent: '#f59e0b', success: '#22c55e', danger: '#ef4444'
    },
    eclipse: {
      name: 'Eclipse Mono', desc: 'Degradê minimalista de branco para preto',
      bg: '#0d0d0f', surface: '#17171b', border: '#323238', text: '#f4f4f5', muted: '#a1a1aa',
      grad: 'linear-gradient(135deg, #ffffff, #71717a, #18181b, #000000)',
      accent: '#e4e4e7', success: '#22c55e', danger: '#ef4444'
    }
  };

  const METRIC_META = {
    'Number of Interaction Answered': { label: 'Qtd. Interações Atendidas', type: 'high', min: 32, mid: 36, max: 40, scaleMax: 44 },
    'Number of Interaction': { label: 'Total de Interações', type: 'high', min: 32, mid: 36, max: 40, scaleMax: 44 },
    'Average After Call Work': { label: 'TPC Médio', type: 'mid', min: 5, midLow: 10, midHigh: 15, max: 30, scaleMax: 35 },
    'Average Handle Time': { label: 'TMA Geral', type: 'mid', min: 60, midLow: 300, midHigh: 460, max: 600, scaleMax: 900 },
    'Interaction Answered Ratio': { label: 'Taxa de Atendimento', type: 'high', min: 83, mid: 88, max: 92, scaleMax: 100 },
    'Calls Transferred Ratio': { label: 'Taxa de Transferência', type: 'low', min: 10, mid: 20, max: 35, scaleMax: 100 },
    'After Call Work Time Ratio': { label: 'Taxa de TPC', type: 'low', min: 2, mid: 5, max: 10, scaleMax: 25 },
    'Hold Time Ratio': { label: 'Taxa de Espera', type: 'low', min: 5, mid: 15, max: 30, scaleMax: 60 },
    'Average Hold Time': { label: 'Tempo Médio em Espera', type: 'low', min: 60, mid: 180, max: 360, scaleMax: 720 },
    'AVERAGE_TALK_TIME': { label: 'Tempo Médio de Conversa', type: 'mid', min: 60, midLow: 180, midHigh: 360, max: 480, scaleMax: 660 },
    'AVERAGE_ALERT_TIME': { label: 'Tempo Médio de Alerta', type: 'low', min: 3, mid: 6, max: 10, scaleMax: 20 },
    'Number of Transfer': { label: 'Qtd. de Transferências', type: 'low', min: 2, mid: 5, max: 10, scaleMax: 20 },
    'Total Talk Time': { label: 'Tempo Total de Conversa', type: 'high', min: 3600, mid: 10800, max: 18000, scaleMax: 21600 }
  };

  let config = Object.assign({
    theme: 'deepspace',
    customArgb: { c1: '#ff0080', c2: '#7928ca', c3: '#00dfd8', alpha: 100, angle: 135 },
    showClock: true,
    intMinimized: false,
    aiMinimized: false,
    autoEnter: false,
    dailyTarget: CONVERSATION_TARGET,
    apiUrl: 'https://api.groq.com/openai/v1/chat/completions',
    apiKey: '',
    model: 'openai/gpt-oss-20b'
  }, JSON.parse(localStorage.getItem(CFG_KEY) || '{}'));

  if (!config.customArgb) {
    config.customArgb = { c1: '#ff0080', c2: '#7928ca', c3: '#00dfd8', alpha: 100, angle: 135 };
  }

  let interactions = JSON.parse(localStorage.getItem(TODAY_KEY) || localStorage.getItem('gc_pro_interactions_v3_' + TODAY_STR) || '{}');
  let adjustments = Object.assign({ chatOffset: 0, voiceOffset: 0 }, JSON.parse(localStorage.getItem(ADJ_KEY) || '{}'));
  let cachedMetrics = JSON.parse(localStorage.getItem(METRICS_KEY) || '{"updatedAt":null,"points":null,"items":[]}');
  let analyticsSupport = { total: null, chat: 0, voice: 0, updatedAt: null, loading: false };
  let cachedUserId = null;
  let menuOpen = false;
  let pipLoaded = false;
  let lastAutoClickTs = 0;

  // ===== CONTROLE DE ATIVIDADE REAL DO USUÁRIO (SHADOW DOM + IFRAMES INTERNOS) =====
  let lastUserActivityTs = Date.now();
  let isAutoClicking = false;
  let knownRosterKeys = new Set();
  let rosterInitialized = false;
  const boundTargets = new WeakSet();
  const KEY_EVENTS = ['keydown', 'keyup', 'input', 'beforeinput'];
  const ALL_DEEP_EVENTS = ['mousedown', 'keydown', 'keyup', 'input', 'beforeinput'];

  const isUserMenuOpen = () => {
    const menus = document.querySelectorAll('.menu-options, [data-testid="user-settings-presence-button"]');
    for (const m of menus) {
      if (m && m.offsetParent !== null) {
        const rect = m.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return true;
      }
    }
    return false;
  };

  const isEventInOurDock = (e) => {
    const dock = document.getElementById('gc-pro-dock-host');
    if (!dock) return false;
    if (typeof e.composedPath === 'function') {
      return e.composedPath().includes(dock);
    }
    return e.target instanceof Node && dock.contains(e.target);
  };

  const isEventInside = (e, selector) => {
    const el = document.querySelector(selector);
    if (!el || el.classList.contains('hidden') || el.offsetParent === null) return false;
    if (typeof e.composedPath === 'function') {
      return e.composedPath().includes(el);
    }
    return e.target instanceof Node && el.contains(e.target);
  };

  const markUserActivity = (e) => {
    if (isAutoClicking) return;
    if (e && e.isTrusted === false) return;
    if (e && isEventInOurDock(e)) return;
    lastUserActivityTs = Date.now();
  };

  const onMainWindowActivity = (e) => {
    if (isAutoClicking) return;
    if (e && e.isTrusted === false) return;
    if (isEventInOurDock(e)) return;

    if (KEY_EVENTS.includes(e.type)) {
      lastUserActivityTs = Date.now();
      return;
    }

    const inConversation = isEventInside(e, '.selected-interaction-container');
    const inRosterClick = e.type === 'mousedown' && isEventInside(e, '.acd-interactions-list .interactions');
    if (!inConversation && !inRosterClick) return;
    lastUserActivityTs = Date.now();
  };

  ALL_DEEP_EVENTS.forEach(evt => window.addEventListener(evt, onMainWindowActivity, { capture: true, passive: true }));

  const bindDeepActivityListeners = () => {
    const dock = document.getElementById('gc-pro-dock-host');
    const visited = new Set();

    const walkRoot = (root) => {
      if (!root || visited.has(root)) return;
      visited.add(root);

      const elements = root.querySelectorAll ? root.querySelectorAll('*') : [];
      for (const el of elements) {
        if (el === dock) continue;

        if (el.shadowRoot) {
          if (!boundTargets.has(el.shadowRoot)) {
            ALL_DEEP_EVENTS.forEach(evt => el.shadowRoot.addEventListener(evt, markUserActivity, { capture: true, passive: true }));
            boundTargets.add(el.shadowRoot);
          }
          walkRoot(el.shadowRoot);
        }

        if (el.tagName === 'IFRAME') {
          try {
            const win = el.contentWindow;
            const doc = el.contentDocument;
            if (win && !boundTargets.has(win)) {
              ALL_DEEP_EVENTS.forEach(evt => win.addEventListener(evt, markUserActivity, { capture: true, passive: true }));
              boundTargets.add(win);
            }
            if (doc) walkRoot(doc);
          } catch {}
        }
      }
    };

    walkRoot(document);
  };

  const isConversationAudioPlaying = () => {
    const container = document.querySelector('.selected-interaction-container');
    if (!container || container.classList.contains('hidden') || container.offsetParent === null) return false;

    const checkRoot = (root) => {
      if (!root) return false;
      const media = root.querySelectorAll('audio, video');
      for (const m of media) {
        if (!m.paused && !m.ended && m.readyState >= 2) return true;
      }
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot && checkRoot(el.shadowRoot)) return true;
        if (el.tagName === 'IFRAME') {
          try { if (checkRoot(el.contentDocument)) return true; } catch {}
        }
      }
      return false;
    };

    return checkRoot(container);
  };

  window.__gcProCleanup = () => {
    ALL_DEEP_EVENTS.forEach(evt => window.removeEventListener(evt, onMainWindowActivity, { capture: true }));
    if (window.__gcProInterval) clearInterval(window.__gcProInterval);
  };

  const saveConfig = () => localStorage.setItem(CFG_KEY, JSON.stringify(config));
  const saveInteractions = () => localStorage.setItem(TODAY_KEY, JSON.stringify(interactions));
  const saveAdjustments = () => localStorage.setItem(ADJ_KEY, JSON.stringify(adjustments));
  const saveMetrics = () => localStorage.setItem(METRICS_KEY, JSON.stringify(cachedMetrics));

  // ===== PRIVACIDADE E UTILITÁRIOS =====
  const hexToRgba = (hex, alphaPct = 100) => {
    const clean = (hex || '#38bdf8').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    const a = Math.max(0.2, Math.min(1, (alphaPct || 100) / 100));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  };

  const buildCustomArgbTheme = () => {
    const a = config.customArgb || { c1: '#ff0080', c2: '#7928ca', c3: '#00dfd8', alpha: 100, angle: 135 };
    const r1 = hexToRgba(a.c1, a.alpha);
    const r2 = hexToRgba(a.c2, a.alpha);
    const r3 = hexToRgba(a.c3, a.alpha);
    return {
      name: 'ARGB Custom',
      desc: 'Seu degradê personalizado',
      bg: '#0c0d12',
      surface: '#151720',
      border: '#2c3040',
      text: '#f4f6fb',
      muted: '#9ca3b8',
      grad: `linear-gradient(${a.angle || 135}deg, ${r1}, ${r2}, ${r3}, ${r1})`,
      accent: a.c3 || a.c1 || '#38bdf8',
      success: '#22c55e',
      danger: '#f43f5e'
    };
  };

  const normalizeText = (str) => (str || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  const extractPhoneDigits = (text) => {
    const m = (text || '').match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\d{4}|\d{4})-?\d{4}/);
    if (!m) return null;
    const digits = m[0].replace(/\D/g, '');
    return digits.length >= 8 ? digits : null;
  };

  const buildClientKey = (rawName, phoneDigits) => {
    if (phoneDigits) return `tel:${phoneDigits}`;
    const norm = normalizeText(rawName);
    if (norm.length >= 3 && !GENERIC_NAME_RE.test(norm)) return `name:${norm}`;
    return null;
  };

  const scrubPII = (text, keepPhone = false) => {
    let out = (text || '')
      .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF_OCULTO]')
      .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[CNPJ_OCULTO]')
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}/gi, '[EMAIL_OCULTO]')
      .replace(/\b\d{5}-?\d{3}\b/g, '[CEP_OCULTO]')
      .replace(/\b\d{2}\/\d{2}\/\d{4}\b/g, '[DATA_OCULTA]');
    if (!keepPhone) {
      out = out.replace(/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9\d{4}|\d{4})-?\d{4}\b/g, '[TEL_OCULTO]');
    }
    return out.trim();
  };

  const fmtTime = (s) => {
    const sec = Math.max(0, Math.floor(s || 0));
    const m = Math.floor(sec / 60);
    const r = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const fmtMetricVal = (val, unitType) => {
    if (val === null || val === undefined || Number.isNaN(val)) return '-';
    if (unitType === 'Seconds') {
      const total = Math.round(val);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      if (h > 0) return `${h}h ${m}m`;
      if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
      return `${s}s`;
    }
    if (unitType === 'Percent') return `${val.toFixed(1).replace('.', ',')}%`;
    return String(Math.round(val));
  };

  const getTmaIndicator = (avgTmaSec) => {
    if (!avgTmaSec || avgTmaSec <= 0) return { symbol: '', color: 'var(--accent)', label: 'Sem dados' };
    if (avgTmaSec < TARGET_TMA_SECONDS * 0.9) return { symbol: '▲', color: '#22c55e', label: 'Abaixo de 90% do limite (Ótimo)' };
    if (avgTmaSec <= TARGET_TMA_SECONDS * 1.1) return { symbol: '●', color: '#eab308', label: 'Entre 90% e 110% do limite (Atenção)' };
    return { symbol: '▼', color: '#f43f5e', label: 'Acima de 110% do limite (Alto)' };
  };

  // ===== API DE MÉTRICAS + APOIO ANALYTICS INTERACTIONS DO GENESYS =====
  const getGenesysToken = () => {
    for (const raw of [
      sessionStorage.getItem('gcui_auth'),
      sessionStorage.getItem('gcui_session'),
      localStorage.getItem('pc_auth')
    ]) {
      if (!raw) continue;
      try {
        const o = JSON.parse(raw);
        const t = o.token || o.access_token || o.accessToken || o?.auth?.token || o?.session?.token;
        if (t && t.length > 20) return t;
      } catch {}
      const clean = raw.replace(/^["']|["']$/g, '').trim();
      if (clean.length > 20 && !clean.includes(' ')) return clean;
    }
    return null;
  };

  const evaluateLifeBar = (val, unitType, rule) => {
    if (!rule) {
      const pct = unitType === 'Percent' ? Math.max(2, Math.min(98, val)) : 50;
      return {
        pct, inTarget: false, segments: ['seg-0', 'seg-1', 'seg-2', 'seg-3'],
        minLbl: '0', midLbl: unitType === 'Percent' ? '50%' : '-', maxLbl: unitType === 'Percent' ? '100%' : '-'
      };
    }
    const scaleMax = rule.scaleMax || rule.max * 1.2;
    const pct = Math.max(2, Math.min(98, (val / scaleMax) * 100));

    if (rule.type === 'high') {
      return {
        pct, inTarget: val >= rule.max, segments: ['seg-0', 'seg-1', 'seg-2', 'seg-3'],
        minLbl: fmtMetricVal(rule.min, unitType), midLbl: fmtMetricVal(rule.mid, unitType), maxLbl: fmtMetricVal(rule.max, unitType)
      };
    }
    if (rule.type === 'low') {
      return {
        pct, inTarget: val <= rule.min, segments: ['seg-3', 'seg-2', 'seg-1', 'seg-0'],
        minLbl: fmtMetricVal(rule.min, unitType), midLbl: fmtMetricVal(rule.mid, unitType), maxLbl: fmtMetricVal(rule.max, unitType)
      };
    }
    return {
      pct, inTarget: val >= rule.midLow && val <= rule.midHigh, segments: ['seg-0', 'seg-2', 'seg-3', 'seg-2', 'seg-0'],
      minLbl: fmtMetricVal(rule.min, unitType),
      midLbl: `${fmtMetricVal(rule.midLow, unitType)}–${fmtMetricVal(rule.midHigh, unitType)}`,
      maxLbl: fmtMetricVal(rule.max, unitType)
    };
  };

  const syncMetricsAPI = async () => {
    const token = getGenesysToken();
    const statusEl = shadow.getElementById('met-status');
    if (!token) {
      if (statusEl) statusEl.textContent = 'Sessão do Genesys não detectada.';
      return;
    }

    const hostApi = location.hostname.replace(/^apps?\./, 'api.');
    const headers = { Authorization: 'Bearer ' + token };
    if (statusEl) statusEl.textContent = 'Atualizando indicadores...';

    try {
      const [valRes, ptsRes] = await Promise.all([
        fetch(`https://${hostApi}/api/v2/gamification/scorecards/values/trends?startWorkday=${TODAY_STR}&endWorkday=${TODAY_STR}`, { headers }),
        fetch(`https://${hostApi}/api/v2/gamification/scorecards/points/trends?startWorkday=${TODAY_STR}&endWorkday=${TODAY_STR}`, { headers })
      ]);

      let points = cachedMetrics.points;
      if (ptsRes.ok) {
        const ptsData = await ptsRes.json();
        points = ptsData?.averagePoints ?? ptsData?.trend?.[0]?.points ?? points;
      }

      if (valRes.ok) {
        const valData = await valRes.json();
        const items = (valData?.results || []).map((r) => {
          const rawName = r.metricDefinition?.name || 'Indicador';
          const rule = METRIC_META[rawName];
          const val = r.average ?? r.trend?.[0]?.value ?? 0;
          const unitType = r.unitType || 'Number';
          const bar = evaluateLifeBar(val, unitType, rule);
          return {
            rawName,
            title: rule ? rule.label : rawName,
            valueFormatted: fmtMetricVal(val, unitType),
            pct: bar.pct,
            inTarget: bar.inTarget,
            segments: bar.segments,
            minLbl: bar.minLbl,
            midLbl: bar.midLbl,
            maxLbl: bar.maxLbl,
            priority: rule ? Object.keys(METRIC_META).indexOf(rawName) : 99
          };
        }).sort((a, b) => a.priority - b.priority);

        cachedMetrics = {
          updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          points,
          items
        };
        saveMetrics();
        renderMetrics();
      }
    } catch {
      if (statusEl) statusEl.textContent = 'Erro ao atualizar. Clique em ↻.';
    }
  };

  const renderAnalyticsSupport = () => {
    const el = shadow.getElementById('analytics-support-lbl');
    if (!el) return;
    if (analyticsSupport.loading) {
      el.innerHTML = 'Apoio Genesys: <strong>atualizando...</strong>';
      return;
    }
    if (analyticsSupport.total === null) {
      el.innerHTML = 'Apoio Genesys (≥1m10s): <strong>--</strong>';
      return;
    }
    el.innerHTML = `Apoio Genesys (≥1m10s): <strong>${analyticsSupport.total}</strong> <span style="opacity:.8;">(💬${analyticsSupport.chat} • 📞${analyticsSupport.voice})</span>`;
  };

  const syncAnalyticsInteractionsAPI = async () => {
    const token = getGenesysToken();
    if (!token) return;

    const hostApi = location.hostname.replace(/^apps?\./, 'api.');
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    analyticsSupport.loading = true;
    renderAnalyticsSupport();

    try {
      if (!cachedUserId) {
        const meRes = await fetch(`https://${hostApi}/api/v2/users/me`, { headers: { Authorization: 'Bearer ' + token } });
        if (meRes.ok) {
          const me = await meRes.json();
          cachedUserId = me?.id || null;
        }
      }
      if (!cachedUserId) {
        analyticsSupport.loading = false;
        renderAnalyticsSupport();
        return;
      }

      const body = {
        interval: `${START_OF_DAY_ISO}/${END_OF_DAY_ISO}`,
        order: 'desc',
        orderBy: 'conversationStart',
        paging: { pageSize: 100, pageNumber: 1 },
        segmentFilters: [{
          type: 'and',
          predicates: [{ type: 'dimension', dimension: 'userId', operator: 'matches', value: cachedUserId }]
        }]
      };

      const res = await fetch(`https://${hostApi}/api/v2/analytics/conversations/details/query`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        analyticsSupport.loading = false;
        renderAnalyticsSupport();
        return;
      }

      const data = await res.json();
      const convs = Array.isArray(data?.conversations) ? data.conversations : [];

      let chatCount = 0;
      let voiceCount = 0;

      for (const conv of convs) {
        const agentPart = (conv.participants || []).find(p => p.userId === cachedUserId);
        if (!agentPart) continue;

        let interactMs = 0;
        let isVoice = false;

        for (const sess of (agentPart.sessions || [])) {
          if (sess.mediaType === 'voice') isVoice = true;
          for (const seg of (sess.segments || [])) {
            if (seg.segmentType === 'interact' || seg.segmentType === 'hold') {
              const sTs = seg.segmentStart ? Date.parse(seg.segmentStart) : 0;
              const eTs = seg.segmentEnd ? Date.parse(seg.segmentEnd) : Date.now();
              if (sTs && eTs > sTs) interactMs += (eTs - sTs);
            }
          }
        }

        if (interactMs >= CHECKMARK_THRESHOLD_MS) {
          if (isVoice) voiceCount += 1;
          else chatCount += 1;

          const cid = (conv.conversationId || '').toLowerCase();
          if (cid) {
            const localRec = interactions[`url:${cid}`] || interactions[`id:${cid}`] || Object.values(interactions).find(r => (r.interactionId || r.convUuid) === cid);
            if (localRec && !localRec.tmaFinalized && conv.conversationEnd) {
              const cStart = conv.conversationStart ? Date.parse(conv.conversationStart) : localRec.creationTime;
              const cEnd = Date.parse(conv.conversationEnd);
              if (cStart && cEnd > cStart) {
                localRec.durationMs = Math.max(localRec.durationMs || 0, cEnd - cStart);
                localRec.tmaSeconds = Math.floor(localRec.durationMs / 1000);
              }
            }
          }
        }
      }

      analyticsSupport = {
        total: chatCount + voiceCount,
        chat: chatCount,
        voice: voiceCount,
        updatedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        loading: false
      };
      renderAnalyticsSupport();
    } catch {
      analyticsSupport.loading = false;
      renderAnalyticsSupport();
    }
  };

  // ===== MOTOR DE CONTAGEM POR URL (RETORNO DE HIBERNAÇÃO = ↺ SEM DUPLICAR) =====
  const isCardSelected = (card) => {
    if (!card) return false;
    return (
      card.classList.contains('is-selected') ||
      card.getAttribute('aria-selected') === 'true' ||
      card.classList.contains('selected') ||
      card.classList.contains('active')
    );
  };

  const extractInteractionUrlKey = (card, isSelected) => {
    // 1) Tenta UUID nos atributos do card
    if (card) {
      for (const attr of Array.from(card.attributes || [])) {
        if (/conv|interaction|id/i.test(attr.name)) {
          const m = (attr.value || '').match(UUID_RE);
          if (m) return { urlKey: `url:${m[0].toLowerCase()}`, interactionId: m[0].toLowerCase(), rawUrl: null };
        }
      }
      const nested = card.querySelector('[data-conversation-id], [data-interaction-id]');
      if (nested) {
        const v = nested.getAttribute('data-conversation-id') || nested.getAttribute('data-interaction-id') || '';
        const m = v.match(UUID_RE);
        if (m) return { urlKey: `url:${m[0].toLowerCase()}`, interactionId: m[0].toLowerCase(), rawUrl: null };
      }
    }

    // 2) Quando selecionada, lê diretamente da URL da página (fonte mais precisa do Genesys)
    if (isSelected) {
      const fullUrl = window.location.href;
      const hashPath = (window.location.hash || '') + ' ' + (window.location.pathname || '');
      const m = hashPath.match(UUID_RE);
      if (m) {
        return { urlKey: `url:${m[0].toLowerCase()}`, interactionId: m[0].toLowerCase(), rawUrl: fullUrl };
      }
      const cleanHash = (window.location.hash || '').split('?')[0].trim();
      if (/interaction|conversation|chat|call/i.test(cleanHash) && cleanHash.length > 15) {
        return { urlKey: `url:${cleanHash.toLowerCase()}`, interactionId: null, rawUrl: fullUrl };
      }
    }

    return { urlKey: null, interactionId: null, rawUrl: null };
  };

  const extractCardData = (card) => {
    const isSelected = isCardSelected(card);
    const isVoice = !!card.querySelector('.roster-card-call, .acd-interaction-card-v2-voice') || /call|voice/i.test(card.className || '');
    const channel = isVoice ? 'voice' : 'chat';

    let rawName = '';
    if (isSelected) {
      const hdr = document.querySelector('.selected-interaction-container #interaction-header-participant-name');
      if (hdr) rawName = hdr.textContent.trim();
    }
    if (!rawName) {
      const el = card.querySelector('.header-text, .participant-name, .remote-name, .int-details [title]');
      rawName = el ? (el.getAttribute('title') || el.textContent || '').trim() : '';
    }
    if (!rawName) {
      const details = card.querySelector('.int-details');
      rawName = (details ? details.textContent : card.textContent || '').replace(/✓|↺|\b\d{2}:\d{2}\b/g, '').trim().split('\n')[0].trim().slice(0, 40);
    }

    const phoneDigits = extractPhoneDigits(rawName) || extractPhoneDigits(card.textContent);
    const { urlKey, interactionId, rawUrl } = extractInteractionUrlKey(card, isSelected);
    const clientKey = buildClientKey(rawName, phoneDigits);
    const name = scrubPII(rawName) || 'Interação';

    return { card, isSelected, channel, rawName, name, phoneDigits, urlKey, interactionId, rawUrl, clientKey };
  };

  const hasPreviousCompletedForClient = (clientKey, excludeKey) => {
    if (!clientKey) return false;
    return Object.entries(interactions).some(([k, r]) => {
      if (k === excludeKey) return false;
      const durMs = r.durationMs || ((r.tmaSeconds || 0) * 1000);
      return r.clientKey === clientKey && r.tmaFinalized && durMs >= CHECKMARK_THRESHOLD_MS;
    });
  };

  const resolveInteractionRecord = (info, now, usedKeys, mountedKeys) => {
    // 0) Se temos a URL exata da conversa, ela é a fonte máxima da verdade
    if (info.urlKey) {
      const existingByUrl = interactions[info.urlKey]
        || (info.interactionId ? interactions[`id:${info.interactionId}`] : null);
      const existingKey = interactions[info.urlKey]
        ? info.urlKey
        : (info.interactionId && interactions[`id:${info.interactionId}`] ? `id:${info.interactionId}` : null);

      if (existingByUrl && existingKey && !usedKeys.has(existingKey)) {
        const cardPrevKey = info.card?.dataset.gcProKey;

        // Se o card tinha uma chave temporária (criada antes de clicar) diferente da URL real, remove a temporária
        if (cardPrevKey && cardPrevKey !== existingKey && cardPrevKey.startsWith('tmp:') && interactions[cardPrevKey]) {
          delete interactions[cardPrevKey];
        }

        // RETORNO DE HIBERNAÇÃO / MESMA URL: já estava finalizada e contabilizada antes -> marca com ↺ e não duplica
        if (existingByUrl.tmaFinalized && existingByUrl.counted) {
          existingByUrl.isReturnedUrl = true;
        }

        if (info.rawUrl) existingByUrl.interactionUrl = info.rawUrl;
        if (info.interactionId && !existingByUrl.interactionId) existingByUrl.interactionId = info.interactionId;
        if (info.card) info.card.dataset.gcProKey = existingKey;
        return { key: existingKey, rec: existingByUrl };
      }

      // Se o card estava com chave temporária (tmp:) e agora descobrimos a URL real -> promove para urlKey
      const cardPrevKey = info.card?.dataset.gcProKey;
      if (cardPrevKey && cardPrevKey.startsWith('tmp:') && interactions[cardPrevKey] && !usedKeys.has(info.urlKey)) {
        const promoted = interactions[cardPrevKey];
        delete interactions[cardPrevKey];
        promoted.interactionId = info.interactionId || promoted.interactionId;
        promoted.interactionUrl = info.rawUrl || promoted.interactionUrl;
        interactions[info.urlKey] = promoted;
        if (info.card) info.card.dataset.gcProKey = info.urlKey;
        return { key: info.urlKey, rec: promoted };
      }
    }

    // 1) Vínculo direto já salvo neste card DOM
    if (info.card && info.card.dataset.gcProKey && interactions[info.card.dataset.gcProKey]) {
      const k = info.card.dataset.gcProKey;
      if (!usedKeys.has(k)) {
        const rec = interactions[k];
        if (!rec.creationTime) rec.creationTime = now - ((rec.tmaSeconds || 0) * 1000);
        return { key: k, rec };
      }
    }

    // 2) Reconciliação pós-F5 por clientKey (SOMENTE se a chave NÃO estiver em uso por outro card montado)
    if (info.clientKey && !info.urlKey) {
      const candidates = Object.entries(interactions)
        .filter(([k, r]) => {
          if (usedKeys.has(k) || mountedKeys.has(k)) return false;
          if (r.channel !== info.channel || r.clientKey !== info.clientKey) return false;
          return !r.tmaFinalized || (now - (r.lastSeenTs || 0) <= RELOAD_GRACE_MS);
        })
        .sort((a, b) => (b[1].lastSeenTs || 0) - (a[1].lastSeenTs || 0));

      if (candidates.length) {
        const [foundKey, foundRec] = candidates[0];
        if (!foundRec.creationTime) foundRec.creationTime = now - ((foundRec.tmaSeconds || 0) * 1000);
        if (info.card) info.card.dataset.gcProKey = foundKey;
        return { key: foundKey, rec: foundRec };
      }
    }

    // 3) Novo registro independente (usa urlKey se disponível; senão tmp: com sufixo único)
    const rand = Math.random().toString(36).slice(2, 6);
    const newKey = (info.urlKey && !interactions[info.urlKey])
      ? info.urlKey
      : `tmp:${info.channel}:${info.clientKey || 'anon'}:${now}:${rand}`;

    const isRecurrence = hasPreviousCompletedForClient(info.clientKey, newKey);

    interactions[newKey] = {
      interactionId: info.interactionId || null,
      interactionUrl: info.rawUrl || null,
      clientKey: info.clientKey || null,
      phoneNumber: info.phoneDigits || 'N/A',
      name: info.name,
      rawName: info.rawName,
      channel: info.channel,
      creationTime: now,
      durationMs: 0,
      activeDurationMs: 0,
      seconds: 0,
      counted: false,
      isReturnedUrl: false,
      countedAt: null,
      countedTs: 0,
      lastSeenTs: now,
      tmaSeconds: 0,
      tmaFinalized: false,
      tmaLogged: false,
      missingTicks: 0,
      isRecurrence
    };
    if (info.card) info.card.dataset.gcProKey = newKey;
    return { key: newKey, rec: interactions[newKey] };
  };

  // ===== AUTO-ENTRAR INTELIGENTE (TRAVA DE MENU + 4s CARÊNCIA + 25s ESPERA + EXCEÇÃO RECÉM-CAÍDA) =====
  const isRosterCardAlreadyCounted = (card) => {
    const badge = card.querySelector('.gc-pro-card-timer');
    const txt = badge ? badge.textContent.trim() : '';
    if (txt === '✓' || txt === '↺') return true;
    const rec = card.dataset.gcProKey ? interactions[card.dataset.gcProKey] : null;
    if (rec && (rec.counted || rec.isReturnedUrl)) return true;
    return false;
  };

  const clickRosterCard = (card) => {
    if (isUserMenuOpen()) return;
    const btn = card.querySelector('button.acd-interaction-card-v2-container')
      || card.querySelector('.interaction-group-header')
      || card;

    isAutoClicking = true;
    btn.click();
    setTimeout(() => { isAutoClicking = false; }, 400);
  };

  const tryAutoEnterUncounted = (activeInfo, currentRec, rosterCards) => {
    if (!config.autoEnter) return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };
    if (!rosterCards || !rosterCards.length) return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };

    if (isUserMenuOpen()) {
      return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: true };
    }

    if (isConversationAudioPlaying()) {
      lastUserActivityTs = Date.now();
      return { waitingSec: AUTO_IDLE_SEC, audioBusy: true, activeGuard: false, menuOpen: false };
    }

    const uncountedOtherCards = rosterCards.filter((card) => {
      if (isCardSelected(card)) return false;
      return !isRosterCardAlreadyCounted(card);
    });

    if (!uncountedOtherCards.length) return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };

    if (currentRec && !currentRec.counted && !currentRec.isReturnedUrl) {
      return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };
    }

    const now = Date.now();
    if (now - lastAutoClickTs < 2500) return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };

    const elapsedSec = Math.floor((now - lastUserActivityTs) / 1000);

    if (activeInfo && elapsedSec < ACTIVITY_COOLDOWN_SEC) {
      return { waitingSec: 0, audioBusy: false, activeGuard: true, menuOpen: false };
    }

    const freshCard = uncountedOtherCards.find(c => c.dataset.gcProJustArrived === '1');
    const allOthersCounted = uncountedOtherCards.length === 1 && (!currentRec || currentRec.counted || currentRec.isReturnedUrl);

    if (freshCard && allOthersCounted) {
      delete freshCard.dataset.gcProJustArrived;
      clickRosterCard(freshCard);
      lastAutoClickTs = now;
      return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };
    }

    if (activeInfo) {
      const idleSec = elapsedSec - ACTIVITY_COOLDOWN_SEC;
      if (idleSec < AUTO_IDLE_SEC) {
        return { waitingSec: AUTO_IDLE_SEC - idleSec, audioBusy: false, activeGuard: false, menuOpen: false };
      }
    }

    const targetCard = freshCard || uncountedOtherCards[0];
    delete targetCard.dataset.gcProJustArrived;
    clickRosterCard(targetCard);
    lastAutoClickTs = now;
    return { waitingSec: 0, audioBusy: false, activeGuard: false, menuOpen: false };
  };

  // ===== INJEÇÃO 1: CRONÔMETRO PEQUENO NO CARD LATERAL (✓ NOVO | ↺ RETORNO MESMA URL) =====
  const updateCardTimerBadge = (card, rec) => {
    if (!card) return;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    let badge = card.querySelector('.gc-pro-card-timer');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'gc-pro-card-timer';
      badge.style.cssText = 'position:absolute;top:2px;left:12px;font-size:10px;font-weight:700;line-height:1;pointer-events:none;z-index:5;font-family:Inter,system-ui,sans-serif;letter-spacing:0.3px;';
      card.appendChild(badge);
    }
    if (rec.isReturnedUrl) {
      badge.textContent = '↺';
      badge.style.color = '#f59e0b';
      badge.style.fontSize = '12px';
    } else if (rec.counted) {
      badge.textContent = '✓';
      badge.style.color = '#16a34a';
      badge.style.fontSize = '11px';
    } else {
      badge.textContent = fmtTime(Math.floor((rec.activeDurationMs || (rec.seconds * 1000)) / 1000));
      badge.style.color = '#475569';
      badge.style.fontSize = '10px';
    }
  };

  // ===== INJEÇÃO 2: BOTÃO COPIAR NOME + URL =====
  const ensureCopyBothButton = () => {
    const actionsBox = document.querySelector('.selected-interaction-container .interaction-header-v2 .actions-container');
    if (!actionsBox || document.getElementById('gc-pro-copy-both-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'gc-pro-copy-both-btn';
    btn.type = 'button';
    btn.title = 'Copiar Nome + URL da interação';
    btn.innerHTML = '🔗';
    btn.style.cssText = `
      width: 32px; height: 32px; margin-left: 6px; border-radius: 6px;
      border: 1px solid #cbd5e1; background: #e2e8f0; color: #1e293b;
      cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
      font-size: 14px; transition: all .15s ease; vertical-align: middle;
    `;
    btn.onmouseenter = () => { btn.style.background = '#cbd5e1'; };
    btn.onmouseleave = () => { btn.style.background = '#e2e8f0'; };

    btn.onclick = async () => {
      const nameEl = document.querySelector('.selected-interaction-container #interaction-header-participant-name');
      const name = scrubPII(nameEl ? nameEl.textContent.trim() : '') || 'Interação';

      let url = window.location.href;
      const nativeCopy = document.querySelector('.selected-interaction-container .copy-action-button');
      if (nativeCopy) {
        nativeCopy.click();
        await new Promise(r => setTimeout(r, 140));
        try {
          const clip = await navigator.clipboard.readText();
          if (clip && /^https?:\/\//i.test(clip.trim())) url = clip.trim();
        } catch {}
      }

      await navigator.clipboard.writeText(`${name}\n${url}`);
      btn.innerHTML = '✓';
      btn.style.background = '#16a34a';
      btn.style.color = '#fff';
      btn.style.borderColor = '#16a34a';
      setTimeout(() => {
        btn.innerHTML = '🔗';
        btn.style.background = '#e2e8f0';
        btn.style.color = '#1e293b';
        btn.style.borderColor = '#cbd5e1';
      }, 1500);
    };

    actionsBox.appendChild(btn);
  };

  // ===== SHADOW DOM =====
  const host = document.createElement('div');
  host.id = 'gc-pro-dock-host';
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:Inter,system-ui,-apple-system,sans-serif;';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  shadow.innerHTML = `
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      @keyframes gradMove {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes pulsePin {
        0%, 100% { box-shadow: 0 0 0 2px rgba(255,255,255,.85), 0 0 8px var(--accent); }
        50% { box-shadow: 0 0 0 3px #fff, 0 0 14px var(--accent); }
      }
      @keyframes recBlink {
        0%, 100% { opacity: 1; }
        50% { opacity: .45; }
      }
      .anim-grad {
        background: var(--grad);
        background-size: 260% 260%;
        animation: gradMove 9s ease infinite;
        text-shadow: 0 1px 3px rgba(0,0,0,.72);
      }

      /* RELÓGIO FLUTUANTE ARRASTÁVEL */
      .clock-pill {
        position: fixed; top: 14px; right: 22px; pointer-events: auto;
        background: var(--bg); color: var(--text); border: 1px solid var(--accent);
        border-radius: 99px; padding: 6px 13px; display: flex; align-items: center; gap: 8px;
        box-shadow: 0 6px 20px rgba(0,0,0,.45), 0 0 12px rgba(0,0,0,.2);
        cursor: grab; user-select: none; font-variant-numeric: tabular-nums;
      }
      .clock-pill:active { cursor: grabbing; }
      .clock-pill.hidden { display: none; }
      .clock-orb { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
      .clock-time { font-size: 13px; font-weight: 800; letter-spacing: .8px; color: var(--text); }

      /* DOCK CIRCULAR EMPILHADO */
      .fab-wrap {
        position: fixed; bottom: 22px; right: 22px; pointer-events: auto;
        display: flex; flex-direction: column-reverse; align-items: center; gap: 10px;
        user-select: none;
      }
      .fab-main {
        width: 52px; height: 52px; border-radius: 50%; border: 1px solid rgba(255,255,255,.22);
        color: #fff; font-size: 20px; cursor: grab; display: grid; place-items: center;
        box-shadow: 0 8px 24px rgba(0,0,0,.45); transition: transform .2s ease;
      }
      .fab-main:active { cursor: grabbing; }
      .fab-main.open { transform: rotate(45deg); }

      .fab-stack {
        display: flex; flex-direction: column; gap: 10px; align-items: center;
        opacity: 0; transform: translateY(14px) scale(.85); pointer-events: none;
        transition: all .22s cubic-bezier(.22,1,.36,1);
      }
      .fab-stack.open { opacity: 1; transform: translateY(0) scale(1); pointer-events: auto; }

      .fab-sub {
        width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--border);
        background: var(--bg); color: var(--text); font-size: 17px; cursor: pointer;
        display: grid; place-items: center; position: relative;
        box-shadow: 0 6px 16px rgba(0,0,0,.35); transition: all .18s ease;
      }
      .fab-sub:hover { border-color: var(--accent); transform: scale(1.08); }
      .fab-sub.active { border-color: var(--accent); box-shadow: 0 0 12px var(--accent); }
      .fab-sub::after {
        content: attr(data-tip); position: absolute; right: 54px; white-space: nowrap;
        background: var(--surface); color: var(--text); border: 1px solid var(--border);
        padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 600;
        opacity: 0; pointer-events: none; transition: opacity .15s;
      }
      .fab-sub:hover::after { opacity: 1; }

      /* PAINÉIS ARRASTÁVEIS E REDIMENSIONÁVEIS */
      .panel {
        position: fixed; width: 356px; height: 530px; min-width: 240px; min-height: 220px;
        max-width: 92vw; max-height: 90vh; pointer-events: auto;
        background: var(--bg); color: var(--text); border: 1px solid var(--border);
        border-radius: 14px; box-shadow: 0 16px 40px rgba(0,0,0,.5);
        display: none; flex-direction: column; overflow: hidden;
      }
      .panel.open { display: flex; }
      #panel-int, #panel-pip, #panel-met { resize: both; }
      #panel-ai { height: auto; max-height: 620px; width: 380px; }
      #panel-vis { height: auto; max-height: 580px; width: 330px; }
      #panel-cfg { height: auto; width: 320px; }
      #panel-pip { width: 460px; height: 420px; }
      #panel-met { width: 390px; height: 500px; }

      /* MODO MINIMIZADO: INTERAÇÕES */
      #panel-int.minimized {
        width: 236px !important; height: auto !important;
        min-width: 0 !important; min-height: 0 !important; resize: none !important;
      }
      #panel-int.minimized .int-full { display: none !important; }
      .int-mini { display: none; grid-template-columns: 1fr 1fr; gap: 8px; }
      #panel-int.minimized .int-mini { display: grid; }
      .mini-box {
        background: var(--surface); border: 1px solid var(--border); border-radius: 9px;
        padding: 8px 6px; display: flex; flex-direction: column; align-items: center; gap: 3px;
      }
      .mini-box.primary { border-color: var(--accent); }
      .mini-val { font-size: 17px; font-weight: 800; color: var(--accent); font-variant-numeric: tabular-nums; line-height: 1; display: flex; align-items: center; gap: 4px; }
      .mini-lbl { font-size: 9.5px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .4px; }

      /* MODO MINIMIZADO: ADA IA (GRAVAÇÃO COMPACTA) */
      #panel-ai.minimized {
        width: 264px !important; height: auto !important;
        min-width: 0 !important; min-height: 0 !important; resize: none !important;
      }
      #panel-ai.minimized .ai-full { display: none !important; }
      .ai-mini { display: none; align-items: center; justify-content: space-between; gap: 8px; }
      #panel-ai.minimized .ai-mini { display: flex; }
      .ai-mini-timer {
        font-size: 12px; font-weight: 800; color: var(--text); font-variant-numeric: tabular-nums;
        display: flex; align-items: center; gap: 5px; white-space: nowrap;
      }

      .p-head {
        display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;
        padding: 10px 14px; cursor: grab; user-select: none; color: #fff;
        border-bottom: 1px solid rgba(255,255,255,.12);
      }
      .p-head:active { cursor: grabbing; }
      .p-title { font-size: 12.5px; font-weight: 700; letter-spacing: .3px; }
      .p-head-actions { display: flex; gap: 6px; align-items: center; }
      .p-close, .p-icon-btn {
        background: rgba(0,0,0,.35); border: none; color: #fff; width: 22px; height: 22px;
        border-radius: 50%; cursor: pointer; font-size: 12px; display: grid; place-items: center;
      }
      .p-close:hover, .p-icon-btn:hover { background: rgba(0,0,0,.6); }
      .p-body {
        padding: 12px 14px; flex: 1; min-height: 0; overflow-y: auto;
        display: flex; flex-direction: column; gap: 8px;
      }

      /* CRONÔMETRO NO TOPO */
      .status-box {
        background: var(--surface); border: 1px solid var(--border); border-radius: 9px;
        padding: 8px 11px; font-size: 12px; display: flex; justify-content: space-between; align-items: center;
        flex-shrink: 0;
      }
      .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px; background: var(--muted); }
      .dot.live { background: var(--success); box-shadow: 0 0 8px var(--success); }
      #live-timer { font-size: 12px; font-variant-numeric: tabular-nums; }
      #live-timer.done { color: var(--success); font-size: 15px; }
      #live-timer.returned { color: #f59e0b; font-size: 15px; }

      /* QUADRADOS DO CONTADOR */
      .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; flex-shrink: 0; }
      .stat-sq {
        border-radius: 11px; background: var(--surface); padding: 10px 6px;
        border: 1px solid var(--border); display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 3px;
      }
      .stat-sq.primary { border-color: var(--accent); }
      .stat-sq .num { font-size: 22px; font-weight: 800; line-height: 1; color: var(--text); }
      .stat-sq.primary .num { color: var(--accent); }
      .stat-sq .lbl { font-size: 9.5px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .5px; }

      /* APOIO ANALYTICS GENESYS */
      .support-bar {
        background: var(--surface); border: 1px dashed var(--border); border-radius: 9px;
        padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;
        gap: 6px; font-size: 10.5px; color: var(--muted); flex-shrink: 0;
      }
      .support-bar strong { color: var(--text); }
      .support-btns { display: flex; gap: 4px; flex-shrink: 0; }
      .mini-ico {
        background: var(--bg); color: var(--text); border: 1px solid var(--border);
        border-radius: 6px; width: 22px; height: 22px; font-size: 11px;
        cursor: pointer; display: grid; place-items: center;
      }
      .mini-ico:hover { border-color: var(--accent); color: var(--accent); }

      /* META DIÁRIA */
      .goal-box {
        background: var(--surface); border: 1px solid var(--border); border-radius: 9px;
        padding: 7px 10px; display: flex; flex-direction: column; gap: 5px; flex-shrink: 0;
      }
      .goal-top { display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: var(--muted); }
      .goal-top strong { color: var(--text); }
      .goal-bar { width: 100%; height: 6px; border-radius: 99px; background: var(--bg); overflow: hidden; }
      .goal-fill { height: 100%; border-radius: 99px; width: 0%; transition: width .35s ease; }

      /* CAIXA DO TMA + TME */
      .tma-box {
        background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
        padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;
        flex-shrink: 0; gap: 8px;
      }
      .tma-lbl { font-size: 11px; font-weight: 700; color: var(--text); text-transform: uppercase; letter-spacing: .4px; }
      .tma-right { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
      .tma-num { font-size: 17px; font-weight: 800; color: var(--accent); font-variant-numeric: tabular-nums; display: flex; align-items: center; gap: 5px; }
      .tma-ind { font-size: 12px; line-height: 1; }
      .tme-sub { font-size: 10px; color: var(--muted); font-variant-numeric: tabular-nums; }

      .list { display: flex; flex-direction: column; gap: 6px; flex: 1; min-height: 56px; overflow-y: auto; }
      .item {
        background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
        padding: 7px 10px; display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; gap: 8px;
      }
      .item strong { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 220px; }
      .item small { color: var(--muted); display: block; font-size: 10.5px; margin-top: 2px; }
      .check-badge {
        width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center;
        background: rgba(34, 197, 94, .14); border: 1px solid var(--success);
        color: var(--success); font-size: 12px; font-weight: 800; flex-shrink: 0;
      }
      .check-badge.ret {
        background: rgba(245, 158, 11, .16); border-color: #f59e0b; color: #f59e0b; font-size: 13px;
      }

      /* CRÉDITOS NO CANTO DO PAINEL */
      .panel-credits {
        display: flex; justify-content: flex-end; gap: 10px;
        font-size: 9.5px; color: var(--muted); opacity: 0.78;
        padding-top: 2px; letter-spacing: .2px; flex-shrink: 0;
      }
      .panel-credits strong { color: var(--text); font-weight: 600; }

      /* MÉTRICAS */
      .met-summary-bar {
        display: flex; justify-content: space-between; align-items: center;
        background: var(--surface); border: 1px solid var(--border); border-radius: 9px;
        padding: 8px 11px; flex-shrink: 0;
      }
      .met-pts-pill {
        font-size: 12px; font-weight: 800; color: var(--accent);
        background: var(--bg); border: 1px solid var(--border); padding: 3px 9px; border-radius: 99px;
      }
      .metrics-list { display: flex; flex-direction: column; gap: 9px; }
      .life-card {
        background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
        padding: 10px 11px; display: flex; flex-direction: column; gap: 7px;
      }
      .life-card.in-target { border-color: var(--accent); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
      .life-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
      .life-title { font-size: 12px; font-weight: 700; color: var(--text); }
      .life-val {
        font-size: 12px; font-weight: 800; color: var(--text);
        background: var(--bg); border: 1px solid var(--border); padding: 2px 7px; border-radius: 6px;
        flex-shrink: 0;
      }
      .life-val.ok { color: var(--accent); border-color: var(--accent); }

      .life-bar-wrap { position: relative; padding: 5px 0; }
      .life-bar {
        display: flex; width: 100%; height: 11px; border-radius: 99px; overflow: hidden;
        background: var(--bg); border: 1px solid var(--border); gap: 2px; padding: 1px;
      }
      .life-seg { flex: 1; height: 100%; border-radius: 99px; }
      .seg-0 { background: var(--accent); opacity: 0.16; }
      .seg-1 { background: var(--accent); opacity: 0.38; }
      .seg-2 { background: var(--accent); opacity: 0.68; }
      .seg-3 { background: var(--grad); background-size: 260% 260%; animation: gradMove 9s ease infinite; opacity: 1; }

      .life-pin {
        position: absolute; top: 50%; transform: translate(-50%, -50%);
        width: 14px; height: 14px; border-radius: 50%; background: #fff;
        border: 2.5px solid var(--accent); z-index: 3; animation: pulsePin 2.2s infinite;
      }

      .life-scales {
        display: flex; justify-content: space-between; align-items: center;
        font-size: 10px; color: var(--muted); gap: 6px;
      }
      .life-scales span strong { color: var(--text); font-weight: 600; }

      /* ADA IA */
      .rec-status {
        background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
        padding: 7px 10px; font-size: 11px; color: var(--muted);
        display: flex; justify-content: space-between; align-items: center; gap: 6px;
      }
      .rec-status.active { border-color: var(--danger); color: var(--text); }
      .rec-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--danger); display: inline-block; margin-right: 5px; animation: recBlink 1s infinite; }

      /* ARGB CUSTOM STUDIO */
      .argb-box {
        background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
        padding: 10px 11px; display: flex; flex-direction: column; gap: 9px;
      }
      .argb-box.selected { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
      .argb-colors { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .argb-pick {
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        font-size: 10px; color: var(--muted);
      }
      .argb-pick input[type="color"] {
        width: 100%; height: 28px; padding: 2px; border-radius: 6px;
        border: 1px solid var(--border); background: var(--bg); cursor: pointer;
      }
      .argb-slider-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        font-size: 11px; color: var(--muted);
      }
      .argb-slider-row input[type="range"] {
        flex: 1; padding: 0; accent-color: var(--accent); cursor: pointer;
      }
      .argb-preview {
        height: 16px; border-radius: 99px; border: 1px solid rgba(255,255,255,.22);
      }

      /* CONFIGURAÇÕES */
      .cfg-group {
        background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
        padding: 10px 11px; display: flex; flex-direction: column; gap: 8px;
      }
      .cfg-title { font-size: 11.5px; font-weight: 700; color: var(--accent); text-transform: uppercase; letter-spacing: .4px; }
      .cfg-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .field-lbl { font-size: 11px; color: var(--muted); display: block; margin-bottom: 4px; }

      /* MINI TELA DASH PIP */
      .pip-frame { width: 100%; height: 100%; border: 0; background: #fff; flex: 1; }

      .btn {
        color: #fff; border: none; border-radius: 8px; padding: 8px 12px;
        font-size: 12px; font-weight: 600; cursor: pointer; transition: opacity .15s;
      }
      .btn:hover { opacity: .9; }
      .btn.sec { background: var(--surface); color: var(--text); border: 1px solid var(--border); text-shadow: none; }
      .btn.sec:hover { border-color: var(--accent); }
      .btn.sec.on { border-color: var(--accent); color: var(--accent); box-shadow: 0 0 8px rgba(56,189,248,.25); }
      .btn.rec { background: var(--danger); text-shadow: none; }
      .btn.sm { padding: 5px 9px; font-size: 11px; }
      .row { display: flex; gap: 6px; align-items: center; flex-shrink: 0; flex-wrap: wrap; }

      textarea, input {
        width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--border);
        border-radius: 8px; padding: 7px 9px; font-size: 12px; font-family: inherit; resize: vertical;
      }
      textarea:focus, input:focus { outline: none; border-color: var(--accent); }
      .note { font-size: 11px; color: var(--muted); line-height: 1.4; }
      .summary-out {
        background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
        padding: 10px; font-size: 12px; line-height: 1.5; white-space: pre-wrap; min-height: 84px;
      }
      .theme-card {
        display: flex; justify-content: space-between; align-items: center; padding: 10px 12px;
        border-radius: 10px; border: 1px solid var(--border); background: var(--surface); cursor: pointer;
      }
      .theme-card.selected { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
      .preview-orb { width: 26px; height: 26px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); }
      details summary { font-size: 11px; color: var(--muted); cursor: pointer; margin-bottom: 6px; }
    </style>

    <!-- RELÓGIO FLUTUANTE (H:M:S) -->
    <div id="gc-clock" class="clock-pill" title="Arraste para mover o relógio">
      <span class="clock-orb anim-grad"></span>
      <span id="gc-clock-time" class="clock-time">00:00:00</span>
    </div>

    <!-- PAINEL 1: INTERAÇÕES -->
    <div id="panel-int" class="panel open" style="bottom: 88px; right: 22px;">
      <div class="p-head anim-grad" data-drag="panel-int">
        <span class="p-title">Interações</span>
        <div class="p-head-actions">
          <button id="btn-int-min" class="p-icon-btn" title="Minimizar / Expandir">—</button>
          <button class="p-close" data-toggle="panel-int">✕</button>
        </div>
      </div>
      <div class="p-body">
        <div class="int-mini">
          <div class="mini-box primary">
            <span id="mini-total" class="mini-val">0</span>
            <span class="mini-lbl">Interações</span>
          </div>
          <div class="mini-box">
            <span id="mini-tma" class="mini-val">00:00</span>
            <span class="mini-lbl">TMA</span>
          </div>
        </div>

        <div class="status-box int-full">
          <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:230px;">
            <span id="live-dot" class="dot"></span><span id="live-label">Aguardando conversa...</span>
          </div>
          <strong id="live-timer">00:00</strong>
        </div>

        <div class="stats-grid int-full">
          <div class="stat-sq primary">
            <span id="sq-total" class="num">0</span>
            <span class="lbl">Total</span>
          </div>
          <div class="stat-sq">
            <span id="sq-chat" class="num">0</span>
            <span class="lbl">Chat</span>
          </div>
          <div class="stat-sq">
            <span id="sq-voice" class="num">0</span>
            <span class="lbl">Voz</span>
          </div>
        </div>

        <div class="support-bar int-full" title="Apoio oficial do Analytics do Genesys (duração ≥ 1m10s hoje). O contador principal continua contando apenas onde você ficou 1m10s dentro da conversa.">
          <span id="analytics-support-lbl">Apoio Genesys (≥1m10s): <strong>--</strong></span>
          <div class="support-btns">
            <button id="btn-analytics-sync" class="mini-ico" title="Atualizar apoio do Genesys">↻</button>
            <button id="btn-analytics-open" class="mini-ico" title="Abrir página Analytics de Interações de hoje">↗</button>
          </div>
        </div>

        <div class="goal-box int-full">
          <div class="goal-top">
            <span id="goal-label">Meta: <strong>0/45</strong> (0%)</span>
            <span id="rec-label">Recorrências: <strong>0</strong></span>
          </div>
          <div class="goal-bar"><div id="goal-fill" class="goal-fill anim-grad"></div></div>
        </div>

        <div id="tma-box-el" class="tma-box int-full" title="TMA = Soma da duração total das conversas >= 70s ÷ Qtd. conversas completas">
          <div>
            <span class="tma-lbl">TMA Geral</span>
            <small id="tma-sub" class="note" style="display:block;font-size:10px;">0 completas (≥70s)</small>
          </div>
          <div class="tma-right">
            <strong id="tma-val" class="tma-num">00:00</strong>
            <span id="tme-val" class="tme-sub">TME ativo: 00:00</span>
          </div>
        </div>

        <div id="int-list" class="list int-full"></div>

        <div class="row int-full" style="justify-content: space-between; border-top: 1px solid var(--border); padding-top: 8px;">
          <div class="row">
            <button id="btn-open-pip" class="btn anim-grad sm">Dash PIP</button>
            <button class="btn sec sm" data-toggle="panel-met">Métricas</button>
            <button id="btn-auto-enter" class="btn sec sm" title="Carência de 4s após clicar/digitar + 25s de espera (pausa se o menu de status estiver aberto)">🤖 Auto: OFF</button>
          </div>
          <button id="btn-clear-int" class="btn sec sm">Zerar Dia</button>
        </div>

        <div class="panel-credits int-full">
          <span>Dev: <strong>Daniel</strong></span>
          <span>Part: <strong>kingoffjoss</strong></span>
        </div>
      </div>
    </div>

    <!-- MINI TELA FLUTUANTE: DASH PIP -->
    <div id="panel-pip" class="panel" style="bottom: 88px; right: 392px;">
      <div class="p-head anim-grad" data-drag="panel-pip">
        <span class="p-title">Dash PIP • Verificação de Meta</span>
        <div class="p-head-actions">
          <button id="btn-pip-reload" class="p-icon-btn" title="Recarregar">↻</button>
          <button id="btn-pip-ext" class="p-icon-btn" title="Abrir em nova aba">↗</button>
          <button class="p-close" data-toggle="panel-pip">✕</button>
        </div>
      </div>
      <iframe id="pip-iframe" class="pip-frame" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"></iframe>
    </div>

    <!-- PAINEL: MÉTRICAS -->
    <div id="panel-met" class="panel" style="bottom: 88px; right: 392px;">
      <div class="p-head anim-grad" data-drag="panel-met">
        <span class="p-title">Métricas</span>
        <div class="p-head-actions">
          <button id="btn-met-sync" class="p-icon-btn" title="Atualizar agora">↻</button>
          <button class="p-close" data-toggle="panel-met">✕</button>
        </div>
      </div>
      <div class="p-body">
        <div class="met-summary-bar">
          <span id="met-status" class="note">Carregando indicadores...</span>
          <span id="met-pts" class="met-pts-pill">💎 -- pts</span>
        </div>
        <div id="met-list" class="metrics-list"></div>
      </div>
    </div>

    <!-- PAINEL: ADA IA (COM MODO MINIMIZADO) -->
    <div id="panel-ai" class="panel" style="bottom: 88px; right: 392px;">
      <div class="p-head anim-grad" data-drag="panel-ai">
        <span class="p-title">✨ ADA IA • Resumo</span>
        <div class="p-head-actions">
          <button id="btn-ai-min" class="p-icon-btn" title="Minimizar / Expandir">—</button>
          <button class="p-close" data-toggle="panel-ai">✕</button>
        </div>
      </div>
      <div class="p-body">
        <div class="ai-mini">
          <button id="btn-rec-call-mini" class="btn anim-grad sm" style="flex:1;">📞 Gravar</button>
          <span id="ai-mini-timer" class="ai-mini-timer">00:00</span>
          <button id="btn-copy-ai-mini" class="btn sec sm" title="Copiar último resumo">📋</button>
        </div>

        <details class="ai-full">
          <summary>⚙ Configurar API (Groq / OpenAI)</summary>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:6px;">
            <input id="ai-url" placeholder="Endpoint URL" />
            <input id="ai-key" type="password" placeholder="API Key (salva localmente)" />
            <button id="ai-save-cfg" class="btn sec" style="padding:5px;">Salvar</button>
          </div>
        </details>

        <div class="row ai-full">
          <button id="btn-rec-call" class="btn anim-grad" style="flex:1;">📞 Gravar Ligação</button>
          <button id="btn-clear-txt" class="btn sec">Limpar</button>
        </div>

        <div id="rec-status" class="rec-status ai-full">
          <span>🎙 Entrada: Atendente • 🔊 Saída: Cliente</span>
          <strong id="rec-timer">00:00</strong>
        </div>

        <textarea id="ai-input" class="ai-full" rows="5" placeholder="A transcrição da ligação aparecerá aqui (ou digite/cole anotações rápidas para a ADA IA gerar o resumo)."></textarea>
        <button id="btn-summarize" class="btn anim-grad ai-full">Gerar Resumo</button>
        <div id="ai-output" class="summary-out ai-full">O resumo pronto para tabulação aparecerá aqui.</div>
        <button id="btn-copy-ai" class="btn sec ai-full">Copiar Resumo</button>
      </div>
    </div>

    <!-- PAINEL: VISUAIS + ARGB CUSTOM -->
    <div id="panel-vis" class="panel" style="bottom: 140px; right: 82px;">
      <div class="p-head anim-grad" data-drag="panel-vis">
        <span class="p-title">🎨 Visuais Tecnológicos</span>
        <button class="p-close" data-toggle="panel-vis">✕</button>
      </div>
      <div class="p-body">
        <div id="theme-list" style="display:flex;flex-direction:column;gap:8px;"></div>

        <div id="argb-box" class="argb-box">
          <div class="row" style="justify-content:space-between;">
            <div>
              <strong style="font-size:12px;">🌈 ARGB Custom</strong>
              <div class="note">Monte seu próprio degradê</div>
            </div>
            <button id="btn-argb-use" class="btn sec sm">Ativar</button>
          </div>

          <div class="argb-colors">
            <label class="argb-pick">Cor 1<input id="argb-c1" type="color" /></label>
            <label class="argb-pick">Cor 2<input id="argb-c2" type="color" /></label>
            <label class="argb-pick">Cor 3<input id="argb-c3" type="color" /></label>
          </div>

          <div class="argb-slider-row">
            <span>Alpha (A)</span>
            <input id="argb-alpha" type="range" min="20" max="100" value="100" />
            <strong id="argb-alpha-val" style="min-width:34px;text-align:right;">100%</strong>
          </div>

          <div class="argb-slider-row">
            <span>Ângulo</span>
            <input id="argb-angle" type="range" min="0" max="360" value="135" />
            <strong id="argb-angle-val" style="min-width:34px;text-align:right;">135°</strong>
          </div>

          <div id="argb-preview" class="argb-preview anim-grad"></div>
        </div>
      </div>
    </div>

    <!-- PAINEL: CONFIGURAÇÕES (ENGRENAGEM) -->
    <div id="panel-cfg" class="panel" style="bottom: 200px; right: 82px;">
      <div class="p-head anim-grad" data-drag="panel-cfg">
        <span class="p-title">⚙️ Configurações</span>
        <button class="p-close" data-toggle="panel-cfg">✕</button>
      </div>
      <div class="p-body">
        <div class="cfg-group">
          <span class="cfg-title">Editar Contagem Manual</span>
          <div class="cfg-grid">
            <div>
              <label class="field-lbl" for="cfg-chat-num">Interações Chat</label>
              <input id="cfg-chat-num" type="number" min="0" value="0" />
            </div>
            <div>
              <label class="field-lbl" for="cfg-voice-num">Interações Voz</label>
              <input id="cfg-voice-num" type="number" min="0" value="0" />
            </div>
          </div>
          <div class="row" style="justify-content: space-between;">
            <span id="cfg-msg" class="note">Não distorce o TMA/TME.</span>
            <button id="btn-cfg-apply" class="btn anim-grad sm">Aplicar</button>
          </div>
        </div>

        <div class="cfg-group">
          <span class="cfg-title">Meta Diária</span>
          <div class="row" style="justify-content: space-between;">
            <input id="cfg-target-num" type="number" min="1" value="45" style="width:90px;" />
            <button id="btn-cfg-target" class="btn sec sm">Salvar Meta</button>
          </div>
        </div>

        <div class="cfg-group">
          <span class="cfg-title">Automação de Conversas</span>
          <div class="row" style="justify-content: space-between;">
            <span class="note">4s carência + 25s inativo (pausa em menus)</span>
            <button id="btn-cfg-auto" class="btn sec sm">Desativado</button>
          </div>
        </div>

        <div class="cfg-group">
          <span class="cfg-title">Relógio em Tela</span>
          <div class="row" style="justify-content: space-between;">
            <span class="note">Exibir relógio flutuante (h:m:s)</span>
            <button id="btn-toggle-clock" class="btn sec sm">Ocultar</button>
          </div>
        </div>

        <div class="cfg-group">
          <span class="cfg-title">Cálculo de TMA / TME</span>
          <span class="note">TMA usa duração total (≥70s) desde a entrada na fila. Retorno da mesma URL marca ↺ sem duplicar.</span>
          <button id="btn-reset-tma" class="btn sec sm" style="align-self:flex-start;">Zerar Histórico de TMA</button>
        </div>
      </div>
    </div>

    <!-- BOTÃO PRINCIPAL REDONDO + PILHA EXPANSÍVEL -->
    <div id="fab-wrap" class="fab-wrap">
      <button id="fab-main" class="fab-main anim-grad" title="Clique para abrir | Arraste para mover">✦</button>
      <div id="fab-stack" class="fab-stack">
        <button class="fab-sub active" data-toggle="panel-int" data-tip="Interações">📊</button>
        <button class="fab-sub" data-toggle="panel-met" data-tip="Métricas">📈</button>
        <button class="fab-sub" data-toggle="panel-ai" data-tip="ADA IA">✨</button>
        <button class="fab-sub" data-toggle="panel-vis" data-tip="Visuais">🎨</button>
        <button class="fab-sub" data-toggle="panel-cfg" data-tip="Configurações">⚙️</button>
      </div>
    </div>
  `;

  // ===== ARRASTAR (PAINÉIS, BOTÕES E RELÓGIO) =====
  const makeDraggable = (el, handle, onClickIfNoDrag) => {
    let startX, startY, origLeft, origTop, moved = false;
    handle.addEventListener('mousedown', (e) => {
      if (e.target.closest('button.p-close, button.p-icon-btn')) return;
      const rect = el.getBoundingClientRect();
      startX = e.clientX; startY = e.clientY;
      origLeft = rect.left; origTop = rect.top;
      moved = false;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        if (!moved) return;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.left = Math.max(6, Math.min(window.innerWidth - rect.width - 6, origLeft + dx)) + 'px';
        el.style.top = Math.max(6, Math.min(window.innerHeight - rect.height - 6, origTop + dy)) + 'px';
      };

      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (!moved && onClickIfNoDrag) onClickIfNoDrag();
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  };

  shadow.querySelectorAll('[data-drag]').forEach(head => {
    makeDraggable(shadow.getElementById(head.dataset.drag), head);
  });

  const clockEl = shadow.getElementById('gc-clock');
  const clockTimeEl = shadow.getElementById('gc-clock-time');
  makeDraggable(clockEl, clockEl);

  const fabWrap = shadow.getElementById('fab-wrap');
  const fabMain = shadow.getElementById('fab-main');
  const fabStack = shadow.getElementById('fab-stack');
  makeDraggable(fabWrap, fabMain, () => {
    menuOpen = !menuOpen;
    fabMain.classList.toggle('open', menuOpen);
    fabStack.classList.toggle('open', menuOpen);
  });

  // ===== BOTÕES DE APOIO ANALYTICS =====
  shadow.getElementById('btn-analytics-sync').onclick = () => syncAnalyticsInteractionsAPI();
  shadow.getElementById('btn-analytics-open').onclick = () => window.open(ANALYTICS_INTERACTIONS_URL, '_blank', 'noopener,noreferrer');

  // ===== MINIMIZAR PAINÉIS (INTERAÇÕES E ADA IA) =====
  const panelInt = shadow.getElementById('panel-int');
  const btnIntMin = shadow.getElementById('btn-int-min');
  const panelAi = shadow.getElementById('panel-ai');
  const btnAiMin = shadow.getElementById('btn-ai-min');

  const applyMinimizedState = () => {
    panelInt.classList.toggle('minimized', !!config.intMinimized);
    btnIntMin.textContent = config.intMinimized ? '▢' : '—';
    btnIntMin.title = config.intMinimized ? 'Expandir painel' : 'Minimizar (apenas Interações e TMA)';

    panelAi.classList.toggle('minimized', !!config.aiMinimized);
    btnAiMin.textContent = config.aiMinimized ? '▢' : '—';
    btnAiMin.title = config.aiMinimized ? 'Expandir ADA IA' : 'Minimizar gravação';
  };

  btnIntMin.onclick = () => {
    config.intMinimized = !config.intMinimized;
    saveConfig();
    applyMinimizedState();
  };

  btnAiMin.onclick = () => {
    config.aiMinimized = !config.aiMinimized;
    saveConfig();
    applyMinimizedState();
  };

  // ===== AUTO-ENTRAR (TOGGLE + STATUS) =====
  const btnAutoEnter = shadow.getElementById('btn-auto-enter');
  const btnCfgAuto = shadow.getElementById('btn-cfg-auto');

  const syncAutoEnterUI = (waitingSec = 0, audioBusy = false, activeGuard = false, menuBusy = false) => {
    const on = !!config.autoEnter;
    if (!on) {
      btnAutoEnter.textContent = '🤖 Auto: OFF';
    } else if (menuBusy) {
      btnAutoEnter.textContent = '🤖 Auto (menu)';
    } else if (audioBusy) {
      btnAutoEnter.textContent = '🤖 Auto (🔊)';
    } else if (activeGuard) {
      btnAutoEnter.textContent = '🤖 Auto (ativo)';
    } else if (waitingSec > 0) {
      btnAutoEnter.textContent = `🤖 Auto (${waitingSec}s)`;
    } else {
      btnAutoEnter.textContent = '🤖 Auto: ON';
    }
    btnAutoEnter.classList.toggle('on', on);
    btnCfgAuto.textContent = on ? 'Ativado' : 'Desativado';
    btnCfgAuto.classList.toggle('on', on);
  };

  const toggleAutoEnter = () => {
    config.autoEnter = !config.autoEnter;
    lastUserActivityTs = Date.now();
    saveConfig();
    syncAutoEnterUI(0, false, false, false);
  };

  btnAutoEnter.onclick = toggleAutoEnter;
  btnCfgAuto.onclick = toggleAutoEnter;

  // ===== TOGGLE INDEPENDENTE DOS PAINÉIS =====
  const togglePanelById = (id) => {
    const panel = shadow.getElementById(id);
    if (!panel) return;
    const isOpen = panel.classList.toggle('open');
    const subBtn = shadow.querySelector(`.fab-sub[data-toggle="${id}"]`);
    if (subBtn) subBtn.classList.toggle('active', isOpen);
    if (id === 'panel-met' && isOpen) syncMetricsAPI();
    if (id === 'panel-cfg' && isOpen) syncConfigInputs();
  };

  shadow.querySelectorAll('[data-toggle]').forEach(btn => {
    btn.addEventListener('click', () => togglePanelById(btn.dataset.toggle));
  });

  // ===== CONFIGURAÇÕES =====
  const getAutoCounts = () => {
    const valid = Object.values(interactions).filter(v => v.counted);
    return {
      chat: valid.filter(v => v.channel === 'chat').length,
      voice: valid.filter(v => v.channel === 'voice').length
    };
  };

  const syncConfigInputs = () => {
    const auto = getAutoCounts();
    shadow.getElementById('cfg-chat-num').value = Math.max(0, auto.chat + (adjustments.chatOffset || 0));
    shadow.getElementById('cfg-voice-num').value = Math.max(0, auto.voice + (adjustments.voiceOffset || 0));
    shadow.getElementById('cfg-target-num').value = config.dailyTarget || CONVERSATION_TARGET;
    shadow.getElementById('btn-toggle-clock').textContent = config.showClock ? 'Ocultar' : 'Mostrar';
    clockEl.classList.toggle('hidden', !config.showClock);
    syncAutoEnterUI(0, false, false, false);
  };

  shadow.getElementById('btn-cfg-apply').onclick = () => {
    const auto = getAutoCounts();
    const desiredChat = Math.max(0, parseInt(shadow.getElementById('cfg-chat-num').value, 10) || 0);
    const desiredVoice = Math.max(0, parseInt(shadow.getElementById('cfg-voice-num').value, 10) || 0);
    adjustments.chatOffset = desiredChat - auto.chat;
    adjustments.voiceOffset = desiredVoice - auto.voice;
    saveAdjustments();
    renderInteractions();
    const msg = shadow.getElementById('cfg-msg');
    msg.textContent = 'Números atualizados ✓';
    setTimeout(() => { msg.textContent = 'Não distorce o TMA/TME.'; }, 2000);
  };

  shadow.getElementById('btn-cfg-target').onclick = () => {
    config.dailyTarget = Math.max(1, parseInt(shadow.getElementById('cfg-target-num').value, 10) || CONVERSATION_TARGET);
    saveConfig();
    renderInteractions();
    const btn = shadow.getElementById('btn-cfg-target');
    btn.textContent = 'Salvo ✓';
    setTimeout(() => { btn.textContent = 'Salvar Meta'; }, 1500);
  };

  shadow.getElementById('btn-toggle-clock').onclick = () => {
    config.showClock = !config.showClock;
    saveConfig();
    syncConfigInputs();
  };

  shadow.getElementById('btn-reset-tma').onclick = () => {
    if (confirm('Zerar apenas os tempos acumulados de TMA e TME de hoje?')) {
      Object.values(interactions).forEach(v => {
        v.tmaSeconds = 0;
        v.durationMs = 0;
        v.activeDurationMs = 0;
        v.tmaFinalized = false;
        v.tmaLogged = false;
        v.missingTicks = 0;
      });
      saveInteractions();
      renderInteractions();
    }
  };

  // ===== DASH PIP =====
  const pipIframe = shadow.getElementById('pip-iframe');
  shadow.getElementById('btn-open-pip').onclick = () => {
    if (!pipLoaded) {
      pipIframe.src = DASH_PIP_URL;
      pipLoaded = true;
    }
    togglePanelById('panel-pip');
  };
  shadow.getElementById('btn-pip-reload').onclick = () => {
    pipIframe.src = DASH_PIP_URL;
    pipLoaded = true;
  };
  shadow.getElementById('btn-pip-ext').onclick = () => {
    window.open(DASH_PIP_URL, '_blank', 'noopener,noreferrer');
  };

  // ===== RENDERIZAÇÃO DAS MÉTRICAS =====
  const renderMetrics = () => {
    const statusEl = shadow.getElementById('met-status');
    const ptsEl = shadow.getElementById('met-pts');
    const listEl = shadow.getElementById('met-list');

    ptsEl.textContent = `💎 ${cachedMetrics.points ?? '--'} pts`;

    if (!cachedMetrics.items || !cachedMetrics.items.length) {
      statusEl.textContent = 'Buscando indicadores...';
      listEl.innerHTML = '<div class="note" style="text-align:center;padding:24px 8px;">Aguardando dados da API do Genesys...</div>';
      return;
    }

    statusEl.textContent = `${cachedMetrics.items.length} indicadores • ${cachedMetrics.updatedAt}`;
    listEl.innerHTML = cachedMetrics.items.map((m) => `
      <div class="life-card ${m.inTarget ? 'in-target' : ''}">
        <div class="life-top">
          <span class="life-title">${m.title}</span>
          <span class="life-val ${m.inTarget ? 'ok' : ''}">${m.valueFormatted}</span>
        </div>
        <div class="life-bar-wrap">
          <div class="life-bar">
            ${m.segments.map(s => `<div class="life-seg ${s}"></div>`).join('')}
          </div>
          <div class="life-pin" style="left:${m.pct.toFixed(1)}%;" title="Você está aqui: ${m.valueFormatted}"></div>
        </div>
        <div class="life-scales">
          <span>Mín: <strong>${m.minLbl}</strong></span>
          <span>Méd/Alvo: <strong>${m.midLbl}</strong></span>
          <span>Máx: <strong>${m.maxLbl}</strong></span>
        </div>
      </div>
    `).join('');
  };

  shadow.getElementById('btn-met-sync').onclick = () => syncMetricsAPI();

  // ===== TEMAS + ARGB CUSTOM =====
  const argbBox = shadow.getElementById('argb-box');
  const argbC1 = shadow.getElementById('argb-c1');
  const argbC2 = shadow.getElementById('argb-c2');
  const argbC3 = shadow.getElementById('argb-c3');
  const argbAlpha = shadow.getElementById('argb-alpha');
  const argbAngle = shadow.getElementById('argb-angle');
  const argbAlphaVal = shadow.getElementById('argb-alpha-val');
  const argbAngleVal = shadow.getElementById('argb-angle-val');
  const argbPreview = shadow.getElementById('argb-preview');
  const btnArgbUse = shadow.getElementById('btn-argb-use');

  const syncArgbControls = () => {
    const a = config.customArgb;
    argbC1.value = a.c1;
    argbC2.value = a.c2;
    argbC3.value = a.c3;
    argbAlpha.value = a.alpha;
    argbAngle.value = a.angle;
    argbAlphaVal.textContent = `${a.alpha}%`;
    argbAngleVal.textContent = `${a.angle}°`;
    const ct = buildCustomArgbTheme();
    argbPreview.style.background = ct.grad;
    argbPreview.style.backgroundSize = '260% 260%';
    const isCustom = config.theme === 'custom';
    argbBox.classList.toggle('selected', isCustom);
    btnArgbUse.textContent = isCustom ? 'Ativo ✓' : 'Ativar';
    btnArgbUse.classList.toggle('on', isCustom);
  };

  const applyTheme = (key) => {
    const t = key === 'custom' ? buildCustomArgbTheme() : (THEMES[key] || THEMES.deepspace);
    config.theme = key === 'custom' ? 'custom' : (THEMES[key] ? key : 'deepspace');
    saveConfig();
    const s = host.style;
    s.setProperty('--bg', t.bg);
    s.setProperty('--surface', t.surface);
    s.setProperty('--border', t.border);
    s.setProperty('--text', t.text);
    s.setProperty('--muted', t.muted);
    s.setProperty('--grad', t.grad);
    s.setProperty('--accent', t.accent);
    s.setProperty('--success', t.success);
    s.setProperty('--danger', t.danger);
    renderThemes();
    syncArgbControls();
  };

  const renderThemes = () => {
    const box = shadow.getElementById('theme-list');
    box.innerHTML = '';
    Object.entries(THEMES).forEach(([k, t]) => {
      const card = document.createElement('div');
      card.className = 'theme-card' + (config.theme === k ? ' selected' : '');
      card.innerHTML = `
        <div>
          <strong style="font-size:12px;">${t.name}</strong>
          <div class="note">${t.desc}</div>
        </div>
        <div class="preview-orb anim-grad" style="background:${t.grad};background-size:260% 260%;"></div>`;
      card.onclick = () => applyTheme(k);
      box.appendChild(card);
    });
  };

  const onArgbChange = () => {
    config.customArgb = {
      c1: argbC1.value,
      c2: argbC2.value,
      c3: argbC3.value,
      alpha: parseInt(argbAlpha.value, 10) || 100,
      angle: parseInt(argbAngle.value, 10) || 135
    };
    applyTheme('custom');
  };

  [argbC1, argbC2, argbC3, argbAlpha, argbAngle].forEach(el => {
    el.addEventListener('input', onArgbChange);
  });
  btnArgbUse.onclick = () => applyTheme('custom');

  // ===== RENDERIZAÇÃO DE INTERAÇÕES + TMA OFICIAL (>= 70s) + TME + META =====
  const renderInteractions = () => {
    const auto = getAutoCounts();
    const chats = Math.max(0, auto.chat + (adjustments.chatOffset || 0));
    const voices = Math.max(0, auto.voice + (adjustments.voiceOffset || 0));
    const total = chats + voices;

    shadow.getElementById('sq-total').textContent = total;
    shadow.getElementById('sq-chat').textContent = chats;
    shadow.getElementById('sq-voice').textContent = voices;
    shadow.getElementById('mini-total').textContent = total;

    const all = Object.values(interactions);
    const completedConvos = all.filter((v) => {
      const durMs = v.durationMs || ((v.tmaSeconds || 0) * 1000);
      return v.tmaFinalized && durMs >= CHECKMARK_THRESHOLD_MS;
    });

    const sumDurationMs = completedConvos.reduce((acc, v) => acc + (v.durationMs || ((v.tmaSeconds || 0) * 1000)), 0);
    const sumActiveMs = completedConvos.reduce((acc, v) => acc + (v.activeDurationMs || ((v.seconds || 0) * 1000)), 0);

    const avgTmaSec = completedConvos.length ? Math.floor(sumDurationMs / (completedConvos.length * 1000)) : 0;
    const avgTmeSec = completedConvos.length ? Math.floor(sumActiveMs / (completedConvos.length * 1000)) : 0;
    const tmaStr = fmtTime(avgTmaSec);
    const tmeStr = fmtTime(avgTmeSec);
    const ind = getTmaIndicator(avgTmaSec);

    const tmaValEl = shadow.getElementById('tma-val');
    const miniTmaEl = shadow.getElementById('mini-tma');
    tmaValEl.innerHTML = ind.symbol
      ? `<span class="tma-ind" style="color:${ind.color};" title="${ind.label}">${ind.symbol}</span><span>${tmaStr}</span>`
      : tmaStr;
    miniTmaEl.innerHTML = ind.symbol
      ? `<span style="color:${ind.color};font-size:11px;" title="${ind.label}">${ind.symbol}</span><span>${tmaStr}</span>`
      : tmaStr;

    shadow.getElementById('tme-val').textContent = `TME ativo: ${tmeStr}`;
    shadow.getElementById('tma-sub').textContent = `${completedConvos.length} ${completedConvos.length === 1 ? 'completa (≥70s)' : 'completas (≥70s)'}`;

    const countedList = all.filter(v => v.counted);
    const recurrences = countedList.filter(v => v.isRecurrence).length;
    const uniqueCount = Math.max(0, total - recurrences);
    const target = config.dailyTarget || CONVERSATION_TARGET;
    const goalPct = Math.min(100, Math.round((uniqueCount / target) * 100));

    shadow.getElementById('goal-label').innerHTML = `Meta: <strong>${uniqueCount}/${target}</strong> (${goalPct}%)`;
    shadow.getElementById('rec-label').innerHTML = `Recorrências: <strong>${recurrences}</strong>`;
    shadow.getElementById('goal-fill').style.width = `${goalPct}%`;

    const valid = Object.entries(interactions).filter(([, v]) => v.counted);
    const list = shadow.getElementById('int-list');
    if (!valid.length) {
      list.innerHTML = '<div class="note" style="text-align:center;padding:12px 0;">Nenhuma interação atingiu 1m 10s hoje.</div>';
      return;
    }
    list.innerHTML = valid
      .sort((a, b) => b[1].countedTs - a[1].countedTs)
      .map(([, v]) => {
        const durSec = Math.floor((v.durationMs || ((v.tmaSeconds || 0) * 1000)) / 1000);
        const recTag = v.isReturnedUrl ? ' • Retorno (mesma URL)' : (v.isRecurrence ? ' • ↻ Recorr.' : '');
        const badgeHtml = v.isReturnedUrl
          ? '<span class="check-badge ret" title="Retornou com a mesma URL (não contabilizada novamente)">↺</span>'
          : '<span class="check-badge" title="Contabilizada">✓</span>';
        return `
        <div class="item">
          <div style="min-width:0;">
            <strong title="${v.name}">${v.channel === 'voice' ? '📞' : '💬'} ${v.name}</strong>
            <small>${v.channel === 'voice' ? 'Voz' : 'Chat'} • ${v.countedAt}${v.tmaFinalized ? ' • TMA ' + fmtTime(durSec) : ' • Em andamento'}${recTag}</small>
          </div>
          ${badgeHtml}
        </div>`;
      }).join('');
  };

  shadow.getElementById('btn-clear-int').onclick = () => {
    if (confirm('Zerar a contagem de interações e TMA de hoje?')) {
      interactions = {};
      adjustments = { chatOffset: 0, voiceOffset: 0 };
      saveInteractions();
      saveAdjustments();
      document.querySelectorAll('.gc-pro-card-timer').forEach(el => el.remove());
      document.querySelectorAll('.acd-interactions-list .interactions > *').forEach(c => {
        delete c.dataset.gcProKey;
        delete c.dataset.gcProJustArrived;
      });
      renderInteractions();
      syncConfigInputs();
    }
  };

  // ===== MONITORAMENTO (1s): MOTOR POR URL + RELÓGIO + TMA/TME + AUTO-ENTRAR =====
  const updateClock = () => {
    clockTimeEl.textContent = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  };

  let tickCount = 0;
  let lastTickTs = Date.now();
  let recSeconds = 0;
  let isCallRecording = false;

  window.__gcProInterval = setInterval(() => {
    tickCount += 1;
    const now = Date.now();
    const deltaMs = Math.min(2500, Math.max(0, now - lastTickTs));
    lastTickTs = now;

    updateClock();
    ensureCopyBothButton();
    bindDeepActivityListeners();

    if (isCallRecording) {
      recSeconds += 1;
      const tStr = fmtTime(recSeconds);
      const rt = shadow.getElementById('rec-timer');
      const mt = shadow.getElementById('ai-mini-timer');
      if (rt) rt.textContent = tStr;
      if (mt) mt.innerHTML = `<span class="rec-dot"></span>${tStr}`;
    }

    if (tickCount % 180 === 0) {
      syncMetricsAPI();
      syncAnalyticsInteractionsAPI();
    }

    const rosterList = document.querySelector('.acd-interactions-list .interactions');
    const rosterCards = rosterList ? Array.from(rosterList.children).filter(el => el.offsetParent !== null) : [];
    const mountedKeys = new Set(rosterCards.map(c => c.dataset.gcProKey).filter(Boolean));
    const presentKeys = new Set();

    let activeInfo = null;
    let currentRec = null;

    for (const card of rosterCards) {
      const info = extractCardData(card);
      const { key, rec } = resolveInteractionRecord(info, now, presentKeys, mountedKeys);
      presentKeys.add(key);

      rec.tmaFinalized = false;
      rec.tmaLogged = false;
      rec.missingTicks = 0;
      rec.lastSeenTs = now;
      rec.name = info.name || rec.name;
      rec.rawName = info.rawName || rec.rawName;
      rec.durationMs = Math.max(rec.durationMs || 0, now - rec.creationTime);
      rec.tmaSeconds = Math.floor(rec.durationMs / 1000);

      if (info.isSelected) {
        activeInfo = info;
        currentRec = rec;
        delete card.dataset.gcProJustArrived;

        rec.activeDurationMs = (rec.activeDurationMs || 0) + deltaMs;
        rec.seconds = Math.floor(rec.activeDurationMs / 1000);

        if (!rec.counted && rec.activeDurationMs >= CHECKMARK_THRESHOLD_MS) {
          rec.counted = true;
          rec.countedAt = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
          rec.countedTs = now;
        }
      } else if (rosterInitialized && !knownRosterKeys.has(key) && !rec.counted && !rec.isReturnedUrl) {
        card.dataset.gcProJustArrived = '1';
      }

      updateCardTimerBadge(card, rec);
    }

    knownRosterKeys = new Set(presentKeys);
    rosterInitialized = true;

    const dot = shadow.getElementById('live-dot');
    const lbl = shadow.getElementById('live-label');
    const tmr = shadow.getElementById('live-timer');

    if (activeInfo && currentRec) {
      dot.classList.add('live');
      lbl.textContent = `${activeInfo.channel === 'voice' ? '📞' : '💬'} ${activeInfo.name}`;
      if (currentRec.isReturnedUrl) {
        tmr.textContent = '↺';
        tmr.classList.remove('done');
        tmr.classList.add('returned');
      } else if (currentRec.counted) {
        tmr.textContent = '✓';
        tmr.classList.remove('returned');
        tmr.classList.add('done');
      } else {
        tmr.textContent = fmtTime(currentRec.seconds);
        tmr.classList.remove('done', 'returned');
      }
    } else {
      dot.classList.remove('live');
      tmr.classList.remove('done', 'returned');
      lbl.textContent = 'Pausado / Sem conversa ativa';
      tmr.textContent = '00:00';
    }

    for (const [key, rec] of Object.entries(interactions)) {
      if (rec.tmaFinalized || presentKeys.has(key)) continue;

      rec.missingTicks = (rec.missingTicks || 0) + 1;
      if (rec.missingTicks >= MISSING_GRACE_TICKS && !rec.tmaLogged) {
        if (rec.creationTime) {
          rec.durationMs = Math.max(rec.durationMs || 0, (rec.lastSeenTs || now) - rec.creationTime);
          rec.tmaSeconds = Math.floor(rec.durationMs / 1000);
        }
        rec.tmaFinalized = true;
        rec.tmaLogged = true;
      }
    }

    const autoState = tryAutoEnterUncounted(activeInfo, currentRec, rosterCards);
    syncAutoEnterUI(autoState.waitingSec || 0, !!autoState.audioBusy, !!autoState.activeGuard, !!autoState.menuOpen);

    saveInteractions();
    renderInteractions();
  }, 1000);

  // ===== ADA IA: CAPTURA INTERNA + RESUMO DETALHADO (COBRANÇA/DIRECIONAMENTO) =====
  const urlIn = shadow.getElementById('ai-url');
  const keyIn = shadow.getElementById('ai-key');
  const txtIn = shadow.getElementById('ai-input');
  const outEl = shadow.getElementById('ai-output');
  const btnRecCall = shadow.getElementById('btn-rec-call');
  const btnRecCallMini = shadow.getElementById('btn-rec-call-mini');
  const aiMiniTimer = shadow.getElementById('ai-mini-timer');
  const recStatusEl = shadow.getElementById('rec-status');
  urlIn.value = config.apiUrl;
  keyIn.value = config.apiKey;

  shadow.getElementById('ai-save-cfg').onclick = () => {
    config.apiUrl = urlIn.value.trim();
    config.apiKey = keyIn.value.trim();
    saveConfig();
    outEl.textContent = 'Configuração salva.';
  };

  shadow.getElementById('btn-clear-txt').onclick = () => {
    txtIn.value = '';
    outEl.textContent = 'O resumo pronto para tabulação aparecerá aqui.';
  };

  let micStream = null, remoteStream = null;
  let micRec = null, remoteRec = null;
  let micChunks = [], remoteChunks = [];

  const getMimeType = () => {
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    return types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  };

  const setRecButtonsState = (mode) => {
    if (mode === 'recording') {
      btnRecCall.disabled = false;
      btnRecCallMini.disabled = false;
      btnRecCall.textContent = '⏹ Parar e Resumir';
      btnRecCallMini.textContent = '⏹ Parar';
      [btnRecCall, btnRecCallMini].forEach(b => {
        b.classList.remove('anim-grad');
        b.classList.add('rec');
      });
    } else if (mode === 'processing') {
      btnRecCall.disabled = true;
      btnRecCallMini.disabled = true;
      btnRecCall.textContent = '⏳ Transcrevendo...';
      btnRecCallMini.textContent = '⏳ Gerando...';
      [btnRecCall, btnRecCallMini].forEach(b => {
        b.classList.remove('rec');
        b.classList.add('anim-grad');
      });
      aiMiniTimer.textContent = '⏳';
    } else {
      btnRecCall.disabled = false;
      btnRecCallMini.disabled = false;
      btnRecCall.textContent = '📞 Gravar Ligação';
      btnRecCallMini.textContent = '📞 Gravar';
      [btnRecCall, btnRecCallMini].forEach(b => {
        b.classList.remove('rec');
        b.classList.add('anim-grad');
      });
    }
  };

  const findGenesysRemoteAudioStream = () => {
    const tracks = [];
    const scanDoc = (doc) => {
      if (!doc) return;
      doc.querySelectorAll('audio, video').forEach((el) => {
        try {
          if (el.srcObject && el.srcObject.getAudioTracks) {
            el.srcObject.getAudioTracks().forEach((t) => {
              if (t.readyState === 'live') tracks.push(t.clone());
            });
          }
        } catch {}
      });
    };

    scanDoc(document);
    document.querySelectorAll('iframe').forEach((f) => {
      try { scanDoc(f.contentDocument); } catch {}
    });

    return tracks.length ? new MediaStream(tracks) : null;
  };

  const stopRecorder = (rec, chunks) => new Promise((resolve) => {
    if (!rec || rec.state === 'inactive') return resolve(null);
    rec.onstop = () => {
      const mime = rec.mimeType || 'audio/webm';
      const blob = chunks.length ? new Blob(chunks, { type: mime }) : null;
      resolve(blob && blob.size > 1500 ? blob : null);
    };
    rec.stop();
  });

  const transcribeTrack = async (blob, speakerLabel) => {
    if (!blob) return [];
    const sttUrl = config.apiUrl.replace(/\/chat\/completions\/?$/i, '/audio/transcriptions');
    const sttModel = /openai\.com/i.test(sttUrl) ? 'whisper-1' : 'whisper-large-v3-turbo';

    const fd = new FormData();
    fd.append('file', blob, `${speakerLabel.toLowerCase()}.webm`);
    fd.append('model', sttModel);
    fd.append('language', 'pt');
    fd.append('response_format', 'verbose_json');

    const res = await fetch(sttUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + config.apiKey },
      body: fd
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || `Erro ao transcrever ${speakerLabel}`);

    const segs = Array.isArray(data.segments) && data.segments.length
      ? data.segments
      : (data.text ? [{ start: 0, text: data.text, no_speech_prob: 0 }] : []);

    return segs
      .filter(s => (s.no_speech_prob ?? 0) < 0.72 && (s.text || '').trim().length > 1)
      .map(s => ({
        start: typeof s.start === 'number' ? s.start : 0,
        speaker: speakerLabel,
        text: s.text.trim()
      }));
  };

  const runSummarize = async () => {
    const raw = txtIn.value.trim();
    if (!raw) { outEl.textContent = 'Grave a ligação ou cole anotações antes de gerar o resumo.'; return; }
    if (!config.apiKey) { outEl.textContent = 'Informe sua API Key na configuração acima.'; return; }

    const safeText = scrubPII(raw, true);
    outEl.textContent = 'ADA IA gerando resumo...';

    try {
      const res = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + config.apiKey
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'Você é a ADA IA, assistente de registro de atendimento. Sua tarefa é gerar UM ÚNICO PARÁGRAFO claro, direto e bem estruturado em português, pronto para colar na tabulação.\n\n' +
                'EXEMPLOS DE ESTILO:\n' +
                'Exemplo 1: "Cliente entrou em contato cobrando atendimento, visto o mesmo encontrar-se dentro do prazo, informado e reforçado prazo ao cliente, o mesmo ciente. Por gentileza, verificar e priorizar."\n' +
                'Exemplo 2: "Cliente entrou em contato informando que os serviços da Brisanet estão sem sinal. Ao ser questionado sobre a ativação da LED PON e a ocorrência de acidentes ou remoção de equipamento, o cliente negou qualquer incidente. Após verificar que a rota está normal, procedeu-se à reconfiguração e reinicialização do modem ONU, além de conectá-lo em outra tomada de energia. O cliente reportou que o acesso foi normalizado."\n\n' +
                'O QUE SEMPRE DESCREVER COM CLAREZA QUANDO OCORRER NO ATENDIMENTO:\n' +
                '- Motivo do contato e relato principal do cliente;\n' +
                '- Verificações em sistema e procedimentos realizados;\n' +
                '- Avisos de cobrança informados ao cliente (ex.: aviso de possível cobrança de taxa de visita técnica/improdutiva, valores de serviço/fatura, cobrança por dano ou remoção de equipamento, e se o cliente ficou ciente);\n' +
                '- Direcionamentos e encaminhamentos feitos durante o atendimento (ex.: transferência ou direcionamento para outro setor, abertura de O.S./visita técnica, prazos informados ou orientações específicas passadas ao cliente);\n' +
                '- Desfecho real (acesso normalizado, cliente ciente, encaminhado, finalizado ou ligação caiu/interrompida).\n\n' +
                'REGRAS OBRIGATÓRIAS:\n' +
                '1) Escreva SOMENTE um parágrafo corrido (sem tópicos, sem listas, sem títulos e sem quebras de linha).\n' +
                '2) Descarte saudações, repetições e conversas irrelevantes, focando no que importa para o registro.\n' +
                '3) Permita apenas número de contato caso seja relevante. NUNCA inclua nome do cliente, CPF, CNPJ, e-mail, endereço ou outros dados pessoais.\n' +
                '4) Seja fiel ao que ocorreu na conversa, sem inventar avisos, cobranças ou procedimentos que não foram mencionados.'
            },
            { role: 'user', content: safeText }
          ]
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Erro na API');
      outEl.textContent = data.choices[0].message.content.trim();
      aiMiniTimer.textContent = '✓ Pronto';
    } catch (err) {
      outEl.textContent = 'Erro: ' + err.message;
      aiMiniTimer.textContent = 'Erro';
    }
  };

  const stopCallAndProcess = async () => {
    if (!isCallRecording) return;
    isCallRecording = false;
    setRecButtonsState('processing');
    recStatusEl.classList.remove('active');
    recStatusEl.innerHTML = '<span>⏳ Processando áudio...</span><strong id="rec-timer">' + fmtTime(recSeconds) + '</strong>';

    try {
      const [micBlob, remoteBlob] = await Promise.all([
        stopRecorder(micRec, micChunks),
        stopRecorder(remoteRec, remoteChunks)
      ]);

      if (micStream) micStream.getTracks().forEach(t => t.stop());
      if (remoteStream) remoteStream.getTracks().forEach(t => t.stop());
      micStream = null; remoteStream = null; micRec = null; remoteRec = null;

      if (!micBlob && !remoteBlob) {
        outEl.textContent = 'Nenhum áudio capturado. Tente gravar novamente.';
        aiMiniTimer.textContent = '00:00';
      } else {
        outEl.textContent = 'ADA IA transcrevendo a ligação...';
        const [attSegs, cliSegs] = await Promise.all([
          transcribeTrack(micBlob, 'Atendente'),
          transcribeTrack(remoteBlob, 'Cliente')
        ]);

        const merged = [...attSegs, ...cliSegs].sort((a, b) => a.start - b.start);
        if (!merged.length) {
          outEl.textContent = 'Não foi possível identificar falas no áudio gravado.';
          aiMiniTimer.textContent = '00:00';
        } else {
          txtIn.value = merged
            .map(m => `[${fmtTime(m.start)}] ${m.speaker}: ${scrubPII(m.text, true)}`)
            .join('\n');
          await runSummarize();
        }
      }
    } catch (err) {
      outEl.textContent = 'Erro na transcrição: ' + err.message;
      aiMiniTimer.textContent = 'Erro';
    } finally {
      setRecButtonsState('idle');
      recStatusEl.innerHTML = '<span>🎙 Entrada: Atendente • 🔊 Saída: Cliente</span><strong id="rec-timer">00:00</strong>';
    }
  };

  const handleToggleCallRecording = async () => {
    if (isCallRecording) {
      await stopCallAndProcess();
      return;
    }
    if (!config.apiKey) {
      outEl.textContent = 'Configure sua API Key da Groq acima antes de gravar.';
      if (config.aiMinimized) {
        config.aiMinimized = false;
        saveConfig();
        applyMinimizedState();
      }
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      outEl.textContent = 'O navegador/política da empresa bloqueou acesso ao microfone. Cole anotações abaixo e clique em "Gerar Resumo".';
      return;
    }

    try {
      outEl.textContent = 'Iniciando gravação...';
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      remoteStream = findGenesysRemoteAudioStream();

      const hasRemote = !!remoteStream;
      const mime = getMimeType();
      const opts = mime ? { mimeType: mime } : undefined;

      micChunks = [];
      remoteChunks = [];

      micRec = new MediaRecorder(micStream, opts);
      micRec.ondataavailable = (e) => { if (e.data && e.data.size > 0) micChunks.push(e.data); };

      if (hasRemote) {
        remoteRec = new MediaRecorder(remoteStream, opts);
        remoteRec.ondataavailable = (e) => { if (e.data && e.data.size > 0) remoteChunks.push(e.data); };
      }

      recSeconds = 0;
      isCallRecording = true;
      micRec.start(1000);
      if (remoteRec) remoteRec.start(1000);

      setRecButtonsState('recording');
      recStatusEl.classList.add('active');
      recStatusEl.innerHTML = hasRemote
        ? '<span><span class="rec-dot"></span>🎙 Atendente + 🔊 Cliente</span><strong id="rec-timer">00:00</strong>'
        : '<span><span class="rec-dot"></span>🎙 Atendente (microfone)</span><strong id="rec-timer">00:00</strong>';
      aiMiniTimer.innerHTML = '<span class="rec-dot"></span>00:00';
      outEl.textContent = hasRemote
        ? 'Gravando ligação (Atendente + Cliente). Clique em "Parar e Resumir" ao encerrar.'
        : 'Áudio interno do cliente não detectado nesta tela. Gravando microfone (Atendente).';
    } catch (err) {
      if (micStream) micStream.getTracks().forEach(t => t.stop());
      if (remoteStream) remoteStream.getTracks().forEach(t => t.stop());
      micStream = null; remoteStream = null;
      outEl.textContent = 'Permissão de microfone bloqueada (' + err.name + '). Cole anotações acima e clique em "Gerar Resumo".';
    }
  };

  btnRecCall.onclick = handleToggleCallRecording;
  btnRecCallMini.onclick = handleToggleCallRecording;

  shadow.getElementById('btn-summarize').onclick = () => runSummarize();

  const copySummaryText = (btnEl, defaultText) => {
    navigator.clipboard.writeText(outEl.textContent);
    btnEl.textContent = defaultText === '📋' ? '✓' : 'Copiado!';
    setTimeout(() => { btnEl.textContent = defaultText; }, 1500);
  };

  shadow.getElementById('btn-copy-ai').onclick = (e) => copySummaryText(e.currentTarget, 'Copiar Resumo');
  shadow.getElementById('btn-copy-ai-mini').onclick = (e) => copySummaryText(e.currentTarget, '📋');

  // ===== INICIALIZAÇÃO =====
  applyTheme(config.theme);
  applyMinimizedState();
  updateClock();
  syncConfigInputs();
  renderInteractions();
  renderMetrics();
  syncMetricsAPI();
  syncAnalyticsInteractionsAPI();
  bindDeepActivityListeners();
})();
