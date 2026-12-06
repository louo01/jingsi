window.JingSiGame = window.JingSiGame || {};

(() => {
  // 音高對照表 (Hz)
  const N = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
    C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50
  };

  // 8 種場景與答題模式的豐富 32 拍四聲部編曲（主旋律 + 和弦伴奏 + 貝斯線 + 節奏打擊）
  const TRACKS = {
    plaza: {
      name: "微笑廣場木琴晨曲",
      stepMs: 210,
      leadWave: "triangle",
      leadVol: 0.036,
      shaker: true,
      woodblock: true,
      // 32 steps (4小節 x 8拍): Fmaj7 - G6 - Em7 - Am7
      melody: [
        N.A4, 0, N.C5, N.E5, 0, N.D5, N.C5, N.A4,
        N.B4, 0, N.D5, N.G5, 0, N.E5, N.D5, 0,
        N.E5, N.G5, N.B4, 0, N.D5, N.E5, N.G5, 0,
        N.A5, 0, N.G5, N.E5, N.C5, 0, N.D5, 0
      ],
      bass: [
        N.F3, 0, 0, N.C4, 0, 0, N.F3, 0,
        N.G3, 0, 0, N.D4, 0, 0, N.G3, 0,
        N.E3, 0, 0, N.B3, 0, 0, N.E3, 0,
        N.A3, 0, 0, N.E3, N.G3, 0, N.C4, 0
      ],
      chords: {
        0: [N.F4, N.A4, N.E5],
        8: [N.G4, N.B4, N.D5],
        16: [N.E4, N.G4, N.D5],
        24: [N.A4, N.C5, N.E5]
      }
    },
    school: {
      name: "校園活力笛琴進行曲",
      stepMs: 185,
      leadWave: "sine",
      leadVol: 0.038,
      shaker: true,
      woodblock: true,
      // Cmaj7 - G/B - Am7 - Fmaj7
      melody: [
        N.E5, N.G5, 0, N.C5, N.D5, N.E5, 0, N.G5,
        N.D5, 0, N.B4, N.G4, N.A4, N.B4, N.D5, 0,
        N.C5, N.E5, 0, N.A4, N.B4, N.C5, N.E5, 0,
        N.F5, N.E5, N.D5, N.C5, N.B4, 0, N.G4, 0
      ],
      bass: [
        N.C3, 0, N.G3, 0, N.C3, 0, N.G3, 0,
        N.B3, 0, N.G3, 0, N.G3, 0, N.D4, 0,
        N.A3, 0, N.E3, 0, N.A3, 0, N.E4, 0,
        N.F3, 0, N.C4, 0, N.G3, 0, N.D4, 0
      ],
      chords: {
        0: [N.C4, N.E4, N.B4],
        8: [N.D4, N.G4, N.B4],
        16: [N.C4, N.E4, N.A4],
        24: [N.F4, N.A4, N.E5]
      }
    },
    playground: {
      name: "操場陽光跳躍節奏",
      stepMs: 165,
      leadWave: "triangle",
      leadVol: 0.034,
      shaker: true,
      woodblock: true,
      melody: [
        N.G5, 0, N.E5, N.G5, N.C6, 0, N.G5, 0,
        N.A5, N.G5, N.F5, N.E5, N.D5, 0, N.G4, 0,
        N.E5, 0, N.C5, N.E5, N.G5, 0, N.E5, N.C5,
        N.D5, N.E5, N.F5, N.D5, N.C5, 0, 0, 0
      ],
      bass: [
        N.C3, 0, N.G3, N.C4, N.C3, 0, N.G3, 0,
        N.F3, 0, N.C4, 0, N.G3, 0, N.D4, 0,
        N.A3, 0, N.E3, N.A3, N.E3, 0, N.G3, 0,
        N.F3, 0, N.G3, 0, N.C3, 0, N.G3, 0
      ],
      chords: {
        0: [N.C4, N.E4, N.G4],
        8: [N.F4, N.A4, N.C5],
        16: [N.A4, N.C5, N.E5],
        24: [N.F4, N.B4, N.D5]
      }
    },
    home: {
      name: "溫暖居家八音盒華爾滋",
      stepMs: 245,
      leadWave: "sine",
      leadVol: 0.04,
      shaker: false,
      woodblock: false,
      // 柔和的 Gmaj7 - Em7 - Cmaj7 - D7 溫暖家庭主題
      melody: [
        N.B4, N.D5, N.G5, 0, N.Fs5, N.D5, 0, 0,
        N.E5, N.G5, N.B4, 0, N.D5, N.B4, 0, 0,
        N.C5, N.E5, N.G5, 0, N.E5, N.C5, N.A4, 0,
        N.D5, 0, N.Fs4, N.A4, N.G4, 0, 0, 0
      ],
      bass: [
        N.G3, 0, 0, N.D4, 0, 0, N.G3, 0,
        N.E3, 0, 0, N.B3, 0, 0, N.E3, 0,
        N.C3, 0, 0, N.G3, 0, 0, N.A3, 0,
        N.D3, 0, 0, N.A3, N.G3, 0, 0, 0
      ],
      chords: {
        0: [N.G4, N.B4, N.Fs5],
        4: [N.B4, N.D5, N.G5],
        8: [N.E4, N.G4, N.D5],
        12: [N.G4, N.B4, N.E5],
        16: [N.C4, N.E4, N.B4],
        20: [N.E4, N.G4, N.C5],
        24: [N.D4, N.Fs4, N.C5],
        28: [N.G4, N.B4, N.D5]
      }
    },
    park: {
      name: "自然公園微風田園曲",
      stepMs: 215,
      leadWave: "sine",
      leadVol: 0.036,
      shaker: true,
      woodblock: false,
      // Dmaj7 / 五聲田園風：D E Fs A B
      melody: [
        N.Fs5, 0, N.E5, N.D5, N.A4, 0, N.B4, N.D5,
        N.E5, 0, N.Fs5, N.A5, 0, N.Fs5, N.E5, 0,
        N.B4, N.D5, N.Fs5, 0, N.E5, N.D5, N.B4, 0,
        N.A4, 0, N.E5, N.D5, N.D5, 0, 0, 0
      ],
      bass: [
        N.D3, 0, N.A3, 0, N.D3, 0, N.A3, 0,
        N.B3, 0, N.Fs4, 0, N.B3, 0, N.A3, 0,
        N.G3, 0, N.D4, 0, N.G3, 0, N.D4, 0,
        N.A3, 0, N.E4, 0, N.D3, 0, N.A3, 0
      ],
      chords: {
        0: [N.D4, N.Fs4, N.A4],
        8: [N.B3, N.D4, N.Fs4],
        16: [N.G4, N.B4, N.D5],
        24: [N.A4, N.D5, N.E5]
      }
    },
    shop: {
      name: "微笑市集輕快波薩曲",
      stepMs: 195,
      leadWave: "triangle",
      leadVol: 0.033,
      shaker: true,
      woodblock: true,
      melody: [
        N.A4, N.C5, 0, N.F5, 0, N.E5, N.D5, N.C5,
        N.Bb4, 0, N.D5, N.G5, 0, N.F5, N.D5, 0,
        N.C5, N.E5, 0, N.G5, 0, N.F5, N.E5, N.D5,
        N.C5, 0, N.A4, N.G4, N.F4, 0, 0, 0
      ],
      bass: [
        N.F3, 0, 0, N.C4, N.F3, 0, N.C4, 0,
        N.Bb3, 0, 0, N.F3, N.Bb3, 0, N.G3, 0,
        N.C3, 0, 0, N.G3, N.C3, 0, N.G3, 0,
        N.F3, 0, N.C4, 0, N.F3, 0, N.C4, 0
      ],
      chords: {
        0: [N.F4, N.A4, N.E5],
        6: [N.F4, N.A4, N.C5],
        8: [N.Bb4, N.D5, N.F5],
        14: [N.G4, N.Bb4, N.D5],
        16: [N.C4, N.E4, N.Bb4],
        24: [N.F4, N.A4, N.C5]
      }
    },
    mind: {
      name: "靜思蓮花星夜冥想曲",
      stepMs: 290,
      leadWave: "sine",
      leadVol: 0.036,
      shaker: false,
      woodblock: false,
      melody: [
        N.E5, 0, N.G5, 0, N.C5, 0, N.D5, 0,
        N.E5, 0, 0, N.B4, N.C5, 0, 0, 0,
        N.A4, 0, N.C5, 0, N.E5, 0, N.G5, 0,
        N.D5, 0, N.E5, 0, N.C5, 0, 0, 0
      ],
      bass: [
        N.C3, 0, 0, 0, N.G3, 0, 0, 0,
        N.A3, 0, 0, 0, N.E3, 0, 0, 0,
        N.F3, 0, 0, 0, N.C4, 0, 0, 0,
        N.G3, 0, 0, 0, N.C3, 0, 0, 0
      ],
      chords: {
        0: [N.C4, N.E4, N.B4],
        8: [N.A3, N.C4, N.E4, N.B4],
        16: [N.F4, N.A4, N.C5],
        24: [N.G4, N.C5, N.D5]
      }
    },
    quiz: {
      name: "靜思智慧闖關進行曲",
      stepMs: 175,
      leadWave: "triangle",
      leadVol: 0.034,
      shaker: true,
      woodblock: true,
      // 靈巧有趣的解題思考律動：Am7 - Dm7 - G7 - Cmaj7
      melody: [
        N.E5, 0, N.C5, N.E5, N.A5, 0, N.G5, N.E5,
        N.F5, 0, N.D5, N.F5, N.A5, 0, N.G5, 0,
        N.G5, N.F5, N.E5, N.D5, N.B4, 0, N.G4, N.B4,
        N.C5, 0, N.E5, N.G5, N.E5, 0, N.C5, 0
      ],
      bass: [
        N.A3, 0, N.E4, 0, N.A3, 0, N.E4, 0,
        N.D3, 0, N.A3, 0, N.D3, 0, N.A3, 0,
        N.G3, 0, N.D4, 0, N.G3, 0, N.B3, 0,
        N.C3, 0, N.G3, 0, N.C4, 0, N.G3, 0
      ],
      chords: {
        0: [N.A4, N.C5, N.E5],
        8: [N.D4, N.F4, N.A4, N.C5],
        16: [N.G4, N.B4, N.F5],
        24: [N.C4, N.E4, N.G4, N.B4]
      }
    }
  };

  /**
   * 溫馨箱庭音效 + 四聲部立體背景音樂合成器（純 Web Audio API）
   */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.enabled = true;
      this.bgmRunning = false;
      this.lastStepAt = 0;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.sceneZone = "plaza";
      this.quizMode = false;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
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

    getActiveTrackKey() {
      if (this.quizMode) return "quiz";
      return TRACKS[this.sceneZone] ? this.sceneZone : "plaza";
    }

    getCurrentTrackName() {
      return TRACKS[this.getActiveTrackKey()].name;
    }

    startBgm() {
      if (!this.enabled) return;
      this.bgmRunning = true;
      this.ensureContext();
      this.scheduleNextBgmTick();
    }

    playShaker(vol = 0.012) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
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
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.05);
    }

    scheduleNextBgmTick() {
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
      if (!this.enabled || !this.bgmRunning) return;

      const track = TRACKS[this.getActiveTrackKey()];
      const step = this.bgmStep % 32;

      // 1. 主旋律（含泛音與柔和包絡線）
      const leadNote = track.melody[step];
      if (leadNote) {
        const dur = (track.stepMs / 1000) * 1.45;
        this.playTone(leadNote, dur, track.leadWave, track.leadVol);
        this.playTone(leadNote * 2, dur * 0.5, "sine", track.leadVol * 0.18);
      }

      // 2. 暖色低音貝斯線
      const bassNote = track.bass[step];
      if (bassNote) {
        this.playTone(bassNote, (track.stepMs / 1000) * 1.7, "triangle", 0.024);
      }

      // 3. 柔和三和弦／七和弦伴奏鋪底
      const chordNotes = track.chords[step];
      if (chordNotes) {
        chordNotes.forEach((cn, idx) => {
          this.playTone(cn, (track.stepMs / 1000) * 3.1, "sine", 0.011, idx * 0.014);
        });
      }

      // 4. 輕快沙鈴與木魚打擊節奏
      if (track.shaker && step % 2 === 1) {
        this.playShaker(step % 4 === 3 ? 0.014 : 0.008);
      }
      if (track.woodblock && (step % 8 === 2 || step % 8 === 6)) {
        this.playTone(step % 8 === 2 ? 920 : 1120, 0.032, "sine", 0.012);
      }

      this.bgmStep += 1;
      this.bgmTimer = setTimeout(() => {
        this.scheduleNextBgmTick();
      }, track.stepMs);
    }

    setSceneMusic(zone) {
      const normalized = TRACKS[zone] ? zone : "plaza";
      if (this.sceneZone === normalized) return;
      this.sceneZone = normalized;
      if (this.enabled && this.bgmRunning && !this.quizMode) {
        this.bgmStep = 0;
        this.scheduleNextBgmTick();
      }
    }

    setQuizMusic(active) {
      const next = Boolean(active);
      if (this.quizMode === next) return;
      this.quizMode = next;
      if (this.enabled && this.bgmRunning) {
        this.bgmStep = 0;
        this.scheduleNextBgmTick();
      }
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
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    }

    playClick() {
      this.playTone(660, 0.06, "triangle", 0.075);
      this.playTone(880, 0.07, "triangle", 0.06, 0.03);
    }

    playDiscover() {
      this.playTone(587.33, 0.09, "triangle", 0.07, 0);
      this.playTone(783.99, 0.12, "triangle", 0.07, 0.07);
    }

    playStep() {
      const now = performance.now();
      if (now - this.lastStepAt < 250) return;
      this.lastStepAt = now;
      const pitch = 195 + Math.random() * 55;
      this.playTone(pitch, 0.04, "sine", 0.022);
    }

    playVoiceBlip() {
      const base = 460 + Math.random() * 240;
      this.playTone(base, 0.042, "triangle", 0.036);
    }

    playCorrect() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.17, "triangle", 0.09, idx * 0.075);
      });
    }

    playWrong() {
      this.playTone(330, 0.12, "sine", 0.06, 0);
      this.playTone(277.18, 0.16, "sine", 0.055, 0.09);
    }

    playStamp() {
      this.playCorrect();
    }

    playAllClear() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.22, "triangle", 0.1, idx * 0.09);
      });
    }
  }

  window.JingSiGame.sound = new SoundEngine();
})();
