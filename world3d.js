window.JingSiGame = window.JingSiGame || {};

(() => {
  const {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    SCHOOL_BOUNDS,
    PLAYGROUND_BOUNDS,
    HOME_BOUNDS,
    PARK_BOUNDS,
    SHOP_BOUNDS,
    SCHOOL_WALL_SEGMENTS,
    HOME_WALL_SEGMENTS,
    PARK_FENCE_SEGMENTS,
    SHOP_BUILDING_RECT,
    LOTUS_DROPS,
    TREES,
    FLOWERS,
    SCENARIO_STATIONS,
    NPCS,
    APHORISMS,
    Textures3D,
    Characters3D
  } = window.JingSiGame;

  const APHORISM_MAP = new Map((APHORISMS || []).map((a) => [a.id, a]));

  const S = 0.04; // 25px = 1 三維公尺

  function mat(color, roughness = 0.78, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, ...extra });
  }

  function addBox(parent, w, h, d, x, y, z, color, roughness = 0.78, extra = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, roughness, extra));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addCyl(parent, rt, rb, h, x, y, z, color, seg = 16) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function addSphere(parent, r, x, y, z, color) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  /**
   * 《靜思語 3D 生活大冒險》動物森友會風格 3D 箱庭引擎
   */
  class World3DRenderer {
    constructor(canvas, minimapCanvas) {
      this.canvas = canvas;
      this.minimapCanvas = minimapCanvas;
      this.mctx = minimapCanvas.getContext("2d");

      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.96;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xcff3f9);
      this.scene.fog = new THREE.Fog(0xdaf5ee, 50, 114);

      this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 160);
      this.camTarget = new THREE.Vector3();
      this.raycaster = new THREE.Raycaster();
      this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

      this.schoolRoofFade = 1;
      this.homeRoofFade = 1;
      this.animatedProps = { ducks: [], butterflies: [], lotuses: [] };
      this.dropMeshes = new Map();
      this.villagerMeshes = new Map();
      this.npcSprites = new Map();
      this.stationSprites = new Map();
      this.stationRing = null;
      this.approachRing = null;
      this.targetMarker = null;
      this.emoteSprite = null;
      this.activeEmoteKey = null;
      this.currentAvatarStyle = "boy";

      this.camDistZ = 12.6;
      this.camHeightY = 7.6;
      this.setupLighting();
      this.buildSkyBackdrop();
      this.buildTerrainAndPaths();
      this.buildTreesAndFlowers();
      this.buildBuildingsAndLandmarks();
      this.buildStations3D();
      this.buildCharacters();
      this.resize(window.innerWidth, window.innerHeight);
    }

    resize(w, h) {
      const aspect = w / Math.max(1, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.camera.aspect = aspect;
      // 直向手機與平板自動調整垂直視野與視距，避免主角左右或家具被裁切
      this.camera.fov = aspect < 1 ? Math.min(64, 40 / Math.max(0.62, aspect * 1.15)) : 40;
      this.camDistZ = aspect < 0.78 ? 14.2 : 12.6;
      this.camHeightY = aspect < 0.78 ? 8.3 : 7.6;
      this.camera.updateProjectionMatrix();
    }

    setupLighting() {
      const hemi = new THREE.HemisphereLight(0xfffbe8, 0x6cb85b, 0.68);
      this.scene.add(hemi);

      this.sunLight = new THREE.DirectionalLight(0xfff4d0, 0.84);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      const d = 28;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 80;
      this.sunLight.shadow.bias = -0.0005;
      this.scene.add(this.sunLight);
      this.scene.add(this.sunLight.target);
    }

    buildSkyBackdrop() {
      const skyGeo = new THREE.SphereGeometry(125, 24, 16);
      const canvas = document.createElement("canvas");
      canvas.width = 16;
      canvas.height = 128;
      const ctx = canvas.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "#6fd1ff");
      g.addColorStop(0.45, "#b7ecff");
      g.addColorStop(0.55, "#e2f8f1");
      g.addColorStop(1, "#98dd7e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 16, 128);
      const tex = new THREE.CanvasTexture(canvas);
      tex.encoding = THREE.sRGBEncoding;
      const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
      sky.position.set(WORLD_WIDTH * S * 0.5, 0, WORLD_HEIGHT * S * 0.5);
      this.scene.add(sky);
    }

    buildTerrainAndPaths() {
      const grassTex = Textures3D.createACGrassTexture();
      const stoneTex = Textures3D.createStonePathTexture();
      const woodTex = Textures3D.createWoodTexture();
      const waterTex = Textures3D.createWaterTexture();

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(290, 250),
        new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(WORLD_WIDTH * S * 0.5, 0, WORLD_HEIGHT * S * 0.5);
      ground.receiveShadow = true;
      this.scene.add(ground);

      const pathMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.85 });
      const addPathSeg = (x1, y1, x2, y2, wPx = 82) => {
        const dx = (x2 - x1) * S;
        const dz = (y2 - y1) * S;
        const len = Math.hypot(dx, dz) + wPx * S * 0.85;
        const w = wPx * S;
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, w), pathMat);
        m.position.set(((x1 + x2) * 0.5) * S, 0.025, ((y1 + y2) * 0.5) * S);
        m.rotation.y = -Math.atan2(dz, dx);
        m.receiveShadow = true;
        this.scene.add(m);
      };

      // 主要石板路網連接：學校（左上）、操場（中上）、溫暖的家（右上朝南）、商店（左下）、公園（右下）、中央廣場
      addPathSeg(710, 860, 710, 1080, 88);
      addPathSeg(510, 1080, 2320, 1080, 88);
      addPathSeg(510, 1080, 510, 1520, 82);
      addPathSeg(1245, 520, 1600, 520, 78);
      addPathSeg(1600, 520, 1600, 1080, 76);
      // 溫暖的家寬敞正門朝南大道（直通中央大道，正門一眼可見！）
      addPathSeg(2320, 860, 2320, 1080, 110);
      // 自然公園北門與西門步道
      addPathSeg(2240, 1080, 2240, 1500, 78);
      addPathSeg(1620, 1560, 2240, 1560, 76);
      addPathSeg(1380, 1080, 1380, 960, 74);
      addPathSeg(1380, 1080, 1380, 1560, 74);
      addPathSeg(1380, 1560, 1620, 1560, 74);

      // 中央微笑廣場
      const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.5, 0.06, 32), pathMat);
      plaza.position.set(1380 * S, 0.03, 1080 * S);
      plaza.receiveShadow = true;
      this.scene.add(plaza);

      // 廣場蓮花徽章
      const emblem = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.07, 20), mat(0x4fb872));
      emblem.position.set(1380 * S, 0.035, 1080 * S);
      this.scene.add(emblem);
      const innerEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 16), mat(0xf472b6));
      innerEmblem.position.set(1380 * S, 0.04, 1080 * S);
      this.scene.add(innerEmblem);

      // 校門口斑馬線
      for (let cx = 685; cx <= 755; cx += 16) {
        addBox(this.scene, 0.36, 0.06, 1.0, cx * S, 0.035, 945 * S, 0xfffdf6);
      }

      // 學校操場紅土跑道 + 綠色草皮內場
      const pgX = (PLAYGROUND_BOUNDS.x + PLAYGROUND_BOUNDS.w * 0.5) * S;
      const pgZ = (PLAYGROUND_BOUNDS.y + PLAYGROUND_BOUNDS.h * 0.5) * S;
      const trackOuter = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.04, 32), mat(0xd96b4e, 0.88));
      trackOuter.scale.set(1.1, 1, 1.28);
      trackOuter.position.set(pgX, 0.025, pgZ);
      trackOuter.receiveShadow = true;
      const trackInner = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.05, 32), mat(0x5fb84c, 0.9));
      trackInner.scale.set(1.05, 1, 1.25);
      trackInner.position.set(pgX, 0.03, pgZ);
      trackInner.receiveShadow = true;
      this.scene.add(trackOuter, trackInner);

      // 操場練習腳踏車小道具
      const bikeGroup = new THREE.Group();
      bikeGroup.position.set(1600 * S, 0, 360 * S);
      for (const wx of [-0.45, 0.45]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 18), mat(0x334155));
        wheel.position.set(wx, 0.3, 0);
        bikeGroup.add(wheel);
      }
      addBox(bikeGroup, 0.95, 0.08, 0.08, 0, 0.48, 0, 0x3b82f6);
      addBox(bikeGroup, 0.08, 0.45, 0.08, 0.36, 0.65, 0, 0x94a3b8);
      addBox(bikeGroup, 0.08, 0.08, 0.48, 0.36, 0.86, 0, 0x1e293b);
      this.scene.add(bikeGroup);

      // 保健室病床與十字標誌（設於學校東南角許護理師阿姨旁）
      const nurseDecor = new THREE.Group();
      nurseDecor.position.set(1170 * S, 0, 680 * S);
      addBox(nurseDecor, 2.0, 0.5, 1.2, 0, 0.3, 0, 0xffffff);
      addBox(nurseDecor, 0.42, 0.18, 0.95, -0.7, 0.62, 0, 0x93c5fd);
      addBox(nurseDecor, 0.85, 0.85, 0.18, 0.4, 1.35, -0.9, 0xffffff);
      addBox(nurseDecor, 0.5, 0.14, 0.22, 0.4, 1.35, -0.88, 0xef4444);
      addBox(nurseDecor, 0.14, 0.5, 0.22, 0.4, 1.35, -0.88, 0xef4444);
      this.scene.add(nurseDecor);

      // 自然公園生態小池塘（位於右下區 x: 2470, y: 1710）+ 小木橋 + 游動小鴨
      const pondX = 2470 * S;
      const pondZ = 1710 * S;
      const shore = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.2, 0.04, 28), mat(0xebdab4, 0.95));
      shore.scale.set(1.1, 1, 0.85);
      shore.position.set(pondX, 0.02, pondZ);
      shore.receiveShadow = true;
      const pond = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.4, 0.06, 28),
        new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.25, metalness: 0.1 })
      );
      pond.scale.set(1.1, 1, 0.85);
      pond.position.set(pondX, 0.035, pondZ);
      this.scene.add(shore, pond);

      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.22, 2.2),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      bridge.position.set(2355 * S, 0.14, 1695 * S);
      bridge.castShadow = true;
      bridge.receiveShadow = true;
      this.scene.add(bridge);

      for (const [dx, dz] of [[2460, 1695], [2500, 1730]]) {
        const duck = new THREE.Group();
        duck.position.set(dx * S, 0.12, dz * S);
        addSphere(duck, 0.2, 0, 0.06, 0, 0xffd43b);
        addSphere(duck, 0.13, 0.15, 0.22, 0, 0xffd43b);
        addBox(duck, 0.1, 0.05, 0.08, 0.27, 0.21, 0, 0xff7b29);
        this.scene.add(duck);
        this.animatedProps.ducks.push({ mesh: duck, baseX: dx * S, baseZ: dz * S });
      }

      // 露珠好話點
      for (const drop of LOTUS_DROPS) {
        const g = new THREE.Group();
        g.position.set(drop.x * S, 0, drop.y * S);
        const glow = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.48, 20),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.05;
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28, 0),
          mat(0x60a5fa, 0.25, { emissive: 0x3b82f6, emissiveIntensity: 0.35 })
        );
        orb.position.y = 0.65;
        g.add(glow, orb);
        this.scene.add(g);
        this.dropMeshes.set(drop.id, { group: g, orb });
      }
    }

    buildTreesAndFlowers() {
      const trunkMat = mat(0x8d5b34, 0.88);
      for (const t of TREES) {
        const g = new THREE.Group();
        g.position.set(t.x * S, 0, t.y * S);
        g.scale.setScalar(t.scale);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 1.35, 10), trunkMat);
        trunk.position.y = 0.68;
        trunk.castShadow = true;
        g.add(trunk);

        const leafColor = t.kind === "sakura" ? 0xff9ec4 : t.kind === "golden" ? 0xa3d94e : 0x3fa35b;
        const leafMat = mat(leafColor, 0.72);
        for (const [cx, cy, cz, r] of [
          [0, 2.05, 0, 1.05],
          [-0.62, 1.72, 0.28, 0.74],
          [0.62, 1.72, 0.24, 0.74],
          [0, 1.78, -0.52, 0.76]
        ]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), leafMat);
          puff.position.set(cx, cy, cz);
          puff.castShadow = true;
          puff.receiveShadow = true;
          g.add(puff);
        }

        if (t.fruit) {
          const fColor = t.fruit === "apple" ? 0xf24b4b : 0xff9829;
          const fMat = mat(fColor, 0.45);
          for (const [fx, fy, fz] of [[-0.5, 1.65, 0.72], [0.46, 1.85, 0.65], [0.08, 1.48, 0.82]]) {
            const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), fMat);
            fruit.position.set(fx, fy, fz);
            g.add(fruit);
          }
        }
        this.scene.add(g);
      }

      for (const fl of FLOWERS) {
        const g = new THREE.Group();
        g.position.set(fl.x * S, 0, fl.y * S);
        const fCol = new THREE.Color(fl.color).getHex();
        for (const [ox, oz] of [[-0.16, -0.1], [0.16, 0.08], [0, 0.2]]) {
          addCyl(g, 0.025, 0.025, 0.22, ox, 0.11, oz, 0x3f9e4d, 6);
          addSphere(g, 0.11, ox, 0.24, oz, fCol);
          addSphere(g, 0.045, ox, 0.28, oz, 0xffe066);
        }
        this.scene.add(g);
      }
    }

    buildBuildingsAndLandmarks() {
      const schoolFloorTex = Textures3D.createSchoolFloorTexture();
      const homeFloorTex = Textures3D.createHomeFloorTexture();
      const woodTex = Textures3D.createWoodTexture();

      // ===== 1. 學校建築 (SCHOOL_BOUNDS) =====
      const sx = (SCHOOL_BOUNDS.x + SCHOOL_BOUNDS.w * 0.5) * S;
      const sz = (SCHOOL_BOUNDS.y + SCHOOL_BOUNDS.h * 0.5) * S;
      const sw = SCHOOL_BOUNDS.w * S;
      const sd = SCHOOL_BOUNDS.h * S;

      const schoolFloor = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.08, sd),
        new THREE.MeshStandardMaterial({ map: schoolFloorTex, roughness: 0.72 })
      );
      schoolFloor.position.set(sx, 0.04, sz);
      schoolFloor.receiveShadow = true;
      this.scene.add(schoolFloor);

      for (const seg of SCHOOL_WALL_SEGMENTS) {
        const isOuter = seg.w > 200 || seg.h > 200;
        const h = isOuter ? 2.8 : 2.1;
        addBox(
          this.scene,
          seg.w * S,
          h,
          seg.h * S,
          (seg.x + seg.w * 0.5) * S,
          h * 0.5,
          (seg.y + seg.h * 0.5) * S,
          isOuter ? 0xfff8eb : 0xe9dec8,
          0.78
        );
      }

      // 校門藍色招牌拱門
      addBox(this.scene, 8.0, 0.65, 0.5, 720 * S, 3.25, 875 * S, 0x2563eb, 0.6);
      const schoolSign = this.makeSignSprite("🏫 靜思幸福小學", "#2563eb", "#ffffff");
      schoolSign.position.set(720 * S, 4.15, 875 * S);
      this.scene.add(schoolSign);

      // 學校可淡出屋頂 + 小鐘樓
      this.schoolRoofGroup = new THREE.Group();
      this.schoolRoofGroup.position.set(sx, 2.95, sz);
      this.schoolRoofMats = [];
      const srBaseMat = new THREE.MeshStandardMaterial({ color: 0xd96b4e, roughness: 0.72, transparent: true, opacity: 0.96 });
      const srTopMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.68, transparent: true, opacity: 0.96 });
      const srClockMat = new THREE.MeshStandardMaterial({ color: 0xfffdf4, roughness: 0.5, transparent: true, opacity: 0.96 });
      this.schoolRoofMats.push(srBaseMat, srTopMat, srClockMat);

      const srBase = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.8, 0.42, sd + 0.6), srBaseMat);
      srBase.castShadow = true;
      const srTop = new THREE.Mesh(new THREE.BoxGeometry(sw - 3.0, 0.65, sd - 3.6), srTopMat);
      srTop.position.y = 0.52;
      const clockTower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.2), srClockMat);
      clockTower.position.set(0, 1.5, sd * 0.38);
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.15, 16), srBaseMat);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, 1.7, sd * 0.38 + 1.1);
      this.schoolRoofGroup.add(srBase, srTop, clockTower, clockFace);
      this.scene.add(this.schoolRoofGroup);

      // ===== 2. 家庭生活小屋 (HOME_BOUNDS) =====
      const hx = (HOME_BOUNDS.x + HOME_BOUNDS.w * 0.5) * S;
      const hz = (HOME_BOUNDS.y + HOME_BOUNDS.h * 0.5) * S;
      const hw = HOME_BOUNDS.w * S;
      const hd = HOME_BOUNDS.h * S;

      const homeFloor = new THREE.Mesh(
        new THREE.BoxGeometry(hw, 0.08, hd),
        new THREE.MeshStandardMaterial({ map: homeFloorTex, roughness: 0.72 })
      );
      homeFloor.position.set(hx, 0.04, hz);
      homeFloor.receiveShadow = true;
      this.scene.add(homeFloor);

      for (const seg of HOME_WALL_SEGMENTS) {
        const isOuter = seg.w > 220 || seg.h > 220;
        const h = isOuter ? 2.7 : 2.0;
        addBox(
          this.scene,
          seg.w * S,
          h,
          seg.h * S,
          (seg.x + seg.w * 0.5) * S,
          h * 0.5,
          (seg.y + seg.h * 0.5) * S,
          isOuter ? 0xfff3e0 : 0xebd4b7,
          0.78
        );
      }

      // 溫暖的家寬敞朝南正門（面向中央大道！門前迎賓地墊 + 門廊燈柱 + 醒目招牌）
      addBox(this.scene, 6.6, 0.07, 2.2, 2320 * S, 0.04, 895 * S, 0xf27a66);
      addBox(this.scene, 9.2, 0.58, 0.48, 2320 * S, 3.15, 875 * S, 0xe07a5f, 0.6);
      for (const lx of [2200, 2440]) {
        addCyl(this.scene, 0.12, 0.16, 1.8, lx * S, 0.9, 895 * S, 0x8d5b34);
        addSphere(this.scene, 0.26, lx * S, 1.9, 895 * S, 0xfef08a);
      }
      const homeSign = this.makeSignSprite("🏡 溫暖的家", "#e07a5f", "#ffffff");
      homeSign.scale.set(4.5, 1.02, 1);
      homeSign.position.set(2320 * S, 4.15, 875 * S);
      this.scene.add(homeSign);

      // 家門前斑馬線
      for (let cx = 2285; cx <= 2355; cx += 16) {
        addBox(this.scene, 0.36, 0.06, 1.0, cx * S, 0.035, 975 * S, 0xfffdf6);
      }

      // 家庭小屋淡出屋頂 + 煙囪
      this.homeRoofGroup = new THREE.Group();
      this.homeRoofGroup.position.set(hx, 2.85, hz);
      this.homeRoofMats = [];
      const hrMat = new THREE.MeshStandardMaterial({ color: 0xe07a5f, roughness: 0.72, transparent: true, opacity: 0.96 });
      const hrTrimMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.68, transparent: true, opacity: 0.96 });
      this.homeRoofMats.push(hrMat, hrTrimMat);

      const hRoofBase = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.9, 0.45, hd + 0.9), hrMat);
      hRoofBase.castShadow = true;
      const hRoofTop = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hw, hd) * 0.56, 2.6, 4), hrTrimMat);
      hRoofTop.rotation.y = Math.PI / 4;
      hRoofTop.scale.set(1.08, 1, 0.9);
      hRoofTop.position.y = 1.5;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.1), hrMat);
      chimney.position.set(-hw * 0.25, 1.5, -hd * 0.2);
      this.homeRoofGroup.add(hRoofBase, hRoofTop, chimney);
      this.scene.add(this.homeRoofGroup);

      // ===== 3. 自然公園木柵欄與拱門 =====
      const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
      for (const seg of PARK_FENCE_SEGMENTS) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(seg.w * S, 0.85, seg.h * S), woodMat);
        m.position.set((seg.x + seg.w * 0.5) * S, 0.42, (seg.y + seg.h * 0.5) * S);
        m.castShadow = true;
        this.scene.add(m);
      }
      const parkSign = this.makeSignSprite("🌳 自然生態公園", "#3fa35b", "#ffffff");
      parkSign.position.set(2240 * S, 3.2, 1200 * S);
      this.scene.add(parkSign);

      // ===== 4. 商店街屋舍與紅白遮雨棚 =====
      const sb = SHOP_BUILDING_RECT;
      const shopGroup = new THREE.Group();
      shopGroup.position.set((sb.x + sb.w * 0.5) * S, 0, (sb.y + sb.h * 0.5) * S);
      addBox(shopGroup, sb.w * S, 3.0, sb.h * S, 0, 1.5, 0, 0xfff5dc);
      const shopRoof = new THREE.Mesh(new THREE.ConeGeometry(sb.w * S * 0.72, 1.8, 4), mat(0x2a9d8f));
      shopRoof.rotation.y = Math.PI / 4;
      shopRoof.scale.set(1.2, 1, 0.72);
      shopRoof.position.y = 3.8;
      shopRoof.castShadow = true;
      shopGroup.add(shopRoof);

      // 紅白條紋遮陽棚
      for (let i = -4; i <= 4; i++) {
        addBox(
          shopGroup,
          1.05,
          0.16,
          1.4,
          i * 1.05,
          2.15,
          sb.h * S * 0.5 + 0.65,
          i % 2 === 0 ? 0xf27a66 : 0xfffdf4
        ).rotation.x = 0.25;
      }
      this.scene.add(shopGroup);
      const shopSign = this.makeSignSprite("🛍️ 微笑環保商店", "#f59e0b", "#4a330a");
      shopSign.position.set((sb.x + sb.w * 0.5) * S, 4.9, (sb.y + sb.h * 0.5) * S);
      this.scene.add(shopSign);
    }

    makeSignSprite(text, bgColor, textColor) {
      const c = document.createElement("canvas");
      c.width = 420;
      c.height = 96;
      const ctx = c.getContext("2d");
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect(10, 10, 400, 76, 36);
      ctx.fill();
      ctx.strokeStyle = "#fffdf4";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.font = "900 32px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 210, 49);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      sp.renderOrder = 8;
      sp.scale.set(5.4, 1.24, 1);
      return sp;
    }

    makeStationLabelSprite(station, solvedCount) {
      const total = station.questions.length;
      const allDone = solvedCount >= total;
      const c = document.createElement("canvas");
      c.width = 500;
      c.height = 124;
      const ctx = c.getContext("2d");

      ctx.fillStyle = allDone ? "rgba(53, 145, 84, 0.96)" : "rgba(255, 253, 244, 0.96)";
      ctx.beginPath();
      ctx.roundRect(10, 12, 480, 96, 26);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = allDone ? "#a8f0c0" : "#f7b838";
      ctx.stroke();

      ctx.font = "900 28px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = allDone ? "#ffffff" : "#564536";
      const badge = allDone ? "✅ 已完成" : `🌟 ${solvedCount}/${total} 題`;
      ctx.fillText(`${station.icon} ${station.name}`, 250, 46);
      ctx.font = "800 22px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.fillStyle = allDone ? "#e6ffed" : "#b87408";
      ctx.fillText(badge, 250, 82);

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.96, depthTest: false, depthWrite: false }));
      sp.renderOrder = 10;
      sp.scale.set(4.8, 1.2, 1);
      return sp;
    }

    buildStations3D() {
      // 主角踩到或靠近情境站的光環
      this.stationRing = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.85, 36),
        new THREE.MeshBasicMaterial({ color: 0xf7b838, side: THREE.DoubleSide })
      );
      this.stationRing.rotation.x = -Math.PI / 2;
      this.stationRing.visible = false;
      this.scene.add(this.stationRing);

      this.approachRing = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.5, 32),
        new THREE.MeshBasicMaterial({ color: 0x4fb872, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      this.approachRing.rotation.x = -Math.PI / 2;
      this.approachRing.visible = false;
      this.scene.add(this.approachRing);

      this.targetMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.42, 24),
        new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide })
      );
      this.targetMarker.rotation.x = -Math.PI / 2;
      this.targetMarker.visible = false;
      this.scene.add(this.targetMarker);

      for (const st of SCENARIO_STATIONS) {
        const g = new THREE.Group();
        g.position.set(st.x * S, 0, st.y * S);
        let labelH = 3.2;

        switch (st.visualType) {
          case "morning_podium": {
            addBox(g, 2.2, 0.12, 1.4, 0, 0.06, 0, 0xfde68a);
            addBox(g, 1.2, 1.1, 0.75, 0, 0.55, -0.4, 0xb98954);
            addBox(g, 2.0, 1.2, 0.14, 0, 1.45, -1.1, 0x2f6b47);
            addSphere(g, 0.25, 0, 1.25, -0.4, 0xf59e0b);
            break;
          }
          case "classroom_desk": {
            // 黑板 + 講桌 + 課桌椅
            addBox(g, 3.2, 1.45, 0.16, 0, 1.65, -1.35, 0x2a5c3d);
            addBox(g, 3.4, 0.12, 0.22, 0, 0.92, -1.35, 0x9c6234);
            for (const [dx, dz] of [[-0.95, 0.2], [0.95, 0.2], [-0.95, 1.3], [0.95, 1.3]]) {
              addBox(g, 0.95, 0.08, 0.6, dx, 0.65, dz, 0xdeb887);
              addBox(g, 0.75, 0.58, 0.08, dx, 0.34, dz, 0x8d5b34);
              addBox(g, 0.5, 0.08, 0.45, dx, 0.4, dz + 0.55, 0x60a5fa);
            }
            labelH = 3.5;
            break;
          }
          case "study_contest": {
            addBox(g, 1.8, 0.1, 1.4, 0, 0.05, 0, 0xe0f2fe);
            addBox(g, 1.3, 0.75, 0.8, 0, 0.4, -0.2, 0xc6935d);
            // 獎盃
            addCyl(g, 0.22, 0.12, 0.35, -0.35, 0.95, -0.2, 0xfbbf24);
            // 書疊與直笛
            addBox(g, 0.42, 0.18, 0.34, 0.35, 0.87, -0.2, 0x3b82f6);
            addCyl(g, 0.04, 0.04, 0.6, 0.1, 0.82, 0.05, 0xfff8f0).rotation.z = Math.PI / 2;
            break;
          }
          case "lunch_cart": {
            // 營養午餐配膳台車 + 餐盤
            addBox(g, 2.0, 0.9, 1.1, 0, 0.55, -0.2, 0xcbd5e1, 0.35);
            for (const cx of [-0.55, 0.0, 0.55]) {
              addCyl(g, 0.24, 0.2, 0.28, cx, 1.12, -0.2, 0x94a3b8);
            }
            addBox(g, 1.8, 0.55, 0.75, 0, 0.32, 1.1, 0xdeb887);
            addBox(g, 0.45, 0.05, 0.34, -0.4, 0.63, 1.1, 0xfbbf24);
            addBox(g, 0.45, 0.05, 0.34, 0.4, 0.63, 1.1, 0x4fb872);
            break;
          }
          case "cleaning_station": {
            // 三色資源回收桶 + 掃把架
            for (const [bx, col] of [[-0.85, 0x3b82f6], [0, 0xfbbf24], [0.85, 0x4fb872]]) {
              addBox(g, 0.65, 0.95, 0.65, bx, 0.48, -0.3, col);
              addBox(g, 0.7, 0.1, 0.7, bx, 0.98, -0.3, 0xf8fafc);
            }
            addCyl(g, 0.04, 0.04, 1.4, 1.45, 0.7, -0.2, 0x9c6234);
            addBox(g, 0.36, 0.22, 0.12, 1.45, 0.12, -0.2, 0xe9c46a);
            break;
          }
          case "recess_bench": {
            addBox(g, 2.4, 0.12, 1.8, 0, 0.06, 0, 0xfef3c7);
            addBox(g, 1.8, 0.14, 0.65, 0, 0.48, -0.4, 0xc6935d);
            addBox(g, 1.8, 0.48, 0.12, 0, 0.76, -0.7, 0xb98954);
            addBox(g, 0.7, 0.42, 0.55, 0, 0.24, 0.65, 0x60a5fa);
            addSphere(g, 0.18, 0.55, 0.65, -0.35, 0xf472b6);
            break;
          }
          case "nurse_office": {
            // 保健室病床與十字標誌
            addBox(g, 2.1, 0.5, 1.25, 0, 0.3, -0.2, 0xffffff);
            addBox(g, 0.45, 0.18, 1.0, -0.75, 0.62, -0.2, 0x93c5fd);
            addBox(g, 0.9, 0.9, 0.2, 1.2, 1.1, -0.7, 0xffffff);
            addBox(g, 0.55, 0.16, 0.24, 1.2, 1.1, -0.68, 0xef4444);
            addBox(g, 0.16, 0.55, 0.24, 1.2, 1.1, -0.68, 0xef4444);
            break;
          }
          case "living_room": {
            // 溫暖沙發 + 茶几 + 地毯
            addBox(g, 2.8, 0.06, 2.2, 0, 0.05, 0.2, 0xfde68a);
            addBox(g, 2.2, 0.55, 0.9, 0, 0.32, -0.5, 0xf27a66);
            addBox(g, 2.2, 0.65, 0.25, 0, 0.75, -0.85, 0xe0604c);
            addBox(g, 1.1, 0.36, 0.65, 0, 0.22, 0.55, 0x9c6234);
            addSphere(g, 0.18, 0, 0.52, 0.55, 0x4fb872);
            break;
          }
          case "study_room": {
            // 書桌 + 檯燈 + 書櫃 + 藍書包
            addBox(g, 1.8, 0.75, 0.9, 0, 0.42, -0.4, 0xc6935d);
            addBox(g, 0.45, 0.5, 0.3, -0.55, 1.05, -0.4, 0x3b82f6);
            addCyl(g, 0.05, 0.14, 0.45, 0.55, 1.0, -0.5, 0xfbbf24);
            addSphere(g, 0.2, 0.55, 1.25, -0.5, 0xfef08a);
            addBox(g, 1.3, 1.6, 0.45, -1.35, 0.85, -0.6, 0x8d5b34);
            break;
          }
          case "dining_room": {
            // 圓形餐桌 + 竹筒撲滿 + 洗手台水龍頭
            addCyl(g, 1.05, 1.05, 0.12, -0.3, 0.72, 0, 0xd4a373);
            addCyl(g, 0.18, 0.22, 0.7, -0.3, 0.36, 0, 0x9c6234);
            // 愛心竹筒撲滿
            addCyl(g, 0.16, 0.16, 0.42, -0.3, 0.98, 0, 0x4fb872);
            // 居家洗手台
            addBox(g, 1.0, 0.75, 0.75, 1.35, 0.38, -0.4, 0xf8fafc);
            addCyl(g, 0.06, 0.06, 0.35, 1.35, 0.92, -0.65, 0x94a3b8);
            break;
          }
          case "nature_park": {
            // 花拱門 + 蝴蝶花園
            addCyl(g, 0.12, 0.14, 2.2, -1.1, 1.1, -0.6, 0x8d5b34);
            addCyl(g, 0.12, 0.14, 2.2, 1.1, 1.1, -0.6, 0x8d5b34);
            addBox(g, 2.6, 0.24, 0.35, 0, 2.2, -0.6, 0x4fb872);
            for (let i = 0; i < 3; i++) {
              const bfly = new THREE.Group();
              bfly.position.set((i - 1) * 0.7, 1.2 + i * 0.25, 0.4);
              addBox(bfly, 0.22, 0.04, 0.18, -0.1, 0, 0, 0xfbbf24);
              addBox(bfly, 0.22, 0.04, 0.18, 0.1, 0, 0, 0xfbbf24);
              g.add(bfly);
              this.animatedProps.butterflies.push({ mesh: bfly, phase: i * 1.4, baseY: 1.2 + i * 0.25 });
            }
            labelH = 3.6;
            break;
          }
          case "eco_shop": {
            // 環保飲品櫃檯 + 發票捐贈箱 + 環保杯展示
            addBox(g, 2.2, 0.92, 0.9, 0, 0.46, -0.2, 0x2a9d8f);
            addBox(g, 2.35, 0.14, 1.05, 0, 0.96, -0.2, 0xfffdf4);
            // 愛心發票箱
            addBox(g, 0.55, 0.65, 0.48, -0.65, 1.3, -0.2, 0xef4444);
            // 環保水壺
            addCyl(g, 0.12, 0.12, 0.45, 0.45, 1.22, -0.2, 0x60a5fa);
            addCyl(g, 0.12, 0.12, 0.4, 0.8, 1.2, -0.2, 0x4fb872);
            break;
          }
          case "lotus_anger": {
            // 靜思心靈亭（粉紫蓮花平靜光台）
            addCyl(g, 1.3, 1.45, 0.25, 0, 0.12, 0, 0xfef3c7, 20);
            const lotus = new THREE.Group();
            lotus.position.set(0, 1.15, 0);
            for (let i = 0; i < 6; i++) {
              const ang = (i * Math.PI * 2) / 6;
              const petal = addSphere(lotus, 0.28, Math.cos(ang) * 0.34, 0, Math.sin(ang) * 0.34, 0xf472b6);
              petal.scale.set(0.7, 1.15, 0.7);
            }
            addSphere(lotus, 0.22, 0, 0.12, 0, 0xfbbf24);
            g.add(lotus);
            this.animatedProps.lotuses.push(lotus);
            break;
          }
          case "lotus_growth": {
            // 心靈成長樹與勇氣之鏡
            addCyl(g, 1.25, 1.4, 0.24, 0, 0.12, 0, 0xd1fae5, 20);
            addCyl(g, 0.2, 0.28, 1.2, 0, 0.72, 0, 0x8d5b34);
            addSphere(g, 0.85, 0, 1.65, 0, 0x4fb872);
            const gem = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.32, 0),
              mat(0x38bdf8, 0.2, { emissive: 0x0284c7, emissiveIntensity: 0.4 })
            );
            gem.position.set(0, 2.75, 0);
            g.add(gem);
            this.animatedProps.lotuses.push(gem);
            labelH = 3.9;
            break;
          }
          default: {
            addCyl(g, 0.8, 0.9, 0.6, 0, 0.3, 0, 0xfbbf24);
          }
        }

        this.scene.add(g);
        const sp = this.makeStationLabelSprite(st, 0);
        sp.position.set(st.x * S, labelH, st.y * S);
        this.scene.add(sp);
        this.stationSprites.set(st.id, { sprite: sp, solvedCount: 0, baseY: labelH });
      }
    }

    makeNpcAphorismSprite(npc, solvedCount = 0) {
      const aph = APHORISM_MAP.get(npc.aphorismId);
      const quote = aph ? aph.quote : "";
      const hasQuiz = npc.questions && npc.questions.length > 0;
      const total = hasQuiz ? npc.questions.length : 0;
      const allDone = hasQuiz && solvedCount >= total;

      const c = document.createElement("canvas");
      c.width = 520;
      c.height = 142;
      const ctx = c.getContext("2d");

      ctx.fillStyle = allDone ? "rgba(233, 251, 240, 0.96)" : "rgba(255, 251, 232, 0.96)";
      ctx.beginPath();
      ctx.roundRect(10, 8, 500, 122, 24);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = allDone ? "#4fb872" : "#f59e0b";
      ctx.stroke();

      ctx.font = "900 24px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = allDone ? "#166534" : "#1e40af";
      const headerText = hasQuiz
        ? `${npc.emoji} ${npc.name}（${allDone ? "✅ 已完成" : `🌟 ${solvedCount}/${total} 題`}）`
        : `${npc.emoji} ${npc.name} 的靜思語`;
      ctx.fillText(headerText, 260, 40);

      ctx.font = "800 21px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.fillStyle = "#7c4d08";
      const displayQuote = quote.length > 21 ? `${quote.slice(0, 20)}…` : quote;
      ctx.fillText(`「${displayQuote}」`, 260, 88);

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false })
      );
      sp.renderOrder = 11;
      sp.scale.set(4.6, 1.24, 1);
      return sp;
    }

    buildCharacters() {
      this.playerGroup = Characters3D.buildProtagonist3D(this.currentAvatarStyle);
      this.scene.add(this.playerGroup);

      for (const npc of NPCS) {
        const mesh = Characters3D.buildVillager3D(npc);
        mesh.position.set(npc.x * S, 0, npc.y * S);
        this.scene.add(mesh);
        this.villagerMeshes.set(npc.id, mesh);

        const nsp = this.makeNpcAphorismSprite(npc, 0);
        nsp.position.set(npc.x * S, 3.2, npc.y * S);
        this.scene.add(nsp);
        this.npcSprites.set(npc.id, { sprite: nsp, solvedCount: 0 });
      }
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
        return { x: hit.x / S, y: hit.z / S };
      }
      return null;
    }

    syncAvatarStyle(style) {
      if (this.currentAvatarStyle === style) return;
      this.currentAvatarStyle = style;
      const pos = this.playerGroup.position.clone();
      const rot = this.playerGroup.rotation.y;
      this.scene.remove(this.playerGroup);
      this.playerGroup = Characters3D.buildProtagonist3D(style);
      this.playerGroup.position.copy(pos);
      this.playerGroup.rotation.y = rot;
      this.scene.add(this.playerGroup);
    }

    makeBubbleSprite(emoji) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fffdf4";
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f7b838";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.font = "64px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(emoji, 64, 68);
      const tex = new THREE.CanvasTexture(c);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(1.15, 1.15, 1);
      return sp;
    }

    updateEmoteSprite(emote) {
      if (this.activeEmoteKey === emote) return;
      this.activeEmoteKey = emote;
      if (this.emoteSprite) {
        this.playerGroup.remove(this.emoteSprite);
        this.emoteSprite = null;
      }
      if (!emote) return;
      const sp = this.makeBubbleSprite(emote);
      sp.position.set(0, 3.0, 0);
      this.playerGroup.add(sp);
      this.emoteSprite = sp;
    }

    triggerVillagerReaction(npcId, emoji = "💖") {
      const vm = this.villagerMeshes.get(npcId);
      if (!vm) return;
      vm.userData.hopTimer = 0.75;
      if (vm.userData.emoteSprite) {
        vm.remove(vm.userData.emoteSprite);
        vm.userData.emoteSprite = null;
      }
      const sp = this.makeBubbleSprite(emoji);
      sp.position.set(0, 2.85, 0);
      vm.add(sp);
      vm.userData.emoteSprite = sp;
      clearTimeout(vm.userData.emoteClear);
      vm.userData.emoteClear = setTimeout(() => {
        if (vm.userData.emoteSprite) {
          vm.remove(vm.userData.emoteSprite);
          vm.userData.emoteSprite = null;
        }
      }, 2200);
    }

    snapCameraTo(x, y) {
      const px = x * S;
      const pz = y * S;
      const dz = this.camDistZ || 12.6;
      const hy = this.camHeightY || 7.6;
      this.camera.position.set(px, hy, pz + dz);
      this.camTarget.set(px, 1.45, pz - 0.3);
      this.camera.lookAt(this.camTarget);
      const insideSchool =
        x >= SCHOOL_BOUNDS.x && x <= SCHOOL_BOUNDS.x + SCHOOL_BOUNDS.w &&
        y >= SCHOOL_BOUNDS.y && y <= SCHOOL_BOUNDS.y + SCHOOL_BOUNDS.h;
      this.schoolRoofFade = insideSchool ? 0 : 1;
      if (this.schoolRoofGroup) this.schoolRoofGroup.visible = !insideSchool;

      const insideHome =
        x >= HOME_BOUNDS.x && x <= HOME_BOUNDS.x + HOME_BOUNDS.w &&
        y >= HOME_BOUNDS.y && y <= HOME_BOUNDS.y + HOME_BOUNDS.h;
      this.homeRoofFade = insideHome ? 0 : 1;
      if (this.homeRoofGroup) this.homeRoofGroup.visible = !insideHome;
    }

    render(state, time) {
      const p = state.player;
      this.syncAvatarStyle(p.avatarStyle || "boy");
      this.updateEmoteSprite(p.emote || null);

      const px = p.x * S;
      const pz = p.y * S;
      this.playerGroup.position.set(px, 0, pz);

      if (Math.hypot(p.dirX, p.dirY) > 0.05) {
        const targetRot = Math.atan2(p.dirX, p.dirY);
        let diff = targetRot - this.playerGroup.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerGroup.rotation.y += diff * 0.22;
      }

      const ud = this.playerGroup.userData;
      if (ud) {
        const phase = time * 12;
        const swing = p.moving ? Math.sin(phase) : 0;
        const bounce = p.moving ? Math.abs(swing) * 0.08 : Math.sin(time * 2.2) * 0.03;
        ud.bodyGroup.position.y = bounce;
        ud.legL.rotation.x = swing * 0.65;
        ud.legR.rotation.x = -swing * 0.65;
        ud.armL.rotation.x = -swing * 0.55;
        ud.armR.rotation.x = swing * 0.55;
      }

      // 動物森友會經典 ~26° 矮視角攝影機
      const camDestX = px;
      const camDestY = this.camHeightY || 7.6;
      const camDestZ = pz + (this.camDistZ || 12.6);
      this.camera.position.x += (camDestX - this.camera.position.x) * 0.16;
      this.camera.position.y += (camDestY - this.camera.position.y) * 0.16;
      this.camera.position.z += (camDestZ - this.camera.position.z) * 0.16;
      this.camTarget.set(this.camera.position.x, 1.45, this.camera.position.z - (this.camDistZ || 12.6) - 0.3);
      this.camera.lookAt(this.camTarget);

      this.sunLight.position.set(px + 14, 24, pz + 12);
      this.sunLight.target.position.set(px, 0, pz);

      // 學校與住家屋頂自動淡出
      const insideSchool =
        p.x >= SCHOOL_BOUNDS.x && p.x <= SCHOOL_BOUNDS.x + SCHOOL_BOUNDS.w &&
        p.y >= SCHOOL_BOUNDS.y && p.y <= SCHOOL_BOUNDS.y + SCHOOL_BOUNDS.h;
      this.schoolRoofFade += ((insideSchool ? 0 : 1) - this.schoolRoofFade) * 0.22;
      if (this.schoolRoofGroup) {
        this.schoolRoofGroup.visible = this.schoolRoofFade > 0.04;
        this.schoolRoofGroup.position.y = 2.95 + (1 - this.schoolRoofFade) * 1.4;
        for (const rm of this.schoolRoofMats) rm.opacity = this.schoolRoofFade * 0.96;
      }

      const insideHome =
        p.x >= HOME_BOUNDS.x && p.x <= HOME_BOUNDS.x + HOME_BOUNDS.w &&
        p.y >= HOME_BOUNDS.y && p.y <= HOME_BOUNDS.y + HOME_BOUNDS.h;
      this.homeRoofFade += ((insideHome ? 0 : 1) - this.homeRoofFade) * 0.22;
      if (this.homeRoofGroup) {
        this.homeRoofGroup.visible = this.homeRoofFade > 0.04;
        this.homeRoofGroup.position.y = 2.85 + (1 - this.homeRoofFade) * 1.4;
        for (const rm of this.homeRoofMats) rm.opacity = this.homeRoofFade * 0.96;
      }

      // 動態小物件（池塘小鴨、公園蝴蝶、心靈蓮花與露珠）
      for (const d of this.animatedProps.ducks) {
        d.mesh.position.x = d.baseX + Math.sin(time * 0.8 + d.baseZ) * 0.65;
        d.mesh.rotation.y = Math.cos(time * 0.8 + d.baseZ) > 0 ? 0 : Math.PI;
      }
      for (const b of this.animatedProps.butterflies) {
        b.mesh.position.y = b.baseY + Math.sin(time * 4 + b.phase) * 0.25;
        b.mesh.rotation.y = time * 1.4 + b.phase;
      }
      for (const l of this.animatedProps.lotuses) {
        l.rotation.y = time * 0.9;
      }
      for (const [id, dm] of this.dropMeshes.entries()) {
        const collected = state.collectedDrops && state.collectedDrops.has(id);
        dm.group.visible = !collected;
        if (!collected) {
          dm.orb.rotation.y = time * 1.8;
          dm.orb.position.y = 0.65 + Math.sin(time * 3.2) * 0.14;
        }
      }

      // NPC 朝向、彈跳與頭頂靜思語氣泡
      for (const npc of NPCS) {
        const vm = this.villagerMeshes.get(npc.id);
        if (!vm) continue;
        let hopY = Math.sin(time * 2.5 + npc.x) * 0.04;
        if (vm.userData.hopTimer > 0) {
          vm.userData.hopTimer = Math.max(0, vm.userData.hopTimer - 0.02);
          hopY += Math.abs(Math.sin(vm.userData.hopTimer * Math.PI * 3)) * 0.55;
        }
        vm.userData.bodyGroup.position.y = hopY;
        const dist = Math.hypot(p.x - npc.x, p.y - npc.y);
        if (dist < 160) {
          vm.rotation.y = Math.atan2((p.x - npc.x) * S, (p.y - npc.y) * S);
        }
        const nEntry = this.npcSprites.get(npc.id);
        if (nEntry) {
          const hasQuiz = npc.questions && npc.questions.length > 0;
          const solvedNow = hasQuiz
            ? npc.questions.filter((q) => state.solvedQuestions.has(q.id)).length
            : 0;
          if (hasQuiz && solvedNow !== nEntry.solvedCount) {
            const oldOp = nEntry.sprite.material.opacity;
            this.scene.remove(nEntry.sprite);
            const newSp = this.makeNpcAphorismSprite(npc, solvedNow);
            newSp.material.opacity = oldOp;
            newSp.position.set(npc.x * S, 3.25, npc.y * S);
            this.scene.add(newSp);
            nEntry.sprite = newSp;
            nEntry.solvedCount = solvedNow;
          }
          const targetOp = dist < 260 ? (dist < 110 ? 0.98 : Math.max(0.25, 1 - (dist - 110) / 150)) : 0;
          nEntry.sprite.material.opacity += (targetOp - nEntry.sprite.material.opacity) * 0.18;
          nEntry.sprite.visible = nEntry.sprite.material.opacity > 0.03;
          nEntry.sprite.position.y = 3.25 + Math.sin(time * 2.4 + npc.y) * 0.06;
        }
      }

      // 情境站牌浮標更新
      let nearestApproaching = null;
      let nearestApproachingDist = Infinity;
      for (const st of SCENARIO_STATIONS) {
        const d = Math.hypot(p.x - st.x, p.y - st.y);
        const entry = this.stationSprites.get(st.id);
        const solvedCount = st.questions.filter((q) => state.solvedQuestions.has(q.id)).length;
        if (entry) {
          if (solvedCount !== entry.solvedCount) {
            this.scene.remove(entry.sprite);
            const newSp = this.makeStationLabelSprite(st, solvedCount);
            newSp.position.set(st.x * S, entry.baseY, st.y * S);
            this.scene.add(newSp);
            entry.sprite = newSp;
            entry.solvedCount = solvedCount;
          }
          const showRange = st.radius + 175;
          const targetOp = d <= showRange ? (d <= st.radius ? 1 : Math.max(0.3, 1 - (d - st.radius) / 175)) : 0;
          entry.sprite.material.opacity += (targetOp - entry.sprite.material.opacity) * 0.18;
          entry.sprite.visible = entry.sprite.material.opacity > 0.03;
          entry.sprite.position.y = entry.baseY + Math.sin(time * 2.6 + st.x) * 0.07;
        }
        if (d > st.radius && d <= st.radius + 130 && d < nearestApproachingDist) {
          nearestApproachingDist = d;
          nearestApproaching = st;
        }
      }

      if (state.activeStation) {
        this.stationRing.visible = true;
        this.stationRing.position.set(state.activeStation.x * S, 0.08, state.activeStation.y * S);
        const s = 1 + Math.sin(time * 3.5) * 0.05;
        this.stationRing.scale.set(s, s, 1);
        this.approachRing.visible = false;
      } else if (nearestApproaching) {
        this.stationRing.visible = false;
        this.approachRing.visible = true;
        this.approachRing.position.set(nearestApproaching.x * S, 0.07, nearestApproaching.y * S);
        const s = 1 + Math.sin(time * 4) * 0.06;
        this.approachRing.scale.set(s, s, 1);
      } else {
        this.stationRing.visible = false;
        this.approachRing.visible = false;
      }

      if (state.moveTarget) {
        this.targetMarker.visible = true;
        this.targetMarker.position.set(state.moveTarget.x * S, 0.07, state.moveTarget.y * S);
        const ts = 1 + Math.sin(time * 8) * 0.15;
        this.targetMarker.scale.set(ts, ts, 1);
      } else {
        this.targetMarker.visible = false;
      }

      this.renderer.render(this.scene, this.camera);
      this.drawMinimap(state);
    }

    drawMinimap(state) {
      if (this.minimapCanvas.closest("#minimap-box")?.classList.contains("hidden")) return;
      const { mctx, minimapCanvas } = this;
      const mw = minimapCanvas.width;
      const mh = minimapCanvas.height;
      const sx = mw / WORLD_WIDTH;
      const sy = mh / WORLD_HEIGHT;

      mctx.clearRect(0, 0, mw, mh);
      mctx.fillStyle = "#9be085";
      mctx.fillRect(0, 0, mw, mh);

      // 學校
      mctx.fillStyle = "#f4a261";
      mctx.fillRect(SCHOOL_BOUNDS.x * sx, SCHOOL_BOUNDS.y * sy, SCHOOL_BOUNDS.w * sx, SCHOOL_BOUNDS.h * sy);
      // 操場
      mctx.fillStyle = "#e76f51";
      mctx.fillRect(PLAYGROUND_BOUNDS.x * sx, PLAYGROUND_BOUNDS.y * sy, PLAYGROUND_BOUNDS.w * sx, PLAYGROUND_BOUNDS.h * sy);
      // 家
      mctx.fillStyle = "#e9c46a";
      mctx.fillRect(HOME_BOUNDS.x * sx, HOME_BOUNDS.y * sy, HOME_BOUNDS.w * sx, HOME_BOUNDS.h * sy);
      // 自然公園
      mctx.fillStyle = "#52b788";
      mctx.fillRect(PARK_BOUNDS.x * sx, PARK_BOUNDS.y * sy, PARK_BOUNDS.w * sx, PARK_BOUNDS.h * sy);
      // 商店
      mctx.fillStyle = "#4ea8de";
      mctx.fillRect(SHOP_BOUNDS.x * sx, SHOP_BOUNDS.y * sy, SHOP_BOUNDS.w * sx, SHOP_BOUNDS.h * sy);

      for (const st of state.stations) {
        const allDone = st.questions.every((q) => state.solvedQuestions.has(q.id));
        mctx.fillStyle = allDone ? "#16a34a" : "#facc15";
        mctx.beginPath();
        mctx.arc(st.x * sx, st.y * sy, 3.6, 0, Math.PI * 2);
        mctx.fill();
      }

      for (const npc of NPCS) {
        const hasQuiz = npc.questions && npc.questions.length > 0;
        if (hasQuiz) {
          const allDone = npc.questions.every((q) => state.solvedQuestions.has(q.id));
          mctx.fillStyle = allDone ? "#16a34a" : "#fb923c";
          mctx.beginPath();
          mctx.arc(npc.x * sx, npc.y * sy, 3.4, 0, Math.PI * 2);
          mctx.fill();
        } else {
          mctx.fillStyle = "#f472b6";
          mctx.beginPath();
          mctx.arc(npc.x * sx, npc.y * sy, 2.4, 0, Math.PI * 2);
          mctx.fill();
        }
      }

      mctx.fillStyle = "#2563eb";
      mctx.strokeStyle = "#fff";
      mctx.lineWidth = 1.6;
      mctx.beginPath();
      mctx.arc(state.player.x * sx, state.player.y * sy, 4.8, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
    }
  }

  window.JingSiGame.World3DRenderer = World3DRenderer;
})();
