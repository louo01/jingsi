(() => {
  const {
    APHORISMS,
    CATEGORY_META,
    SEL_META,
    SCENARIO_STATIONS,
    NPCS,
    ZONE_META,
    sound,
    WORLD_WIDTH,
    WORLD_HEIGHT,
    SCHOOL_BOUNDS,
    PLAYGROUND_BOUNDS,
    HOME_BOUNDS,
    PARK_BOUNDS,
    SHOP_BOUNDS,
    LOTUS_DROPS,
    ROAD_SEGMENTS,
    getZoneAt,
    resolveMovement,
    getNpcQuizStats,
    World3DRenderer
  } = window.JingSiGame;

  const SOLVED_KEY = "jingsi_solved_v1";
  const SCORE_KEY = "jingsi_score_v1";
  const DROPS_KEY = "jingsi_drops_v1";
  const ITEMS_KEY = "jingsi_items_v1";
  const STREAK_KEY = "jingsi_streak_v1";
  const PRACTICED_KEY = "jingsi_practiced_v1";
  const PRACTICED_REWARD_KEY = "jingsi_practiced_reward_v1";
  const GREETED_KEY = "jingsi_greeted_v1";
  const BREATH_COUNT_KEY = "jingsi_breath_count_v1";

  const ITEM_META = {
    eliminate: { name: "✂️ 刪除法錦囊", desc: "刪去 2 個錯誤選項" },
    hint: { name: "💡 智慧提示燈", desc: "免費查看提示不扣分" },
    double: { name: "🌟 雙倍積分卡", desc: "本題答對積分加倍" }
  };

  const APHORISM_MAP = new Map(APHORISMS.map((a) => [a.id, a]));
  const STATION_MAP = new Map(SCENARIO_STATIONS.map((s) => [s.id, s]));
  const ALL_CHALLENGE_SOURCES = [
    ...SCENARIO_STATIONS,
    ...NPCS.filter((n) => n.questions && n.questions.length > 0)
  ];

  class JingSiAdventureGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.minimapCanvas = document.getElementById("minimap-canvas");
      this.worldMapCanvas = document.getElementById("worldmap-canvas");
      this.renderer = new World3DRenderer(this.canvas, this.minimapCanvas);

      this.state = {
        player: {
          x: ZONE_META.plaza.spawn.x,
          y: ZONE_META.plaza.spawn.y,
          speed: 255,
          dirX: 0,
          dirY: 1,
          facing: "down",
          moving: false,
          avatarStyle: "boy",
          emote: null
        },
        stations: SCENARIO_STATIONS,
        npcs: NPCS,
        solvedQuestions: this.loadSet(SOLVED_KEY),
        collectedDrops: this.loadSet(DROPS_KEY),
        score: this.loadNumber(SCORE_KEY),
        items: this.loadItems(),
        streak: this.loadNumber(STREAK_KEY),
        practicedAphorisms: this.loadSet(PRACTICED_KEY),
        practicedRewarded: this.loadSet(PRACTICED_REWARD_KEY),
        greetedNpcs: this.loadSet(GREETED_KEY),
        breathRewards: this.loadNumber(BREATH_COUNT_KEY),
        activeStation: null,
        nearbyNpc: null,
        moveTarget: null
      };

      this.breathTimers = [];
      this.breathRunning = false;

      this.keys = new Set();
      this.joyVec = { x: 0, y: 0 };
      this.npcSession = null;
      this.npcCooldowns = new Map();
      this.npcTouchingSet = new Set();
      this.currentQuizStation = null;
      this.currentQuestionIdx = 0;
      this.currentHadMistake = false;
      this.currentEliminateUsed = false;
      this.currentHintUsed = false;
      this.currentDoubleActive = false;
      this.currentOptions = [];
      this.handbookFilter = "all";
      this.handbookStatus = "all";
      this.handbookSearch = "";
      this.activeAphorismId = null;
      this.lastZone = null;
      this.lastTime = performance.now();

      this.cacheDom();
      this.detectTouchDevice();
      this.bindEvents();
      this.resizeCanvas();
      if (this.renderer.snapCameraTo) {
        this.renderer.snapCameraTo(this.state.player.x, this.state.player.y);
      }
      this.updateProgressUI();
      this.updateZoneBadge();
      this.updateClock();
      this.updateMusicLabel();
      setInterval(() => this.updateClock(), 10000);
      this.loop(performance.now());
    }

    cacheDom() {
      this.elZoneIcon = document.getElementById("zone-icon");
      this.elZoneName = document.getElementById("zone-name");
      this.elScoreCounter = document.getElementById("score-counter");
      this.elProgressCounter = document.getElementById("progress-counter");
      this.elClockTime = document.getElementById("clock-time");
      this.elClockDate = document.getElementById("clock-date");
      this.elClockMusic = document.getElementById("clock-music");
      this.elHandbookTime = document.getElementById("handbook-clock-time");

      this.elLiveCard = document.getElementById("live-intro-card");
      this.elApproachPill = document.getElementById("approach-pill");
      this.elLiveTag = document.getElementById("live-tag");
      this.elLiveStatus = document.getElementById("live-stamp-status");
      this.elLiveIcon = document.getElementById("live-icon");
      this.elLiveTitle = document.getElementById("live-title");
      this.elLiveDesc = document.getElementById("live-desc");
      this.elBtnLiveExplore = document.getElementById("btn-live-explore");
      this.elBtnLiveBreathe = document.getElementById("btn-live-breathe");

      this.elNpcBox = document.getElementById("npc-dialogue");
      this.elNpcName = document.getElementById("npc-nameplate");
      this.elNpcAphorism = document.getElementById("npc-aphorism-pill");
      this.elNpcText = document.getElementById("npc-text");
      this.elBtnNpcChallenge = document.getElementById("btn-npc-challenge");
      this.elBtnNpcNext = document.getElementById("btn-npc-next");

      this.elQuizModal = document.getElementById("quiz-modal");
      this.elQuizRibbon = document.getElementById("quiz-ribbon");
      this.elQuizIcon = document.getElementById("quiz-hero-icon");
      this.elQuizTitle = document.getElementById("quiz-station-title");
      this.elQuizSubtitle = document.getElementById("quiz-station-subtitle");
      this.elQuizTabs = document.getElementById("quiz-question-tabs");
      this.elQuizScroll = document.getElementById("quiz-scroll-area");
      this.elQuizStoryTitle = document.getElementById("quiz-story-title");
      this.elQuizStoryText = document.getElementById("quiz-story-text");
      this.elQuizOptions = document.getElementById("quiz-options");
      this.elQuizHint = document.getElementById("quiz-hint-box");
      this.elQuizExplain = document.getElementById("quiz-explain-box");
      this.elQuizBadge = document.getElementById("quiz-status-badge");
      this.elBtnQuizNext = document.getElementById("btn-quiz-next");

      this.elItemEliminate = document.getElementById("item-eliminate-count");
      this.elItemHint = document.getElementById("item-hint-count");
      this.elItemDouble = document.getElementById("item-double-count");
      this.elQuizItemsBar = document.getElementById("quiz-items-bar");
      this.elBtnUseEliminate = document.getElementById("btn-use-eliminate");
      this.elBtnUseHint = document.getElementById("btn-use-hint");
      this.elBtnUseDouble = document.getElementById("btn-use-double");
      this.elQuizQtyEliminate = document.getElementById("quiz-qty-eliminate");
      this.elQuizQtyHint = document.getElementById("quiz-qty-hint");
      this.elQuizQtyDouble = document.getElementById("quiz-qty-double");

      this.elHandbookModal = document.getElementById("handbook-modal");
      this.elHandbookSummary = document.getElementById("handbook-summary");
      this.elHandbookScoreMini = document.getElementById("handbook-score-mini");
      this.elHandbookGrid = document.getElementById("handbook-grid");
      this.elHandbookSelBar = document.getElementById("handbook-sel-bar");
      this.elHandbookTools = document.getElementById("handbook-tools");
      this.elHandbookTabs = document.getElementById("handbook-tabs");
      this.elHandbookSearch = document.getElementById("handbook-search");
      this.elAphorismDetail = document.getElementById("aphorism-detail");
      this.elDetailStatusBadge = document.getElementById("detail-status-badge");
      this.elDetailCatPill = document.getElementById("detail-cat-pill");
      this.elDetailSelPill = document.getElementById("detail-sel-pill");
      this.elDetailQuote = document.getElementById("detail-quote");
      this.elDetailExplanation = document.getElementById("detail-explanation");
      this.elDetailEmpathySec = document.getElementById("detail-empathy-sec");
      this.elDetailEmpathy = document.getElementById("detail-empathy");
      this.elDetailContext = document.getElementById("detail-context");
      this.elBtnDetailPractice = document.getElementById("btn-detail-practice");
      this.elDetailPracticeHint = document.getElementById("detail-practice-hint");
      this.elBtnDetailChallenge = document.getElementById("btn-detail-challenge");

      this.elBreathModal = document.getElementById("breath-modal");
      this.elBreathCircle = document.getElementById("breath-circle");
      this.elBreathPhaseText = document.getElementById("breath-phase-text");
      this.elBreathSubText = document.getElementById("breath-sub-text");
      this.elBtnBreathStart = document.getElementById("btn-breath-start");

      this.elTeleportModal = document.getElementById("teleport-modal");
      this.elWorldMapHover = document.getElementById("worldmap-hover-info");
      this.elWelcomeModal = document.getElementById("welcome-modal");
      this.elToast = document.getElementById("toast-banner");
      this.elMobileActionBtn = document.getElementById("btn-mobile-action");
      this.elMobileActionLabel = this.elMobileActionBtn?.querySelector(".action-label");
    }

    detectTouchDevice() {
      const isTouch = "ontouchstart" in window || (navigator.maxTouchPoints || 0) > 0;
      if (isTouch) {
        document.body.classList.add("touch-device");
      }
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resizeCanvas());
      window.addEventListener("orientationchange", () => setTimeout(() => this.resizeCanvas(), 140));

      window.addEventListener("keydown", (e) => {
        if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
          if (e.key === "Escape") {
            document.activeElement.blur();
          }
          return;
        }
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
          e.preventDefault();
        }
        this.keys.add(e.key.toLowerCase());

        if (e.key === " " || e.key === "Enter" || e.key.toLowerCase() === "e") {
          this.handleActionPress();
        } else if (e.key === "Tab" || e.key.toLowerCase() === "b") {
          e.preventDefault();
          this.toggleModal(this.elHandbookModal);
          if (!this.elHandbookModal.classList.contains("hidden")) {
            this.closeAphorismDetail();
            this.renderHandbook();
          }
        } else if (e.key.toLowerCase() === "m") {
          this.toggleModal(this.elTeleportModal);
          if (!this.elTeleportModal.classList.contains("hidden")) {
            this.renderWorldMap();
          }
        } else if (e.key === "Escape") {
          this.closeAllModals();
        }
      });

      window.addEventListener("keyup", (e) => {
        this.keys.delete(e.key.toLowerCase());
      });

      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.isAnyModalOpen()) return;
        sound.ensureContext();
        const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
        if (!pt) return;
        this.state.moveTarget = {
          x: Math.max(40, Math.min(WORLD_WIDTH - 40, pt.x)),
          y: Math.max(40, Math.min(WORLD_HEIGHT - 40, pt.y))
        };
      });

      document.getElementById("reactions-bar").addEventListener("click", (e) => {
        const btn = e.target.closest(".react-btn");
        if (!btn) return;
        this.triggerEmote(btn.dataset.emote);
      });

      document.getElementById("btn-start-game").addEventListener("click", () => {
        sound.playClick();
        sound.setSceneMusic(this.lastZone || "plaza");
        sound.startBgm();
        this.updateMusicLabel();
        this.elWelcomeModal.classList.add("hidden");
      });

      document.getElementById("avatar-picker").addEventListener("click", (e) => {
        const opt = e.target.closest(".avatar-opt");
        if (!opt) return;
        sound.playClick();
        document.querySelectorAll(".avatar-opt").forEach((b) => b.classList.remove("active"));
        opt.classList.add("active");
        this.state.player.avatarStyle = opt.dataset.avatar;
      });

      document.getElementById("btn-avatar").addEventListener("click", () => {
        sound.playClick();
        const next = this.state.player.avatarStyle === "boy" ? "girl" : "boy";
        const names = {
          boy: "👦 活力小男生（藍POLO衫＋白長褲）",
          girl: "👧 氣質小女生（藍POLO衫＋白長褲）"
        };
        this.state.player.avatarStyle = next;
        document.querySelectorAll(".avatar-opt").forEach((b) => {
          b.classList.toggle("active", b.dataset.avatar === next);
        });
        this.showToast(`✨ 已切換為：${names[next]}`);
      });

      document.getElementById("btn-help").addEventListener("click", () => {
        sound.playClick();
        this.closeAllModals();
        this.elWelcomeModal.classList.remove("hidden");
      });

      document.getElementById("btn-sound").addEventListener("click", () => {
        const on = sound.toggle();
        document.getElementById("sound-icon").textContent = on ? "🔊" : "🔇";
        this.updateMusicLabel();
      });

      document.getElementById("btn-items-info")?.addEventListener("click", () => {
        sound.playClick();
        const { eliminate, hint, double } = this.state.items;
        this.showToast(`🎒 道具背包｜✂️刪除法×${eliminate} 💡提示燈×${hint} 🌟雙倍卡×${double}（拾獲地圖發光露珠、連對兩題或完成站點可獲得！）`);
      });

      this.elBtnUseEliminate?.addEventListener("click", () => this.useQuizItem("eliminate"));
      this.elBtnUseHint?.addEventListener("click", () => this.useQuizItem("hint"));
      this.elBtnUseDouble?.addEventListener("click", () => this.useQuizItem("double"));

      document.getElementById("btn-handbook").addEventListener("click", () => {
        sound.playClick();
        this.elToast.classList.add("hidden");
        this.closeAllModals();
        this.closeAphorismDetail();
        this.renderHandbook();
        this.elHandbookModal.classList.remove("hidden");
      });

      const openWorldMap = () => {
        sound.playClick();
        this.closeAllModals();
        this.renderWorldMap();
        this.elTeleportModal.classList.remove("hidden");
      };

      document.getElementById("btn-teleport").addEventListener("click", openWorldMap);
      document.getElementById("minimap-box").addEventListener("click", openWorldMap);

      document.getElementById("btn-close-quiz").addEventListener("click", () => {
        sound.playClick();
        this.closeQuizModal();
      });

      document.getElementById("btn-quiz-done").addEventListener("click", () => {
        sound.playClick();
        this.closeQuizModal();
      });

      document.getElementById("btn-quiz-next").addEventListener("click", () => {
        sound.playClick();
        this.goToNextQuestion();
      });

      document.getElementById("btn-close-handbook").addEventListener("click", () => {
        sound.playClick();
        this.elHandbookModal.classList.add("hidden");
      });

      document.getElementById("btn-random-practice").addEventListener("click", () => {
        sound.playClick();
        this.startRandomPractice();
      });

      document.getElementById("btn-close-teleport").addEventListener("click", () => {
        sound.playClick();
        this.elTeleportModal.classList.add("hidden");
      });

      this.elBtnLiveExplore.addEventListener("click", () => {
        sound.playClick();
        if (this.state.activeStation) {
          this.openStationQuiz(this.state.activeStation);
        }
      });

      this.elBtnLiveBreathe?.addEventListener("click", () => {
        sound.playClick();
        this.openBreathModal();
      });

      document.getElementById("btn-close-breath")?.addEventListener("click", () => {
        sound.playClick();
        this.closeBreathModal();
      });

      document.getElementById("btn-breath-done")?.addEventListener("click", () => {
        sound.playClick();
        this.closeBreathModal();
      });

      this.elBtnBreathStart?.addEventListener("click", () => {
        this.startBreathingExercise();
      });

      this.elBtnDetailPractice?.addEventListener("click", () => {
        if (!this.activeAphorismId) return;
        this.toggleAphorismPractice(this.activeAphorismId);
      });

      document.getElementById("btn-mobile-action").addEventListener("click", () => {
        this.handleActionPress();
      });

      this.elBtnNpcNext.addEventListener("click", (e) => {
        e.stopPropagation();
        this.advanceNpcDialogue();
      });

      this.elBtnNpcChallenge.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this.npcSession) return;
        const npc = this.npcSession.npc;
        sound.playClick();
        this.closeNpcDialogue();
        if (npc.questions && npc.questions.length > 0) {
          this.openStationQuiz(npc);
          return;
        }
        const st = STATION_MAP.get(npc.stationId);
        if (st) {
          this.openStationQuiz(st, npc.questionId);
        }
      });

      this.elNpcBox.querySelector(".npc-bubble").addEventListener("click", () => this.advanceNpcDialogue());

      document.getElementById("handbook-tabs").addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (!btn) return;
        sound.playClick();
        document.querySelectorAll("#handbook-tabs .tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.handbookFilter = btn.dataset.filter;
        this.renderHandbook();
      });

      document.getElementById("handbook-status-filters")?.addEventListener("click", (e) => {
        const chip = e.target.closest(".status-chip");
        if (!chip) return;
        sound.playClick();
        document.querySelectorAll("#handbook-status-filters .status-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        this.handbookStatus = chip.dataset.status;
        this.renderHandbook();
      });

      this.elHandbookSearch?.addEventListener("input", (e) => {
        this.handbookSearch = e.target.value.trim();
        this.renderHandbook();
      });

      document.getElementById("btn-detail-back")?.addEventListener("click", () => {
        sound.playClick();
        this.closeAphorismDetail();
      });

      document.getElementById("btn-detail-prev")?.addEventListener("click", () => {
        if (!this.activeAphorismId) return;
        sound.playClick();
        const prevId = this.activeAphorismId <= 1 ? APHORISMS.length : this.activeAphorismId - 1;
        this.openAphorismDetail(prevId);
      });

      document.getElementById("btn-detail-next")?.addEventListener("click", () => {
        if (!this.activeAphorismId) return;
        sound.playClick();
        const nextId = this.activeAphorismId >= APHORISMS.length ? 1 : this.activeAphorismId + 1;
        this.openAphorismDetail(nextId);
      });

      this.elBtnDetailChallenge?.addEventListener("click", () => {
        if (!this.activeAphorismId) return;
        const link = this.getAphorismLinkMap().get(this.activeAphorismId);
        sound.playClick();
        this.elHandbookModal.classList.add("hidden");
        if (link) {
          this.teleportTo(link.station.x, link.station.y + 60);
          this.openStationQuiz(link.station, link.question.id);
        }
      });

      document.querySelectorAll(".teleport-card").forEach((card) => {
        card.addEventListener("click", () => {
          const zone = card.dataset.zone;
          const meta = ZONE_META[zone];
          if (!meta) return;
          sound.playClick();
          this.teleportTo(meta.spawn.x, meta.spawn.y);
          this.elTeleportModal.classList.add("hidden");
          this.showToast(`✨ 已傳送至「${meta.name}」！`);
        });
      });

      this.bindWorldMapCanvas();
      this.bindJoystick();
    }

    bindWorldMapCanvas() {
      if (!this.worldMapCanvas) return;

      const getWorldCoordsFromEvent = (e) => {
        const rect = this.worldMapCanvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * this.worldMapCanvas.width;
        const cy = ((e.clientY - rect.top) / rect.height) * this.worldMapCanvas.height;
        return {
          wx: (cx / this.worldMapCanvas.width) * WORLD_WIDTH,
          wy: (cy / this.worldMapCanvas.height) * WORLD_HEIGHT
        };
      };

      const findHitTarget = (wx, wy) => {
        for (const st of SCENARIO_STATIONS) {
          if (Math.hypot(wx - st.x, wy - st.y) < 110) {
            return { type: "station", item: st };
          }
        }
        for (const npc of NPCS) {
          if (Math.hypot(wx - npc.x, wy - npc.y) < 85) {
            return { type: "npc", item: npc };
          }
        }
        return null;
      };

      this.worldMapCanvas.addEventListener("pointermove", (e) => {
        const { wx, wy } = getWorldCoordsFromEvent(e);
        const hit = findHitTarget(wx, wy);
        if (!this.elWorldMapHover) return;
        if (hit && hit.type === "station") {
          const st = hit.item;
          const solved = st.questions.filter((q) => this.state.solvedQuestions.has(q.id)).length;
          this.elWorldMapHover.textContent = `📍 ${st.icon} ${st.name}（已完成 ${solved}/${st.questions.length} 題）— 點擊立刻傳送！`;
        } else if (hit && hit.type === "npc") {
          const npc = hit.item;
          const aph = APHORISM_MAP.get(npc.aphorismId);
          const stats = getNpcQuizStats(npc, this.state.solvedQuestions);
          if (stats.hasQuiz) {
            const statusText = stats.allDone ? "✅ 已完成" : `已完成 ${stats.solved}/${stats.total} 題`;
            this.elWorldMapHover.textContent = `${npc.emoji} ${npc.name}（${statusText}）— 點擊找他互動！`;
          } else {
            this.elWorldMapHover.textContent = `${npc.emoji} ${npc.name}：『${aph ? aph.quote : ""}』— 點擊過去找他聊聊！`;
          }
        } else {
          this.elWorldMapHover.textContent = "點擊地圖上的任何情境站（圓點）、人物或空白處，就能立刻傳送過去探索！";
        }
      });

      this.worldMapCanvas.addEventListener("click", (e) => {
        const { wx, wy } = getWorldCoordsFromEvent(e);
        const hit = findHitTarget(wx, wy);
        sound.playClick();
        if (hit && hit.type === "station") {
          this.teleportTo(hit.item.x, hit.item.y + 45);
          this.elTeleportModal.classList.add("hidden");
          this.showToast(`✨ 已傳送至「${hit.item.icon} ${hit.item.name}」！`);
        } else if (hit && hit.type === "npc") {
          this.teleportTo(hit.item.x, hit.item.y + 52);
          this.elTeleportModal.classList.add("hidden");
          this.startNpcDialogue(hit.item);
        } else {
          this.teleportTo(wx, wy);
          this.elTeleportModal.classList.add("hidden");
          this.showToast("🗺️ 已傳送到指定地點！");
        }
      });
    }

    renderWorldMap() {
      if (!this.worldMapCanvas) return;
      const ctx = this.worldMapCanvas.getContext("2d");
      const W = this.worldMapCanvas.width;
      const H = this.worldMapCanvas.height;
      const sx = W / WORLD_WIDTH;
      const sy = H / WORLD_HEIGHT;

      ctx.clearRect(0, 0, W, H);
      // 草地底色
      ctx.fillStyle = "#8cd67b";
      ctx.fillRect(0, 0, W, H);

      // 統一道路網（由 worldMap.js ROAD_SEGMENTS 提供）
      ctx.strokeStyle = "#dfc394";
      ctx.lineCap = "round";
      ctx.lineWidth = 22;
      for (const seg of ROAD_SEGMENTS) {
        ctx.beginPath();
        ctx.moveTo(seg.x1 * sx, seg.y1 * sy);
        ctx.lineTo(seg.x2 * sx, seg.y2 * sy);
        ctx.stroke();
      }

      // 區域區塊繪製
      const drawZoneRect = (b, fill, stroke, label) => {
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#3c2e21";
        ctx.font = "900 12.5px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(label, b.x * sx + 10, b.y * sy + 20);
      };

      drawZoneRect(SCHOOL_BOUNDS, "#fce8cc", "#d97706", "🏫 一、幸福小學（教室/午餐/打掃/走廊/保健室）");
      drawZoneRect(PLAYGROUND_BOUNDS, "#f8d4c4", "#e76f51", "🏃 學校操場");
      drawZoneRect(HOME_BOUNDS, "#fdf0d5", "#e07a5f", "🏡 二、溫暖的家（客廳/書房/餐桌）");
      drawZoneRect(SHOP_BOUNDS, "#d9effc", "#2a9d8f", "🛍️ 三、微笑環保商店");
      drawZoneRect(PARK_BOUNDS, "#ccefd5", "#2d9354", "🌳 三、校外自然公園");

      // 溫暖的家正門大入口標示
      ctx.fillStyle = "#f27a66";
      ctx.beginPath();
      ctx.roundRect(2245 * sx, 855 * sy, 150 * sx, 40 * sy, 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 11px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🚪 家門正門", 2320 * sx, 876 * sy);

      // 公園池塘
      ctx.fillStyle = "#5cc3e6";
      ctx.beginPath();
      ctx.ellipse(2470 * sx, 1710 * sy, 112 * sx, 82 * sy, 0, 0, Math.PI * 2);
      ctx.fill();

      // 中央微笑廣場
      ctx.fillStyle = "#efe0bc";
      ctx.strokeStyle = "#caa96e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(1380 * sx, 1080 * sy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#564536";
      ctx.font = "900 11px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🌻 微笑中央廣場", 1380 * sx, 1125 * sy);

      // 繪製 12 個情境站圓點與簡稱
      for (const st of SCENARIO_STATIONS) {
        const solvedCount = st.questions.filter((q) => this.state.solvedQuestions.has(q.id)).length;
        const allDone = solvedCount >= st.questions.length;
        const px = st.x * sx;
        const py = st.y * sy;

        ctx.fillStyle = allDone ? "#22c55e" : "#facc15";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(st.icon, px, py + 1);

        ctx.font = "900 10px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
        const shortLabels = {
          "morning-circle": "晨光公約",
          "classroom-learning": "課堂發表",
          "exam-contest": "考試競賽",
          "school-lunch": "營養午餐",
          "cleaning-duty": "打掃環保",
          "home-living": "客廳親子",
          "home-study": "書房作息",
          "home-dining": "餐桌惜福",
          "nature-park": "自然公園",
          "community-shop": "環保商店",
          "mind-anger": "情緒轉折",
          "mind-doubt": "自我突破"
        };
        const shortName = shortLabels[st.id] || st.name.slice(0, 4);
        const tw = ctx.measureText(shortName).width + 10;
        ctx.fillStyle = "rgba(255, 253, 244, 0.92)";
        ctx.beginPath();
        ctx.roundRect(px - tw * 0.5, py + 13, tw, 15, 6);
        ctx.fill();
        ctx.fillStyle = "#2f2419";
        ctx.fillText(shortName, px, py + 21);
      }

      // 繪製 NPC 夥伴點位（含承載情境題的走廊／操場／保健室人物）
      const npcShortLabels = {
        "npc-hallway-boy": "走廊小宇",
        "npc-playground-girl": "操場小晴",
        "npc-nurse": "保健室阿姨"
      };
      for (const npc of NPCS) {
        const nx = npc.x * sx;
        const ny = npc.y * sy;
        const stats = getNpcQuizStats(npc, this.state.solvedQuestions);
        const hasQuiz = stats.hasQuiz;
        const allDone = stats.allDone;

        ctx.fillStyle = hasQuiz ? (allDone ? "#22c55e" : "#fb923c") : "#f472b6";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = hasQuiz ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.arc(nx, ny, hasQuiz ? 11.5 : 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = hasQuiz ? "12px sans-serif" : "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(npc.emoji, nx, ny + 0.5);

        if (npcShortLabels[npc.id]) {
          const lbl = allDone ? `${npcShortLabels[npc.id]} ✅` : npcShortLabels[npc.id];
          ctx.font = "900 10px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
          const tw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = allDone ? "rgba(220, 252, 231, 0.96)" : "rgba(255, 247, 237, 0.94)";
          ctx.beginPath();
          ctx.roundRect(nx - tw * 0.5, ny + 13, tw, 15, 6);
          ctx.fill();
          ctx.fillStyle = allDone ? "#166534" : "#9a3412";
          ctx.fillText(lbl, nx, ny + 21);
        }
      }

      // 繪製主角位置
      const plX = this.state.player.x * sx;
      const plY = this.state.player.y * sy;
      ctx.fillStyle = "#2563eb";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(plX, plY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1e3a8a";
      ctx.font = "900 11px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.fillText("📍你在這", plX, plY - 16);
    }

    bindJoystick() {
      const base = document.getElementById("joystick-base");
      const knob = document.getElementById("joystick-knob");
      let activeId = null;

      const updateFromTouch = (clientX, clientY) => {
        const rect = base.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.36;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        this.joyVec.x = dx / maxR;
        this.joyVec.y = dy / maxR;
      };

      base.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        sound.ensureContext();
        activeId = e.pointerId;
        base.setPointerCapture(activeId);
        updateFromTouch(e.clientX, e.clientY);
      });

      base.addEventListener("pointermove", (e) => {
        if (e.pointerId !== activeId) return;
        updateFromTouch(e.clientX, e.clientY);
      });

      const reset = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        knob.style.transform = "translate(-50%, -50%)";
        this.joyVec.x = 0;
        this.joyVec.y = 0;
      };
      base.addEventListener("pointerup", reset);
      base.addEventListener("pointercancel", reset);
    }

    resizeCanvas() {
      this.renderer.resize(window.innerWidth, window.innerHeight);
    }

    loadSet(key) {
      try {
        const raw = localStorage.getItem(key);
        return new Set(raw ? JSON.parse(raw) : []);
      } catch {
        return new Set();
      }
    }

    saveSet(key, setObj) {
      try {
        localStorage.setItem(key, JSON.stringify([...setObj]));
      } catch {
        // ignore storage errors
      }
    }

    loadNumber(key) {
      try {
        return Number(localStorage.getItem(key) || 0);
      } catch {
        return 0;
      }
    }

    saveScore() {
      try {
        localStorage.setItem(SCORE_KEY, String(this.state.score));
      } catch {
        // ignore
      }
    }

    loadItems() {
      const defaults = { eliminate: 2, hint: 2, double: 1 };
      try {
        const raw = localStorage.getItem(ITEMS_KEY);
        if (!raw) return { ...defaults };
        const parsed = JSON.parse(raw);
        return {
          eliminate: Math.max(0, Number(parsed.eliminate ?? defaults.eliminate)),
          hint: Math.max(0, Number(parsed.hint ?? defaults.hint)),
          double: Math.max(0, Number(parsed.double ?? defaults.double))
        };
      } catch {
        return { ...defaults };
      }
    }

    saveItems() {
      try {
        localStorage.setItem(ITEMS_KEY, JSON.stringify(this.state.items));
      } catch {
        // ignore
      }
    }

    saveStreak() {
      try {
        localStorage.setItem(STREAK_KEY, String(this.state.streak));
      } catch {
        // ignore
      }
    }

    grantItem(itemKey, amount = 1) {
      if (!ITEM_META[itemKey]) return;
      this.state.items[itemKey] = (this.state.items[itemKey] || 0) + amount;
      this.saveItems();
      this.updateProgressUI();
    }

    isAnyModalOpen() {
      return (
        !this.elQuizModal.classList.contains("hidden") ||
        !this.elHandbookModal.classList.contains("hidden") ||
        !this.elTeleportModal.classList.contains("hidden") ||
        !this.elWelcomeModal.classList.contains("hidden") ||
        (this.elBreathModal && !this.elBreathModal.classList.contains("hidden"))
      );
    }

    closeAllModals() {
      this.elQuizModal.classList.add("hidden");
      this.elHandbookModal.classList.add("hidden");
      this.elTeleportModal.classList.add("hidden");
      this.elWelcomeModal.classList.add("hidden");
      this.closeBreathModal();
      sound.setQuizMusic(false);
      this.updateMusicLabel();
    }

    closeQuizModal() {
      this.elQuizModal.classList.add("hidden");
      sound.setQuizMusic(false);
      this.updateMusicLabel();
    }

    toggleModal(el) {
      sound.playClick();
      const isHidden = el.classList.contains("hidden");
      this.closeAllModals();
      if (isHidden) el.classList.remove("hidden");
    }

    handleActionPress() {
      if (!this.elWelcomeModal.classList.contains("hidden")) {
        sound.playClick();
        sound.setSceneMusic(this.lastZone || "plaza");
        sound.startBgm();
        this.updateMusicLabel();
        this.elWelcomeModal.classList.add("hidden");
        return;
      }

      if (!this.elNpcBox.classList.contains("hidden")) {
        this.advanceNpcDialogue();
        return;
      }

      if (this.isAnyModalOpen()) return;

      for (const drop of LOTUS_DROPS) {
        if (!this.state.collectedDrops.has(drop.id) &&
          Math.hypot(this.state.player.x - drop.x, this.state.player.y - drop.y) < 48) {
          this.collectDrop(drop);
          return;
        }
      }

      if (this.state.activeStation) {
        sound.playClick();
        this.openStationQuiz(this.state.activeStation);
        return;
      }

      if (this.state.nearbyNpc) {
        this.startNpcDialogue(this.state.nearbyNpc);
      }
    }

    collectDrop(drop) {
      this.state.collectedDrops.add(drop.id);
      this.saveSet(DROPS_KEY, this.state.collectedDrops);
      this.state.score += drop.points;
      this.saveScore();
      if (drop.rewardItem) {
        this.grantItem(drop.rewardItem, 1);
        sound.playItemGet();
        this.showToast(`💧 拾獲「${drop.title}」！積分 +${drop.points} 分、獲得 ${drop.rewardLabel}！`);
      } else {
        this.updateProgressUI();
        sound.playCorrect();
        this.showToast(`💧 拾獲「${drop.title}」！積分 +${drop.points} 分：${drop.quote}`);
      }
    }

    triggerEmote(emote) {
      sound.playDiscover();
      this.state.player.emote = emote;
      clearTimeout(this.emoteTimer);
      this.emoteTimer = setTimeout(() => {
        this.state.player.emote = null;
      }, 2100);

      // 方案 5：靠近夥伴時按表情可主動打招呼／致敬，不打斷移動並獲得溫暖回饋
      const { x, y } = this.state.player;
      let nearestNpc = null;
      let bestDist = Infinity;
      for (const npc of NPCS) {
        const d = Math.hypot(x - npc.x, y - npc.y);
        if (d <= 155 && d < bestDist) {
          bestDist = d;
          nearestNpc = npc;
        }
      }
      if (!nearestNpc) return;

      const replyEmojis = { "😊": "💖", "🙏": "🙏", "🪷": "🌸", "💡": "✨" };
      const replyLines = {
        "😊": "看到你的微笑，一整天的心情都變明亮了！",
        "🙏": "謝謝你很有禮貌地打招呼，真是位貼心的好孩子！",
        "🪷": "口說好話、心存善念，我們一起把這份溫暖傳出去！",
        "💡": "好點子閃閃發亮呢，繼續保持這份好奇心與勇氣喔！"
      };
      this.renderer.triggerVillagerReaction(nearestNpc.id, replyEmojis[emote] || "💖");

      let greetBonus = "";
      if (!this.state.greetedNpcs.has(nearestNpc.id)) {
        this.state.greetedNpcs.add(nearestNpc.id);
        this.saveSet(GREETED_KEY, this.state.greetedNpcs);
        this.state.score += 25;
        this.saveScore();
        greetBonus = "（初次友善問候 +25 分！）";
        if (this.state.greetedNpcs.size % 3 === 0) {
          this.grantItem("hint", 1);
          sound.playItemGet();
          greetBonus = `（已親切問候 ${this.state.greetedNpcs.size} 位夥伴，+25 分並獲贈 💡 智慧提示燈 ×1！）`;
        } else {
          this.updateProgressUI();
        }
      }
      this.showToast(`${nearestNpc.emoji} ${nearestNpc.name}：「${replyLines[emote] || "你好呀！"}」${greetBonus}`);
    }

    clearBreathTimers() {
      for (const tid of this.breathTimers) clearTimeout(tid);
      this.breathTimers = [];
      this.breathRunning = false;
    }

    openBreathModal() {
      if (!this.elBreathModal) return;
      this.clearBreathTimers();
      this.elBreathCircle?.classList.remove("inhale", "exhale");
      if (this.elBreathPhaseText) this.elBreathPhaseText.textContent = "準備好了嗎？按下方按鈕開始";
      if (this.elBreathSubText) {
        const rem = Math.max(0, 3 - this.state.breathRewards);
        this.elBreathSubText.textContent =
          rem > 0
            ? `吸氣 4 秒 🌬️ → 吐氣 4 秒 🕊️（完成送答題道具，還可領取 ${rem} 次）`
            : "吸氣 4 秒 🌬️ → 吐氣 4 秒 🕊️（隨時都能回來深呼吸放鬆喔！）";
      }
      if (this.elBtnBreathStart) {
        this.elBtnBreathStart.disabled = false;
        this.elBtnBreathStart.textContent = "🌬️ 開始 16 秒蓮花呼吸";
      }
      this.elBreathModal.classList.remove("hidden");
    }

    closeBreathModal() {
      this.clearBreathTimers();
      this.elBreathCircle?.classList.remove("inhale", "exhale");
      this.elBreathModal?.classList.add("hidden");
    }

    startBreathingExercise() {
      if (this.breathRunning || !this.elBreathModal) return;
      this.clearBreathTimers();
      this.breathRunning = true;
      if (this.elBtnBreathStart) {
        this.elBtnBreathStart.disabled = true;
        this.elBtnBreathStart.textContent = "🪷 蓮花呼吸進行中…";
      }

      const phases = [
        { delay: 0, cls: "inhale", text: "第 1 次・慢慢吸氣（4 秒）🌬️", sub: "把心裡的煩躁輕輕吸進來、交給微風…", tone: 392.0 },
        { delay: 3900, cls: "exhale", text: "第 1 次・緩緩吐氣（4 秒）🕊️", sub: "肩膀放輕鬆，把緊繃和不開心慢慢吐出去…", tone: 293.66 },
        { delay: 7800, cls: "inhale", text: "第 2 次・深深吸氣（4 秒）🌬️", sub: "感受陽光與平靜慢慢充滿胸口…", tone: 440.0 },
        { delay: 11700, cls: "exhale", text: "第 2 次・舒緩吐氣（4 秒）🕊️", sub: "心靜下來之後，腦袋也變得更清楚囉！", tone: 329.63 }
      ];

      phases.forEach((ph) => {
        const tid = setTimeout(() => {
          if (!this.breathRunning) return;
          this.elBreathCircle?.classList.remove("inhale", "exhale");
          void this.elBreathCircle?.offsetWidth;
          this.elBreathCircle?.classList.add(ph.cls);
          if (this.elBreathPhaseText) this.elBreathPhaseText.textContent = ph.text;
          if (this.elBreathSubText) this.elBreathSubText.textContent = ph.sub;
          sound.playTone(ph.tone, 0.45, "sine", 0.045);
        }, ph.delay);
        this.breathTimers.push(tid);
      });

      const doneTid = setTimeout(() => {
        if (!this.breathRunning) return;
        this.breathRunning = false;
        this.elBreathCircle?.classList.remove("inhale", "exhale");
        this.state.score += 30;
        this.saveScore();
        let rewardText = "✨ 練習完成！心靈平靜積分 +30 分";
        if (this.state.breathRewards < 3) {
          const rewardKey = this.state.breathRewards % 2 === 0 ? "hint" : "eliminate";
          this.state.breathRewards += 1;
          try {
            localStorage.setItem(BREATH_COUNT_KEY, String(this.state.breathRewards));
          } catch {
            // ignore
          }
          this.grantItem(rewardKey, 1);
          sound.playItemGet();
          rewardText = `🕊️ 呼吸平靜完成！+30 分並獲得 ${ITEM_META[rewardKey].name}！`;
        } else {
          this.updateProgressUI();
          sound.playCorrect();
        }
        if (this.elBreathPhaseText) this.elBreathPhaseText.textContent = "🪷 內心找回平靜了！";
        if (this.elBreathSubText) this.elBreathSubText.textContent = rewardText;
        if (this.elBtnBreathStart) {
          this.elBtnBreathStart.disabled = false;
          this.elBtnBreathStart.textContent = "🔄 再練習一次";
        }
        this.showToast(rewardText);
      }, 15600);
      this.breathTimers.push(doneTid);
    }

    updateClock() {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const days = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
      const dateStr = `${now.getMonth() + 1}月${now.getDate()}日 ${days[now.getDay()]} ☀️ 靜思小鎮`;
      if (this.elClockTime) this.elClockTime.textContent = `${hh}:${mm}`;
      if (this.elClockDate) this.elClockDate.textContent = dateStr;
      if (this.elHandbookTime) this.elHandbookTime.textContent = `${hh}:${mm}`;
    }

    updateMusicLabel() {
      if (!this.elClockMusic) return;
      if (!sound.enabled) {
        this.elClockMusic.textContent = "🔇 背景音樂已靜音";
      } else {
        this.elClockMusic.textContent = `🎵 ${sound.getCurrentTrackName()}`;
      }
    }

    startNpcDialogue(npc) {
      this.state.moveTarget = null;
      this.npcSession = { npc, index: 0, typing: false, fullText: "" };
      const stats = getNpcQuizStats(npc, this.state.solvedQuestions);
      this.elNpcName.textContent = `${npc.emoji} ${npc.name}（${npc.role}）${stats.allDone ? "・✅ 已完成" : ""}`;
      this.elNpcName.classList.toggle("done", stats.allDone);

      const aph = APHORISM_MAP.get(npc.aphorismId);
      if (aph && this.elNpcAphorism && (!stats.hasQuiz || stats.allDone)) {
        this.elNpcAphorism.textContent = `🪷 靜思語：「${aph.quote}」`;
        this.elNpcAphorism.classList.remove("hidden");
      } else if (this.elNpcAphorism) {
        this.elNpcAphorism.classList.add("hidden");
      }

      if (this.elBtnNpcChallenge) {
        this.elBtnNpcChallenge.classList.toggle("done-btn", stats.allDone);
        if (npc.questions && npc.questions.length > 0) {
          this.elBtnNpcChallenge.textContent = stats.allDone
            ? `✅ 已完成 (${stats.solved}/${stats.total}・再複習)`
            : `🎯 挑戰情境題 (${stats.solved}/${stats.total})`;
          this.elBtnNpcChallenge.classList.remove("hidden");
        } else if (npc.stationId) {
          this.elBtnNpcChallenge.textContent = stats.allDone ? "✅ 已完成（再次複習）" : "🎯 挑戰這句靜思語";
          this.elBtnNpcChallenge.classList.remove("hidden");
        } else {
          this.elBtnNpcChallenge.classList.add("hidden");
        }
      }

      this.elNpcBox.classList.remove("hidden");
      this.elLiveCard.classList.add("hidden");
      this.typeNpcLine(npc.lines[0]);
    }

    closeNpcDialogue() {
      if (this.npcSession) {
        this.npcCooldowns.set(this.npcSession.npc.id, performance.now() + 4500);
      }
      clearInterval(this.typeTimer);
      this.npcSession = null;
      this.elNpcBox.classList.add("hidden");
      this.updateLiveCard(this.state.activeStation);
    }

    typeNpcLine(text) {
      clearInterval(this.typeTimer);
      this.npcSession.fullText = text;
      this.npcSession.typing = true;
      this.elNpcText.textContent = "";
      sound.playNpcVoiceCue(this.npcSession.npc.id);
      let i = 0;
      this.typeTimer = setInterval(() => {
        if (!this.npcSession) {
          clearInterval(this.typeTimer);
          return;
        }
        i += 1;
        this.elNpcText.textContent = text.slice(0, i);
        if (i % 10 === 0) sound.playSoftTextTick();
        if (i >= text.length) {
          clearInterval(this.typeTimer);
          this.npcSession.typing = false;
        }
      }, 26);
    }

    advanceNpcDialogue() {
      if (!this.npcSession) return;
      if (this.npcSession.typing) {
        clearInterval(this.typeTimer);
        this.elNpcText.textContent = this.npcSession.fullText;
        this.npcSession.typing = false;
        sound.playClick();
        return;
      }
      this.npcSession.index += 1;
      if (this.npcSession.index >= this.npcSession.npc.lines.length) {
        const finishedNpc = this.npcSession.npc;
        this.closeNpcDialogue();
        if (
          finishedNpc.questions &&
          finishedNpc.questions.length > 0 &&
          finishedNpc.questions.some((q) => !this.state.solvedQuestions.has(q.id))
        ) {
          this.openStationQuiz(finishedNpc);
        }
      } else {
        this.typeNpcLine(this.npcSession.npc.lines[this.npcSession.index]);
      }
    }

    // ===== 靜思語情境挑戰 Modal（答題時切換為答題專屬音樂） =====
    openStationQuiz(station, preferredQuestionId = null) {
      this.currentQuizStation = station;
      this.elQuizRibbon.textContent = station.zoneTag;
      this.elQuizIcon.textContent = station.icon;
      this.elQuizTitle.textContent = station.name;
      this.elQuizSubtitle.textContent = station.subtitle;

      let startIdx = 0;
      if (preferredQuestionId) {
        const found = station.questions.findIndex((q) => q.id === preferredQuestionId);
        if (found >= 0) startIdx = found;
      } else {
        const firstUnsolved = station.questions.findIndex((q) => !this.state.solvedQuestions.has(q.id));
        if (firstUnsolved >= 0) startIdx = firstUnsolved;
      }

      this.elToast.classList.add("hidden");
      this.elQuizModal.classList.remove("hidden");
      sound.setQuizMusic(true);
      this.updateMusicLabel();
      this.renderQuestionAt(startIdx);
    }

    startRandomPractice() {
      const allPairs = [];
      for (const src of ALL_CHALLENGE_SOURCES) {
        for (const q of src.questions) {
          allPairs.push({ src, q });
        }
      }
      const unsolved = allPairs.filter((p) => !this.state.solvedQuestions.has(p.q.id));
      const pool = unsolved.length > 0 ? unsolved : allPairs;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.elHandbookModal.classList.add("hidden");
      this.openStationQuiz(pick.src, pick.q.id);
    }

    shuffleArray(arr) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    renderQuestionAt(idx) {
      const station = this.currentQuizStation;
      if (!station) return;
      this.currentQuestionIdx = idx;
      this.currentHadMistake = false;
      this.currentEliminateUsed = false;
      this.currentHintUsed = false;
      this.currentDoubleActive = false;

      const q = station.questions[idx];
      const aphMain = APHORISM_MAP.get(q.aphorismId);
      const alreadySolved = this.state.solvedQuestions.has(q.id);

      this.elQuizTabs.innerHTML = "";
      station.questions.forEach((item, i) => {
        const solved = this.state.solvedQuestions.has(item.id);
        const btn = document.createElement("button");
        btn.className = `quiz-tab-pill${i === idx ? " active" : ""}${solved ? " solved" : ""}`;
        btn.textContent = `情境 ${i + 1}${solved ? " ✓" : ""}`;
        btn.addEventListener("click", () => {
          sound.playClick();
          this.renderQuestionAt(i);
        });
        this.elQuizTabs.appendChild(btn);
      });

      this.elQuizStoryTitle.textContent = `📖 情境 ${idx + 1}：${q.title}`;
      this.elQuizStoryText.textContent = q.story;

      this.elQuizHint.classList.add("hidden");
      this.elQuizHint.textContent = "";
      this.elQuizExplain.classList.add("hidden");
      this.elQuizExplain.innerHTML = "";

      const optionIds = this.shuffleArray([q.aphorismId, ...q.distractorIds]);
      this.currentOptions = optionIds;
      this.elQuizOptions.innerHTML = "";
      const letters = ["A", "B", "C", "D"];

      optionIds.forEach((aId, optIdx) => {
        const aph = APHORISM_MAP.get(aId);
        const btn = document.createElement("button");
        btn.className = "quiz-option-btn";
        btn.dataset.aphorismId = String(aId);
        btn.innerHTML = `<span class="quiz-opt-letter">${letters[optIdx]}</span><span>${aph ? aph.quote : ""}</span>`;
        if (alreadySolved) {
          btn.disabled = true;
          if (aId === q.aphorismId) btn.classList.add("correct");
        } else {
          btn.addEventListener("click", () => this.handleOptionSelect(btn, aId, q));
        }
        this.elQuizOptions.appendChild(btn);
      });

      this.updateQuizItemsUI(alreadySolved);

      if (alreadySolved) {
        const coreExp = aphMain?.explanation
          ? `<div class="quiz-explain-core">📖 <strong>靜思語解說：</strong>${aphMain.explanation}</div>`
          : "";
        const empathyExp = aphMain?.empathy
          ? `<div class="quiz-explain-empathy">💞 <strong>換位思考：</strong>${aphMain.empathy}</div>`
          : "";
        this.elQuizExplain.innerHTML = `<strong>✅ 已掌握這句靜思語！</strong>${q.explanation}${coreExp}${empathyExp}`;
        this.elQuizExplain.classList.remove("hidden");
        this.elQuizBadge.textContent = "✅ 本題已完成";
        this.elQuizBadge.classList.add("done");
      } else {
        this.elQuizBadge.textContent = "答對可得 +150 分";
        this.elQuizBadge.classList.remove("done");
      }

      const hasMore = station.questions.length > 1;
      this.elBtnQuizNext.classList.toggle("hidden", !hasMore);
      if (this.elQuizScroll) this.elQuizScroll.scrollTop = 0;
    }

    updateQuizItemsUI(alreadySolved = false) {
      if (!this.elQuizItemsBar) return;
      this.elQuizItemsBar.classList.toggle("hidden", alreadySolved);
      if (alreadySolved) return;

      const { eliminate, hint, double } = this.state.items;
      if (this.elQuizQtyEliminate) this.elQuizQtyEliminate.textContent = String(eliminate);
      if (this.elQuizQtyHint) this.elQuizQtyHint.textContent = String(hint);
      if (this.elQuizQtyDouble) this.elQuizQtyDouble.textContent = String(double);

      if (this.elBtnUseEliminate) {
        this.elBtnUseEliminate.disabled = eliminate <= 0 || this.currentEliminateUsed;
      }
      if (this.elBtnUseHint) {
        const hintVisible = !this.elQuizHint.classList.contains("hidden");
        this.elBtnUseHint.disabled = hint <= 0 || this.currentHintUsed || hintVisible;
      }
      if (this.elBtnUseDouble) {
        this.elBtnUseDouble.disabled = double <= 0 || this.currentDoubleActive;
        this.elBtnUseDouble.classList.toggle("active-boost", this.currentDoubleActive);
      }
    }

    useQuizItem(type) {
      const station = this.currentQuizStation;
      if (!station) return;
      const q = station.questions[this.currentQuestionIdx];
      if (!q || this.state.solvedQuestions.has(q.id)) return;
      if ((this.state.items[type] || 0) <= 0) return;

      if (type === "eliminate") {
        if (this.currentEliminateUsed) return;
        const wrongBtns = [...this.elQuizOptions.querySelectorAll(".quiz-option-btn")].filter(
          (b) => !b.disabled && Number(b.dataset.aphorismId) !== q.aphorismId
        );
        if (wrongBtns.length === 0) return;

        const targets = this.shuffleArray(wrongBtns).slice(0, 2);
        targets.forEach((b) => {
          b.disabled = true;
          b.classList.add("eliminated");
        });
        this.currentEliminateUsed = true;
        this.state.items.eliminate -= 1;
        this.saveItems();
        this.updateProgressUI();
        this.updateQuizItemsUI(false);
        sound.playItemUse();
        this.showToast(`✂️ 已使用「刪除法錦囊」，幫你刪去 ${targets.length} 個錯誤選項！`);
      } else if (type === "hint") {
        if (this.currentHintUsed || !this.elQuizHint.classList.contains("hidden")) return;
        this.currentHintUsed = true;
        this.state.items.hint -= 1;
        this.saveItems();
        this.updateProgressUI();
        const aphMain = APHORISM_MAP.get(q.aphorismId);
        const empLine = aphMain?.empathy ? ` ｜ 💞 ${aphMain.empathy}` : "";
        this.elQuizHint.textContent = `💡 智慧提示燈（不扣分）：${q.hint}${empLine}`;
        this.elQuizHint.classList.remove("hidden");
        this.updateQuizItemsUI(false);
        sound.playItemUse();
      } else if (type === "double") {
        if (this.currentDoubleActive) return;
        this.currentDoubleActive = true;
        this.state.items.double -= 1;
        this.saveItems();
        this.updateProgressUI();
        this.elQuizBadge.textContent = "🌟 雙倍積分已啟用！";
        this.updateQuizItemsUI(false);
        sound.playItemUse();
        this.showToast("🌟 已啟用「雙倍積分卡」，答對本題分數加倍！");
      }
    }

    handleOptionSelect(btn, chosenId, q) {
      if (chosenId === q.aphorismId) {
        btn.classList.add("correct");
        this.elQuizOptions.querySelectorAll(".quiz-option-btn").forEach((b) => {
          b.disabled = true;
        });
        if (this.elQuizItemsBar) this.elQuizItemsBar.classList.add("hidden");

        const isNewSolve = !this.state.solvedQuestions.has(q.id);
        let earned = 0;
        let bonusMsg = "";
        if (isNewSolve) {
          const base = this.currentHadMistake ? 100 : 150;
          earned = this.currentDoubleActive ? base * 2 : base;
          this.state.solvedQuestions.add(q.id);
          this.saveSet(SOLVED_KEY, this.state.solvedQuestions);
          this.state.score += earned;
          this.saveScore();

          // 連對兩題獎勵 & 完成站點獎勵
          if (!this.currentHadMistake) {
            this.state.streak += 1;
            if (this.state.streak % 2 === 0) {
              const pool = ["eliminate", "hint", "double"];
              const rewardKey = pool[(this.state.streak / 2 - 1) % pool.length];
              this.grantItem(rewardKey, 1);
              bonusMsg = `🎁 連對 ${this.state.streak} 題獲得 ${ITEM_META[rewardKey].name}！`;
            }
          } else {
            this.state.streak = 0;
          }
          this.saveStreak();

          const stAllDone = this.currentQuizStation.questions.every((item) =>
            this.state.solvedQuestions.has(item.id)
          );
          if (stAllDone && this.currentQuizStation.questions.length > 1) {
            const rewardKey = "eliminate";
            this.grantItem(rewardKey, 1);
            bonusMsg = bonusMsg
              ? `${bonusMsg} 🎊 全站完成再加贈 ${ITEM_META[rewardKey].name}！`
              : `🎊 完成本區全部挑戰，加贈 ${ITEM_META[rewardKey].name}！`;
          }

          this.updateProgressUI();
          this.updateLiveCard(this.state.activeStation);
        }

        if (this.state.solvedQuestions.size === APHORISMS.length && isNewSolve) {
          sound.playAllClear();
          this.showToast("🏆 太棒了！你已集滿全部 50 句靜思語，成為靜思品德小達人！");
        } else {
          sound.playCorrect();
          if (earned > 0) {
            this.showToast(`🌟 答對了！靜思積分 +${earned} 分 (${this.state.solvedQuestions.size}/${APHORISMS.length}) ${bonusMsg}`);
          }
        }

        const aphMain = APHORISM_MAP.get(q.aphorismId);
        const coreExp = aphMain?.explanation
          ? `<div class="quiz-explain-core">📖 <strong>靜思語解說：</strong>${aphMain.explanation}</div>`
          : "";
        const empathyExp = aphMain?.empathy
          ? `<div class="quiz-explain-empathy">💞 <strong>換位思考：</strong>${aphMain.empathy}</div>`
          : "";
        this.elQuizHint.classList.add("hidden");
        this.elQuizExplain.innerHTML = `<strong>✨ 靜思語智慧解析（+${earned} 分）</strong>${q.explanation}${coreExp}${empathyExp}`;
        this.elQuizExplain.classList.remove("hidden");
        this.elQuizBadge.textContent = "✅ 答對了！";
        this.elQuizBadge.classList.add("done");

        const tabs = this.elQuizTabs.querySelectorAll(".quiz-tab-pill");
        if (tabs[this.currentQuestionIdx]) {
          tabs[this.currentQuestionIdx].classList.add("solved");
          tabs[this.currentQuestionIdx].textContent = `情境 ${this.currentQuestionIdx + 1} ✓`;
        }
      } else {
        this.currentHadMistake = true;
        this.state.streak = 0;
        this.saveStreak();
        btn.classList.add("wrong");
        btn.disabled = true;
        sound.playWrong();
        this.elQuizHint.textContent = `💡 靜思小提示：${q.hint}`;
        this.elQuizHint.classList.remove("hidden");
        this.updateQuizItemsUI(false);
      }
    }

    goToNextQuestion() {
      const station = this.currentQuizStation;
      if (!station) return;
      const total = station.questions.length;
      for (let offset = 1; offset <= total; offset++) {
        const nextIdx = (this.currentQuestionIdx + offset) % total;
        if (!this.state.solvedQuestions.has(station.questions[nextIdx].id)) {
          this.renderQuestionAt(nextIdx);
          return;
        }
      }
      this.renderQuestionAt((this.currentQuestionIdx + 1) % total);
    }

    updateProgressUI() {
      const solvedCount = this.state.solvedQuestions.size;
      if (this.elProgressCounter) {
        this.elProgressCounter.textContent = `${solvedCount} / ${APHORISMS.length}`;
      }
      if (this.elScoreCounter) {
        this.elScoreCounter.textContent = `${this.state.score} 分`;
      }
      if (this.elHandbookScoreMini) {
        this.elHandbookScoreMini.textContent = `${this.state.score} 分`;
      }
      if (this.elItemEliminate) this.elItemEliminate.textContent = String(this.state.items.eliminate || 0);
      if (this.elItemHint) this.elItemHint.textContent = String(this.state.items.hint || 0);
      if (this.elItemDouble) this.elItemDouble.textContent = String(this.state.items.double || 0);
    }

    getAphorismLinkMap() {
      const map = new Map();
      for (const src of ALL_CHALLENGE_SOURCES) {
        for (const q of src.questions) {
          map.set(q.aphorismId, { station: src, question: q });
        }
      }
      return map;
    }

    getSolvedAphorismIds() {
      const set = new Set();
      for (const src of ALL_CHALLENGE_SOURCES) {
        for (const q of src.questions) {
          if (this.state.solvedQuestions.has(q.id)) {
            set.add(q.aphorismId);
          }
        }
      }
      return set;
    }

    openAphorismDetail(aphId) {
      const aph = APHORISM_MAP.get(aphId);
      if (!aph || !this.elAphorismDetail) return;
      this.activeAphorismId = aphId;
      const unlocked = this.getSolvedAphorismIds().has(aphId);
      const practiced = this.state.practicedAphorisms.has(aphId);
      const catMeta = CATEGORY_META[aph.category];
      const selMeta = SEL_META && SEL_META[aph.sel];
      const link = this.getAphorismLinkMap().get(aphId);

      this.elDetailStatusBadge.textContent = `第 ${aph.id} / 50 句・${unlocked ? "✅ 已學會" : "🎯 尚未挑戰"}`;
      this.elDetailStatusBadge.classList.toggle("collected", unlocked);
      this.elDetailCatPill.textContent = `${catMeta ? catMeta.icon : "🪷"} ${catMeta ? catMeta.name : "靜思智慧"}`;
      if (this.elDetailSelPill && selMeta) {
        this.elDetailSelPill.textContent = `${selMeta.icon} SEL 素養：${selMeta.name}`;
      }
      this.elDetailQuote.textContent = `「${aph.quote}」`;
      this.elDetailExplanation.textContent = aph.explanation || aph.context;
      if (this.elDetailEmpathySec && this.elDetailEmpathy) {
        this.elDetailEmpathySec.classList.toggle("hidden", !aph.empathy);
        this.elDetailEmpathy.textContent = aph.empathy || "";
      }
      this.elDetailContext.textContent = aph.context;

      if (this.elBtnDetailPractice) {
        this.elBtnDetailPractice.classList.toggle("checked", practiced);
        this.elBtnDetailPractice.textContent = practiced ? "✅ 今天有做到！" : "🌱 我今天有試著做到！";
      }
      if (this.elDetailPracticeHint) {
        this.elDetailPracticeHint.textContent = practiced
          ? `已記錄實踐（累積 ${this.state.practicedAphorisms.size}/50 項）`
          : "第一次實踐打卡可得 +20 成長積分";
      }

      if (this.elBtnDetailChallenge) {
        this.elBtnDetailChallenge.classList.toggle("hidden", !link);
        if (link) {
          this.elBtnDetailChallenge.textContent = unlocked
            ? `📖 再複習（${link.station.name}）`
            : `🎯 前往挑戰（${link.station.name}）`;
        }
      }

      this.elHandbookGrid.classList.add("hidden");
      this.elHandbookSelBar?.classList.add("hidden");
      this.elHandbookTools?.classList.add("hidden");
      this.elHandbookTabs?.classList.add("hidden");
      this.elAphorismDetail.classList.remove("hidden");
    }

    closeAphorismDetail() {
      this.activeAphorismId = null;
      this.elAphorismDetail?.classList.add("hidden");
      this.elHandbookGrid?.classList.remove("hidden");
      this.elHandbookSelBar?.classList.remove("hidden");
      this.elHandbookTools?.classList.remove("hidden");
      this.elHandbookTabs?.classList.remove("hidden");
    }

    toggleAphorismPractice(aphId) {
      const key = String(aphId);
      if (this.state.practicedAphorisms.has(aphId)) {
        this.state.practicedAphorisms.delete(aphId);
        sound.playClick();
      } else {
        this.state.practicedAphorisms.add(aphId);
        if (!this.state.practicedRewarded.has(key)) {
          this.state.practicedRewarded.add(key);
          this.saveSet(PRACTICED_REWARD_KEY, this.state.practicedRewarded);
          this.state.score += 20;
          this.saveScore();
          this.updateProgressUI();
          sound.playCorrect();
          this.showToast(`🌱 好棒！記錄今日生活實踐，獲得 +20 成長積分！（已實踐 ${this.state.practicedAphorisms.size}/50 句）`);
        } else {
          sound.playClick();
        }
      }
      this.saveSet(PRACTICED_KEY, this.state.practicedAphorisms);
      this.openAphorismDetail(aphId);
      this.renderHandbook();
    }

    renderHandbookSelBar(solvedAphorismIds) {
      if (!this.elHandbookSelBar || !SEL_META) return;
      const chips = [];
      for (const [selKey, meta] of Object.entries(SEL_META)) {
        const items = APHORISMS.filter((a) => a.sel === selKey);
        const solvedCount = items.filter((a) => solvedAphorismIds.has(a.id)).length;
        chips.push(`<span class="sel-stat-chip">${meta.icon} ${meta.name} ${solvedCount}/${items.length}</span>`);
      }
      chips.push(`<span class="sel-stat-chip practiced">🌱 生活實踐 ${this.state.practicedAphorisms.size}/50</span>`);
      this.elHandbookSelBar.innerHTML = chips.join("");
    }

    renderHandbook() {
      const solvedAphorismIds = this.getSolvedAphorismIds();
      const aphorismToStation = this.getAphorismLinkMap();
      this.renderHandbookSelBar(solvedAphorismIds);

      const count = solvedAphorismIds.size;
      this.elHandbookSummary.textContent =
        count >= APHORISMS.length
          ? "🏆 恭喜點亮全部 50 句靜思語！點擊任何卡片可隨時複習完整白話解說與實踐打卡。"
          : `已點亮 ${count} / ${APHORISMS.length} 句！點擊任何卡片即可閱讀解說、同理心視角與實踐打卡。`;

      const keyword = (this.handbookSearch || "").toLowerCase();
      const list = APHORISMS.filter((a) => {
        if (this.handbookFilter !== "all" && a.category !== this.handbookFilter) return false;
        const unlocked = solvedAphorismIds.has(a.id);
        if (this.handbookStatus === "solved" && !unlocked) return false;
        if (this.handbookStatus === "unsolved" && unlocked) return false;
        if (keyword) {
          const hay = `${a.quote} ${a.explanation || ""} ${a.context || ""} ${a.empathy || ""}`.toLowerCase();
          if (!hay.includes(keyword)) return false;
        }
        return true;
      });

      this.elHandbookGrid.innerHTML = "";
      if (list.length === 0) {
        this.elHandbookGrid.innerHTML = `<div class="info-block" style="grid-column: 1 / -1; text-align:center;">找不到符合條件的靜思語，試試看清空搜尋或切換分類！</div>`;
        return;
      }

      for (const aph of list) {
        const unlocked = solvedAphorismIds.has(aph.id);
        const practiced = this.state.practicedAphorisms.has(aph.id);
        const catMeta = CATEGORY_META[aph.category];
        const selMeta = SEL_META && SEL_META[aph.sel];
        const link = aphorismToStation.get(aph.id);

        const card = document.createElement("div");
        card.className = `stamp-card${unlocked ? " collected" : ""}`;
        card.innerHTML = `
          <div class="stamp-card-top">
            <span class="stamp-card-icon">${catMeta ? catMeta.icon : "🪷"} #${aph.id}</span>
            <span class="stamp-mark">${unlocked ? "✅ 已學會" : `📍 ${link ? link.station.name : "待探索"}`}</span>
          </div>
          <h4>${aph.quote}</h4>
          <p>${aph.explanation || aph.context}</p>
          <div class="stamp-card-footer">
            <span>${selMeta ? `<span class="stamp-sel-tag">${selMeta.icon} ${selMeta.name}</span>` : ""} ${practiced ? `<span class="stamp-practice-tag">🌱 已實踐</span>` : ""}</span>
            <span>📖 詳解 ➜</span>
          </div>
        `;
        card.addEventListener("click", () => {
          sound.playClick();
          this.openAphorismDetail(aph.id);
        });
        this.elHandbookGrid.appendChild(card);
      }
    }

    teleportTo(x, y) {
      if (this.npcSession) {
        this.closeNpcDialogue();
      }
      const safe = resolveMovement(x, y);
      this.state.player.x = safe.x;
      this.state.player.y = safe.y;
      this.state.moveTarget = null;
      if (this.renderer.snapCameraTo) {
        this.renderer.snapCameraTo(safe.x, safe.y);
      }
      this.updateZoneBadge();
      this.checkProximity();
    }

    showToast(msg) {
      clearTimeout(this.toastTimer);
      this.elToast.textContent = msg;
      this.elToast.classList.remove("hidden");
      this.toastTimer = setTimeout(() => {
        this.elToast.classList.add("hidden");
      }, 4000);
    }

    updateZoneBadge() {
      const zone = getZoneAt(this.state.player.x, this.state.player.y);
      if (zone !== this.lastZone) {
        this.lastZone = zone;
        const meta = ZONE_META[zone] || ZONE_META.plaza;
        this.elZoneIcon.textContent = meta.icon;
        this.elZoneName.textContent = meta.name;
        sound.setSceneMusic(zone);
        this.updateMusicLabel();
      }
    }

    checkProximity() {
      const { x, y } = this.state.player;

      let bestStation = null;
      let bestDist = Infinity;
      let approachStation = null;
      let approachDist = Infinity;

      for (const st of SCENARIO_STATIONS) {
        const d = Math.hypot(x - st.x, y - st.y);
        if (d <= st.radius && d < bestDist) {
          bestDist = d;
          bestStation = st;
        } else if (d > st.radius && d <= st.radius + 125 && d < approachDist) {
          approachDist = d;
          approachStation = st;
        }
      }

      if (bestStation !== this.state.activeStation) {
        this.state.activeStation = bestStation;
        if (bestStation) sound.playDiscover();
        this.updateLiveCard(bestStation);
      }
      this.updateApproachHint(bestStation ? null : approachStation);

      let nearNpc = null;
      let npcDist = Infinity;
      for (const npc of NPCS) {
        const d = Math.hypot(x - npc.x, y - npc.y);
        if (d <= 72 && d < npcDist) {
          npcDist = d;
          nearNpc = npc;
        }
      }
      this.state.nearbyNpc = nearNpc;
      this.updateMobileActionState();
    }

    updateMobileActionState() {
      if (!this.elMobileActionBtn || !this.elMobileActionLabel) return;
      if (!this.elNpcBox.classList.contains("hidden")) {
        this.elMobileActionLabel.textContent = "下一句";
        this.elMobileActionBtn.classList.add("ready");
      } else if (this.state.activeStation) {
        this.elMobileActionLabel.textContent = "答題";
        this.elMobileActionBtn.classList.add("ready");
      } else if (this.state.nearbyNpc) {
        this.elMobileActionLabel.textContent = "對話";
        this.elMobileActionBtn.classList.add("ready");
      } else {
        this.elMobileActionLabel.textContent = "互動";
        this.elMobileActionBtn.classList.remove("ready");
      }
    }

    updateApproachHint(st) {
      if (!this.elApproachPill) return;
      if (!st || !this.elNpcBox.classList.contains("hidden") || this.isAnyModalOpen()) {
        this.elApproachPill.classList.add("hidden");
        return;
      }
      this.elApproachPill.textContent = `✨ 前方情境站：${st.icon} ${st.name} — 再靠近一點即可答題！`;
      this.elApproachPill.classList.remove("hidden");
    }

    updateLiveCard(st) {
      if (!st || !this.elNpcBox.classList.contains("hidden")) {
        this.elLiveCard.classList.add("hidden");
        return;
      }
      const solvedInStation = st.questions.filter((q) => this.state.solvedQuestions.has(q.id)).length;
      const totalInStation = st.questions.length;
      const allDone = solvedInStation >= totalInStation;

      this.elLiveTag.textContent = st.zoneTag;
      this.elLiveTag.className = `live-tag ${st.zone || ""}`;
      this.elLiveStatus.textContent = allDone
        ? `✅ 全部完成 (${solvedInStation}/${totalInStation})`
        : `🌟 已完成 ${solvedInStation} / ${totalInStation} 題`;
      this.elLiveStatus.classList.toggle("collected", allDone);
      this.elLiveIcon.textContent = st.icon;
      this.elLiveTitle.textContent = st.name;
      this.elLiveDesc.textContent = st.shortDesc;
      if (this.elBtnLiveBreathe) {
        this.elBtnLiveBreathe.classList.toggle("hidden", st.zone !== "mind");
      }
      this.elLiveCard.classList.remove("hidden");
    }

    update(dt) {
      const p = this.state.player;

      if (this.isAnyModalOpen() || !this.elNpcBox.classList.contains("hidden")) {
        p.moving = false;
        return;
      }

      let vx = this.joyVec.x;
      let vy = this.joyVec.y;

      if (this.keys.has("w") || this.keys.has("arrowup")) vy -= 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) vy += 1;
      if (this.keys.has("a") || this.keys.has("arrowleft")) vx -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) vx += 1;

      if (Math.hypot(vx, vy) > 0.1) {
        this.state.moveTarget = null;
      } else if (this.state.moveTarget) {
        const dx = this.state.moveTarget.x - p.x;
        const dy = this.state.moveTarget.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          this.state.moveTarget = null;
        } else {
          vx = dx / dist;
          vy = dy / dist;
        }
      }

      const len = Math.hypot(vx, vy);
      if (len > 0.08) {
        const nxDir = vx / Math.max(1, len);
        const nyDir = vy / Math.max(1, len);
        p.dirX = nxDir;
        p.dirY = nyDir;
        p.moving = true;

        const nextPos = resolveMovement(p.x + nxDir * p.speed * dt, p.y + nyDir * p.speed * dt);
        p.x = nextPos.x;
        p.y = nextPos.y;
        sound.playStep();
      } else {
        p.moving = false;
      }

      // 走過發光智慧露珠自動拾獲積分與答題道具
      for (const drop of LOTUS_DROPS) {
        if (!this.state.collectedDrops.has(drop.id) && Math.hypot(p.x - drop.x, p.y - drop.y) < 38) {
          this.collectDrop(drop);
          break;
        }
      }

      // 碰到遊戲中的人物自動觸發對話與靜思語分享（離開人物範圍後才會再次觸發）
      const nowMs = performance.now();
      for (const npc of NPCS) {
        const d = Math.hypot(p.x - npc.x, p.y - npc.y);
        if (d < 46) {
          if (!this.npcTouchingSet.has(npc.id)) {
            this.npcTouchingSet.add(npc.id);
            const until = this.npcCooldowns.get(npc.id) || 0;
            if (nowMs >= until) {
              this.npcCooldowns.set(npc.id, nowMs + 4000);
              sound.playDiscover();
              this.renderer.triggerVillagerReaction(npc.id, "💬");
              this.startNpcDialogue(npc);
              break;
            }
          }
        } else if (d > 68) {
          this.npcTouchingSet.delete(npc.id);
        }
      }

      this.updateZoneBadge();
      this.checkProximity();
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.renderer.render(this.state, now / 1000);
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.jingSiGameInstance = new JingSiAdventureGame();
  });
})();
