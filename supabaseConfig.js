/**
 * Supabase ?²ç«¯ç©å??’è?æ¦œè¨­å®šè? REST å­˜å?æ¨¡ç?ï¼ˆç??œæ??ç«¯?å»ºç½®ç?ï¼? * è«‹å??¨ç? Supabase Project URL ??anon public key å¡«å…¥ä¸‹æ–¹è¨­å?ï¼? * ä¸¦æ–¼ Supabase SQL Editor ?·è? supabase_setup.sql å»ºç?è³‡æ?è¡¨ã€? */
window.JingSiSupabaseConfig = {
  url: "https://qmtplnrzubrbmvpshsnp.supabase.co/rest/v1/"
  anonKey: "sb_publishable_LOOdwFKQpIS5O2agWpZAdA_tSQmobYj"
  table: "jingsi_leaderboard"
};

window.JingSiGame = window.JingSiGame || {};

(() => {
  const RUNTIME_CFG_KEY = "jingsi_supabase_runtime_v1";
  const LOCAL_BOARD_KEY = "jingsi_local_leaderboard_v1";

  function loadRuntimeConfig() {
    try {
      const raw = localStorage.getItem(RUNTIME_CFG_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveRuntimeConfig(url, anonKey) {
    try {
      const cleanUrl = String(url || "").trim().replace(/\/+$/, "");
      const cleanKey = String(anonKey || "").trim();
      if (!cleanUrl && !cleanKey) {
        localStorage.removeItem(RUNTIME_CFG_KEY);
        return;
      }
      localStorage.setItem(RUNTIME_CFG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
    } catch {
      // ignore storage errors
    }
  }

  function getConfig() {
    const fileCfg = window.JingSiSupabaseConfig || {};
    const runtimeCfg = loadRuntimeConfig();
    const url = String((runtimeCfg && runtimeCfg.url) || fileCfg.url || "").trim().replace(/\/+$/, "");
    const anonKey = String((runtimeCfg && runtimeCfg.anonKey) || fileCfg.anonKey || "").trim();
    const table = String(fileCfg.table || "jingsi_leaderboard").trim() || "jingsi_leaderboard";
    return { url, anonKey, table };
  }

  function isConfigured() {
    const { url, anonKey } = getConfig();
    return Boolean(url && anonKey && /^https?:\/\//i.test(url));
  }

  function loadLocalBoard() {
    try {
      const raw = localStorage.getItem(LOCAL_BOARD_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveLocalEntry(entry) {
    const list = loadLocalBoard();
    const idx = list.findIndex((item) => item.session_id === entry.session_id);
    const normalized = {
      session_id: entry.session_id,
      player_name: entry.player_name,
      score: Number(entry.score || 0),
      solved_count: Number(entry.solved_count || 0),
      recycled_count: Number(entry.recycled_count || 0),
      avatar_style: entry.avatar_style || "boy",
      is_completed: Boolean(entry.is_completed),
      updated_at: new Date().toISOString()
    };
    if (idx >= 0) {
      list[idx] = normalized;
    } else {
      list.push(normalized);
    }
    list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.solved_count !== a.solved_count) return b.solved_count - a.solved_count;
      return String(a.updated_at).localeCompare(String(b.updated_at));
    });
    const trimmed = list.slice(0, 50);
    try {
      localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
    return trimmed;
  }

  async function requestWithTimeout(url, options, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function submitScore(entry) {
    saveLocalEntry(entry);
    if (!isConfigured()) {
      return { ok: false, mode: "local", reason: "not_configured" };
    }

    const { url, anonKey, table } = getConfig();
    const endpoint = `${url}/rest/v1/${encodeURIComponent(table)}?on_conflict=session_id`;
    const payload = {
      session_id: entry.session_id,
      player_name: String(entry.player_name || "").trim().slice(0, 24),
      score: Math.max(0, Math.floor(Number(entry.score || 0))),
      solved_count: Math.max(0, Math.min(50, Math.floor(Number(entry.solved_count || 0)))),
      recycled_count: Math.max(0, Math.floor(Number(entry.recycled_count || 0))),
      avatar_style: entry.avatar_style || "boy",
      is_completed: Boolean(entry.is_completed),
      updated_at: new Date().toISOString()
    };

    try {
      const res = await requestWithTimeout(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Prefer: "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return { ok: false, mode: "local", reason: `http_${res.status}`, detail: errText };
      }
      return { ok: true, mode: "supabase" };
    } catch (err) {
      return { ok: false, mode: "local", reason: "network_error", detail: String(err) };
    }
  }

  async function fetchLeaderboard(limit = 50) {
    const localRows = loadLocalBoard();
    if (!isConfigured()) {
      return { ok: false, mode: "local", rows: localRows, reason: "not_configured" };
    }

    const { url, anonKey, table } = getConfig();
    const cols = "session_id,player_name,score,solved_count,recycled_count,avatar_style,is_completed,updated_at";
    const endpoint = `${url}/rest/v1/${encodeURIComponent(table)}?select=${cols}&order=score.desc,solved_count.desc,updated_at.asc&limit=${limit}`;

    try {
      const res = await requestWithTimeout(endpoint, {
        method: "GET",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`
        }
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return { ok: false, mode: "local", rows: localRows, reason: `http_${res.status}`, detail: errText };
      }
      const rows = await res.json();
      return { ok: true, mode: "supabase", rows: Array.isArray(rows) ? rows : [] };
    } catch (err) {
      return { ok: false, mode: "local", rows: localRows, reason: "network_error", detail: String(err) };
    }
  }

  window.JingSiGame.SupabaseLeaderboard = {
    getConfig,
    saveRuntimeConfig,
    isConfigured,
    loadLocalBoard,
    saveLocalEntry,
    submitScore,
    fetchLeaderboard
  };
})();
