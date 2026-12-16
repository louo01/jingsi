(() => {
  const {
    APHORISMS,
    CATEGORY_META,
    SEL_META,
    SCENARIO_STATIONS,
    NPCS,
    NPC_EMPATHY_MISSIONS,
    ZONE_META,
    sound,
    WORLD_WIDTH,
    WORLD_HEIGHT,
    SCHOOL_BOUNDS,
    PLAYGROUND_BOUNDS,
    HOME_BOUNDS,
    PARK_BOUNDS,
    SHOP_BOUNDS,
    RECYCLE_RESOURCE_META,
    COSMETIC_META,
    GARDEN_UPGRADE_META,
    ECO_TITLE_META,
    SORTING_CHALLENGE_ITEMS,
    EXCHANGE_RECIPES,
    RECYCLE_STATION,
    ROAD_SEGMENTS,
    getZoneAt,
    resolveMovement,
    findRandomWalkablePoint,
    getNpcQuizStats,
    World3DRenderer,
    SupabaseLeaderboard
  } = window.JingSiGame;

  const SOLVED_KEY = "jingsi_solved_v1";
  const SCORE_KEY = "jingsi_score_v1";
  const RESOURCES_KEY = "jingsi_resources_v1";
  const RECYCLED_TOTAL_KEY = "jingsi_recycled_total_v1";
  const ITEMS_KEY = "jingsi_items_v1";
  const STREAK_KEY = "jingsi_streak_v1";
  const PRACTICED_KEY = "jingsi_practiced_v1";
  const PRACTICED_REWARD_KEY = "jingsi_practiced_reward_v1";
  const GREETED_KEY = "jingsi_greeted_v1";
  const BREATH_COUNT_KEY = "jingsi_breath_count_v1";
  const PLAYER_NAME_KEY = "jingsi_player_name_v1";
  const SESSION_ID_KEY = "jingsi_session_id_v1";
  const UNLOCKED_COSMETICS_KEY = "jingsi_cosmetics_v1";
  const EQUIPPED_COSMETICS_KEY = "jingsi_equipped_cosmetics_v1";
  const GARDEN_UPGRADES_KEY = "jingsi_garden_v1";
  const BLANKETS_DONATED_KEY = "jingsi_blankets_v1";
  const UNLOCKED_TITLES_KEY = "jingsi_titles_v1";
  const EQUIPPED_TITLE_KEY = "jingsi_equipped_title_v1";
  const GOLD_TOKENS_KEY = "jingsi_gold_tokens_v1";
  const GOLD_APHORISMS_KEY = "jingsi_gold_aph_v1";
  const MINIGAME_TICKETS_KEY = "jingsi_mg_tickets_v1";
  const EMPATHY_SOLVED_KEY = "jingsi_empathy_solved_v1";

  const RESOURCE_TYPES = ["bottle", "paper", "can", "battery", "plastic"];
  const MAX_ACTIVE_RECYCLE_ITEMS = 8; // 較原本 12 個減少三分之一
  const SPAWN_DELAY_MIN_MS = 10000;
  const SPAWN_DELAY_MAX_MS = 32000;
  const RESOURCE_SPAWN_CHANCE = 2 / 3; // 出現機率減少三分之一（每次排程 2/3 機率出現）
  const RESOURCE_RELOCATE_MIN_MS = 75000;
  const RESOURCE_RELOCATE_MAX_MS = 135000;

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
        resources: this.loadResources(),
        activeResources: [],
        totalRecycled: this.loadNumber(RECYCLED_TOTAL_KEY),
        score: this.loadNumber(SCORE_KEY),
        playerName: this.loadPlayerName(),
        sessionId: this.loadOrCreateSessionId(),
        pendingAllClearLeaderboard: false,
        items: this.loadItems(),
        streak: this.loadNumber(STREAK_KEY),
        practicedAphorisms: this.loadSet(PRACTICED_KEY),
        practicedRewarded: this.loadSet(PRACTICED_REWARD_KEY),
        greetedNpcs: this.loadSet(GREETED_KEY),
        breathRewards: this.loadNumber(BREATH_COUNT_KEY),
        unlockedCosmetics: this.loadSet(UNLOCKED_COSMETICS_KEY),
        equippedCosmetics: this.loadEquippedCosmetics(),
        gardenUpgrades: this.loadSet(GARDEN_UPGRADES_KEY),
        blanketsDonated: this.loadNumber(BLANKETS_DONATED_KEY),
        unlockedTitles: this.loadSet(UNLOCKED_TITLES_KEY),
        equippedTitle: this.loadString(EQUIPPED_TITLE_KEY),
        goldTokens: this.loadNumber(GOLD_TOKENS_KEY),
        goldAphorisms: this.loadSet(GOLD_APHORISMS_KEY),
        minigameTickets: this.loadMinigameTickets(),
        empathySolved: this.loadSet(EMPATHY_SOLVED_KEY),
        activeStation: null,
        nearRecycleStation: false,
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
      this.recycleTab = "all";
      this.mgTimer = null;
      this.mgRunning = false;
      this.mgRemaining = 30;
      this.mgCombo = 0;
      this.mgScore = 0;
      this.mgSorted = 0;
      this.mgWrong = 0;
      this.mgCurrentItem = null;
      this.activeAphorismId = null;
      this.lastZone = null;
      this.nextResourceSpawnAt = 0;
      this.resourceSeq = 1;
      this.lastTime = performance.now();

      this.initDynamicResources();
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
      this.elHudPlayerName = document.getElementById("hud-player-name");
      this.elHudTitleBadge = document.getElementById("hud-title-badge");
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
      this.elBtnNpcEmpathy = document.getElementById("btn-npc-empathy");
      this.elBtnNpcChallenge = document.getElementById("btn-npc-challenge");
      this.elBtnNpcNext = document.getElementById("btn-npc-next");

      this.elEmpathyModal = document.getElementById("empathy-modal");
      this.elEmpathyHeroIcon = document.getElementById("empathy-hero-icon");
      this.elEmpathyTitle = document.getElementById("empathy-title");
      this.elEmpathySubtitle = document.getElementById("empathy-subtitle");
      this.elEmpathyMoodPill = document.getElementById("empathy-mood-pill");
      this.elEmpathyClueText = document.getElementById("empathy-clue-text");
      this.elEmpathyStep1 = document.getElementById("empathy-step1");
      this.elEmpathyMoodQ = document.getElementById("empathy-mood-q");
      this.elEmpathyMoodOptions = document.getElementById("empathy-mood-options");
      this.elEmpathyStep2 = document.getElementById("empathy-step2");
      this.elEmpathyReplyQ = document.getElementById("empathy-reply-q");
      this.elEmpathyReplyOptions = document.getElementById("empathy-reply-options");
      this.elEmpathyFeedback = document.getElementById("empathy-feedback");
      this.elEmpathyCompleteBox = document.getElementById("empathy-complete-box");
      this.elEmpathyCompleteTitle = document.getElementById("empathy-complete-title");
      this.elEmpathySelTip = document.getElementById("empathy-sel-tip");
      this.elEmpathyProgressBadge = document.getElementById("empathy-progress-badge");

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
      this.elBtnQuizDone = document.getElementById("btn-quiz-done");

      this.elRecycleModal = document.getElementById("recycle-modal");
      this.elRecycleRibbon = document.getElementById("recycle-ribbon");
      this.elRecycleTitle = document.getElementById("recycle-modal-title");
      this.elRecycleSubtitle = document.getElementById("recycle-modal-subtitle");
      this.elRecycleBanner = document.getElementById("recycle-location-banner");
      this.elRecycleLocationText = document.getElementById("recycle-location-text");
      this.elBtnGotoRecycle = document.getElementById("btn-goto-recycle-station");
      this.elRecycleTotalBadge = document.getElementById("recycle-total-badge");
      this.elRecycleExtraBadge = document.getElementById("recycle-extra-badge");
      this.elBtnOpenMinigame = document.getElementById("btn-open-minigame");
      this.elRecycleTabs = document.getElementById("recycle-tabs");
      this.elRecycleInventoryGrid = document.getElementById("recycle-inventory-grid");
      this.elRecycleItemsSummary = document.getElementById("recycle-items-summary");
      this.elRecycleItemsGrid = document.getElementById("recycle-items-grid");
      this.elRecycleItemsSection = document.getElementById("recycle-items-section");
      this.elRecycleExchangeGrid = document.getElementById("recycle-exchange-grid");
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
      this.elBtnDetailGold = document.getElementById("btn-detail-gold");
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
      this.elPrevSessionBanner = document.getElementById("prev-session-banner");
      this.elPrevSessionDetail = document.getElementById("prev-session-detail");
      this.elLoginConflictBox = document.getElementById("login-conflict-box");
      this.elLoginConflictText = document.getElementById("login-conflict-text");
      this.elPlayerNameInput = document.getElementById("player-name-input");
      if (this.elPlayerNameInput && this.state.playerName) {
        this.elPlayerNameInput.value = this.state.playerName;
      }
      this.updatePrevSessionBanner();

      this.elLeaderboardModal = document.getElementById("leaderboard-modal");
      this.elLbModalTitle = document.getElementById("lb-modal-title");
      this.elLbModalSubtitle = document.getElementById("lb-modal-subtitle");
      this.elLbMyName = document.getElementById("lb-my-name");
      this.elLbMyRank = document.getElementById("lb-my-rank");
      this.elLbMyScore = document.getElementById("lb-my-score");
      this.elLbMySolved = document.getElementById("lb-my-solved");
      this.elLbMyRecycled = document.getElementById("lb-my-recycled");
      this.elLbMyBlankets = document.getElementById("lb-my-blankets");
      this.elLbDbStatus = document.getElementById("lb-db-status");

      this.elMinigameModal = document.getElementById("minigame-modal");
      this.elMgTime = document.getElementById("mg-time");
      this.elMgCombo = document.getElementById("mg-combo");
      this.elMgScore = document.getElementById("mg-score");
      this.elMgProgressFill = document.getElementById("mg-progress-fill");
      this.elMgItemEmoji = document.getElementById("mg-item-emoji");
      this.elMgItemName = document.getElementById("mg-item-name");
      this.elMgItemHint = document.getElementById("mg-item-hint");
      this.elMgFeedback = document.getElementById("mg-feedback");
      this.elMgBinsGrid = document.getElementById("mg-bins-grid");
      this.elMgResult = document.getElementById("mg-result");
      this.elMgResultTitle = document.getElementById("mg-result-title");
      this.elMgResultDesc = document.getElementById("mg-result-desc");
      this.elBtnMgReplay = document.getElementById("btn-mg-replay");
      this.elLbList = document.getElementById("lb-list");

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

        if (this.elMinigameModal && !this.elMinigameModal.classList.contains("hidden")) {
          const binMap = { "1": "bottle", "2": "paper", "3": "can", "4": "battery", "5": "plastic" };
          if (binMap[e.key]) {
            e.preventDefault();
            this.handleMinigameSort(binMap[e.key]);
            return;
          }
        }

        if (e.key === " " || e.key === "Enter" || e.key.toLowerCase() === "e") {
          this.handleActionPress();
        } else if (!this.elWelcomeModal.classList.contains("hidden") && !this.state.playerName) {
          if (["tab", "b", "m", "escape"].includes(e.key.toLowerCase())) {
            e.preventDefault();
            this.elPlayerNameInput?.focus();
            this.showToast("✏️ 請先輸入你的姓名或暱稱並點擊登入，才能開始遊戲喔！");
          }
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
        this.handleLoginStart();
      });

      document.getElementById("btn-clear-prev-player")?.addEventListener("click", () => {
        sound.playClick();
        const prevName = this.state.playerName;
        const typedNow = this.elPlayerNameInput ? this.elPlayerNameInput.value.trim() : "";
        const preserveTypedName = typedNow && typedNow !== prevName ? typedNow : "";
        this.clearLocalPlayerData();
        if (this.elPlayerNameInput) {
          this.elPlayerNameInput.value = preserveTypedName;
          this.elPlayerNameInput.focus();
        }
        this.showToast("🧹 已清除上一位玩家的積分與進度！請輸入你的姓名開始全新冒險！");
      });

      document.getElementById("btn-conflict-fresh")?.addEventListener("click", () => {
        sound.playClick();
        const desiredName = this.elPlayerNameInput ? this.elPlayerNameInput.value.trim().slice(0, 20) : "";
        this.clearLocalPlayerData();
        if (this.elPlayerNameInput) this.elPlayerNameInput.value = desiredName;
        this.completeLogin(desiredName);
      });

      document.getElementById("btn-conflict-keep")?.addEventListener("click", () => {
        sound.playClick();
        const desiredName = this.elPlayerNameInput ? this.elPlayerNameInput.value.trim().slice(0, 20) : "";
        this.elLoginConflictBox?.classList.add("hidden");
        this.completeLogin(desiredName);
      });

      this.elPlayerNameInput?.addEventListener("input", () => {
        this.elPlayerNameInput.classList.remove("input-error");
        this.elLoginConflictBox?.classList.add("hidden");
      });

      this.elPlayerNameInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.handleLoginStart();
        }
      });

      document.getElementById("btn-score-pill")?.addEventListener("click", () => {
        sound.playClick();
        this.openLeaderboardModal(false);
      });

      document.getElementById("btn-finish-game")?.addEventListener("click", () => {
        sound.playClick();
        this.openLeaderboardModal(true);
      });

      document.getElementById("btn-close-leaderboard")?.addEventListener("click", () => {
        sound.playClick();
        this.closeLeaderboardModal();
      });

      document.getElementById("btn-lb-continue")?.addEventListener("click", () => {
        sound.playClick();
        this.closeLeaderboardModal();
      });

      document.getElementById("btn-lb-refresh")?.addEventListener("click", () => {
        sound.playClick();
        this.refreshLeaderboard(true);
      });

      document.getElementById("btn-lb-switch-player")?.addEventListener("click", () => {
        sound.playClick();
        this.resetForNewPlayer();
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
          boy: "👦 活力小男生",
          girl: "👧 氣質小女生"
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
        this.updatePrevSessionBanner();
        this.elLoginConflictBox?.classList.add("hidden");
        this.elWelcomeModal.classList.remove("hidden");
      });

      document.getElementById("btn-sound").addEventListener("click", () => {
        const on = sound.toggle();
        document.getElementById("sound-icon").textContent = on ? "🔊" : "🔇";
        this.updateMusicLabel();
      });

      document.getElementById("btn-recycle-bag")?.addEventListener("click", () => {
        sound.playClick();
        this.openRecycleModal("resources");
      });

      document.getElementById("btn-items-info")?.addEventListener("click", () => {
        sound.playClick();
        this.openRecycleModal("items");
      });

      document.getElementById("btn-close-recycle")?.addEventListener("click", () => {
        sound.playClick();
        this.closeRecycleModal();
      });

      document.getElementById("btn-recycle-done")?.addEventListener("click", () => {
        sound.playClick();
        this.closeRecycleModal();
      });

      this.elBtnGotoRecycle?.addEventListener("click", () => {
        if (!RECYCLE_STATION) return;
        sound.playClick();
        this.closeRecycleModal();
        this.teleportTo(RECYCLE_STATION.x, RECYCLE_STATION.y - 62);
        this.showToast("♻️ 已傳送至「環保資源回收兌換站」，把蒐集到的回收資源拿來兌換道具吧！");
      });

      this.elRecycleTabs?.addEventListener("click", (e) => {
        const btn = e.target.closest(".recycle-tab-btn");
        if (!btn) return;
        sound.playClick();
        this.recycleTab = btn.dataset.rtab || "all";
        this.elRecycleTabs.querySelectorAll(".recycle-tab-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        this.renderRecycleModal();
      });

      this.elBtnOpenMinigame?.addEventListener("click", () => {
        sound.playClick();
        this.openMinigameModal();
      });

      document.getElementById("btn-close-minigame")?.addEventListener("click", () => {
        sound.playClick();
        this.closeMinigameModal();
      });

      document.getElementById("btn-mg-done")?.addEventListener("click", () => {
        sound.playClick();
        this.closeMinigameModal();
      });

      this.elBtnMgReplay?.addEventListener("click", () => {
        sound.playClick();
        this.startMinigameRound();
      });

      this.elMgBinsGrid?.addEventListener("click", (e) => {
        const btn = e.target.closest(".mg-bin-btn");
        if (!btn) return;
        this.handleMinigameSort(btn.dataset.bin);
      });

      this.elBtnDetailGold?.addEventListener("click", () => {
        if (!this.activeAphorismId) return;
        this.upgradeAphorismToGold(this.activeAphorismId);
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
        } else if (this.state.nearRecycleStation) {
          this.openRecycleModal();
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

      this.elBtnNpcEmpathy?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this.npcSession) return;
        const npc = this.npcSession.npc;
        sound.playClick();
        this.closeNpcDialogue();
        this.openEmpathyMission(npc);
      });

      document.getElementById("btn-close-empathy")?.addEventListener("click", () => {
        sound.playClick();
        this.closeEmpathyModal();
      });

      document.getElementById("btn-empathy-done")?.addEventListener("click", () => {
        sound.playClick();
        this.closeEmpathyModal();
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
        if (RECYCLE_STATION && Math.hypot(wx - RECYCLE_STATION.x, wy - RECYCLE_STATION.y) < 105) {
          return { type: "recycle", item: RECYCLE_STATION };
        }
        if (GARDEN_UPGRADE_META && this.state.gardenUpgrades) {
          for (const gId of this.state.gardenUpgrades) {
            const gm = GARDEN_UPGRADE_META[gId];
            if (gm && Math.hypot(wx - gm.x, wy - gm.y) < 85) {
              return { type: "garden", item: gm };
            }
          }
        }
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
        if (hit && hit.type === "recycle") {
          this.elWorldMapHover.textContent = "♻️ 環保資源回收兌換站（指定兌換地點）— 點擊立刻傳送去兌換答題道具！";
        } else if (hit && hit.type === "garden") {
          this.elWorldMapHover.textContent = `${hit.item.name}（${hit.item.locationHint}）— 點擊立刻傳送過去欣賞！`;
        } else if (hit && hit.type === "station") {
          const st = hit.item;
          const solved = st.questions.filter((q) => this.state.solvedQuestions.has(q.id)).length;
          this.elWorldMapHover.textContent = `📍 ${st.icon} ${st.name}（已完成 ${solved}/${st.questions.length} 題）— 點擊立刻傳送！`;
        } else if (hit && hit.type === "npc") {
          const npc = hit.item;
          const aph = APHORISM_MAP.get(npc.aphorismId);
          const stats = getNpcQuizStats(npc, this.state.solvedQuestions);
          const empMission = NPC_EMPATHY_MISSIONS?.[npc.id];
          const empHint = empMission && !this.state.empathySolved.has(npc.id)
            ? `｜${empMission.moodEmoji} ${empMission.moodLabel}（需同理關懷）`
            : "";
          if (stats.hasQuiz) {
            const statusText = stats.allDone ? "✅ 已完成" : `已完成 ${stats.solved}/${stats.total} 題`;
            this.elWorldMapHover.textContent = `${npc.emoji} ${npc.name}（${statusText}${empHint}）— 點擊找他互動！`;
          } else {
            this.elWorldMapHover.textContent = `${npc.emoji} ${npc.name}：『${aph ? aph.quote : ""}』${empHint}— 點擊過去找他聊聊！`;
          }
        } else {
          this.elWorldMapHover.textContent = "點擊地圖上的任何情境站（圓點）、回收兌換站、人物或空白處，就能立刻傳送過去探索！";
        }
      });

      this.worldMapCanvas.addEventListener("click", (e) => {
        const { wx, wy } = getWorldCoordsFromEvent(e);
        const hit = findHitTarget(wx, wy);
        sound.playClick();
        if (hit && hit.type === "recycle") {
          this.teleportTo(hit.item.x, hit.item.y - 62);
          this.elTeleportModal.classList.add("hidden");
          this.showToast("♻️ 已傳送至「環保資源回收兌換站」！快把回收資源拿來換道具吧！");
        } else if (hit && hit.type === "garden") {
          this.elTeleportModal.classList.add("hidden");
          this.visitGardenUpgrade(hit.item.id);
        } else if (hit && hit.type === "station") {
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

      drawZoneRect(SCHOOL_BOUNDS, "#fce8cc", "#d97706", "🏫 幸福小學（教室/午餐/打掃/走廊/保健室）");
      drawZoneRect(PLAYGROUND_BOUNDS, "#f8d4c4", "#e76f51", "🏃 學校操場");
      drawZoneRect(HOME_BOUNDS, "#fdf0d5", "#e07a5f", "🏡 溫暖的家（客廳/書房/餐桌）");
      drawZoneRect(SHOP_BOUNDS, "#d9effc", "#2a9d8f", "🛍️ 微笑環保商店市集");
      drawZoneRect(PARK_BOUNDS, "#ccefd5", "#2d9354", "🌳 校外自然公園");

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

      // 繪製指定兌換地點：♻️ 環保資源回收兌換站
      if (RECYCLE_STATION) {
        const rx = RECYCLE_STATION.x * sx;
        const ry = RECYCLE_STATION.y * sy;
        ctx.fillStyle = "#10b981";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(rx, ry, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("♻️", rx, ry + 1);

        ctx.font = "900 10px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
        const rLabel = "回收兌換站";
        const rTw = ctx.measureText(rLabel).width + 10;
        ctx.fillStyle = "rgba(236, 253, 245, 0.96)";
        ctx.beginPath();
        ctx.roundRect(rx - rTw * 0.5, ry + 14, rTw, 15, 6);
        ctx.fill();
        ctx.fillStyle = "#065f46";
        ctx.fillText(rLabel, rx, ry + 22);
      }

      // 繪製已解鎖的心靈花園 3D 綠化設施
      if (GARDEN_UPGRADE_META && this.state.gardenUpgrades) {
        for (const gId of this.state.gardenUpgrades) {
          const gm = GARDEN_UPGRADE_META[gId];
          if (!gm) continue;
          const gx = gm.x * sx;
          const gy = gm.y * sy;
          ctx.fillStyle = "#fce7f3";
          ctx.strokeStyle = "#ec4899";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(gx, gy, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "12px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(gm.emoji || "🌺", gx, gy + 0.5);

          ctx.font = "900 9.5px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
          const gLbl = gm.shortName || gm.name;
          const gTw = ctx.measureText(gLbl).width + 8;
          ctx.fillStyle = "rgba(253, 242, 248, 0.95)";
          ctx.beginPath();
          ctx.roundRect(gx - gTw * 0.5, gy + 12, gTw, 14, 5);
          ctx.fill();
          ctx.fillStyle = "#9d174d";
          ctx.fillText(gLbl, gx, gy + 19);
        }
      }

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
          "morning-circle": "晨光時間",
          "classroom-learning": "課堂學習",
          "exam-contest": "作業競賽",
          "school-lunch": "營養午餐",
          "cleaning-duty": "整潔服務",
          "home-living": "客廳親子",
          "home-study": "書房臥室",
          "home-dining": "餐桌廚房",
          "nature-park": "自然公園",
          "community-shop": "環保商店",
          "mind-anger": "心靈蓮花亭",
          "mind-doubt": "心靈成長樹"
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

        const empMission = NPC_EMPATHY_MISSIONS?.[npc.id];
        if (empMission && !this.state.empathySolved.has(npc.id)) {
          ctx.fillStyle = "#fdf2f8";
          ctx.strokeStyle = "#ec4899";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(nx + 9, ny - 9, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = "9px sans-serif";
          ctx.fillText(empMission.moodEmoji, nx + 9, ny - 8.5);
        }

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

    loadString(key) {
      try {
        return String(localStorage.getItem(key) || "");
      } catch {
        return "";
      }
    }

    loadEquippedCosmetics() {
      const defaults = { hat: null, cape: null, pet: null };
      try {
        const raw = localStorage.getItem(EQUIPPED_COSMETICS_KEY);
        if (!raw) return { ...defaults };
        const parsed = JSON.parse(raw);
        return {
          hat: parsed.hat || null,
          cape: parsed.cape || null,
          pet: parsed.pet || null
        };
      } catch {
        return { ...defaults };
      }
    }

    saveEquippedCosmetics() {
      try {
        localStorage.setItem(EQUIPPED_COSMETICS_KEY, JSON.stringify(this.state.equippedCosmetics));
      } catch {
        // ignore
      }
    }

    loadMinigameTickets() {
      try {
        const raw = localStorage.getItem(MINIGAME_TICKETS_KEY);
        if (raw === null) return 1; // 贈送 1 張新手體驗券
        return Math.max(0, Number(raw || 0));
      } catch {
        return 1;
      }
    }

    saveNumberKey(key, val) {
      try {
        localStorage.setItem(key, String(val));
      } catch {
        // ignore
      }
    }

    saveScore() {
      try {
        localStorage.setItem(SCORE_KEY, String(this.state.score));
      } catch {
        // ignore
      }
    }

    loadResources() {
      const defaults = { bottle: 0, paper: 0, can: 0, battery: 0, plastic: 0 };
      try {
        const raw = localStorage.getItem(RESOURCES_KEY);
        if (!raw) return { ...defaults };
        const parsed = JSON.parse(raw);
        return {
          bottle: Math.max(0, Number(parsed.bottle ?? 0)),
          paper: Math.max(0, Number(parsed.paper ?? 0)),
          can: Math.max(0, Number(parsed.can ?? 0)),
          battery: Math.max(0, Number(parsed.battery ?? 0)),
          plastic: Math.max(0, Number(parsed.plastic ?? 0))
        };
      } catch {
        return { ...defaults };
      }
    }

    saveResources() {
      try {
        localStorage.setItem(RESOURCES_KEY, JSON.stringify(this.state.resources));
      } catch {
        // ignore
      }
    }

    saveRecycledTotal() {
      try {
        localStorage.setItem(RECYCLED_TOTAL_KEY, String(this.state.totalRecycled));
      } catch {
        // ignore
      }
    }

    loadItems() {
      const defaults = { eliminate: 1, hint: 1, double: 0 };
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

    grantResource(resType, amount = 1) {
      if (!RECYCLE_RESOURCE_META?.[resType]) return;
      this.state.resources[resType] = (this.state.resources[resType] || 0) + amount;
      this.saveResources();
      this.updateProgressUI();
    }

    grantItem(itemKey, amount = 1) {
      if (!ITEM_META[itemKey]) return;
      this.state.items[itemKey] = (this.state.items[itemKey] || 0) + amount;
      this.saveItems();
      this.updateProgressUI();
    }

    isAtRecycleStation() {
      if (!RECYCLE_STATION) return false;
      const { x, y } = this.state.player;
      return Math.hypot(x - RECYCLE_STATION.x, y - RECYCLE_STATION.y) <= RECYCLE_STATION.radius;
    }

    openRecycleModal(focusMode = "resources") {
      if (!this.elRecycleModal) return;
      this.elToast.classList.add("hidden");
      this.closeAllModals();
      this.renderRecycleModal(focusMode);
      this.elRecycleModal.classList.remove("hidden");
      if (focusMode === "items" && this.elRecycleItemsSection?.scrollIntoView) {
        setTimeout(() => {
          this.elRecycleItemsSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      }
    }

    closeRecycleModal() {
      this.elRecycleModal?.classList.add("hidden");
      this.updateLiveCard(this.state.activeStation || (this.state.nearRecycleStation ? RECYCLE_STATION : null));
    }

    renderRecycleModal(focusMode = "resources") {
      if (!this.elRecycleModal) return;
      const atStation = this.isAtRecycleStation();
      const { eliminate, hint, double } = this.state.items;

      if (this.elRecycleTitle) {
        if (atStation) {
          this.elRecycleTitle.textContent = "♻️ 環保資源回收兌換站";
        } else if (focusMode === "items") {
          this.elRecycleTitle.textContent = "🎒 答題道具背包";
        } else {
          this.elRecycleTitle.textContent = "🧺 回收資源與兌換站";
        }
      }
      if (this.elRecycleSubtitle) {
        this.elRecycleSubtitle.textContent = atStation
          ? "把蒐集到的回收資源分類投入回收桶，立即兌換答題道具！"
          : "沿途蒐集各類回收資源後，前往指定地點「♻️ 環保資源回收兌換站」兌換道具！";
      }
      if (this.elRecycleBanner) {
        this.elRecycleBanner.classList.toggle("at-station", atStation);
      }
      if (this.elRecycleLocationText) {
        this.elRecycleLocationText.textContent = atStation
          ? "✅ 你已抵達指定兌換地點！「♻️ 環保資源回收兌換站」為你開放兌換服務！"
          : "📍 目前不在指定兌換地點，僅可查看背包。請至左下角「♻️ 環保資源回收兌換站」兌換！";
      }
      if (this.elBtnGotoRecycle) {
        this.elBtnGotoRecycle.classList.toggle("hidden", atStation);
      }
      if (this.elRecycleTotalBadge) {
        this.elRecycleTotalBadge.textContent = `累積回收：${this.state.totalRecycled} 件`;
      }
      if (this.elRecycleExtraBadge) {
        this.elRecycleExtraBadge.textContent = `🧶 毛毯 ${this.state.blanketsDonated} ｜ ✨ 金卡券 ${this.state.goldTokens} ｜ 🎮 挑戰券 ${this.state.minigameTickets}`;
      }
      if (this.elBtnOpenMinigame) {
        this.elBtnOpenMinigame.textContent = `🎮 玩分類快手 (${this.state.minigameTickets}張)`;
      }
      if (this.elRecycleItemsSummary) {
        this.elRecycleItemsSummary.textContent = `✂️ 刪除法 ${eliminate} ｜ 💡 提示燈 ${hint} ｜ 🌟 雙倍卡 ${double}`;
      }

      if (this.elRecycleInventoryGrid) {
        this.elRecycleInventoryGrid.innerHTML = "";
        for (const rType of RESOURCE_TYPES) {
          const meta = RECYCLE_RESOURCE_META[rType];
          const qty = this.state.resources[rType] || 0;
          const card = document.createElement("div");
          card.className = "recycle-res-card";
          card.innerHTML = `
            <span class="recycle-res-icon">${meta.icon}</span>
            <span class="recycle-res-name">${meta.name}</span>
            <span class="recycle-res-qty">× ${qty}</span>
            <span class="recycle-res-tip">${meta.tip}</span>
          `;
          this.elRecycleInventoryGrid.appendChild(card);
        }
      }

      if (this.elRecycleItemsGrid) {
        const itemSpecs = [
          { key: "eliminate", icon: "✂️", title: "刪除法錦囊", desc: ITEM_META.eliminate.desc },
          { key: "hint", icon: "💡", title: "智慧提示燈", desc: ITEM_META.hint.desc },
          { key: "double", icon: "🌟", title: "雙倍積分卡", desc: ITEM_META.double.desc }
        ];
        this.elRecycleItemsGrid.innerHTML = "";
        for (const spec of itemSpecs) {
          const qty = this.state.items[spec.key] || 0;
          const card = document.createElement("div");
          card.className = "recycle-item-card";
          card.innerHTML = `
            <span class="recycle-res-icon">${spec.icon}</span>
            <span class="recycle-res-name">${spec.title}</span>
            <span class="recycle-item-qty">× ${qty}</span>
            <span class="recycle-res-tip">${spec.desc}</span>
          `;
          this.elRecycleItemsGrid.appendChild(card);
        }
      }

      if (this.elRecycleExchangeGrid && EXCHANGE_RECIPES) {
        this.elRecycleExchangeGrid.innerHTML = "";
        const filteredRecipes = EXCHANGE_RECIPES.filter(
          (r) => this.recycleTab === "all" || r.tab === this.recycleTab
        );
        for (const recipe of filteredRecipes) {
          const canAfford = Object.entries(recipe.cost).every(
            ([rType, need]) => (this.state.resources[rType] || 0) >= need
          );
          const costChips = Object.entries(recipe.cost)
            .map(([rType, need]) => {
              const meta = RECYCLE_RESOURCE_META[rType];
              const have = this.state.resources[rType] || 0;
              const ok = have >= need;
              return `<span class="cost-chip ${ok ? "enough" : "short"}">${meta.icon} ${meta.name} ${have}/${need}</span>`;
            })
            .join("");

          let isOwned = false;
          let isEquipped = false;
          let btnText = !atStation ? "需至兌換站" : canAfford ? "立即兌換" : "資源不足";
          let btnDisabled = !atStation || !canAfford;

          if (recipe.kind === "cosmetic" && this.state.unlockedCosmetics.has(recipe.cosmeticId)) {
            isOwned = true;
            const cMeta = COSMETIC_META?.[recipe.cosmeticId];
            isEquipped = Boolean(cMeta && this.state.equippedCosmetics[cMeta.slot] === recipe.cosmeticId);
            btnText = isEquipped ? "✨ 穿戴中（卸下）" : "👕 換上造型";
            btnDisabled = false;
          } else if (recipe.kind === "garden" && this.state.gardenUpgrades.has(recipe.gardenId)) {
            isOwned = true;
            btnText = "🗺️ 前往欣賞";
            btnDisabled = false;
          } else if (recipe.kind === "title" && this.state.unlockedTitles.has(recipe.titleId)) {
            isOwned = true;
            isEquipped = this.state.equippedTitle === recipe.titleId;
            btnText = isEquipped ? "🏅 佩戴中（卸下）" : "🏅 佩戴稱號";
            btnDisabled = false;
          }

          const gMeta = recipe.kind === "garden" ? GARDEN_UPGRADE_META?.[recipe.gardenId] : null;
          const locHintHtml = gMeta
            ? `<div class="exchange-loc-hint">📍 地點：${gMeta.locationHint}</div>`
            : "";

          const card = document.createElement("div");
          card.className = `exchange-card${isEquipped ? " equipped" : isOwned ? " owned" : atStation && canAfford ? " ready" : ""}`;
          card.innerHTML = `
            <div>
              <div class="exchange-card-title">${recipe.title}</div>
              <div class="exchange-card-desc">${recipe.desc}</div>
              ${locHintHtml}
            </div>
            <div class="exchange-costs">${isOwned ? `<span class="cost-chip enough">${recipe.kind === "garden" ? "🌳 已永久建成" : "✅ 已解鎖擁有"}</span>` : costChips}</div>
            <div class="exchange-card-foot">
              <span class="exchange-bonus">${isOwned ? (recipe.kind === "garden" ? "📍 可點擊立即傳送查看" : "🔓 可隨時切換") : `♻️ 環保積分 +${recipe.ecoPoints} 分`}</span>
              <button class="ac-btn ${isEquipped || (isOwned && recipe.kind === "garden") ? "accent" : "primary"} exchange-btn" type="button" ${btnDisabled ? "disabled" : ""}>
                ${btnText}
              </button>
            </div>
          `;
          const btn = card.querySelector(".exchange-btn");
          btn?.addEventListener("click", () => {
            if (isOwned && recipe.kind === "cosmetic") {
              this.toggleEquipCosmetic(recipe.cosmeticId);
            } else if (isOwned && recipe.kind === "garden") {
              this.visitGardenUpgrade(recipe.gardenId);
            } else if (isOwned && recipe.kind === "title") {
              this.toggleEquipTitle(recipe.titleId);
            } else {
              this.redeemRecipe(recipe.id);
            }
          });
          this.elRecycleExchangeGrid.appendChild(card);
        }
      }
    }

    visitGardenUpgrade(gardenId) {
      const gMeta = GARDEN_UPGRADE_META?.[gardenId];
      if (!gMeta) return;
      sound.playClick();
      this.closeRecycleModal();
      const target = gMeta.viewPos || { x: gMeta.x + 50, y: gMeta.y + 50 };
      this.teleportTo(target.x, target.y);
      this.showToast(`🌺 已傳送至「${gMeta.name}」（${gMeta.locationHint}）！`);
    }

    toggleEquipCosmetic(cosmeticId) {
      const cMeta = COSMETIC_META?.[cosmeticId];
      if (!cMeta || !this.state.unlockedCosmetics.has(cosmeticId)) return;
      sound.playClick();
      if (this.state.equippedCosmetics[cMeta.slot] === cosmeticId) {
        this.state.equippedCosmetics[cMeta.slot] = null;
        this.showToast(`👕 已卸下「${cMeta.name}」`);
      } else {
        this.state.equippedCosmetics[cMeta.slot] = cosmeticId;
        this.showToast(`✨ 已穿戴「${cMeta.name}」！快看看 3D 主角的新造型吧！`);
      }
      this.saveEquippedCosmetics();
      this.renderRecycleModal();
    }

    toggleEquipTitle(titleId) {
      const tMeta = ECO_TITLE_META?.[titleId];
      if (!tMeta || !this.state.unlockedTitles.has(titleId)) return;
      sound.playClick();
      if (this.state.equippedTitle === titleId) {
        this.state.equippedTitle = "";
        this.showToast(`🏅 已卸下稱號「${tMeta.badge}」`);
      } else {
        this.state.equippedTitle = titleId;
        this.showToast(`🏅 已佩戴稱號「${tMeta.badge}」！`);
      }
      this.saveNumberKey(EQUIPPED_TITLE_KEY, this.state.equippedTitle);
      this.updateProgressUI();
      this.renderRecycleModal();
    }

    redeemRecipe(recipeId) {
      if (!this.isAtRecycleStation()) {
        this.showToast("📍 請先前往地圖左下角的「♻️ 環保資源回收兌換站」才能兌換喔！");
        return;
      }
      const recipe = (EXCHANGE_RECIPES || []).find((r) => r.id === recipeId);
      if (!recipe) return;

      if (recipe.kind === "cosmetic" && this.state.unlockedCosmetics.has(recipe.cosmeticId)) {
        this.toggleEquipCosmetic(recipe.cosmeticId);
        return;
      }
      if (recipe.kind === "garden" && this.state.gardenUpgrades.has(recipe.gardenId)) {
        this.showToast("🌳 這項小鎮綠化建設已經完成囉！");
        return;
      }
      if (recipe.kind === "title" && this.state.unlockedTitles.has(recipe.titleId)) {
        this.toggleEquipTitle(recipe.titleId);
        return;
      }

      const canAfford = Object.entries(recipe.cost).every(
        ([rType, need]) => (this.state.resources[rType] || 0) >= need
      );
      if (!canAfford) {
        sound.playWrong();
        this.showToast("🧺 回收資源還不夠喔，再去小鎮各處多蒐集一些吧！");
        return;
      }

      let spentCount = 0;
      for (const [rType, need] of Object.entries(recipe.cost)) {
        this.state.resources[rType] = Math.max(0, (this.state.resources[rType] || 0) - need);
        spentCount += need;
      }
      this.saveResources();

      this.state.totalRecycled += spentCount;
      this.saveRecycledTotal();

      let extraMsg = "";
      if (recipe.kind === "cosmetic") {
        this.state.unlockedCosmetics.add(recipe.cosmeticId);
        this.saveSet(UNLOCKED_COSMETICS_KEY, this.state.unlockedCosmetics);
        const cMeta = COSMETIC_META?.[recipe.cosmeticId];
        if (cMeta) {
          this.state.equippedCosmetics[cMeta.slot] = recipe.cosmeticId;
          this.saveEquippedCosmetics();
        }
        extraMsg = "已自動穿戴新 3D 造型！";
      } else if (recipe.kind === "garden") {
        this.state.gardenUpgrades.add(recipe.gardenId);
        this.saveSet(GARDEN_UPGRADES_KEY, this.state.gardenUpgrades);
        const gMeta = GARDEN_UPGRADE_META?.[recipe.gardenId];
        extraMsg = gMeta
          ? `已於「${gMeta.locationHint}」建成，點擊卡片「🗺️ 前往欣賞」即可傳送過去！`
          : "心靈花園已長出全新 3D 景觀，歡迎去散步欣賞！";
      } else if (recipe.kind === "blanket") {
        this.state.blanketsDonated += 1;
        this.saveNumberKey(BLANKETS_DONATED_KEY, this.state.blanketsDonated);
        extraMsg = `感謝你的愛心，已累計捐出 ${this.state.blanketsDonated} 條環保毛毯！`;
      } else if (recipe.kind === "title") {
        this.state.unlockedTitles.add(recipe.titleId);
        this.saveSet(UNLOCKED_TITLES_KEY, this.state.unlockedTitles);
        this.state.equippedTitle = recipe.titleId;
        this.saveNumberKey(EQUIPPED_TITLE_KEY, this.state.equippedTitle);
        extraMsg = "已自動佩戴新榮譽稱號！";
      } else if (recipe.kind === "gold") {
        const addGold = recipe.grant?.goldToken || 5;
        this.state.goldTokens += addGold;
        this.saveNumberKey(GOLD_TOKENS_KEY, this.state.goldTokens);
        extraMsg = `可在《靜思語寶典》升級 ${addGold} 張金卡！`;
      } else if (recipe.kind === "ticket") {
        const addTk = recipe.grant?.minigameTicket || 1;
        this.state.minigameTickets += addTk;
        this.saveNumberKey(MINIGAME_TICKETS_KEY, this.state.minigameTickets);
        extraMsg = "點擊上方「🎮 玩分類快手」即可開始 30 秒挑戰！";
      } else if (recipe.grant) {
        for (const [itemKey, qty] of Object.entries(recipe.grant)) {
          if (ITEM_META[itemKey]) {
            this.state.items[itemKey] = (this.state.items[itemKey] || 0) + qty;
          }
        }
        this.saveItems();
      }

      this.state.score += recipe.ecoPoints || 0;
      this.saveScore();
      this.updateProgressUI();
      this.renderRecycleModal();
      this.updateLiveCard(this.state.activeStation || (this.state.nearRecycleStation ? RECYCLE_STATION : null));
      sound.playItemGet();
      this.showToast(`♻️ 兌換成功！已回收 ${spentCount} 件資源，獲得「${recipe.title}」＋${recipe.ecoPoints} 分！${extraMsg}`);
    }

    openMinigameModal() {
      if (!this.elMinigameModal) return;
      if (this.state.minigameTickets <= 0) {
        sound.playWrong();
        this.showToast("🎫 挑戰券用完囉！請用「廢紙 ×1 ＋ 寶特瓶 ×1」在回收站兌換挑戰券！");
        return;
      }
      this.closeAllModals();
      this.elMinigameModal.classList.remove("hidden");
      this.startMinigameRound();
    }

    closeMinigameModal() {
      clearInterval(this.mgTimer);
      this.mgTimer = null;
      this.mgRunning = false;
      this.elMinigameModal?.classList.add("hidden");
    }

    startMinigameRound() {
      if (this.state.minigameTickets <= 0) {
        this.showToast("🎫 挑戰券不足，請先到回收兌換站兌換！");
        return;
      }
      this.state.minigameTickets -= 1;
      this.saveNumberKey(MINIGAME_TICKETS_KEY, this.state.minigameTickets);

      clearInterval(this.mgTimer);
      this.mgRunning = true;
      this.mgRemaining = 30;
      this.mgCombo = 0;
      this.mgScore = 0;
      this.mgSorted = 0;
      this.mgWrong = 0;

      this.elMgResult?.classList.add("hidden");
      this.elMgBinsGrid?.classList.remove("hidden");
      this.elMgFeedback?.classList.add("hidden");
      this.nextMinigameItem();
      this.updateMinigameHud();

      this.mgTimer = setInterval(() => {
        this.mgRemaining -= 1;
        this.updateMinigameHud();
        if (this.mgRemaining <= 0) {
          this.finishMinigameRound();
        }
      }, 1000);
    }

    nextMinigameItem() {
      const pool = SORTING_CHALLENGE_ITEMS || [];
      if (pool.length === 0) return;
      let pick = pool[Math.floor(Math.random() * pool.length)];
      if (this.mgCurrentItem && pool.length > 1 && pick.name === this.mgCurrentItem.name) {
        pick = pool[(pool.indexOf(pick) + 1) % pool.length];
      }
      this.mgCurrentItem = pick;
      if (this.elMgItemEmoji) this.elMgItemEmoji.textContent = pick.emoji;
      if (this.elMgItemName) this.elMgItemName.textContent = pick.name;
      if (this.elMgItemHint) this.elMgItemHint.textContent = "請點擊下方正確的資源回收桶（或按 1～5）！";
    }

    updateMinigameHud() {
      if (this.elMgTime) this.elMgTime.textContent = String(Math.max(0, this.mgRemaining));
      if (this.elMgCombo) this.elMgCombo.textContent = String(this.mgCombo);
      if (this.elMgScore) this.elMgScore.textContent = String(this.mgScore);
      if (this.elMgProgressFill) {
        this.elMgProgressFill.style.width = `${Math.max(0, (this.mgRemaining / 30) * 100)}%`;
      }
    }

    handleMinigameSort(binType) {
      if (!this.mgRunning || !this.mgCurrentItem) return;
      const item = this.mgCurrentItem;
      const binMeta = RECYCLE_RESOURCE_META?.[item.type];
      if (binType === item.type) {
        this.mgCombo += 1;
        this.mgSorted += 1;
        const pts = 10 + Math.min(20, (this.mgCombo - 1) * 2);
        this.mgScore += pts;
        sound.playCorrect();
        if (this.elMgFeedback) {
          this.elMgFeedback.className = "mg-feedback";
          this.elMgFeedback.textContent = `✅ 分類正確！+${pts} 分｜${item.tip}`;
          this.elMgFeedback.classList.remove("hidden");
        }
      } else {
        this.mgCombo = 0;
        this.mgWrong += 1;
        sound.playWrong();
        if (this.elMgFeedback) {
          this.elMgFeedback.className = "mg-feedback wrong";
          this.elMgFeedback.textContent = `💡 這是「${binMeta ? binMeta.icon + " " + binMeta.name : item.type}」喔！${item.tip}`;
          this.elMgFeedback.classList.remove("hidden");
        }
      }
      this.updateMinigameHud();
      this.nextMinigameItem();
    }

    finishMinigameRound() {
      clearInterval(this.mgTimer);
      this.mgTimer = null;
      this.mgRunning = false;

      if (this.mgScore > 0) {
        this.state.score += this.mgScore;
        this.saveScore();
      }
      if (this.mgSorted > 0) {
        this.state.totalRecycled += this.mgSorted;
        this.saveRecycledTotal();
      }
      this.updateProgressUI();

      this.elMgBinsGrid?.classList.add("hidden");
      if (this.elMgItemEmoji) this.elMgItemEmoji.textContent = "🏆";
      if (this.elMgItemName) this.elMgItemName.textContent = "30 秒分類挑戰結束！";
      if (this.elMgItemHint) this.elMgItemHint.textContent = "分類越精準，環境越清淨！";

      if (this.elMgResultDesc) {
        this.elMgResultDesc.textContent = `本次成功分類 ${this.mgSorted} 件物品（失誤 ${this.mgWrong} 次），獲得 +${this.mgScore} 環保積分！目前剩餘挑戰券：${this.state.minigameTickets} 張。`;
      }
      if (this.elBtnMgReplay) {
        this.elBtnMgReplay.disabled = this.state.minigameTickets <= 0;
        this.elBtnMgReplay.textContent =
          this.state.minigameTickets > 0
            ? `🎮 再挑戰一次（剩 ${this.state.minigameTickets} 張）`
            : "🎫 挑戰券已用完（可至回收站兌換）";
      }
      this.elMgResult?.classList.remove("hidden");
      sound.playDiscover();
    }

    isAnyModalOpen() {
      return (
        !this.elQuizModal.classList.contains("hidden") ||
        !this.elHandbookModal.classList.contains("hidden") ||
        !this.elTeleportModal.classList.contains("hidden") ||
        !this.elWelcomeModal.classList.contains("hidden") ||
        (this.elRecycleModal && !this.elRecycleModal.classList.contains("hidden")) ||
        (this.elLeaderboardModal && !this.elLeaderboardModal.classList.contains("hidden")) ||
        (this.elBreathModal && !this.elBreathModal.classList.contains("hidden")) ||
        (this.elMinigameModal && !this.elMinigameModal.classList.contains("hidden")) ||
        (this.elEmpathyModal && !this.elEmpathyModal.classList.contains("hidden"))
      );
    }

    closeAllModals() {
      this.elQuizModal.classList.add("hidden");
      this.elHandbookModal.classList.add("hidden");
      this.elTeleportModal.classList.add("hidden");
      this.elWelcomeModal.classList.add("hidden");
      this.closeRecycleModal();
      this.closeLeaderboardModal();
      this.closeBreathModal();
      this.closeMinigameModal();
      this.closeEmpathyModal();
      sound.setQuizMusic(false);
      this.updateMusicLabel();
    }

    closeQuizModal() {
      this.elQuizModal.classList.add("hidden");
      if (this.elBtnQuizDone) this.elBtnQuizDone.textContent = "回到地圖探索";
      sound.setQuizMusic(false);
      this.updateMusicLabel();
      if (this.state.pendingAllClearLeaderboard) {
        this.state.pendingAllClearLeaderboard = false;
        this.openLeaderboardModal(true, true);
      }
    }

    toggleModal(el) {
      sound.playClick();
      const isHidden = el.classList.contains("hidden");
      this.closeAllModals();
      if (isHidden) el.classList.remove("hidden");
    }

    handleActionPress() {
      if (!this.elWelcomeModal.classList.contains("hidden")) {
        this.handleLoginStart();
        return;
      }

      if (!this.elNpcBox.classList.contains("hidden")) {
        this.advanceNpcDialogue();
        return;
      }

      if (this.isAnyModalOpen()) return;

      for (const drop of (this.state.activeResources || [])) {
        if (Math.hypot(this.state.player.x - drop.x, this.state.player.y - drop.y) < 48) {
          this.collectResource(drop);
          return;
        }
      }

      if (this.state.activeStation) {
        sound.playClick();
        this.openStationQuiz(this.state.activeStation);
        return;
      }

      if (this.state.nearRecycleStation) {
        sound.playClick();
        this.openRecycleModal();
        return;
      }

      if (this.state.nearbyNpc) {
        this.startNpcDialogue(this.state.nearbyNpc);
      }
    }

    initDynamicResources() {
      this.state.activeResources = [];
      const spawnCenter = ZONE_META.plaza.spawn;
      for (let i = 0; i < MAX_ACTIVE_RECYCLE_ITEMS; i++) {
        const type = RESOURCE_TYPES[i % RESOURCE_TYPES.length];
        this.spawnRandomResource(type, 130, spawnCenter);
      }
      this.scheduleNextResourceSpawn();
    }

    scheduleNextResourceSpawn() {
      const delay = SPAWN_DELAY_MIN_MS + Math.random() * (SPAWN_DELAY_MAX_MS - SPAWN_DELAY_MIN_MS);
      this.nextResourceSpawnAt = Date.now() + delay;
    }

    pickRandomResourceType() {
      const counts = {};
      for (const t of RESOURCE_TYPES) counts[t] = 0;
      for (const r of this.state.activeResources) {
        counts[r.type] = (counts[r.type] || 0) + 1;
      }
      const minCount = Math.min(...RESOURCE_TYPES.map((t) => counts[t]));
      const scarce = RESOURCE_TYPES.filter((t) => counts[t] <= minCount + 1);
      const pool = scarce.length > 0 ? scarce : RESOURCE_TYPES;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    getZoneSpotName(x, y) {
      const zKey = getZoneAt(x, y);
      const meta = ZONE_META[zKey] || ZONE_META.plaza;
      return meta.name;
    }

    spawnRandomResource(forcedType = null, minPlayerDist = 280, playerPos = null) {
      const refPlayer = playerPos || this.state.player;
      const pt = findRandomWalkablePoint(this.state.activeResources, minPlayerDist, refPlayer);
      const type = forcedType || this.pickRandomResourceType();
      const now = Date.now();
      const ttl = RESOURCE_RELOCATE_MIN_MS + Math.random() * (RESOURCE_RELOCATE_MAX_MS - RESOURCE_RELOCATE_MIN_MS);
      this.state.activeResources.push({
        id: `dyn-rec-${this.resourceSeq++}`,
        x: pt.x,
        y: pt.y,
        type,
        spotName: this.getZoneSpotName(pt.x, pt.y),
        points: 20,
        expiresAt: now + ttl
      });
    }

    maybeSpawnDynamicResource() {
      const now = Date.now();
      // 長時間未被撿取的回收物會自動變換地點，避免一直在同一位置停留
      const beforeLen = this.state.activeResources.length;
      if (beforeLen > 0) {
        let relocated = false;
        this.state.activeResources = this.state.activeResources.filter((r) => {
          if (!relocated && r.expiresAt && now >= r.expiresAt && Math.hypot(r.x - this.state.player.x, r.y - this.state.player.y) >= 220) {
            relocated = true;
            return false;
          }
          return true;
        });
        if (relocated && Math.random() < RESOURCE_SPAWN_CHANCE) {
          this.spawnRandomResource(null, 280, this.state.player);
        }
      }

      if (this.state.activeResources.length >= MAX_ACTIVE_RECYCLE_ITEMS) return;
      if (now < this.nextResourceSpawnAt) return;

      if (Math.random() < RESOURCE_SPAWN_CHANCE) {
        this.spawnRandomResource(null, 280, this.state.player);
      }
      this.scheduleNextResourceSpawn();
    }

    collectResource(drop) {
      this.state.activeResources = this.state.activeResources.filter((r) => r.id !== drop.id);
      if (Date.now() >= this.nextResourceSpawnAt) {
        this.scheduleNextResourceSpawn();
      }
      this.state.score += drop.points || 20;
      this.saveScore();
      this.grantResource(drop.type, 1);
      const meta = RECYCLE_RESOURCE_META?.[drop.type];
      sound.playItemGet();
      this.showToast(
        `♻️ 在「${drop.spotName}」撿到 ${meta.icon} ${meta.name} ×1！環保積分 +${drop.points} 分（帶去回收兌換站可換道具！）`
      );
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

      const replyEmojis = { "😊": "💖", "🙏": "🙏", "🌸": "🌸", "🪷": "🌸", "💡": "✨" };
      const replyLines = {
        "😊": "看到你的微笑，一整天的心情都變明亮了！",
        "🙏": "謝謝你很有禮貌地打招呼，真是位貼心的好孩子！",
        "🌸": "口說好話、心存善念，我們一起把這份溫暖傳出去！",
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
          const resKey = RESOURCE_TYPES[(Math.floor(this.state.greetedNpcs.size / 3) - 1) % RESOURCE_TYPES.length];
          const rMeta = RECYCLE_RESOURCE_META[resKey];
          this.grantResource(resKey, 1);
          sound.playItemGet();
          greetBonus = `（已親切問候 ${this.state.greetedNpcs.size} 位夥伴，+25 分並獲贈 ${rMeta.icon} ${rMeta.name} ×1！）`;
        } else {
          this.updateProgressUI();
        }
      }
      const empMission = NPC_EMPATHY_MISSIONS?.[nearestNpc.id];
      const needsEmpathy = Boolean(empMission && !this.state.empathySolved.has(nearestNpc.id));
      const empathyHint =
        needsEmpathy && ["😊", "🌸", "🪷", "🙏"].includes(emote)
          ? "（看到你這麼溫暖，心情好一點了！點我選擇「💞 關心他的心情」聊聊好嗎？）"
          : "";

      this.showToast(`${nearestNpc.emoji} ${nearestNpc.name}：「${replyLines[emote] || "你好呀！"}」${greetBonus}${empathyHint}`);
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
            ? `吸氣 4 秒 🌬️ → 吐氣 4 秒 🕊️（完成送環保回收資源，還可領取 ${rem} 次）`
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
          const resKey = RESOURCE_TYPES[this.state.breathRewards % RESOURCE_TYPES.length];
          const rMeta = RECYCLE_RESOURCE_META[resKey];
          this.state.breathRewards += 1;
          try {
            localStorage.setItem(BREATH_COUNT_KEY, String(this.state.breathRewards));
          } catch {
            // ignore
          }
          this.grantResource(resKey, 1);
          sound.playItemGet();
          rewardText = `🕊️ 呼吸平靜完成！+30 分並獲得 ${rMeta.icon} ${rMeta.name} ×1（可到回收站換道具）！`;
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
      const empMission = NPC_EMPATHY_MISSIONS?.[npc.id];
      const empPending = Boolean(empMission && !this.state.empathySolved.has(npc.id));
      const moodTag = empPending ? `・${empMission.moodEmoji} ${empMission.moodLabel}` : "";
      this.elNpcName.textContent = `${npc.emoji} ${npc.name}（${npc.role}）${stats.allDone ? "・✅ 已完成" : ""}${moodTag}`;
      this.elNpcName.classList.toggle("done", stats.allDone);

      if (this.elBtnNpcEmpathy) {
        this.elBtnNpcEmpathy.classList.toggle("hidden", !empMission);
        if (empMission) {
          this.elBtnNpcEmpathy.textContent = empPending
            ? `💞 關心心情（${empMission.moodEmoji} ${empMission.moodLabel}）`
            : "💞 再次傾聽關懷 ✅";
        }
      }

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
          this.elBtnNpcChallenge.textContent = stats.allDone ? "✅ 已完成（再次複習）" : "🎯 我要挑戰靜思語";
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
      this.updateLiveCard(this.state.activeStation || (this.state.nearRecycleStation ? RECYCLE_STATION : null));
    }

    closeEmpathyModal() {
      this.elEmpathyModal?.classList.add("hidden");
    }

    openEmpathyMission(npc) {
      const mission = NPC_EMPATHY_MISSIONS?.[npc.id];
      if (!mission || !this.elEmpathyModal) return;
      this.closeAllModals();

      const totalMissions = Object.keys(NPC_EMPATHY_MISSIONS).length;
      const alreadyDone = this.state.empathySolved.has(npc.id);

      if (this.elEmpathyHeroIcon) this.elEmpathyHeroIcon.textContent = alreadyDone ? "💖" : mission.moodEmoji;
      if (this.elEmpathyTitle) this.elEmpathyTitle.textContent = mission.title;
      if (this.elEmpathySubtitle) {
        this.elEmpathySubtitle.textContent = `${npc.emoji} ${npc.name}（${npc.role}）— 觀察表情線索並給予同理安慰`;
      }
      if (this.elEmpathyMoodPill) {
        this.elEmpathyMoodPill.textContent = alreadyDone
          ? "💖 已同理關懷完成"
          : `${mission.moodEmoji} 目前狀態：${mission.moodLabel}`;
      }
      if (this.elEmpathyClueText) this.elEmpathyClueText.textContent = mission.clueStory;
      if (this.elEmpathyMoodQ) this.elEmpathyMoodQ.textContent = `1️⃣ 讀懂心情：${mission.moodQuestion}`;
      if (this.elEmpathyReplyQ) this.elEmpathyReplyQ.textContent = `2️⃣ 同理回應：${mission.replyQuestion}`;
      if (this.elEmpathyProgressBadge) {
        this.elEmpathyProgressBadge.textContent = `同理關懷 ${this.state.empathySolved.size} / ${totalMissions}`;
      }

      this.elEmpathyFeedback?.classList.add("hidden");
      this.elEmpathyCompleteBox?.classList.add("hidden");
      this.elEmpathyStep2?.classList.add("hidden");
      this.elEmpathyStep1?.classList.remove("hidden");

      if (this.elEmpathyMoodOptions) {
        this.elEmpathyMoodOptions.innerHTML = "";
        const shuffledMoods = this.shuffleArray([...mission.moodOptions]);
        shuffledMoods.forEach((opt) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "empathy-opt-btn";
          btn.textContent = opt.text;
          btn.addEventListener("click", () => {
            if (opt.ok) {
              btn.classList.add("correct");
              this.elEmpathyMoodOptions.querySelectorAll(".empathy-opt-btn").forEach((b) => {
                b.disabled = true;
              });
              sound.playCorrect();
              if (this.elEmpathyFeedback) {
                this.elEmpathyFeedback.className = "empathy-feedback good";
                this.elEmpathyFeedback.textContent = "💡 觀察得很敏銳！你成功讀懂了對方的情緒線索，接著試著安慰他／她吧！";
                this.elEmpathyFeedback.classList.remove("hidden");
              }
              this.renderEmpathyStep2(mission, npc);
            } else {
              btn.classList.add("wrong");
              btn.disabled = true;
              sound.playWrong();
              if (this.elEmpathyFeedback) {
                this.elEmpathyFeedback.className = "empathy-feedback";
                this.elEmpathyFeedback.textContent = "💭 再仔細看看上方的表情與動作線索，再猜猜他的真實心情喔！";
                this.elEmpathyFeedback.classList.remove("hidden");
              }
            }
          });
          this.elEmpathyMoodOptions.appendChild(btn);
        });
      }

      this.elEmpathyModal.classList.remove("hidden");
    }

    renderEmpathyStep2(mission, npc) {
      if (!this.elEmpathyStep2 || !this.elEmpathyReplyOptions) return;
      this.elEmpathyReplyOptions.innerHTML = "";
      this.elEmpathyStep2.classList.remove("hidden");

      const shuffledReplies = this.shuffleArray([...mission.replyOptions]);
      shuffledReplies.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "empathy-opt-btn";
        btn.textContent = opt.text;
        btn.addEventListener("click", () => {
          if (opt.ok) {
            btn.classList.add("correct");
            this.elEmpathyReplyOptions.querySelectorAll(".empathy-opt-btn").forEach((b) => {
              b.disabled = true;
            });
            if (this.elEmpathyFeedback) {
              this.elEmpathyFeedback.className = "empathy-feedback good";
              this.elEmpathyFeedback.textContent = opt.feedback;
              this.elEmpathyFeedback.classList.remove("hidden");
            }
            const isFirstTime = !this.state.empathySolved.has(npc.id);
            let rewardMsg = "💖 再次練習溫暖的同理心傾聽，太棒了！";
            if (isFirstTime) {
              this.state.empathySolved.add(npc.id);
              this.saveSet(EMPATHY_SOLVED_KEY, this.state.empathySolved);
              this.state.score += 80;
              this.saveScore();
              const resKey = RESOURCE_TYPES[(this.state.empathySolved.size - 1) % RESOURCE_TYPES.length];
              const rMeta = RECYCLE_RESOURCE_META[resKey];
              this.grantResource(resKey, 1);
              this.updateProgressUI();
              rewardMsg = `💖 成功安慰 ${npc.name}！獲得社會覺察積分 +80 分與 ${rMeta.icon} ${rMeta.name} ×1！`;
            }
            const totalMissions = Object.keys(NPC_EMPATHY_MISSIONS).length;
            if (this.elEmpathyHeroIcon) this.elEmpathyHeroIcon.textContent = "💖";
            if (this.elEmpathyMoodPill) this.elEmpathyMoodPill.textContent = "💖 心情放晴囉！";
            if (this.elEmpathyCompleteTitle) this.elEmpathyCompleteTitle.textContent = rewardMsg;
            if (this.elEmpathySelTip) this.elEmpathySelTip.textContent = mission.selTip;
            if (this.elEmpathyProgressBadge) {
              this.elEmpathyProgressBadge.textContent = `同理關懷 ${this.state.empathySolved.size} / ${totalMissions}`;
            }
            this.elEmpathyCompleteBox?.classList.remove("hidden");
            this.renderer.triggerVillagerReaction(npc.id, "💖");
            sound.playItemGet();
            this.showToast(rewardMsg);
          } else {
            btn.classList.add("wrong");
            btn.disabled = true;
            sound.playWrong();
            if (this.elEmpathyFeedback) {
              this.elEmpathyFeedback.className = "empathy-feedback";
              this.elEmpathyFeedback.textContent = opt.feedback;
              this.elEmpathyFeedback.classList.remove("hidden");
            }
          }
        });
        this.elEmpathyReplyOptions.appendChild(btn);
      });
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
      if (this.elBtnQuizDone) this.elBtnQuizDone.textContent = "回到地圖探索";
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
        let solveRewardLine = "";
        if (isNewSolve) {
          const base = this.currentHadMistake ? 100 : 150;
          earned = this.currentDoubleActive ? base * 2 : base;
          this.state.solvedQuestions.add(q.id);
          this.saveSet(SOLVED_KEY, this.state.solvedQuestions);
          this.state.score += earned;
          this.saveScore();

          // 每成功挑戰 1 句靜思語即贈送 1 件環保回收資源（5 類輪流均衡發放）
          const solveResKey = RESOURCE_TYPES[(this.state.solvedQuestions.size - 1) % RESOURCE_TYPES.length];
          const solveMeta = RECYCLE_RESOURCE_META[solveResKey];
          this.grantResource(solveResKey, 1);
          solveRewardLine = `♻️ 獲得 ${solveMeta.icon} ${solveMeta.name} ×1`;

          // 連對兩題獎勵 & 完成站點獎勵（加贈環保回收資源，可至兌換站換道具）
          if (!this.currentHadMistake) {
            this.state.streak += 1;
            if (this.state.streak % 2 === 0) {
              const resKey = RESOURCE_TYPES[(this.state.streak / 2 - 1) % RESOURCE_TYPES.length];
              const rMeta = RECYCLE_RESOURCE_META[resKey];
              this.grantResource(resKey, 1);
              bonusMsg = `🔥 連對 ${this.state.streak} 題加贈 ${rMeta.icon} ${rMeta.name} ×1！`;
            }
          } else {
            this.state.streak = 0;
          }
          this.saveStreak();

          const stAllDone = this.currentQuizStation.questions.every((item) =>
            this.state.solvedQuestions.has(item.id)
          );
          if (stAllDone && this.currentQuizStation.questions.length > 1) {
            this.grantResource("bottle", 1);
            this.grantResource("paper", 1);
            bonusMsg = bonusMsg
              ? `${bonusMsg} 🎊 全站完成再加贈 🧴寶特瓶＋📦廢紙類 各×1！`
              : "🎊 完成本區全部挑戰，加贈 🧴寶特瓶＋📦廢紙類 各×1！";
          }

          this.updateProgressUI();
          this.updateLiveCard(this.state.activeStation);
        }

        if (this.state.solvedQuestions.size === APHORISMS.length && isNewSolve) {
          sound.playAllClear();
          this.state.pendingAllClearLeaderboard = true;
          if (this.elBtnQuizDone) {
            this.elBtnQuizDone.textContent = "🏆 查看結算與積分排名";
          }
          this.submitCurrentScoreToLeaderboard();
          this.showToast(`🏆 太棒了！你已集滿全部 50 句靜思語！（${solveRewardLine}）關閉題目視窗即可查看積分排名！`);
        } else {
          sound.playCorrect();
          if (earned > 0) {
            const rewardSummary = [solveRewardLine, bonusMsg].filter(Boolean).join(" ");
            this.showToast(`🌟 答對了！靜思積分 +${earned} 分 (${this.state.solvedQuestions.size}/${APHORISMS.length}) ${rewardSummary}`);
          }
        }

        const aphMain = APHORISM_MAP.get(q.aphorismId);
        const coreExp = aphMain?.explanation
          ? `<div class="quiz-explain-core">📖 <strong>靜思語解說：</strong>${aphMain.explanation}</div>`
          : "";
        const empathyExp = aphMain?.empathy
          ? `<div class="quiz-explain-empathy">💞 <strong>換位思考：</strong>${aphMain.empathy}</div>`
          : "";
        const rewardHtml = solveRewardLine
          ? `<div class="quiz-explain-core">♻️ <strong>挑戰獎勵：</strong>${solveRewardLine}${bonusMsg ? ` ｜ ${bonusMsg}` : ""}</div>`
          : "";
        this.elQuizHint.classList.add("hidden");
        this.elQuizExplain.innerHTML = `<strong>✨ 靜思語智慧解析（+${earned} 分）</strong>${q.explanation}${rewardHtml}${coreExp}${empathyExp}`;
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

    loadPlayerName() {
      try {
        return String(localStorage.getItem(PLAYER_NAME_KEY) || "").trim();
      } catch {
        return "";
      }
    }

    savePlayerName(name) {
      this.state.playerName = name;
      try {
        localStorage.setItem(PLAYER_NAME_KEY, name);
      } catch {
        // ignore
      }
    }

    loadOrCreateSessionId() {
      try {
        const existing = localStorage.getItem(SESSION_ID_KEY);
        if (existing) return existing;
      } catch {
        // ignore
      }
      return this.createNewSessionId();
    }

    createNewSessionId() {
      const id = `js_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        localStorage.setItem(SESSION_ID_KEY, id);
      } catch {
        // ignore
      }
      return id;
    }

    hasSavedProgress() {
      return Boolean(
        this.state.score > 0 ||
          this.state.solvedQuestions.size > 0 ||
          this.state.totalRecycled > 0 ||
          this.state.practicedAphorisms.size > 0 ||
          this.state.greetedNpcs.size > 0 ||
          this.state.breathRewards > 0 ||
          this.state.unlockedCosmetics.size > 0 ||
          this.state.gardenUpgrades.size > 0 ||
          this.state.blanketsDonated > 0 ||
          this.state.unlockedTitles.size > 0 ||
          this.state.goldAphorisms.size > 0 ||
          this.state.empathySolved.size > 0
      );
    }

    updatePrevSessionBanner() {
      if (!this.elPrevSessionBanner) return;
      const hasPrev = this.hasSavedProgress() || Boolean(this.state.playerName);
      this.elPrevSessionBanner.classList.toggle("hidden", !hasPrev);
      if (hasPrev && this.elPrevSessionDetail) {
        const who = this.state.playerName || "未命名玩家";
        const solved = this.state.solvedQuestions.size;
        this.elPrevSessionDetail.textContent = `👤 ${who} ｜ 🌟 ${this.state.score} 分 ｜ 📖 ${solved}/${APHORISMS.length} 句 ｜ ♻️ 回收 ${this.state.totalRecycled} 件`;
      }
    }

    clearLocalPlayerData() {
      const keysToClear = [
        SOLVED_KEY,
        SCORE_KEY,
        RESOURCES_KEY,
        RECYCLED_TOTAL_KEY,
        ITEMS_KEY,
        STREAK_KEY,
        PRACTICED_KEY,
        PRACTICED_REWARD_KEY,
        GREETED_KEY,
        BREATH_COUNT_KEY,
        PLAYER_NAME_KEY,
        UNLOCKED_COSMETICS_KEY,
        EQUIPPED_COSMETICS_KEY,
        GARDEN_UPGRADES_KEY,
        BLANKETS_DONATED_KEY,
        UNLOCKED_TITLES_KEY,
        EQUIPPED_TITLE_KEY,
        GOLD_TOKENS_KEY,
        GOLD_APHORISMS_KEY,
        MINIGAME_TICKETS_KEY,
        EMPATHY_SOLVED_KEY
      ];
      for (const k of keysToClear) {
        try {
          localStorage.removeItem(k);
        } catch {
          // ignore
        }
      }

      this.state.solvedQuestions = new Set();
      this.state.resources = { bottle: 0, paper: 0, can: 0, battery: 0, plastic: 0 };
      this.initDynamicResources();
      this.state.totalRecycled = 0;
      this.state.score = 0;
      this.state.items = { eliminate: 1, hint: 1, double: 0 };
      this.state.streak = 0;
      this.state.practicedAphorisms = new Set();
      this.state.practicedRewarded = new Set();
      this.state.greetedNpcs = new Set();
      this.state.breathRewards = 0;
      this.state.unlockedCosmetics = new Set();
      this.state.equippedCosmetics = { hat: null, cape: null, pet: null };
      this.state.gardenUpgrades = new Set();
      this.state.blanketsDonated = 0;
      this.state.unlockedTitles = new Set();
      this.state.equippedTitle = "";
      this.state.goldTokens = 0;
      this.state.goldAphorisms = new Set();
      this.state.minigameTickets = 1;
      this.state.empathySolved = new Set();
      this.state.playerName = "";
      this.state.sessionId = this.createNewSessionId();
      this.state.pendingAllClearLeaderboard = false;

      this.teleportTo(ZONE_META.plaza.spawn.x, ZONE_META.plaza.spawn.y);
      this.elLoginConflictBox?.classList.add("hidden");
      this.updateProgressUI();
      this.updatePrevSessionBanner();
    }

    completeLogin(cleanName) {
      if (!cleanName) return;
      sound.playClick();
      this.savePlayerName(cleanName);
      this.updateProgressUI();
      this.updatePrevSessionBanner();
      this.elLoginConflictBox?.classList.add("hidden");
      sound.setSceneMusic(this.lastZone || "plaza");
      sound.startBgm();
      this.updateMusicLabel();
      this.elWelcomeModal.classList.add("hidden");
      this.showToast(`👋 歡迎「${cleanName}」展開靜思生活大冒險！`);
    }

    handleLoginStart() {
      const rawName = this.elPlayerNameInput ? this.elPlayerNameInput.value : this.state.playerName;
      const cleanName = String(rawName || "").trim().slice(0, 20);
      if (!cleanName) {
        sound.playWrong();
        if (this.elPlayerNameInput) {
          this.elPlayerNameInput.classList.add("input-error");
          this.elPlayerNameInput.focus();
        }
        this.showToast("✏️ 請先輸入你的姓名或暱稱，才能開始冒險與計算排名喔！");
        return;
      }

      if (this.state.playerName && cleanName !== this.state.playerName && this.hasSavedProgress()) {
        sound.playDiscover();
        if (this.elLoginConflictText) {
          this.elLoginConflictText.textContent = `⚠️ 平板、電腦目前留有「${this.state.playerName}」的紀錄（${this.state.score} 分・${this.state.solvedQuestions.size}/${APHORISMS.length} 句）。要清除舊紀錄再以「${cleanName}」重新開始嗎？`;
        }
        this.elLoginConflictBox?.classList.remove("hidden");
        return;
      }

      this.completeLogin(cleanName);
    }

    getLeaderboardPayload() {
      const name = this.state.playerName || "小冒險家";
      return {
        session_id: this.state.sessionId,
        player_name: name,
        score: this.state.score,
        solved_count: this.state.solvedQuestions.size,
        recycled_count: this.state.totalRecycled,
        avatar_style: this.state.player.avatarStyle || "boy",
        is_completed: this.state.solvedQuestions.size >= APHORISMS.length
      };
    }

    async submitCurrentScoreToLeaderboard() {
      if (!SupabaseLeaderboard) return { ok: false, mode: "local" };
      return await SupabaseLeaderboard.submitScore(this.getLeaderboardPayload());
    }

    escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    async openLeaderboardModal(submitNow = true, isAllClear = false) {
      if (!this.elLeaderboardModal) return;
      this.elToast.classList.add("hidden");
      this.closeAllModals();

      const allDone = isAllClear || this.state.solvedQuestions.size >= APHORISMS.length;
      if (this.elLbModalTitle) {
        this.elLbModalTitle.textContent = allDone ? "🏆 恭喜完成全部挑戰！積分結算排名" : "🏆 遊戲結算與積分排行榜";
      }
      if (this.elLbModalSubtitle) {
        this.elLbModalSubtitle.textContent = allDone
          ? "太厲害了！你已完成全部 50 句靜思語，快來看看你的排名成績！"
          : "已結算本次冒險積分！你可以查看目前排名、繼續冒險或換下一位同學登入。";
      }
      if (this.elLbMyName) {
        const av = this.state.player.avatarStyle === "girl" ? "👧" : "👦";
        const tMeta = this.state.equippedTitle && ECO_TITLE_META?.[this.state.equippedTitle];
        const tStr = tMeta ? `【${tMeta.badge}】` : "";
        this.elLbMyName.textContent = `${av} ${this.state.playerName || "小冒險家"} ${tStr}`.trim();
      }
      if (this.elLbMyScore) this.elLbMyScore.textContent = String(this.state.score);
      if (this.elLbMySolved) this.elLbMySolved.textContent = `${this.state.solvedQuestions.size} / ${APHORISMS.length}`;
      if (this.elLbMyRecycled) this.elLbMyRecycled.textContent = String(this.state.totalRecycled);
      if (this.elLbMyBlankets) this.elLbMyBlankets.textContent = String(this.state.blanketsDonated);
      if (this.elLbMyRank) this.elLbMyRank.textContent = "登錄排名中…";

      this.elLeaderboardModal.classList.remove("hidden");
      await this.refreshLeaderboard(submitNow);
    }

    closeLeaderboardModal() {
      this.elLeaderboardModal?.classList.add("hidden");
    }

    async refreshLeaderboard(submitFirst = false) {
      if (!this.elLbList) return;
      this.elLbList.innerHTML = `<div class="info-block" style="text-align:center;">⏳ 正在載入排行榜…</div>`;

      const fallbackSaveLocal = (entry) => {
        try {
          const key = "jingsi_local_leaderboard_v1";
          const raw = localStorage.getItem(key);
          const list = raw ? JSON.parse(raw) : [];
          const arr = Array.isArray(list) ? list : [];
          const idx = arr.findIndex((item) => item.session_id === entry.session_id);
          const item = { ...entry, updated_at: new Date().toISOString() };
          if (idx >= 0) arr[idx] = item;
          else arr.push(item);
          arr.sort((a, b) => (b.score - a.score) || (b.solved_count - a.solved_count));
          localStorage.setItem(key, JSON.stringify(arr.slice(0, 50)));
          return arr.slice(0, 50);
        } catch {
          return [entry];
        }
      };

      let submitRes = null;
      let res = null;
      try {
        if (!SupabaseLeaderboard) {
          const entry = this.getLeaderboardPayload();
          const rows = submitFirst ? fallbackSaveLocal(entry) : fallbackSaveLocal(entry);
          res = { ok: false, mode: "local", rows, reason: "module_missing" };
        } else {
          if (submitFirst) {
            submitRes = await this.submitCurrentScoreToLeaderboard();
          }
          res = await SupabaseLeaderboard.fetchLeaderboard(50);
        }
      } catch (err) {
        const entry = this.getLeaderboardPayload();
        res = { ok: false, mode: "local", rows: fallbackSaveLocal(entry), reason: "error", detail: String(err) };
      }

      if (this.elLbDbStatus) {
        if (res.mode === "supabase" && res.ok) {
          this.elLbDbStatus.textContent = "🟢 Supabase 雲端排行榜已連線";
        } else if (res.reason === "module_missing") {
          this.elLbDbStatus.textContent = "⚠️ supabaseConfig.js 未正確載入（請確認 GitHub 已上傳最新檔案），目前顯示本機排行";
        } else if (res.reason === "not_configured") {
          this.elLbDbStatus.textContent = "🟡 目前為本機排行榜模式";
        } else {
          const codeHint = res.reason ? ` (${res.reason})` : "";
          this.elLbDbStatus.textContent = `🟠 雲端連線失敗${codeHint}，暫時顯示本機排行榜`;
        }
      }

      if (submitFirst && submitRes && !submitRes.ok && submitRes.reason && submitRes.reason !== "not_configured") {
        this.showToast(`⚠️ Supabase 雲端上傳失敗（${submitRes.reason}），已先儲存至本機排行榜！`);
      }

      const rows = res.rows || [];
      const myIdx = rows.findIndex((r) => r.session_id === this.state.sessionId);
      if (this.elLbMyRank) {
        this.elLbMyRank.textContent = myIdx >= 0 ? `目前第 ${myIdx + 1} 名（共 ${rows.length} 位）` : `尚未上榜（共 ${rows.length} 位）`;
      }

      if (rows.length === 0) {
        this.elLbList.innerHTML = `<div class="info-block" style="text-align:center;">目前還沒有排名紀錄，快點「結算／重新整理」搶下第一名吧！</div>`;
        return;
      }

      const medals = ["🥇", "🥈", "🥉"];
      this.elLbList.innerHTML = "";
      rows.forEach((row, idx) => {
        const isMe = row.session_id === this.state.sessionId;
        const rankStr = idx < 3 ? medals[idx] : `#${idx + 1}`;
        const av = row.avatar_style === "girl" ? "👧" : "👦";
        const clearTag = row.is_completed ? `<span class="lb-clear-tag">🏆 全破</span>` : "";
        const meTag = isMe ? `<span class="lb-clear-tag" style="background:#dbeafe;color:#1e40af;">📍 你</span>` : "";

        const el = document.createElement("div");
        el.className = `lb-row${idx < 3 ? ` rank-${idx + 1}` : ""}${isMe ? " is-me" : ""}`;
        el.innerHTML = `
          <div class="lb-rank-num">${rankStr}</div>
          <div class="lb-row-name">${av} ${this.escapeHtml(row.player_name)} ${clearTag} ${meTag}</div>
          <div class="lb-row-meta">📖 ${row.solved_count || 0}/50 ｜ ♻️ ${row.recycled_count || 0}件</div>
          <div class="lb-row-score">🌟 ${row.score || 0} 分</div>
        `;
        this.elLbList.appendChild(el);
      });
    }

    async resetForNewPlayer() {
      await this.submitCurrentScoreToLeaderboard();
      this.clearLocalPlayerData();

      if (this.elPlayerNameInput) this.elPlayerNameInput.value = "";
      this.closeAllModals();
      this.elWelcomeModal.classList.remove("hidden");
      this.elPlayerNameInput?.focus();
      this.showToast("🆕 已準備好迎接下一位冒險者，請輸入姓名登入！");
    }

    updateProgressUI() {
      const solvedCount = this.state.solvedQuestions.size;
      if (this.elHudPlayerName) {
        this.elHudPlayerName.textContent = this.state.playerName || "未登入";
      }
      if (this.elHudTitleBadge) {
        const tMeta = this.state.equippedTitle && ECO_TITLE_META?.[this.state.equippedTitle];
        this.elHudTitleBadge.classList.toggle("hidden", !tMeta);
        this.elHudTitleBadge.textContent = tMeta ? tMeta.badge : "";
      }
      if (this.elProgressCounter) {
        this.elProgressCounter.textContent = `${solvedCount} / ${APHORISMS.length}`;
      }
      if (this.elScoreCounter) {
        this.elScoreCounter.textContent = `${this.state.score} 分`;
      }
      if (this.elHandbookScoreMini) {
        this.elHandbookScoreMini.textContent = `${this.state.score} 分`;
      }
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
      const isGold = this.state.goldAphorisms.has(aphId);
      const catMeta = CATEGORY_META[aph.category];
      const selMeta = SEL_META && SEL_META[aph.sel];
      const link = this.getAphorismLinkMap().get(aphId);

      this.elDetailStatusBadge.textContent = `第 ${aph.id} / 50 句・${unlocked ? "✅ 已學會" : "🎯 尚未挑戰"}${isGold ? "・✨ 金色典藏" : ""}`;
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
      if (this.elBtnDetailGold) {
        this.elBtnDetailGold.classList.toggle("hidden", !unlocked || isGold);
        this.elBtnDetailGold.textContent = `✨ 升級金色典藏卡（剩 ${this.state.goldTokens} 券）`;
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

    upgradeAphorismToGold(aphId) {
      if (!this.getSolvedAphorismIds().has(aphId)) {
        this.showToast("🎯 先答對這句靜思語的情境題，就能升級為金色典藏卡喔！");
        return;
      }
      if (this.state.goldAphorisms.has(aphId)) return;
      if (this.state.goldTokens <= 0) {
        sound.playWrong();
        this.showToast("✨ 金卡升級券不足！請前往「♻️ 環保資源回收兌換站」兌換『金卡鍍金組』！");
        return;
      }
      this.state.goldTokens -= 1;
      this.saveNumberKey(GOLD_TOKENS_KEY, this.state.goldTokens);
      this.state.goldAphorisms.add(aphId);
      this.saveSet(GOLD_APHORISMS_KEY, this.state.goldAphorisms);
      this.state.score += 15;
      this.saveScore();
      this.updateProgressUI();
      sound.playCorrect();
      this.openAphorismDetail(aphId);
      this.renderHandbook();
      this.showToast(`✨ 成功將第 ${aphId} 句升級為金色典藏卡！加贈 +15 積分（剩餘 ${this.state.goldTokens} 張升級券）`);
    }

    renderHandbookSelBar(solvedAphorismIds) {
      if (!this.elHandbookSelBar || !SEL_META) return;
      const chips = [];
      for (const [selKey, meta] of Object.entries(SEL_META)) {
        const items = APHORISMS.filter((a) => a.sel === selKey);
        const solvedCount = items.filter((a) => solvedAphorismIds.has(a.id)).length;
        chips.push(`<span class="sel-stat-chip">${meta.icon} ${meta.name} ${solvedCount}/${items.length}</span>`);
      }
      const empTotal = NPC_EMPATHY_MISSIONS ? Object.keys(NPC_EMPATHY_MISSIONS).length : 6;
      chips.push(`<span class="sel-stat-chip practiced">🌱 生活實踐 ${this.state.practicedAphorisms.size}/50</span>`);
      chips.push(`<span class="sel-stat-chip">💞 同理關懷 ${this.state.empathySolved.size}/${empTotal}</span>`);
      chips.push(`<span class="sel-stat-chip gold">✨ 金色典藏 ${this.state.goldAphorisms.size}/50（券 ${this.state.goldTokens}）</span>`);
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
        const isGold = this.state.goldAphorisms.has(aph.id);
        const catMeta = CATEGORY_META[aph.category];
        const selMeta = SEL_META && SEL_META[aph.sel];
        const link = aphorismToStation.get(aph.id);

        const card = document.createElement("div");
        card.className = `stamp-card${unlocked ? " collected" : ""}${isGold ? " gold-card" : ""}`;
        card.innerHTML = `
          <div class="stamp-card-top">
            <span class="stamp-card-icon">${catMeta ? catMeta.icon : "🪷"} #${aph.id}</span>
            <span class="stamp-mark">${unlocked ? "✅ 已學會" : `📍 ${link ? link.station.name : "待探索"}`}</span>
          </div>
          <h4>${aph.quote}</h4>
          <p>${aph.explanation || aph.context}</p>
          <div class="stamp-card-footer">
            <span>${selMeta ? `<span class="stamp-sel-tag">${selMeta.icon} ${selMeta.name}</span>` : ""} ${practiced ? `<span class="stamp-practice-tag">🌱 已實踐</span>` : ""} ${isGold ? `<span class="stamp-gold-tag">✨ 金色典藏</span>` : ""}</span>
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

      const nearRecycle = Boolean(
        RECYCLE_STATION &&
          !bestStation &&
          Math.hypot(x - RECYCLE_STATION.x, y - RECYCLE_STATION.y) <= RECYCLE_STATION.radius
      );
      const approachingRecycle = Boolean(
        RECYCLE_STATION &&
          !bestStation &&
          !nearRecycle &&
          !approachStation &&
          Math.hypot(x - RECYCLE_STATION.x, y - RECYCLE_STATION.y) <= RECYCLE_STATION.radius + 125
      );

      if (bestStation !== this.state.activeStation || nearRecycle !== this.state.nearRecycleStation) {
        this.state.activeStation = bestStation;
        this.state.nearRecycleStation = nearRecycle;
        if (bestStation || nearRecycle) sound.playDiscover();
        this.updateLiveCard(bestStation || (nearRecycle ? RECYCLE_STATION : null));
      }
      this.updateApproachHint(
        bestStation || nearRecycle ? null : approachStation || (approachingRecycle ? RECYCLE_STATION : null)
      );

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
      } else if (this.state.nearRecycleStation) {
        this.elMobileActionLabel.textContent = "兌換";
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
      if (RECYCLE_STATION && st.id === RECYCLE_STATION.id) {
        this.elApproachPill.textContent = "♻️ 前方指定兌換地點：環保資源回收兌換站 — 再靠近即可用回收資源兌換道具！";
      } else {
        this.elApproachPill.textContent = `✨ 前方情境站：${st.icon} ${st.name} — 再靠近一點即可答題！`;
      }
      this.elApproachPill.classList.remove("hidden");
    }

    updateLiveCard(st) {
      if (!st || !this.elNpcBox.classList.contains("hidden")) {
        this.elLiveCard.classList.add("hidden");
        return;
      }

      if (RECYCLE_STATION && st.id === RECYCLE_STATION.id) {
        const resTotal = RESOURCE_TYPES.reduce((sum, k) => sum + (this.state.resources[k] || 0), 0);
        this.elLiveTag.textContent = st.zoneTag;
        this.elLiveTag.className = "live-tag shop";
        this.elLiveStatus.textContent = `♻️ 持有資源 ${resTotal} 件`;
        this.elLiveStatus.classList.toggle("collected", resTotal > 0);
        this.elLiveIcon.textContent = st.icon;
        this.elLiveTitle.textContent = st.name;
        this.elLiveDesc.textContent = st.shortDesc;
        this.elBtnLiveBreathe?.classList.add("hidden");
        this.elBtnLiveExplore.innerHTML = "<span>開啟資源兌換道具</span><span>♻️</span>";
        this.elLiveCard.classList.remove("hidden");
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
      this.elBtnLiveExplore.innerHTML = "<span>挑戰靜思語情境</span><span>➜</span>";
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

      // 環保回收資源不定時、不定點出現與自動拾獲
      this.maybeSpawnDynamicResource();
      for (const drop of this.state.activeResources) {
        if (Math.hypot(p.x - drop.x, p.y - drop.y) < 38) {
          this.collectResource(drop);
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
