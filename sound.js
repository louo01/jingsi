window.JingSiGame = window.JingSiGame || {};

(() => {
  // 音高對照表 (Hz)
  const N = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
    C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50
  };

  // 全場景分為「學校、家裡、戶外」三大區柔和背景音樂（32 拍舒緩多聲部編曲）
  const TRACKS = {
    school: {
      name: "校園書香慢步曲",
      stepMs: 265,
      leadWave: "sine",
      leadVol: 0.068,
      shaker: false,
      woodblock: false,
      // Cmaj7 - G/B - Am7 - Fmaj7
      melody: [
        N.E5, 0, N.D5, 0, N.C5, 0, N.G4, 0,
        N.B4, 0, N.D5, 0, N.G5, 0, 0, 0,
        N.E5, 0, N.C5, 0, N.A4, 0, N.C5, 0,
        N.D5, 0, N.C5, N.B4, N.C5, 0, 0, 0
      ],
      bass: [
        N.C3, 0, 0, 0, N.G3, 0, 0, 0,
        N.B3, 0, 0, 0, N.G3, 0, 0, 0,
        N.A3, 0, 0, 0, N.E3, 0, 0, 0,
        N.F3, 0, 0, 0, N.G3, 0, 0, 0
      ],
      chords: {
        0: [N.C4, N.E4, N.B4],
        8: [N.D4, N.G4, N.B4],
        16: [N.C4, N.E4, N.A4],
        24: [N.F4, N.A4, N.E5]
      }
    },
    home: {
      name: "溫暖居家八音盒",
      stepMs: 295,
      leadWave: "sine",
      leadVol: 0.072,
      shaker: false,
      woodblock: false,
      // Gmaj7 - Em7 - Cmaj7 - D7
      melody: [
        N.B4, 0, N.D5, 0, N.G5, 0, N.Fs5, 0,
        N.E5, 0, N.B4, 0, N.D5, 0, 0, 0,
        N.C5, 0, N.E5, 0, N.G5, 0, N.E5, 0,
        N.D5, 0, N.A4, 0, N.G4, 0, 0, 0
      ],
      bass: [
        N.G3, 0, 0, 0, N.D4, 0, 0, 0,
        N.E3, 0, 0, 0, N.B3, 0, 0, 0,
        N.C3, 0, 0, 0, N.G3, 0, 0, 0,
        N.D3, 0, 0, 0, N.G3, 0, 0, 0
      ],
      chords: {
        0: [N.G4, N.B4, N.Fs5],
        8: [N.E4, N.G4, N.D5],
        16: [N.C4, N.E4, N.B4],
        24: [N.D4, N.Fs4, N.C5]
      }
    },
    outdoor: {
      name: "戶外微風田園曲",
      stepMs: 280,
      leadWave: "sine",
      leadVol: 0.068,
      shaker: false,
      woodblock: false,
      // Dmaj7 五聲柔和曲調
      melody: [
        N.Fs5, 0, N.E5, 0, N.D5, 0, N.A4, 0,
        N.B4, 0, N.D5, 0, N.E5, 0, 0, 0,
        N.Fs5, 0, N.E5, 0, N.D5, 0, N.B4, 0,
        N.A4, 0, N.E5, 0, N.D5, 0, 0, 0
      ],
      bass: [
        N.D3, 0, 0, 0, N.A3, 0, 0, 0,
        N.B3, 0, 0, 0, N.Fs4, 0, 0, 0,
        N.G3, 0, 0, 0, N.D4, 0, 0, 0,
        N.A3, 0, 0, 0, N.D3, 0, 0, 0
      ],
      chords: {
        0: [N.D4, N.Fs4, N.A4],
        8: [N.B3, N.D4, N.Fs4],
        16: [N.G4, N.B4, N.D5],
        24: [N.A4, N.D5, N.E5]
      }
    }
  };

  const ZONE_TO_BGM = {
    school: "school",
    playground: "outdoor",
    home: "home",
    plaza: "outdoor",
    park: "outdoor",
    shop: "outdoor",
    mind: "outdoor",
    outdoor: "outdoor"
  };

  /**
   * 溫馨箱庭音效 + 柔和舒緩多聲部背景音樂合成器（純 Web Audio API）
   */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
      this.enabled = true;
      this.bgmRunning = false;
      this.pausedByLifecycle = false;
      this.unlocked = false;
      this.lastStepAt = 0;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.sceneZone = "outdoor";
      this.quizMode = false;
      this.bindMobileUnlock();
    }

    suspendForBackground(permanent = false) {
      this.pausedByLifecycle = true;
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (permanent) {
        this.bgmRunning = false;
      }
      if (this.masterGain && this.ctx) {
        try {
          this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
        } catch {
          this.masterGain.gain.value = 0;
        }
      }
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
      if (permanent && this.ctx && typeof this.ctx.close === "function") {
        try {
          this.ctx.close().catch(() => {});
        } catch {
          // ignore
        }
        this.ctx = null;
        this.masterGain = null;
      }
    }

    resumeFromBackground() {
      if (typeof document !== "undefined" && (document.hidden || document.visibilityState !== "visible")) {
        return;
      }
      this.pausedByLifecycle = false;
      if (!this.enabled) return;
      if (this.masterGain && this.ctx) {
        try {
          this.masterGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
        } catch {
          this.masterGain.gain.value = 1.0;
        }
      }
      if (this.ctx && (this.ctx.state === "suspended" || this.ctx.state === "interrupted")) {
        this.ctx.resume()
          .then(() => {
            if (this.enabled && this.bgmRunning && !this.pausedByLifecycle && !this.bgmTimer) {
              this.scheduleNextBgmTick();
            }
          })
          .catch(() => {});
      } else if (this.bgmRunning && !this.bgmTimer) {
        this.scheduleNextBgmTick();
      }
    }

    bindMobileUnlock() {
      if (typeof window === "undefined" || typeof document === "undefined") return;
      const unlockHandler = () => {
        if (!this.enabled || this.pausedByLifecycle) return;
        this.unlock();
      };
      for (const ev of ["touchstart", "touchend", "pointerdown", "mousedown", "click"]) {
        window.addEventListener(ev, unlockHandler, { capture: true, passive: true });
      }
      if (typeof document.addEventListener === "function") {
        document.addEventListener("visibilitychange", () => {
          if (document.hidden || document.visibilityState !== "visible") {
            this.suspendForBackground(false);
          } else {
            this.resumeFromBackground();
          }
        });
        document.addEventListener("freeze", () => {
          this.suspendForBackground(false);
        });
        document.addEventListener("resume", () => {
          this.resumeFromBackground();
        });
      }
      window.addEventListener("pagehide", (e) => {
        this.suspendForBackground(!e.persisted);
      });
      window.addEventListener("pageshow", () => {
        this.resumeFromBackground();
      });
      window.addEventListener("beforeunload", () => {
        this.suspendForBackground(true);
      });
      window.addEventListener("unload", () => {
        this.suspendForBackground(true);
      });
      const isTouch = "ontouchstart" in window || (typeof navigator !== "undefined" && (navigator.maxTouchPoints || 0) > 0);
      if (isTouch) {
        window.addEventListener("blur", () => {
          this.suspendForBackground(false);
        });
        window.addEventListener("focus", () => {
          this.resumeFromBackground();
        });
      }
    }

    configureAudioSession() {
      try {
        if (typeof navigator !== "undefined" && navigator.audioSession && navigator.audioSession.type !== "playback") {
          navigator.audioSession.type = "playback";
        }
      } catch {
        // ignore unsupported browsers
      }
    }

    ensureContext() {
      if (!this.enabled || this.pausedByLifecycle) return null;
      if (typeof document !== "undefined" && (document.hidden || document.visibilityState === "hidden")) {
        return null;
      }
      this.configureAudioSession();
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1.0;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.08);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    unlock() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (!this.unlocked) {
        try {
          const silentBuf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = silentBuf;
          src.connect(this.masterGain || ctx.destination);
          src.start(0);
          this.unlocked = true;
        } catch {
          // ignore
        }
      }
      if (ctx.state !== "running") {
        ctx.resume()
          .then(() => {
            if (this.enabled && this.bgmRunning && !this.bgmTimer) {
              this.scheduleNextBgmTick();
            }
          })
          .catch(() => {});
      } else if (this.enabled && this.bgmRunning && !this.bgmTimer) {
        this.scheduleNextBgmTick();
      }
    }

    getActiveTrackKey() {
      return TRACKS[this.sceneZone] ? this.sceneZone : "outdoor";
    }

    getCurrentTrackName() {
      return TRACKS[this.getActiveTrackKey()].name;
    }

    startBgm() {
      if (!this.enabled) return;
      this.bgmRunning = true;
      this.unlock();
      this.scheduleNextBgmTick();
    }

    playShaker(vol = 0.012) {
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== "running" || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(5200, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain || ctx.destination);
      src.start(now);
      src.stop(now + 0.05);
    }

    scheduleNextBgmTick() {
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (!this.enabled || !this.bgmRunning || this.pausedByLifecycle) return;

      const ctx = this.ensureContext();
      const track = TRACKS[this.getActiveTrackKey()];
      if (!ctx || ctx.state !== "running") {
        // 手機瀏覽器尚未解鎖完成時先保留排程，不推進音符，解鎖後立刻出聲
        this.bgmTimer = setTimeout(() => {
          this.scheduleNextBgmTick();
        }, 250);
        return;
      }

      const step = this.bgmStep % 32;

      // 1. 柔和主旋律（長音餘韻與輕柔泛音）
      const leadNote = track.melody[step];
      if (leadNote) {
        const dur = (track.stepMs / 1000) * 1.9;
        this.playTone(leadNote, dur, track.leadWave, track.leadVol);
        this.playTone(leadNote * 2, dur * 0.55, "sine", track.leadVol * 0.16);
      }

      // 2. 暖色低音貝斯線
      const bassNote = track.bass[step];
      if (bassNote) {
        this.playTone(bassNote, (track.stepMs / 1000) * 2.2, "sine", 0.036);
      }

      // 3. 柔和三和弦／七和弦伴奏鋪底
      const chordNotes = track.chords[step];
      if (chordNotes) {
        chordNotes.forEach((cn, idx) => {
          this.playTone(cn, (track.stepMs / 1000) * 3.6, "sine", 0.02, idx * 0.025);
        });
      }

      if (track.shaker && step % 2 === 1) {
        this.playShaker(0.01);
      }

      this.bgmStep += 1;
      this.bgmTimer = setTimeout(() => {
        this.scheduleNextBgmTick();
      }, track.stepMs);
    }

    setSceneMusic(zone) {
      const normalized = ZONE_TO_BGM[zone] || "outdoor";
      if (this.sceneZone === normalized) return;
      this.sceneZone = normalized;
      if (this.enabled && this.bgmRunning) {
        this.bgmStep = 0;
        this.scheduleNextBgmTick();
      }
    }

    setQuizMusic(active) {
      this.quizMode = Boolean(active);
    }

    stopBgm() {
      this.bgmRunning = false;
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.playClick();
        this.startBgm();
      } else {
        this.stopBgm();
      }
      return this.enabled;
    }

    playTone(freq, duration = 0.08, type = "sine", volume = 0.08, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    playClick() {
      this.playTone(660, 0.06, "triangle", 0.07);
      this.playTone(880, 0.07, "triangle", 0.055, 0.03);
    }

    playDiscover() {
      this.playTone(587.33, 0.09, "sine", 0.065, 0);
      this.playTone(783.99, 0.13, "sine", 0.065, 0.07);
    }

    playStep() {
      const now = performance.now();
      if (now - this.lastStepAt < 250) return;
      this.lastStepAt = now;
      const pitch = 195 + Math.random() * 55;
      this.playTone(pitch, 0.04, "sine", 0.02);
    }

    /**
     * 溫潤自然的角色開口提示音（柔美木琴／豎琴雙音和弦，無高頻急促跳音）
     */
    playNpcVoiceCue(npcId = "") {
      const profiles = {
        "npc-dad": [261.63, 329.63],           // 沉穩溫暖 C4 -> E4
        "npc-mom": [293.66, 369.99],           // 柔和親切 D4 -> F#4
        "npc-teacher": [329.63, 392.00],       // 知性溫雅 E4 -> G4
        "npc-nurse": [349.23, 440.00],         // 安心溫柔 F4 -> A4
        "npc-shopkeeper": [293.66, 392.00],    // 爽朗和善 D4 -> G4
        "npc-guide": [329.63, 440.00],         // 清新自然 E4 -> A4
        "npc-angel": [392.00, 523.25],         // 清亮祥和 G4 -> C5
        "npc-hallway-boy": [349.23, 392.00],   // 朝氣少年 F4 -> G4
        "npc-playground-girl": [392.00, 440.00], // 輕快活力 G4 -> A4
        "npc-cleaner": [349.23, 440.00]
      };
      const [n1, n2] = profiles[npcId] || [329.63, 392.00];
      this.playTone(n1, 0.24, "sine", 0.045, 0);
      this.playTone(n1 * 0.5, 0.22, "sine", 0.015, 0);
      this.playTone(n2, 0.30, "sine", 0.042, 0.09);
    }

    /**
     * 極輕柔的翻頁文字微聲（固定柔和低音量，不模仿語音跳動）
     */
    playSoftTextTick() {
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== "running" || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1100, now);
      filter.Q.setValueAtTime(1.5, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0004, now);
      gain.gain.linearRampToValueAtTime(0.012, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.032);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain || ctx.destination);
      src.start(now);
      src.stop(now + 0.035);
    }

    playItemUse() {
      this.playTone(523.25, 0.12, "triangle", 0.06, 0);
      this.playTone(659.25, 0.14, "sine", 0.065, 0.06);
      this.playTone(783.99, 0.22, "sine", 0.07, 0.12);
    }

    playItemGet() {
      this.playTone(587.33, 0.12, "sine", 0.065, 0);
      this.playTone(783.99, 0.14, "sine", 0.065, 0.07);
      this.playTone(1046.5, 0.24, "sine", 0.075, 0.14);
    }

    playCorrect() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.19, "sine", 0.085, idx * 0.085);
      });
    }

    playWrong() {
      this.playTone(330, 0.13, "sine", 0.055, 0);
      this.playTone(277.18, 0.17, "sine", 0.05, 0.09);
    }

    playStamp() {
      this.playCorrect();
    }

    playAllClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.24, "sine", 0.09, idx * 0.1);
      });
    }
  }

  window.JingSiGame.sound = new SoundEngine();
})();
