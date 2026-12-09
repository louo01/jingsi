window.JingSiGame = window.JingSiGame || {};

(() => {
  // 音高對照表 (Hz)
  const N = {
    G2: 98.00, A2: 110.00, B2: 123.47,
    C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
    C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
    C6: 1046.50, D6: 1174.66
  };

  /**
   * 將完整歌曲段落（Intro / A1 / A2 / B1 / B2 / Bridge / Reprise / Outro）展開為連續步進樂譜
   * 每小節 8 拍（八分音符），8 個段落共 256 拍（約 68～76 秒完整一首歌再自然循環）
   */
  function buildSong(sections) {
    const melody = [];
    const bass = [];
    const chords = {};
    const arp = [];
    const styles = [];

    const arpPatterns = {
      intro: { steps: [0, 2, 4, 6], order: [0, 1, 2, 1], vol: 0.012, dur: 1.8 },
      verse: { steps: [1, 3, 5, 7], order: [0, 1, 2, 1], vol: 0.013, dur: 1.7 },
      chorus: { steps: [0, 1, 2, 3, 4, 5, 6, 7], order: [0, 1, 2, 1, 2, 1, 0, 1], vol: 0.015, dur: 1.55 },
      bridge: { steps: [0, 3, 6], order: [0, 2, 1], vol: 0.011, dur: 2.1 },
      reprise: { steps: [0, 2, 4, 6], order: [0, 1, 2, 1], vol: 0.014, dur: 1.85 },
      outro: { steps: [0, 4], order: [0, 2], vol: 0.010, dur: 2.6 }
    };

    let cursor = 0;
    for (const sec of sections) {
      const style = sec.style || "verse";
      const pat = arpPatterns[style] || arpPatterns.verse;

      for (const bar of sec.bars) {
        const isSplitChord = Array.isArray(bar.c[0]);
        const c1 = isSplitChord ? bar.c[0] : bar.c;
        const c2 = isSplitChord ? bar.c[1] : bar.c;

        chords[cursor] = { notes: c1, durSteps: isSplitChord ? 3.8 : 7.4 };
        if (isSplitChord) {
          chords[cursor + 4] = { notes: c2, durSteps: 3.8 };
        }

        for (let i = 0; i < 8; i++) {
          melody.push(bar.m[i] || 0);
          bass.push(bar.b[i] || 0);
          styles.push(style);

          const activeChord = i < 4 ? c1 : c2;
          const pIdx = pat.steps.indexOf(i);
          if (pIdx !== -1 && activeChord && activeChord.length) {
            const noteIdx = pat.order[pIdx % pat.order.length] % activeChord.length;
            arp.push({
              freq: activeChord[noteIdx],
              vol: pat.vol,
              durSteps: pat.dur
            });
          } else {
            arp.push(null);
          }
        }
        cursor += 8;
      }
    }

    // 自動計算每個主旋律音符與貝斯音符的自然延音長度（遇下一個音符或最多 4.5 拍收尾）
    const computeDurations = (arr, maxHold) => {
      const len = arr.length;
      const durs = new Array(len).fill(0);
      for (let i = 0; i < len; i++) {
        if (!arr[i]) continue;
        let hold = 1;
        while (hold < maxHold && arr[(i + hold) % len] === 0) {
          hold++;
        }
        durs[i] = Math.max(1.25, hold * 0.94);
      }
      return durs;
    };

    return {
      length: melody.length,
      melody,
      melodyDur: computeDurations(melody, 4.5),
      bass,
      bassDur: computeDurations(bass, 4),
      chords,
      arp,
      styles
    };
  }

  // 全場景分為「學校、家裡、戶外」三大區完整樂曲（保留原曲調與風格，編織為前奏→主歌→副歌→橋段→再現→尾奏）
  const TRACKS = {
    school: {
      name: "校園書香慢步曲",
      stepMs: 265,
      timbre: "school",
      leadVol: 0.064,
      ...buildSong([
        // 1. Intro：晨光灑落圖書館的輕柔序曲
        {
          style: "intro",
          bars: [
            { m: [0, 0, N.E5, 0, N.G5, 0, 0, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [0, 0, N.D5, 0, N.G5, 0, 0, 0], b: [N.B2, 0, 0, 0, N.G3, 0, 0, 0], c: [N.D4, N.G4, N.B4] },
            { m: [0, 0, N.C5, 0, N.E5, 0, 0, 0], b: [N.A2, 0, 0, 0, N.E3, 0, 0, 0], c: [N.C4, N.E4, N.A4] },
            { m: [N.D5, 0, N.C5, 0, N.B4, 0, 0, 0], b: [N.F3, 0, 0, 0, N.G3, 0, 0, 0], c: [[N.F4, N.A4, N.E5], [N.D4, N.G4, N.B4]] }
          ]
        },
        // 2. A1：原版經典主歌（保留熟悉旋律）
        {
          style: "verse",
          bars: [
            { m: [N.E5, 0, N.D5, 0, N.C5, 0, N.G4, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, 0, 0], b: [N.B3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.D4, N.G4, N.B4] },
            { m: [N.E5, 0, N.C5, 0, N.A4, 0, N.C5, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.C4, N.E4, N.A4] },
            { m: [N.D5, 0, N.C5, N.B4, N.C5, 0, 0, 0], b: [N.F3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.F4, N.A4, N.E5] }
          ]
        },
        // 3. A2：主歌承接與呼應樂句
        {
          style: "verse",
          bars: [
            { m: [N.E5, 0, N.D5, 0, N.C5, 0, N.E5, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.G5, 0, N.E5, 0, N.D5, 0, 0, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] },
            { m: [N.C5, 0, N.D5, 0, N.E5, 0, N.F5, 0], b: [N.A3, 0, 0, 0, N.F3, 0, 0, 0], c: [[N.C4, N.E4, N.A4], [N.F4, N.A4, N.C5]] },
            { m: [N.E5, 0, N.C5, 0, N.D5, 0, 0, 0], b: [N.D3, 0, 0, 0, N.G3, 0, 0, 0], c: [[N.D4, N.F4, N.C5], [N.D4, N.G4, N.B4]] }
          ]
        },
        // 4. B1：溫柔開闊副歌
        {
          style: "chorus",
          bars: [
            { m: [N.A5, 0, N.G5, 0, N.E5, 0, N.F5, 0], b: [N.F3, 0, 0, 0, N.C4, 0, 0, 0], c: [N.F4, N.A4, N.E5] },
            { m: [N.G5, 0, N.D5, 0, N.B4, 0, N.D5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.D4, N.G4, N.B4] },
            { m: [N.E5, 0, N.G5, 0, N.A5, 0, N.G5, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.B4] },
            { m: [N.E5, 0, N.C5, 0, N.A4, 0, 0, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.C4, N.E4, N.A4] }
          ]
        },
        // 5. B2：副歌延續與暖意收束
        {
          style: "chorus",
          bars: [
            { m: [N.F5, 0, N.E5, 0, N.D5, 0, N.C5, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.F4, N.C5] },
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, N.F5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.D4, N.G4, N.B4] },
            { m: [N.E5, 0, N.D5, 0, N.C5, 0, N.A4, 0], b: [N.E3, 0, 0, 0, N.A3, 0, 0, 0], c: [[N.E4, N.G4, N.B4], [N.C4, N.E4, N.A4]] },
            { m: [N.D5, 0, N.E5, 0, N.C5, 0, 0, 0], b: [N.F3, 0, N.G3, 0, N.C3, 0, 0, 0], c: [[N.F4, N.A4, N.C5], [N.C4, N.E4, N.G4]] }
          ]
        },
        // 6. C：書桌前靜思橋段
        {
          style: "bridge",
          bars: [
            { m: [N.A4, 0, N.C5, 0, N.E5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.C4, N.E4, N.A4] },
            { m: [N.B4, 0, N.D5, 0, N.E5, 0, 0, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.B4] },
            { m: [N.F5, 0, N.E5, 0, N.C5, 0, N.A4, 0], b: [N.F3, 0, 0, 0, N.C4, 0, 0, 0], c: [N.F4, N.A4, N.E5] },
            { m: [N.B4, 0, N.C5, 0, N.D5, 0, 0, 0], b: [N.D3, 0, 0, 0, N.G3, 0, 0, 0], c: [[N.D4, N.F4, N.A4], [N.D4, N.G4, N.B4]] }
          ]
        },
        // 7. A3：主題親切再現
        {
          style: "reprise",
          bars: [
            { m: [N.E5, 0, N.D5, 0, N.C5, 0, N.G4, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, 0, 0], b: [N.B3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.D4, N.G4, N.B4] },
            { m: [N.E5, 0, N.C5, 0, N.A4, 0, N.C5, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.C4, N.E4, N.A4] },
            { m: [N.D5, 0, N.E5, 0, N.C5, 0, 0, 0], b: [N.F3, 0, N.G3, 0, N.C3, 0, 0, 0], c: [[N.F4, N.A4, N.E5], [N.C4, N.E4, N.G4]] }
          ]
        },
        // 8. Outro：餘韻與銜接回前奏
        {
          style: "outro",
          bars: [
            { m: [N.A4, 0, N.C5, 0, N.F5, 0, 0, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.F4, N.C5] },
            { m: [N.E5, 0, N.D5, 0, N.B4, 0, 0, 0], b: [N.G3, 0, 0, 0, N.D3, 0, 0, 0], c: [N.D4, N.G4, N.B4] },
            { m: [N.C5, 0, 0, 0, N.G4, 0, 0, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [0, 0, N.E5, 0, N.D5, 0, 0, 0], b: [N.F3, 0, 0, 0, N.G3, 0, 0, 0], c: [[N.F4, N.A4, N.C5], [N.D4, N.G4, N.B4]] }
          ]
        }
      ])
    },
    home: {
      name: "溫暖居家八音盒",
      stepMs: 295,
      timbre: "home",
      leadVol: 0.066,
      ...buildSong([
        // 1. Intro：八音盒輕緩旋開的序曲
        {
          style: "intro",
          bars: [
            { m: [0, 0, N.G4, 0, N.B4, 0, N.D5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [N.E5, 0, 0, 0, N.B4, 0, 0, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] },
            { m: [N.C5, 0, N.E5, 0, N.G5, 0, 0, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.Fs5, 0, N.D5, 0, N.A4, 0, 0, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.C5] }
          ]
        },
        // 2. A1：原版溫馨八音盒主歌
        {
          style: "verse",
          bars: [
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, N.Fs5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [N.E5, 0, N.B4, 0, N.D5, 0, 0, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] },
            { m: [N.C5, 0, N.E5, 0, N.G5, 0, N.E5, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.D5, 0, N.A4, 0, N.G4, 0, 0, 0], b: [N.D3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.D4, N.Fs4, N.C5] }
          ]
        },
        // 3. A2：家常對話般的回答樂句
        {
          style: "verse",
          bars: [
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, N.A5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [N.Fs5, 0, N.D5, 0, N.B4, 0, 0, 0], b: [N.B3, 0, 0, 0, N.Fs3, 0, 0, 0], c: [N.D4, N.Fs4, N.B4] },
            { m: [N.E5, 0, N.G5, 0, N.E5, 0, N.C5, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.D5, 0, N.E5, 0, N.D5, 0, 0, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.G4, N.C5] }
          ]
        },
        // 4. B1：暖燈陪伴副歌
        {
          style: "chorus",
          bars: [
            { m: [N.G5, 0, N.E5, 0, N.C5, 0, N.E5, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.Fs5, 0, N.D5, 0, N.A4, 0, N.D5, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.C5] },
            { m: [N.D5, 0, N.Fs5, 0, N.A5, 0, N.Fs5, 0], b: [N.B2, 0, 0, 0, N.Fs3, 0, 0, 0], c: [N.D4, N.Fs4, N.B4] },
            { m: [N.E5, 0, N.B4, 0, N.G4, 0, 0, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] }
          ]
        },
        // 5. B2：微笑歸位副歌第二段
        {
          style: "chorus",
          bars: [
            { m: [N.C5, 0, N.E5, 0, N.A5, 0, N.G5, 0], b: [N.A2, 0, 0, 0, N.E3, 0, 0, 0], c: [N.C4, N.E4, N.A4] },
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.C5, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.C5] },
            { m: [N.B4, 0, N.D5, 0, N.E5, 0, N.G5, 0], b: [N.B2, 0, 0, 0, N.E3, 0, 0, 0], c: [[N.D4, N.Fs4, N.B4], [N.E4, N.G4, N.B4]] },
            { m: [N.E5, 0, N.Fs5, 0, N.G5, 0, 0, 0], b: [N.A2, 0, N.D3, 0, N.G3, 0, 0, 0], c: [[N.C4, N.E4, N.A4], [N.G4, N.B4, N.D5]] }
          ]
        },
        // 6. C：柔和搖籃橋段
        {
          style: "bridge",
          bars: [
            { m: [N.E5, 0, N.B4, 0, N.G4, 0, N.B4, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] },
            { m: [N.D5, 0, N.Fs5, 0, N.D5, 0, 0, 0], b: [N.B2, 0, 0, 0, N.Fs3, 0, 0, 0], c: [N.D4, N.Fs4, N.B4] },
            { m: [N.C5, 0, N.G4, 0, N.E5, 0, N.C5, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.A4, 0, N.C5, 0, N.D5, 0, 0, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.C5] }
          ]
        },
        // 7. A3：原主題溫暖再現
        {
          style: "reprise",
          bars: [
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, N.Fs5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [N.E5, 0, N.B4, 0, N.D5, 0, 0, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] },
            { m: [N.C5, 0, N.E5, 0, N.G5, 0, N.E5, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.D5, 0, N.Fs5, 0, N.G5, 0, 0, 0], b: [N.D3, 0, 0, 0, N.G3, 0, 0, 0], c: [[N.D4, N.Fs4, N.C5], [N.G4, N.B4, N.D5]] }
          ]
        },
        // 8. Outro：八音盒悠緩停駐再續
        {
          style: "outro",
          bars: [
            { m: [N.E5, 0, N.D5, 0, N.C5, 0, 0, 0], b: [N.C3, 0, 0, 0, N.G3, 0, 0, 0], c: [N.C4, N.E4, N.B4] },
            { m: [N.D5, 0, N.A4, 0, N.Fs4, 0, 0, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.C5] },
            { m: [N.G4, 0, 0, 0, N.B4, 0, 0, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [0, 0, N.D5, 0, N.A4, 0, 0, 0], b: [N.C3, 0, 0, 0, N.D3, 0, 0, 0], c: [[N.C4, N.E4, N.G4], [N.D4, N.Fs4, N.A4]] }
          ]
        }
      ])
    },
    outdoor: {
      name: "戶外微風田園曲",
      stepMs: 280,
      timbre: "outdoor",
      leadVol: 0.064,
      ...buildSong([
        // 1. Intro：微風輕拂草地的清晨序曲
        {
          style: "intro",
          bars: [
            { m: [0, 0, N.A4, 0, N.D5, 0, N.Fs5, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.A4] },
            { m: [N.E5, 0, 0, 0, N.B4, 0, 0, 0], b: [N.B2, 0, 0, 0, N.Fs3, 0, 0, 0], c: [N.B3, N.D4, N.Fs4] },
            { m: [N.D5, 0, N.E5, 0, N.Fs5, 0, 0, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.D5] },
            { m: [N.E5, 0, N.D5, 0, N.A4, 0, 0, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.A4, N.D5, N.E5] }
          ]
        },
        // 2. A1：原版田園五聲主歌
        {
          style: "verse",
          bars: [
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.A4, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.A4] },
            { m: [N.B4, 0, N.D5, 0, N.E5, 0, 0, 0], b: [N.B3, 0, 0, 0, N.Fs4, 0, 0, 0], c: [N.B3, N.D4, N.Fs4] },
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.B4, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.D5] },
            { m: [N.A4, 0, N.E5, 0, N.D5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.D3, 0, 0, 0], c: [N.A4, N.D5, N.E5] }
          ]
        },
        // 3. A2：晴朗步道的呼應樂句
        {
          style: "verse",
          bars: [
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.Fs5, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.Cs5] },
            { m: [N.A5, 0, N.Fs5, 0, N.E5, 0, 0, 0], b: [N.Fs3, 0, 0, 0, N.Cs4, 0, 0, 0], c: [N.A4, N.Cs5, N.E5] },
            { m: [N.D5, 0, N.E5, 0, N.Fs5, 0, N.A5, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [N.Fs5, 0, N.D5, 0, N.E5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.A4, N.D5, N.E5] }
          ]
        },
        // 4. B1：開闊藍天副歌
        {
          style: "chorus",
          bars: [
            { m: [N.G5, 0, N.Fs5, 0, N.D5, 0, N.B4, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.Fs5] },
            { m: [N.Cs5, 0, N.E5, 0, N.A5, 0, N.E5, 0], b: [N.A3, 0, 0, 0, N.E4, 0, 0, 0], c: [N.A4, N.Cs5, N.E5] },
            { m: [N.Fs5, 0, N.A5, 0, N.Fs5, 0, N.D5, 0], b: [N.Fs3, 0, 0, 0, N.Cs4, 0, 0, 0], c: [N.A4, N.Cs5, N.Fs5] },
            { m: [N.B4, 0, N.D5, 0, N.E5, 0, 0, 0], b: [N.B2, 0, 0, 0, N.Fs3, 0, 0, 0], c: [N.B3, N.D4, N.Fs4] }
          ]
        },
        // 5. B2：微風吹拂小鎮副歌第二段
        {
          style: "chorus",
          bars: [
            { m: [N.G5, 0, N.Fs5, 0, N.E5, 0, N.D5, 0], b: [N.E3, 0, 0, 0, N.B3, 0, 0, 0], c: [N.E4, N.G4, N.D5] },
            { m: [N.Cs5, 0, N.E5, 0, N.G5, 0, N.E5, 0], b: [N.A3, 0, 0, 0, N.E4, 0, 0, 0], c: [N.A4, N.Cs5, N.E5] },
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.B4, 0], b: [N.B3, 0, 0, 0, N.G3, 0, 0, 0], c: [[N.B3, N.D4, N.Fs4], [N.G4, N.B4, N.D5]] },
            { m: [N.A4, 0, N.E5, 0, N.D5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.D3, 0, 0, 0], c: [[N.A4, N.D5, N.E5], [N.D4, N.Fs4, N.A4]] }
          ]
        },
        // 6. C：樹蔭溪畔的寧靜橋段
        {
          style: "bridge",
          bars: [
            { m: [N.B4, 0, N.D5, 0, N.Fs5, 0, 0, 0], b: [N.B2, 0, 0, 0, N.Fs3, 0, 0, 0], c: [N.B3, N.D4, N.Fs4] },
            { m: [N.A4, 0, N.Cs5, 0, N.E5, 0, 0, 0], b: [N.Fs3, 0, 0, 0, N.Cs4, 0, 0, 0], c: [N.A4, N.Cs5, N.E5] },
            { m: [N.D5, 0, N.B4, 0, N.G4, 0, N.B4, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.D5] },
            { m: [N.A4, 0, N.D5, 0, N.E5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.A4, N.D5, N.E5] }
          ]
        },
        // 7. A3：原田園曲調悠然再現
        {
          style: "reprise",
          bars: [
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.A4, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.A4] },
            { m: [N.B4, 0, N.D5, 0, N.E5, 0, 0, 0], b: [N.B3, 0, 0, 0, N.Fs4, 0, 0, 0], c: [N.B3, N.D4, N.Fs4] },
            { m: [N.Fs5, 0, N.E5, 0, N.D5, 0, N.B4, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.D5] },
            { m: [N.A4, 0, N.Cs5, 0, N.D5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.D3, 0, 0, 0], c: [[N.A4, N.Cs5, N.E5], [N.D4, N.Fs4, N.A4]] }
          ]
        },
        // 8. Outro：陽光與微風漸緩的尾奏
        {
          style: "outro",
          bars: [
            { m: [N.B4, 0, N.D5, 0, N.G5, 0, 0, 0], b: [N.G3, 0, 0, 0, N.D4, 0, 0, 0], c: [N.G4, N.B4, N.D5] },
            { m: [N.Fs5, 0, N.E5, 0, N.Cs5, 0, 0, 0], b: [N.A3, 0, 0, 0, N.E3, 0, 0, 0], c: [N.A4, N.Cs5, N.E5] },
            { m: [N.D5, 0, 0, 0, N.A4, 0, 0, 0], b: [N.D3, 0, 0, 0, N.A3, 0, 0, 0], c: [N.D4, N.Fs4, N.A4] },
            { m: [0, 0, N.E5, 0, N.D5, 0, 0, 0], b: [N.G3, 0, 0, 0, N.A3, 0, 0, 0], c: [[N.G4, N.B4, N.D5], [N.A4, N.D5, N.E5]] }
          ]
        }
      ])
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
      this.bgmGain = null;
      this.bgmFilter = null;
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
        this.bgmGain = null;
        this.bgmFilter = null;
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

        // 背景音樂專用柔音濾波與音量匯流排（高頻更圓潤、答題時可柔和淡低）
        this.bgmFilter = this.ctx.createBiquadFilter();
        this.bgmFilter.type = "lowpass";
        this.bgmFilter.frequency.value = 2800;
        this.bgmFilter.Q.value = 0.6;
        this.bgmFilter.connect(this.masterGain);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = this.quizMode ? 0.55 : 1.0;
        this.bgmGain.connect(this.bgmFilter);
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

    playBgmVoice(freq, duration = 0.4, type = "sine", volume = 0.05, delay = 0, attack = 0.03) {
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== "running" || !freq) return;
      const now = ctx.currentTime + delay;
      const safeDur = Math.max(0.08, duration);
      const safeAttack = Math.min(attack, safeDur * 0.45);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(volume, now + safeAttack);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + safeDur);
      osc.connect(gain);
      gain.connect(this.bgmGain || this.masterGain || ctx.destination);
      osc.start(now);
      osc.stop(now + safeDur + 0.04);
    }

    playLeadVoice(freq, duration, timbre, volume) {
      if (timbre === "home") {
        // 溫暖八音盒：主音 + 輕柔泛音閃耀
        this.playBgmVoice(freq, duration, "sine", volume, 0, 0.015);
        this.playBgmVoice(freq * 2, duration * 0.48, "sine", volume * 0.20, 0, 0.012);
        this.playBgmVoice(freq * 3, duration * 0.25, "sine", volume * 0.045, 0, 0.01);
      } else if (timbre === "school") {
        // 校園書香木琴／柔和木管感：溫潤基頻 + 微三角泛音
        this.playBgmVoice(freq, duration, "sine", volume, 0, 0.032);
        this.playBgmVoice(freq, duration * 0.85, "triangle", volume * 0.18, 0, 0.04);
        this.playBgmVoice(freq * 2, duration * 0.45, "sine", volume * 0.12, 0, 0.025);
      } else {
        // 戶外田園微風笛韻：柔和呼吸起音 + 清新泛音
        this.playBgmVoice(freq, duration, "sine", volume, 0, 0.042);
        this.playBgmVoice(freq, duration * 0.9, "triangle", volume * 0.16, 0, 0.05);
        this.playBgmVoice(freq * 2, duration * 0.42, "sine", volume * 0.11, 0, 0.035);
      }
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

      const step = this.bgmStep % track.length;
      const stepSec = track.stepMs / 1000;
      const sectionStyle = track.styles[step] || "verse";
      const dynMap = {
        intro: 0.84,
        verse: 1.0,
        chorus: 1.08,
        bridge: 0.90,
        reprise: 1.0,
        outro: 0.82
      };
      const dyn = dynMap[sectionStyle] || 1.0;

      // 1. 主旋律（依樂句長短自動延音，呈現歌唱呼吸感）
      const leadNote = track.melody[step];
      if (leadNote) {
        const dur = stepSec * (track.melodyDur[step] || 1.9);
        this.playLeadVoice(leadNote, dur, track.timbre, track.leadVol * dyn);
      }

      // 2. 流動分解和弦／內聲部伴奏（依前奏／主歌／副歌／橋段調整疏密）
      const arpSpec = track.arp[step];
      if (arpSpec && arpSpec.freq) {
        const arpType = track.timbre === "home" ? "sine" : "triangle";
        const arpAtt = track.timbre === "home" ? 0.014 : 0.025;
        this.playBgmVoice(arpSpec.freq, stepSec * arpSpec.durSteps, arpType, arpSpec.vol, 0, arpAtt);
      }

      // 3. 暖色低音貝斯線
      const bassNote = track.bass[step];
      if (bassNote) {
        const bassDur = stepSec * (track.bassDur[step] || 2.8);
        this.playBgmVoice(bassNote, bassDur, "sine", 0.036 * dyn, 0, 0.035);
      }

      // 4. 柔和長音和弦鋪底（慢起音、長餘韻）
      const chordSpec = track.chords[step];
      if (chordSpec && chordSpec.notes) {
        const padVol = sectionStyle === "chorus" ? 0.018 : 0.014;
        const padDur = stepSec * chordSpec.durSteps;
        chordSpec.notes.forEach((cn, idx) => {
          this.playBgmVoice(cn, padDur, "sine", padVol, idx * 0.03, 0.14);
        });
      }

      this.bgmStep = (step + 1) % track.length;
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
      if (this.bgmGain && this.ctx) {
        const now = this.ctx.currentTime;
        const target = this.quizMode ? 0.55 : 1.0;
        try {
          this.bgmGain.gain.cancelScheduledValues(now);
          this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
          this.bgmGain.gain.linearRampToValueAtTime(target, now + 0.35);
        } catch {
          this.bgmGain.gain.value = target;
        }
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
