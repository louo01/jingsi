window.JingSiGame = window.JingSiGame || {};

(() => {
  /**
   * 3D 療癒箱庭風格高飽和暖彩程序化紋理產生器
   */
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function createACGrassTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#5fb84c";
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const odd = (y / 32) % 2;
        const px = x + odd * 16;
        ctx.fillStyle = "rgba(82, 166, 66, 0.55)";
        ctx.beginPath();
        ctx.moveTo(px, y + 4);
        ctx.quadraticCurveTo(px + 9, y + 14, px + 7, y + 19);
        ctx.quadraticCurveTo(px, y + 21, px - 7, y + 19);
        ctx.quadraticCurveTo(px - 9, y + 14, px, y + 4);
        ctx.fill();
      }
    }
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(122, 206, 98, 0.35)" : "rgba(62, 134, 48, 0.25)";
      ctx.beginPath();
      ctx.arc((i * 73) % 256, (i * 137) % 256, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 16);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createStonePathTexture(repeatX = 1, repeatY = 1) {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#d9be92";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#b89662";
    ctx.lineWidth = 2.5;
    for (let y = 4; y < 128; y += 32) {
      const off = (y / 32) % 2 ? 16 : 0;
      for (let x = 4 - off; x < 128; x += 34) {
        ctx.beginPath();
        ctx.roundRect(x, y, 28, 24, 7);
        const pick = (Math.abs(x) + y) % 5;
        ctx.fillStyle = pick === 0 ? "#edd5aa" : pick === 1 ? "#e2c38f" : "#d8b780";
        ctx.fill();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSchoolFloorTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f4e3c6";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#e6cfa8";
    for (let y = 0; y < 128; y += 32) {
      ctx.fillRect(0, y, 128, 2);
      const off = (y / 32) % 2 ? 32 : 0;
      for (let x = off; x < 128; x += 64) {
        ctx.fillRect(x, y, 2, 32);
      }
    }
    // 淡淡木質細紋點綴
    ctx.fillStyle = "rgba(198, 160, 110, 0.14)";
    for (let y = 8; y < 128; y += 16) {
      ctx.fillRect(0, y, 128, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 8);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCheckerTileTexture(colA = "#f8fafc", colB = "#dbeafe", repX = 4, repY = 4) {
    const c = makeCanvas(64, 64);
    const ctx = c.getContext("2d");
    ctx.fillStyle = colA;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = colB;
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillRect(32, 32, 32, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createHomeFloorTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#edd3b0";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#d9b78b";
    for (let y = 0; y < 128; y += 24) {
      ctx.fillRect(0, y, 128, 2);
    }
    for (let x = 0; x < 128; x += 64) {
      ctx.fillRect(x, 0, 2, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 6);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWoodTexture() {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#9c6234";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#7d4b23";
    for (let y = 0; y < 128; y += 16) {
      ctx.fillRect(0, y, 128, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWaterTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#299ec9";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const x = (i * 53) % 230 + 12;
      const y = (i * 89) % 230 + 12;
      ctx.beginPath();
      ctx.arc(x, y, 14 + (i % 3) * 6, 0.2, 2.1);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  window.JingSiGame.Textures3D = {
    createACGrassTexture,
    createStonePathTexture,
    createSchoolFloorTexture,
    createCheckerTileTexture,
    createHomeFloorTexture,
    createWoodTexture,
    createWaterTexture
  };
})();
