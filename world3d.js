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
    ROAD_SEGMENTS,
    PLAZA_PADS,
    RECYCLE_STATION,
    RECYCLE_RESOURCE_META,
    GARDEN_UPGRADE_META,
    TREES,
    FLOWERS,
    SCENARIO_STATIONS,
    NPCS,
    NPC_EMPATHY_MISSIONS,
    APHORISMS,
    Textures3D,
    Characters3D
  } = window.JingSiGame;

  const APHORISM_MAP = new Map((APHORISMS || []).map((a) => [a.id, a]));
  const STATION_MAP = new Map((SCENARIO_STATIONS || []).map((s) => [s.id, s]));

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

  function getNpcQuizStats(npc, solvedSet) {
    if (npc.questions && npc.questions.length > 0) {
      const total = npc.questions.length;
      const solved = npc.questions.filter((q) => solvedSet && solvedSet.has(q.id)).length;
      return { hasQuiz: true, solved, total, allDone: solved >= total };
    }
    if (npc.questionId) {
      const solved = solvedSet && solvedSet.has(npc.questionId) ? 1 : 0;
      return { hasQuiz: true, solved, total: 1, allDone: solved >= 1 };
    }
    if (npc.stationId && STATION_MAP.has(npc.stationId)) {
      const st = STATION_MAP.get(npc.stationId);
      const total = st.questions.length;
      const solved = st.questions.filter((q) => solvedSet && solvedSet.has(q.id)).length;
      return { hasQuiz: true, solved, total, allDone: solved >= total };
    }
    return { hasQuiz: false, solved: 0, total: 0, allDone: false };
  }

  /**
   * 《靜思語 3D 生活大冒險》3D 療癒箱庭引擎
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
      this.animatedProps = { ducks: [], butterflies: [], lotuses: [], flags: [] };
      this.dropMeshes = new Map();
      this.gardenUpgradeMeshes = new Map();
      this.villagerMeshes = new Map();
      this.npcSprites = new Map();
      this.stationSprites = new Map();
      this.stationRing = null;
      this.approachRing = null;
      this.targetMarker = null;
      this.emoteSprite = null;
      this.activeEmoteKey = null;
      this.currentAvatarStyle = "boy";
      this.currentCosmeticsKey = "";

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
      this.camera.fov = aspect < 1 ? Math.min(64, 40 / Math.max(0.62, aspect * 1.15)) : 40;
      this.camDistZ = aspect < 0.78 ? 14.2 : 12.6;
      this.camHeightY = aspect < 0.78 ? 8.3 : 7.6;
      this.camera.updateProjectionMatrix();
    }

    setupLighting() {
      const hemi = new THREE.HemisphereLight(0xfffbe8, 0x6cb85b, 0.7);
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

      // ===== 統一連接走道系統（依比例平鋪石板、帶路緣石、分層高度零破圖零閃爍） =====
      const curbMat = mat(0xbda072, 0.9);
      const addRoadMesh = (seg, idx) => {
        const dx = (seg.x2 - seg.x1) * S;
        const dz = (seg.y2 - seg.y1) * S;
        const isHoriz = Math.abs(dx) >= Math.abs(dz);
        const rawLen = Math.hypot(dx, dz);
        const w = seg.width * S;
        const len = rawLen + w * 0.5;
        const cx = ((seg.x1 + seg.x2) * 0.5) * S;
        const cz = ((seg.y1 + seg.y2) * 0.5) * S;
        const angle = -Math.atan2(dz, dx);

        // 路緣石底墊（略寬，低於石板面）
        const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 0.28, 0.022, w + 0.34), curbMat);
        curb.position.set(cx, 0.011, cz);
        curb.rotation.y = angle;
        curb.receiveShadow = true;
        this.scene.add(curb);

        // 石板鋪面（橫向/縱向與序號微調高度，徹底消除交會處 Z-fighting，並依長度等比平鋪紋理）
        const tileTex = Textures3D.createStonePathTexture(
          Math.max(1, Number((len / 2.6).toFixed(1))),
          Math.max(1, Number((w / 2.6).toFixed(1)))
        );
        const roadMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.84 });
        const topY = (isHoriz ? 0.03 : 0.032) + idx * 0.0003;
        const road = new THREE.Mesh(new THREE.BoxGeometry(len, topY, w), roadMat);
        road.position.set(cx, topY * 0.5, cz);
        road.rotation.y = angle;
        road.receiveShadow = true;
        this.scene.add(road);
      };

      ROAD_SEGMENTS.forEach((seg, idx) => addRoadMesh(seg, idx));

      // 走道交會圓形廣場石板墊（蓋在交叉口上方一點點，視覺一體成型）
      PLAZA_PADS.forEach((pad, idx) => {
        const r = pad.r * S;
        const padTex = Textures3D.createStonePathTexture(Math.max(1.5, r * 0.9), Math.max(1.5, r * 0.9));
        const curbRing = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.18, r + 0.2, 0.026, 28), curbMat);
        curbRing.position.set(pad.x * S, 0.013, pad.y * S);
        curbRing.receiveShadow = true;
        const topH = 0.038 + idx * 0.0002;
        const padMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r, topH, 28),
          new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.84 })
        );
        padMesh.position.set(pad.x * S, topH * 0.5, pad.y * S);
        padMesh.receiveShadow = true;
        this.scene.add(curbRing, padMesh);
      });

      // 商店門前磚石廣場（連接商店大門與步道，低於圓形石板平台避免遮擋）
      const shopApronTex = Textures3D.createStonePathTexture(5, 2.5);
      const shopApron = new THREE.Mesh(
        new THREE.BoxGeometry(16.4, 0.03, 6.2),
        new THREE.MeshStandardMaterial({ map: shopApronTex, roughness: 0.84 })
      );
      shopApron.position.set(490 * S, 0.015, 1495 * S);
      shopApron.receiveShadow = true;
      this.scene.add(shopApron);

      // 中央微笑廣場蓮花地磚徽章 + 廣場四周環境裝飾（長椅、路燈、花台，避開走道）
      const emblem = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.042, 24), mat(0x4fb872));
      emblem.position.set(1380 * S, 0.021, 1080 * S);
      this.scene.add(emblem);
      const innerEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.045, 20), mat(0xf472b6));
      innerEmblem.position.set(1380 * S, 0.0225, 1080 * S);
      this.scene.add(innerEmblem);
      const centerPetal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.048, 16), mat(0xfef08a));
      centerPetal.position.set(1380 * S, 0.024, 1080 * S);
      this.scene.add(centerPetal);

      // 廣場四角溫馨路燈與花盆（遠離通道中心）
      for (const [lx, lz] of [[1265, 985], [1495, 985], [1265, 1175], [1495, 1175]]) {
        const lamp = new THREE.Group();
        lamp.position.set(lx * S, 0, lz * S);
        addCyl(lamp, 0.14, 0.18, 0.35, 0, 0.18, 0, 0x475569);
        addCyl(lamp, 0.07, 0.09, 2.3, 0, 1.3, 0, 0x334155);
        addSphere(lamp, 0.28, 0, 2.55, 0, 0xfef08a);
        addBox(lamp, 0.44, 0.08, 0.44, 0, 2.82, 0, 0x334155);
        this.scene.add(lamp);
      }
      // 廣場花箱與休息長椅
      for (const [bx, bz, rotY] of [[1235, 1020, 0], [1525, 1140, Math.PI]]) {
        const bench = new THREE.Group();
        bench.position.set(bx * S, 0, bz * S);
        bench.rotation.y = rotY;
        addBox(bench, 1.8, 0.12, 0.65, 0, 0.46, 0, 0xc6935d);
        addBox(bench, 1.8, 0.45, 0.12, 0, 0.72, -0.28, 0xb98954);
        addBox(bench, 0.12, 0.46, 0.55, -0.75, 0.23, 0, 0x475569);
        addBox(bench, 0.12, 0.46, 0.55, 0.75, 0.23, 0, 0x475569);
        this.scene.add(bench);
      }

      // 校門口斑馬線與家門口斑馬線（精準貼合大道）
      for (let cx = 678; cx <= 742; cx += 16) {
        addBox(this.scene, 0.34, 0.044, 1.15, cx * S, 0.022, 955 * S, 0xfffdf6);
      }
      for (let cx = 2282; cx <= 2358; cx += 16) {
        addBox(this.scene, 0.34, 0.044, 1.15, cx * S, 0.022, 975 * S, 0xfffdf6);
      }

      // ===== 學校操場紅土跑道 + 跑道線 + 綠草內場 + 籃球架與單槓 =====
      const pgX = (PLAYGROUND_BOUNDS.x + PLAYGROUND_BOUNDS.w * 0.5) * S;
      const pgZ = (PLAYGROUND_BOUNDS.y + PLAYGROUND_BOUNDS.h * 0.5) * S;
      const trackOuter = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.042, 36), mat(0xd96b4e, 0.88));
      trackOuter.scale.set(1.1, 1, 1.28);
      trackOuter.position.set(pgX, 0.021, pgZ);
      trackOuter.receiveShadow = true;

      // 跑道白色分道線
      const trackLane = new THREE.Mesh(new THREE.RingGeometry(5.95, 6.08, 40), new THREE.MeshBasicMaterial({ color: 0xfffdf6, side: THREE.DoubleSide }));
      trackLane.rotation.x = -Math.PI / 2;
      trackLane.scale.set(1.08, 1.26, 1);
      trackLane.position.set(pgX, 0.044, pgZ);

      const trackInner = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.048, 36), mat(0x5fb84c, 0.9));
      trackInner.scale.set(1.05, 1, 1.25);
      trackInner.position.set(pgX, 0.024, pgZ);
      trackInner.receiveShadow = true;

      this.scene.add(trackOuter, trackLane, trackInner);

      // 操場內場專屬硬化籃球場（位於草皮內場中央 x: 1515..1665, y: 370..570，完全避開紅土跑道）
      const courtGroup = new THREE.Group();
      courtGroup.position.set(pgX, 0, pgZ);
      const courtApron = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.016, 8.6), mat(0xcbd5e1, 0.86));
      courtApron.position.set(0, 0.056, 0);
      courtApron.receiveShadow = true;
      const courtSurface = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.018, 7.8), mat(0x3b82a6, 0.82));
      courtSurface.position.set(0, 0.060, 0);
      courtSurface.receiveShadow = true;
      courtGroup.add(courtApron, courtSurface);

      // 籃球場白色邊線、中線、中圈與禁區框線
      const lineMat = new THREE.MeshBasicMaterial({ color: 0xfffdf6, side: THREE.DoubleSide });
      const addCourtLine = (w, d, lx, lz) => {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(lx, 0.071, lz);
        courtGroup.add(line);
      };
      addCourtLine(5.6, 0.09, 0, -3.75); // 北底線
      addCourtLine(5.6, 0.09, 0, 3.75);  // 南底線
      addCourtLine(0.09, 7.58, -2.8, 0); // 西邊線
      addCourtLine(0.09, 7.58, 2.8, 0);  // 東邊線
      addCourtLine(5.6, 0.09, 0, 0);     // 中場線
      const centerCircle = new THREE.Mesh(new THREE.RingGeometry(0.82, 0.91, 28), lineMat);
      centerCircle.rotation.x = -Math.PI / 2;
      centerCircle.position.set(0, 0.072, 0);
      courtGroup.add(centerCircle);
      // 兩端禁區罰球圈
      for (const kz of [-2.8, 2.8]) {
        const sign = kz < 0 ? 1 : -1;
        addCourtLine(1.8, 0.08, 0, kz + sign * 0.95);
        addCourtLine(0.08, 1.9, -0.9, kz);
        addCourtLine(0.08, 1.9, 0.9, kz);
      }
      // 場上籃球
      addSphere(courtGroup, 0.16, -1.1, 0.22, -0.7, 0xea580c);
      this.scene.add(courtGroup);

      // 操場籃球架（設於籃球場北側底線外緣，面向南側球場，遠離紅土跑道且不遮擋視線）
      const buildHoop = (hx, hz, rotY) => {
        const hoop = new THREE.Group();
        hoop.position.set(hx * S, 0, hz * S);
        hoop.rotation.y = rotY;
        addBox(hoop, 0.42, 0.14, 0.42, 0, 0.07, -0.32, 0x64748b);
        addCyl(hoop, 0.1, 0.12, 2.7, 0, 1.35, -0.32, 0x334155);
        addBox(hoop, 1.45, 0.96, 0.09, 0, 2.58, 0, 0xffffff);
        addBox(hoop, 0.82, 0.56, 0.11, 0, 2.53, 0.01, 0xef4444);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 8, 16), mat(0xf97316));
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0, 2.3, 0.34);
        hoop.add(rim);
        this.scene.add(hoop);
      };
      buildHoop(1590, 368, 0);

      // 操場西南側腳踏車停放區（位於跑道外側草坪邊，附車架與座墊，不阻擋球場與跑道）
      const bikeGroup = new THREE.Group();
      bikeGroup.position.set(1360 * S, 0, 745 * S);
      addBox(bikeGroup, 1.65, 0.05, 0.85, 0, 0.025, 0, 0xd6d3d1);
      addBox(bikeGroup, 1.35, 0.08, 0.08, 0, 0.14, -0.26, 0x64748b);
      for (const wx of [-0.45, 0.45]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 18), mat(0x334155));
        wheel.position.set(wx, 0.3, 0);
        bikeGroup.add(wheel);
      }
      addBox(bikeGroup, 0.95, 0.08, 0.08, 0, 0.48, 0, 0x3b82f6);
      addBox(bikeGroup, 0.24, 0.08, 0.16, -0.24, 0.64, 0, 0x1e293b);
      addBox(bikeGroup, 0.08, 0.45, 0.08, 0.36, 0.65, 0, 0x94a3b8);
      addBox(bikeGroup, 0.08, 0.08, 0.48, 0.36, 0.86, 0, 0x1e293b);
      this.scene.add(bikeGroup);

      // 操場觀眾木看台長椅 + 單槓體能架與安全軟墊（跑道外側安全距離）
      for (const bz of [380, 560]) {
        const stand = new THREE.Group();
        stand.position.set(1820 * S, 0, bz * S);
        addBox(stand, 0.9, 0.38, 2.6, 0, 0.19, 0, 0xdeb887);
        addBox(stand, 0.5, 0.38, 2.6, 0.35, 0.56, 0, 0xc6935d);
        this.scene.add(stand);
      }
      const bars = new THREE.Group();
      bars.position.set(1395 * S, 0, 225 * S);
      addBox(bars, 2.5, 0.06, 1.35, 0, 0.03, 0, 0xfde68a);
      for (const px of [-0.9, 0.9]) {
        addCyl(bars, 0.06, 0.06, 1.65, px, 0.82, 0, 0x2563eb);
      }
      addCyl(bars, 0.045, 0.045, 1.9, 0, 1.6, 0, 0xf59e0b).rotation.z = Math.PI / 2;
      this.scene.add(bars);

      // ===== 保健室佈置（學校東南角：靠東牆病床、床頭櫃、屏風、掛牆十字藥櫃、候診椅） =====
      const nurseDecor = new THREE.Group();
      nurseDecor.position.set(1175 * S, 0, 650 * S);
      addBox(nurseDecor, 2.0, 0.5, 1.2, 0, 0.3, 0, 0xffffff);
      addBox(nurseDecor, 1.2, 0.14, 1.15, 0.32, 0.56, 0, 0xbae6fd);
      addBox(nurseDecor, 0.42, 0.18, 0.95, -0.7, 0.62, 0, 0x93c5fd);
      // 保健室白綠醫療屏風
      addBox(nurseDecor, 0.12, 1.75, 1.7, -1.65, 0.9, 0.1, 0xa7f3d0);
      addBox(nurseDecor, 0.16, 1.85, 0.1, -1.65, 0.92, -0.75, 0x94a3b8);
      addBox(nurseDecor, 0.16, 1.85, 0.1, -1.65, 0.92, 0.95, 0x94a3b8);
      // 掛於東側內牆的十字藥櫃標誌（不再懸空於室中央）
      addBox(nurseDecor, 0.2, 0.85, 0.85, 2.25, 1.35, -0.2, 0xffffff);
      addBox(nurseDecor, 0.24, 0.14, 0.5, 2.23, 1.35, -0.2, 0xef4444);
      addBox(nurseDecor, 0.24, 0.5, 0.14, 2.23, 1.35, -0.2, 0xef4444);
      // 候診小木椅與綠植
      addBox(nurseDecor, 1.3, 0.42, 0.55, -0.2, 0.24, 1.45, 0x60a5fa);
      addCyl(nurseDecor, 0.24, 0.18, 0.35, 1.35, 0.2, 1.1, 0xd97706);
      addSphere(nurseDecor, 0.32, 1.35, 0.55, 1.1, 0x4fb872);
      this.scene.add(nurseDecor);

      // ===== 自然公園生態小池塘 + 荷葉蓮花 + 木棧橋觀景台扶手 + 石燈籠與涼亭 =====
      const pondX = 2470 * S;
      const pondZ = 1710 * S;
      const shore = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.2, 0.032, 28), mat(0xebdab4, 0.95));
      shore.scale.set(1.1, 1, 0.85);
      shore.position.set(pondX, 0.016, pondZ);
      shore.receiveShadow = true;
      const pond = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.4, 0.04, 28),
        new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.25, metalness: 0.1 })
      );
      pond.scale.set(1.1, 1, 0.85);
      pond.position.set(pondX, 0.02, pondZ);
      this.scene.add(shore, pond);

      // 池塘荷葉與粉紅蓮花（全部置於開闊水面，不穿模木棧橋）
      for (const [lx, lz, hasBloom] of [[2485, 1650, true], [2540, 1675, false], [2445, 1765, true], [2540, 1750, false]]) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), mat(0x22c55e));
        pad.position.set(lx * S, 0.048, lz * S);
        this.scene.add(pad);
        if (hasBloom) {
          addSphere(this.scene, 0.16, lx * S, 0.16, lz * S, 0xf472b6);
        }
      }

      // 木棧橋觀景台（精準對應可走範圍 x: 2295..2424, y: 1666..1724，附左右與前端木扶手）
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 0.2, 2.7),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 })
      );
      bridge.position.set(2362 * S, 0.12, 1695 * S);
      bridge.castShadow = true;
      bridge.receiveShadow = true;
      this.scene.add(bridge);
      for (const bz of [-1.25, 1.25]) {
        for (const bx of [-2.3, 0, 2.55]) {
          addCyl(this.scene, 0.07, 0.08, 0.8, 2362 * S + bx, 0.5, 1695 * S + bz, 0x7d4b23);
        }
        addBox(this.scene, 5.2, 0.09, 0.12, 2362 * S + 0.1, 0.86, 1695 * S + bz, 0x9c6234);
      }
      // 前端安全木扶手（封閉觀景台前端，不走入水池）
      addBox(this.scene, 0.12, 0.09, 2.6, 2362 * S + 2.55, 0.86, 1695 * S, 0x9c6234);

      // 公園石燈籠、木涼亭與休憩長椅
      const lantern = new THREE.Group();
      lantern.position.set(2340 * S, 0, 1815 * S);
      addBox(lantern, 0.6, 0.25, 0.6, 0, 0.12, 0, 0x94a3b8);
      addCyl(lantern, 0.14, 0.2, 0.85, 0, 0.65, 0, 0xcbd5e1);
      addBox(lantern, 0.45, 0.4, 0.45, 0, 1.2, 0, 0xfef08a);
      addBox(lantern, 0.72, 0.2, 0.72, 0, 1.48, 0, 0x64748b);
      this.scene.add(lantern);

      const gazebo = new THREE.Group();
      gazebo.position.set(1975 * S, 0, 1435 * S);
      addCyl(gazebo, 1.75, 1.85, 0.18, 0, 0.09, 0, 0xe7d3ad, 6);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        addCyl(gazebo, 0.1, 0.12, 2.2, Math.cos(a) * 1.25, 1.2, Math.sin(a) * 1.25, 0x8d5b34);
      }
      const gRoof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.25, 6), mat(0x2d9354));
      gRoof.position.y = 2.85;
      gRoof.castShadow = true;
      gazebo.add(gRoof);
      this.scene.add(gazebo);

      for (const [dx, dz] of [[2460, 1695], [2500, 1730]]) {
        const duck = new THREE.Group();
        duck.position.set(dx * S, 0.12, dz * S);
        addSphere(duck, 0.2, 0, 0.06, 0, 0xffd43b);
        addSphere(duck, 0.13, 0.15, 0.22, 0, 0xffd43b);
        addBox(duck, 0.1, 0.05, 0.08, 0.27, 0.21, 0, 0xff7b29);
        this.scene.add(duck);
        this.animatedProps.ducks.push({ mesh: duck, baseX: dx * S, baseZ: dz * S });
      }

      // 動態可回收資源改由 render() 透過 syncDynamicResources(state.activeResources) 即時生成與移除
    }

    buildRecyclableMesh(type) {
      const meta = (RECYCLE_RESOURCE_META && RECYCLE_RESOURCE_META[type]) || {
        hex: 0x38bdf8,
        emissive: 0x0284c7,
        ring: 0xbae6fd
      };
      const itemGroup = new THREE.Group();
      if (type === "bottle") {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.42, 14),
          mat(0x38bdf8, 0.18, { emissive: meta.emissive, emissiveIntensity: 0.35 })
        );
        body.position.y = 0.21;
        const label = new THREE.Mesh(
          new THREE.CylinderGeometry(0.146, 0.146, 0.14, 14),
          mat(0xe0f2fe, 0.4)
        );
        label.position.y = 0.22;
        const neck = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.14, 0.14, 14),
          mat(0x7dd3fc, 0.2, { emissive: meta.emissive, emissiveIntensity: 0.3 })
        );
        neck.position.y = 0.49;
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.062, 0.062, 0.08, 12),
          mat(0x1d4ed8, 0.3)
        );
        cap.position.y = 0.59;
        itemGroup.add(body, label, neck, cap);
      } else if (type === "paper") {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.28, 0.32),
          mat(0xd99b52, 0.65, { emissive: meta.emissive, emissiveIntensity: 0.24 })
        );
        box.position.y = 0.18;
        const strapA = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.055), mat(0xfffbeb, 0.4));
        strapA.position.y = 0.18;
        const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.34), mat(0xfffbeb, 0.4));
        strapB.position.y = 0.18;
        const topSheet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.24), mat(0xfef3c7, 0.5));
        topSheet.position.y = 0.34;
        itemGroup.add(box, strapA, strapB, topSheet);
      } else if (type === "can") {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.36, 16),
          mat(0xef4444, 0.25, { metalness: 0.35, emissive: meta.emissive, emissiveIntensity: 0.32 })
        );
        body.position.y = 0.2;
        const topRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.144, 0.144, 0.045, 16),
          mat(0xe2e8f0, 0.2, { metalness: 0.6 })
        );
        topRim.position.y = 0.39;
        const botRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.144, 0.144, 0.045, 16),
          mat(0xe2e8f0, 0.2, { metalness: 0.6 })
        );
        botRim.position.y = 0.02;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.143, 0.143, 0.1, 16), mat(0xfef08a, 0.3));
        stripe.position.y = 0.2;
        itemGroup.add(body, topRim, botRim, stripe);
      } else if (type === "battery") {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.145, 0.145, 0.36, 16),
          mat(0xa855f7, 0.25, { metalness: 0.25, emissive: meta.emissive, emissiveIntensity: 0.36 })
        );
        body.position.y = 0.2;
        const topCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.148, 0.148, 0.1, 16),
          mat(0xf59e0b, 0.22, { metalness: 0.45 })
        );
        topCap.position.y = 0.41;
        const nub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12),
          mat(0xe2e8f0, 0.2, { metalness: 0.65 })
        );
        nub.position.y = 0.48;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.149, 0.149, 0.07, 16), mat(0xfef08a, 0.3));
        band.position.y = 0.18;
        itemGroup.add(body, topCap, nub, band);
      } else {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.11, 0.36, 14),
          mat(0x10b981, 0.18, { emissive: meta.emissive, emissiveIntensity: 0.35 })
        );
        cup.position.y = 0.18;
        const lid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14),
          mat(0xecfdf5, 0.3)
        );
        lid.position.y = 0.38;
        const straw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.24, 8),
          mat(0xfacc15, 0.35)
        );
        straw.position.set(0.05, 0.48, 0);
        straw.rotation.z = -0.22;
        itemGroup.add(cup, lid, straw);
      }
      return { itemGroup, ringColor: meta.ring };
    }

    syncDynamicResources(activeResources) {
      const activeIds = new Set(activeResources.map((r) => r.id));
      for (const [id, dm] of this.dropMeshes.entries()) {
        if (!activeIds.has(id)) {
          this.scene.remove(dm.group);
          this.dropMeshes.delete(id);
        }
      }
      for (const drop of activeResources) {
        if (this.dropMeshes.has(drop.id)) continue;
        const { itemGroup, ringColor } = this.buildRecyclableMesh(drop.type);
        const g = new THREE.Group();
        g.position.set(drop.x * S, 0, drop.y * S);
        const glow = new THREE.Mesh(
          new THREE.RingGeometry(0.42, 0.66, 22),
          new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.055;
        itemGroup.position.y = 0.42;
        itemGroup.scale.setScalar(1.35);
        g.add(glow, itemGroup);
        this.scene.add(g);
        this.dropMeshes.set(drop.id, { group: g, orb: itemGroup, type: drop.type });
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
      const lunchFloorTex = Textures3D.createCheckerTileTexture("#fffdf6", "#d1fae5", 6, 5);
      const clinicFloorTex = Textures3D.createCheckerTileTexture("#f8fafc", "#dbeafe", 5, 4);
      const homeFloorTex = Textures3D.createHomeFloorTexture();
      const woodTex = Textures3D.createWoodTexture();

      // ===== 1. 學校建築 (豐富雙色校舍：暖奶白牆面 + 清新校園藍／鼠尾草綠腰牆 + 玻璃窗花台 + 室內分區地坪) =====
      const sx = (SCHOOL_BOUNDS.x + SCHOOL_BOUNDS.w * 0.5) * S;
      const sz = (SCHOOL_BOUNDS.y + SCHOOL_BOUNDS.h * 0.5) * S;
      const sw = SCHOOL_BOUNDS.w * S;
      const sd = SCHOOL_BOUNDS.h * S;

      const schoolFloor = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.05, sd),
        new THREE.MeshStandardMaterial({ map: schoolFloorTex, roughness: 0.72 })
      );
      schoolFloor.position.set(sx, 0.025, sz);
      schoolFloor.receiveShadow = true;
      this.scene.add(schoolFloor);

      // 學校內部機能分區地毯／地磚（清楚區分教室、午膳區、走廊與保健室！）
      const lunchMat = new THREE.Mesh(
        new THREE.BoxGeometry(20.5, 0.012, 13.8),
        new THREE.MeshStandardMaterial({ map: lunchFloorTex, roughness: 0.7 })
      );
      lunchMat.position.set(970 * S, 0.056, 345 * S);
      lunchMat.receiveShadow = true;
      this.scene.add(lunchMat);

      const clinicMat = new THREE.Mesh(
        new THREE.BoxGeometry(10.8, 0.012, 11.0),
        new THREE.MeshStandardMaterial({ map: clinicFloorTex, roughness: 0.65 })
      );
      clinicMat.position.set(1095 * S, 0.056, 705 * S);
      clinicMat.receiveShadow = true;
      this.scene.add(clinicMat);

      // 校園走廊地磚與迎賓踏墊（連續拼接不留空隙、不重疊穿牆，串聯南大門、走廊、教室與保健室）
      const corridorTexH = Textures3D.createCheckerTileTexture("#f8fafc", "#e2e8f0", 16, 3);
      const corridorTexV = Textures3D.createCheckerTileTexture("#f8fafc", "#e2e8f0", 3, 3);
      const corridorHoriz = new THREE.Mesh(
        new THREE.BoxGeometry(24.0, 0.012, 3.4),
        new THREE.MeshStandardMaterial({ map: corridorTexH, roughness: 0.72 })
      );
      corridorHoriz.position.set(660 * S, 0.056, 660 * S);
      corridorHoriz.receiveShadow = true;

      const corridorStem = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.012, 4.5),
        new THREE.MeshStandardMaterial({ map: corridorTexV, roughness: 0.72 })
      );
      corridorStem.position.set(710 * S, 0.056, 759 * S);
      corridorStem.receiveShadow = true;
      this.scene.add(corridorHoriz, corridorStem);

      // 南大門入口迎賓地墊（米白邊框＋校園藍內墊）
      addBox(this.scene, 5.6, 0.012, 1.75, 710 * S, 0.064, 838 * S, 0xfef3c7, 0.85);
      addBox(this.scene, 5.1, 0.012, 1.35, 710 * S, 0.073, 838 * S, 0x4b8ec2, 0.85);

      // 通往操場東門地墊（米白邊框＋鼠尾草綠內墊）
      addBox(this.scene, 3.4, 0.012, 3.4, 1204 * S, 0.065, 520 * S, 0xfef3c7, 0.85);
      addBox(this.scene, 2.9, 0.012, 2.9, 1204 * S, 0.074, 520 * S, 0x76b893, 0.85);

      // 走廊靠牆休息長凳與盆栽（讓進校走廊更有校園生活感）
      const hallwayBench = new THREE.Group();
      hallwayBench.position.set(300 * S, 0, 578 * S);
      addBox(hallwayBench, 1.9, 0.12, 0.65, 0, 0.44, 0, 0xc6935d);
      addBox(hallwayBench, 1.9, 0.42, 0.12, 0, 0.7, -0.26, 0xb98954);
      addBox(hallwayBench, 0.12, 0.44, 0.54, -0.78, 0.22, 0, 0x475569);
      addBox(hallwayBench, 0.12, 0.44, 0.54, 0.78, 0.22, 0, 0x475569);
      this.scene.add(hallwayBench);

      // 南門玄關右側榮譽展示櫃與綠植
      addBox(this.scene, 1.2, 1.35, 0.6, 850 * S, 0.68, 838 * S, 0x8d5b34);
      addBox(this.scene, 1.0, 0.55, 0.54, 850 * S, 1.0, 835 * S, 0xbae6fd, 0.25);
      addCyl(this.scene, 0.22, 0.16, 0.36, 905 * S, 0.18, 838 * S, 0xd97706);
      addSphere(this.scene, 0.32, 905 * S, 0.54, 838 * S, 0x4fb872);

      // 學校牆面：上段暖奶白 + 下段天藍／暖木護牆板（不再單調！）
      for (const seg of SCHOOL_WALL_SEGMENTS) {
        const isOuter = seg.w > 200 || seg.h > 200;
        const h = isOuter ? 2.85 : 2.15;
        const wx = (seg.x + seg.w * 0.5) * S;
        const wz = (seg.y + seg.h * 0.5) * S;
        const ww = seg.w * S;
        const wd = seg.h * S;

        // 上層牆體
        addBox(
          this.scene,
          ww,
          h,
          wd,
          wx,
          h * 0.5,
          wz,
          isOuter ? 0xfffaf0 : 0xf4ead5,
          0.76
        );
        // 下層雙色腰牆（外牆使用沉穩校舍天藍灰、內牆使用溫馨鼠尾草綠木飾板）
        addBox(
          this.scene,
          ww + 0.06,
          0.95,
          wd + 0.06,
          wx,
          0.48,
          wz,
          isOuter ? 0x4b8ec2 : 0x76b893,
          0.72
        );
        // 腰牆木質壓條
        addBox(
          this.scene,
          ww + 0.09,
          0.1,
          wd + 0.09,
          wx,
          0.98,
          wz,
          0xc88a55,
          0.65
        );
      }

      // 學校轉角磚木裝飾柱
      for (const [px, pz] of [
        [165, 145], [1252, 145], [165, 872], [1252, 872], [608, 868], [812, 868]
      ]) {
        addBox(this.scene, 0.72, 3.0, 0.72, px * S, 1.5, pz * S, 0xd48c58, 0.7);
      }

      // 學校外牆玻璃窗與窗台花箱（南牆與西牆）
      const addSchoolWindow = (x, y, rotY = 0) => {
        const wg = new THREE.Group();
        wg.position.set(x * S, 1.72, y * S);
        wg.rotation.y = rotY;
        addBox(wg, 2.5, 1.28, 0.72, 0, 0, 0, 0xfffdf4, 0.5);
        addBox(wg, 2.2, 1.0, 0.78, 0, 0, 0, 0x7dd3fc, 0.2, { metalness: 0.25 });
        addBox(wg, 0.08, 1.05, 0.82, 0, 0, 0, 0xfffdf4, 0.5);
        // 窗下小花箱
        addBox(wg, 2.4, 0.28, 0.45, 0, -0.78, 0.45, 0xb98954, 0.75);
        for (const fx of [-0.7, 0, 0.7]) {
          addSphere(wg, 0.18, fx, -0.56, 0.46, fx === 0 ? 0xf472b6 : 0xfbbf24);
        }
        this.scene.add(wg);
      };
      addSchoolWindow(320, 868, 0);
      addSchoolWindow(480, 868, 0);
      addSchoolWindow(950, 868, 0);
      addSchoolWindow(1110, 868, 0);
      addSchoolWindow(172, 320, -Math.PI / 2);
      addSchoolWindow(172, 680, -Math.PI / 2);

      // 教室西牆班級圖書角書櫃與學生儲物櫃（皆緊靠西牆擺放）
      const bookshelf = new THREE.Group();
      bookshelf.position.set(197 * S, 0, 250 * S);
      addBox(bookshelf, 0.52, 1.55, 2.4, 0, 0.78, 0, 0x8d5b34);
      for (const sy of [0.35, 0.8, 1.25]) {
        addBox(bookshelf, 0.44, 0.24, 0.65, 0.06, sy, -0.68, 0x3b82f6);
        addBox(bookshelf, 0.44, 0.24, 0.65, 0.06, sy, 0.02, 0xf59e0b);
        addBox(bookshelf, 0.44, 0.24, 0.65, 0.06, sy, 0.72, 0x4fb872);
      }
      this.scene.add(bookshelf);

      const lockerGroup = new THREE.Group();
      lockerGroup.position.set(205 * S, 0, 395 * S);
      for (let i = 0; i < 4; i++) {
        addBox(lockerGroup, 0.75, 1.55, 0.88, 0, 0.78, (i - 1.5) * 0.96, i % 2 === 0 ? 0x60a5fa : 0x93c5fd);
      }
      this.scene.add(lockerGroup);

      // 北牆佈置：左側班級文化布告欄（對應晨光區）、右側教室大黑板與講台階（對應課桌椅區）＋ 午膳區靠牆飲水機
      // 1) 班級榮譽文化布告欄（北牆西側，貼牆安裝）
      addBox(this.scene, 3.2, 1.25, 0.16, 310 * S, 1.48, 166 * S, 0x9c6234);
      addBox(this.scene, 2.9, 1.0, 0.2, 310 * S, 1.48, 168 * S, 0x86efac);
      addBox(this.scene, 0.75, 0.55, 0.22, 275 * S, 1.54, 169 * S, 0xfef08a);
      addBox(this.scene, 0.85, 0.55, 0.22, 335 * S, 1.44, 169 * S, 0xfbcfe8);

      // 2) 教室主黑板、木框、粉筆槽、牆上時鐘與木質講台階（北牆東側，正對課桌椅）
      addBox(this.scene, 4.9, 1.65, 0.16, 540 * S, 1.52, 166 * S, 0x8d5b34);
      addBox(this.scene, 4.6, 1.42, 0.2, 540 * S, 1.52, 168 * S, 0x24563a);
      addBox(this.scene, 4.7, 0.1, 0.28, 540 * S, 0.82, 171 * S, 0xb98954);
      addCyl(this.scene, 0.34, 0.34, 0.12, 540 * S, 2.58, 167 * S, 0xfffdf4, 20).rotation.x = Math.PI / 2;
      addCyl(this.scene, 0.27, 0.27, 0.14, 540 * S, 2.58, 168 * S, 0x3b82f6, 20).rotation.x = Math.PI / 2;
      addBox(this.scene, 2.8, 0.16, 0.92, 540 * S, 0.08, 198 * S, 0xd4a373);

      // 3) 午膳區靠牆飲水機
      addBox(this.scene, 0.75, 1.35, 0.65, 725 * S, 0.68, 178 * S, 0xe2e8f0, 0.4);
      addCyl(this.scene, 0.22, 0.22, 0.45, 725 * S, 1.58, 178 * S, 0x38bdf8);

      // 校門口迎賓階梯、花台、校園旗桿與藍色校門拱門
      addBox(this.scene, 7.6, 0.056, 1.8, 710 * S, 0.034, 895 * S, 0xe2c38f);
      for (const px of [580, 840]) {
        addBox(this.scene, 1.5, 0.42, 0.95, px * S, 0.21, 908 * S, 0xd48c58);
        addSphere(this.scene, 0.26, px * S - 0.35, 0.52, 908 * S, 0x4fb872);
        addSphere(this.scene, 0.22, px * S + 0.3, 0.48, 908 * S, 0xf472b6);
      }
      // 校門前升旗台與飄揚校旗
      const flagPole = new THREE.Group();
      flagPole.position.set(530 * S, 0, 915 * S);
      addCyl(flagPole, 0.55, 0.62, 0.3, 0, 0.15, 0, 0xe2e8f0);
      addCyl(flagPole, 0.06, 0.08, 4.3, 0, 2.3, 0, 0xf8fafc);
      const flag = addBox(flagPole, 1.15, 0.7, 0.06, 0.6, 4.05, 0, 0x3b82f6);
      addSphere(flagPole, 0.14, 0.6, 4.05, 0.04, 0xfef08a);
      this.animatedProps.flags.push(flag);
      this.scene.add(flagPole);

      addBox(this.scene, 8.2, 0.68, 0.55, 710 * S, 3.25, 875 * S, 0x2563eb, 0.55);
      const schoolSign = this.makeSignSprite("🏫 幸福小學", "#2563eb", "#ffffff");
      schoolSign.position.set(710 * S, 4.2, 875 * S);
      this.scene.add(schoolSign);

      // 學校可淡出雙層暖彩屋頂 + 精緻時鐘塔
      this.schoolRoofGroup = new THREE.Group();
      this.schoolRoofGroup.position.set(sx, 2.95, sz);
      this.schoolRoofMats = [];
      const srBaseMat = new THREE.MeshStandardMaterial({ color: 0xd96b4e, roughness: 0.72, transparent: true, opacity: 0.96 });
      const srTopMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.68, transparent: true, opacity: 0.96 });
      const srTrimMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.55, transparent: true, opacity: 0.96 });
      const srClockMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5, transparent: true, opacity: 0.96 });
      this.schoolRoofMats.push(srBaseMat, srTopMat, srTrimMat, srClockMat);

      const srTrim = new THREE.Mesh(new THREE.BoxGeometry(sw + 1.1, 0.18, sd + 0.9), srTrimMat);
      srTrim.position.y = -0.14;
      const srBase = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.8, 0.44, sd + 0.6), srBaseMat);
      srBase.castShadow = true;
      const srTop = new THREE.Mesh(new THREE.BoxGeometry(sw - 3.2, 0.7, sd - 3.8), srTopMat);
      srTop.position.y = 0.54;
      const clockTower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 2.4), srTrimMat);
      clockTower.position.set(0, 1.55, sd * 0.38);
      const towerCap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.25, 4), srClockMat);
      towerCap.rotation.y = Math.PI / 4;
      towerCap.position.set(0, 3.2, sd * 0.38);
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 18), srTopMat);
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(0, 1.72, sd * 0.38 + 1.2);
      const clockInner = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.18, 18), srTrimMat);
      clockInner.rotation.x = Math.PI / 2;
      clockInner.position.set(0, 1.72, sd * 0.38 + 1.21);
      this.schoolRoofGroup.add(srTrim, srBase, srTop, clockTower, towerCap, clockFace, clockInner);
      this.scene.add(this.schoolRoofGroup);

      // ===== 2. 家庭生活小屋 (溫暖杏色 + 鼠尾草綠腰牆 + 窗戶花盆 + 紅色郵筒 + 室內電視/書櫃/冰箱) =====
      const hx = (HOME_BOUNDS.x + HOME_BOUNDS.w * 0.5) * S;
      const hz = (HOME_BOUNDS.y + HOME_BOUNDS.h * 0.5) * S;
      const hw = HOME_BOUNDS.w * S;
      const hd = HOME_BOUNDS.h * S;

      const homeFloor = new THREE.Mesh(
        new THREE.BoxGeometry(hw, 0.05, hd),
        new THREE.MeshStandardMaterial({ map: homeFloorTex, roughness: 0.72 })
      );
      homeFloor.position.set(hx, 0.025, hz);
      homeFloor.receiveShadow = true;
      this.scene.add(homeFloor);

      for (const seg of HOME_WALL_SEGMENTS) {
        const isOuter = seg.w > 220 || seg.h > 220;
        const h = isOuter ? 2.75 : 2.05;
        const wx = (seg.x + seg.w * 0.5) * S;
        const wz = (seg.y + seg.h * 0.5) * S;
        addBox(this.scene, seg.w * S, h, seg.h * S, wx, h * 0.5, wz, isOuter ? 0xfff6e6 : 0xf2dec0, 0.76);
        addBox(this.scene, seg.w * S + 0.06, 0.85, seg.h * S + 0.06, wx, 0.43, wz, isOuter ? 0xe07a5f : 0xd4a373, 0.75);
      }

      // 家庭小屋玻璃窗、窗台花箱與前院郵筒、迎賓花盆
      for (const wx of [2080, 2560]) {
        addBox(this.scene, 2.3, 1.15, 0.7, wx * S, 1.68, 868 * S, 0xfffdf4);
        addBox(this.scene, 2.0, 0.88, 0.76, wx * S, 1.68, 868 * S, 0xbae6fd, 0.2);
        addBox(this.scene, 2.2, 0.28, 0.44, wx * S, 0.94, 882 * S, 0xb98954, 0.75);
        for (const fx of [-0.65, 0, 0.65]) {
          addSphere(this.scene, 0.17, wx * S + fx, 1.15, 883 * S, fx === 0 ? 0xfbbf24 : 0xf472b6);
        }
      }
      // 居家小郵筒與前院迎賓盆栽
      addCyl(this.scene, 0.07, 0.08, 0.95, 2170 * S, 0.48, 910 * S, 0x8d5b34);
      addBox(this.scene, 0.42, 0.34, 0.56, 2170 * S, 1.02, 910 * S, 0xef4444);
      for (const px of [2125, 2510]) {
        addCyl(this.scene, 0.3, 0.22, 0.4, px * S, 0.2, 902 * S, 0xd97706);
        addSphere(this.scene, 0.36, px * S, 0.56, 902 * S, 0x4fb872);
        addSphere(this.scene, 0.16, px * S + 0.14, 0.76, 905 * S, 0xf472b6);
      }

      // 客廳溫馨布置：電視櫃＋家庭合照牆框＋角落立燈植栽＋西牆展示書櫃
      addBox(this.scene, 2.1, 0.52, 0.6, 2120 * S, 0.28, 198 * S, 0x8d5b34);
      addBox(this.scene, 1.5, 0.92, 0.14, 2120 * S, 1.02, 194 * S, 0x1e293b);
      addBox(this.scene, 1.32, 0.76, 0.16, 2120 * S, 1.02, 195 * S, 0x60a5fa);
      // 北牆溫馨家庭合照與掛飾
      for (const [fx, col] of [[2045, 0xfde68a], [2195, 0xfbcfe8]]) {
        addBox(this.scene, 0.85, 0.68, 0.1, fx * S, 1.52, 186 * S, 0x9c6234);
        addBox(this.scene, 0.68, 0.52, 0.12, fx * S, 1.52, 187 * S, col);
      }
      // 客廳西北角落地暖燈與大葉盆栽
      addCyl(this.scene, 0.26, 0.2, 0.38, 1984 * S, 0.2, 206 * S, 0xd97706);
      addSphere(this.scene, 0.38, 1984 * S, 0.62, 206 * S, 0x4fb872);
      addCyl(this.scene, 0.18, 0.22, 0.08, 2010 * S, 0.04, 204 * S, 0x8d5b34);
      addCyl(this.scene, 0.04, 0.04, 1.55, 2010 * S, 0.82, 204 * S, 0x9c6234);
      addCyl(this.scene, 0.2, 0.32, 0.36, 2010 * S, 1.65, 204 * S, 0xfef08a);
      // 客廳西牆居家展示櫃
      const livingCabinet = new THREE.Group();
      livingCabinet.position.set(1982 * S, 0, 340 * S);
      addBox(livingCabinet, 0.56, 1.45, 2.2, 0, 0.72, 0, 0x8d5b34);
      addBox(livingCabinet, 0.44, 0.28, 0.55, 0.08, 1.1, -0.5, 0xfbbf24);
      addBox(livingCabinet, 0.44, 0.28, 0.55, 0.08, 1.1, 0.45, 0x60a5fa);
      addSphere(livingCabinet, 0.18, 0, 1.6, 0, 0x4fb872);
      this.scene.add(livingCabinet);

      // 書房兼臥室靠牆家具：北牆大書櫃、靠北牆書桌與座椅、作息表、東牆單人床與床頭櫃
      const studyShelf = new THREE.Group();
      studyShelf.position.set(2368 * S, 0, 198 * S);
      addBox(studyShelf, 1.8, 1.75, 0.52, 0, 0.88, 0, 0x8d5b34);
      for (const sy of [0.42, 0.92, 1.4]) {
        addBox(studyShelf, 0.46, 0.26, 0.42, -0.52, sy, 0.06, 0x3b82f6);
        addBox(studyShelf, 0.46, 0.26, 0.42, 0.0, sy, 0.06, 0xf59e0b);
        addBox(studyShelf, 0.46, 0.26, 0.42, 0.52, sy, 0.06, 0x10b981);
      }
      this.scene.add(studyShelf);

      // 靠北牆書桌（不浮在室中央）、檯燈、聯絡簿、鉛筆盒、書包、椅子與牆上作息表
      const studyDesk = new THREE.Group();
      studyDesk.position.set(2472 * S, 0, 206 * S);
      addBox(studyDesk, 2.1, 0.72, 0.92, 0, 0.36, 0, 0xc6935d);
      addBox(studyDesk, 0.48, 0.06, 0.34, -0.15, 0.75, 0.05, 0xfffdf4); // 聯絡簿
      addBox(studyDesk, 0.32, 0.08, 0.16, 0.36, 0.76, 0.12, 0x3b82f6);  // 鉛筆盒
      addCyl(studyDesk, 0.05, 0.13, 0.42, 0.68, 0.92, -0.16, 0xfbbf24); // 檯燈座
      addSphere(studyDesk, 0.18, 0.68, 1.16, -0.16, 0xfef08a);           // 暖黃檯燈罩
      addBox(studyDesk, 0.44, 0.48, 0.26, -1.24, 0.24, 0.02, 0x3b82f6);  // 藍書包
      addBox(studyDesk, 0.4, 0.18, 0.06, -1.24, 0.38, 0.17, 0xdbeafe);
      addBox(studyDesk, 0.56, 0.08, 0.5, 0, 0.44, 0.65, 0x60a5fa);       // 書桌座椅
      addBox(studyDesk, 0.56, 0.44, 0.08, 0, 0.68, 0.87, 0x3b82f6);
      this.scene.add(studyDesk);

      // 北牆個人作息表／軟木佈告欄（正對書桌上方）
      addBox(this.scene, 1.65, 0.96, 0.12, 2472 * S, 1.56, 187 * S, 0xb98954);
      addBox(this.scene, 1.45, 0.76, 0.14, 2472 * S, 1.56, 188 * S, 0xfef3c7);
      addBox(this.scene, 0.5, 0.26, 0.16, 2452 * S, 1.66, 189 * S, 0x93c5fd);
      addBox(this.scene, 0.5, 0.26, 0.16, 2492 * S, 1.46, 189 * S, 0xfca5a5);

      // 東牆溫馨單人床（靠東牆朝西，含床頭板、枕頭與水藍棉被）
      const bedGroup = new THREE.Group();
      bedGroup.position.set(2624 * S, 0, 298 * S);
      addBox(bedGroup, 3.6, 0.42, 2.45, 0, 0.24, 0, 0xc6935d);      // 床架
      addBox(bedGroup, 0.2, 1.15, 2.5, 1.72, 0.58, 0, 0x8d5b34);    // 東側床頭板
      addBox(bedGroup, 3.35, 0.22, 2.28, -0.05, 0.52, 0, 0xfffdf6); // 床墊
      addBox(bedGroup, 2.25, 0.26, 2.34, -0.58, 0.56, 0, 0x7dd3fc); // 折整齊的水藍棉被
      addBox(bedGroup, 0.68, 0.18, 1.1, 1.18, 0.68, 0, 0xffffff);   // 蓬鬆枕頭
      addSphere(bedGroup, 0.16, 1.05, 0.72, -0.65, 0xfef08a);       // 床角小抱枕
      this.scene.add(bedGroup);

      // 床頭櫃與小鬧鐘（緊靠東牆位於床頭北側）
      const nightstand = new THREE.Group();
      nightstand.position.set(2652 * S, 0, 224 * S);
      addBox(nightstand, 0.88, 0.62, 0.88, 0, 0.31, 0, 0xb98954);
      addCyl(nightstand, 0.16, 0.16, 0.12, -0.1, 0.74, 0.08, 0xef4444).rotation.z = Math.PI / 2; // 小鬧鐘
      addSphere(nightstand, 0.11, -0.1, 0.88, 0.08, 0xfef08a);
      addCyl(nightstand, 0.06, 0.1, 0.24, 0.16, 0.74, -0.15, 0xfbbf24); // 床頭小夜燈
      addSphere(nightstand, 0.14, 0.16, 0.9, -0.15, 0xfef08a);
      this.scene.add(nightstand);

      // 東南角小衣櫃（靠東牆擺放）
      const wardrobe = new THREE.Group();
      wardrobe.position.set(2654 * S, 0, 445 * S);
      addBox(wardrobe, 0.95, 1.95, 2.0, 0, 0.98, 0, 0xb98954);
      addBox(wardrobe, 0.06, 1.75, 0.9, -0.48, 0.98, -0.48, 0xdeb887);
      addBox(wardrobe, 0.06, 1.75, 0.9, -0.48, 0.98, 0.48, 0xdeb887);
      addSphere(wardrobe, 0.05, -0.52, 0.98, -0.12, 0xfbbf24);
      addSphere(wardrobe, 0.05, -0.52, 0.98, 0.12, 0xfbbf24);
      this.scene.add(wardrobe);

      // 廚房料理台、水槽、瓦斯爐與水壺（緊靠隔間牆與冰箱相連）
      const kitchenCounter = new THREE.Group();
      kitchenCounter.position.set(2592 * S, 0, 558 * S);
      addBox(kitchenCounter, 3.2, 0.82, 0.95, 0, 0.41, 0, 0x76b893);
      addBox(kitchenCounter, 3.3, 0.1, 1.04, 0, 0.86, 0, 0xfffdf6);
      addBox(kitchenCounter, 0.85, 0.06, 0.62, -0.75, 0.92, 0, 0xe2e8f0); // 洗碗槽
      addCyl(kitchenCounter, 0.04, 0.05, 0.3, -0.75, 1.06, -0.28, 0x94a3b8); // 水龍頭
      addBox(kitchenCounter, 0.95, 0.06, 0.62, 0.75, 0.92, 0, 0x334155);  // 爐台
      addCyl(kitchenCounter, 0.22, 0.24, 0.24, 0.58, 1.07, 0.05, 0xfbbf24); // 黃色茶壺
      this.scene.add(kitchenCounter);

      // 餐廳冰箱（靠東北牆角擺放）
      addBox(this.scene, 0.95, 1.95, 0.9, 2654 * S, 0.98, 560 * S, 0xf8fafc, 0.35);
      addBox(this.scene, 0.98, 0.06, 0.92, 2654 * S, 1.15, 560 * S, 0x94a3b8);

      // 家庭溫馨琴房角落（直立木鋼琴與琴椅，位於西南區北牆邊）
      const pianoGroup = new THREE.Group();
      pianoGroup.position.set(2025 * S, 0, 562 * S);
      addBox(pianoGroup, 2.2, 1.45, 0.78, 0, 0.73, -0.1, 0x6b3e26);
      addBox(pianoGroup, 2.15, 0.14, 0.45, 0, 0.84, 0.32, 0xfffdf6); // 琴鍵蓋
      addBox(pianoGroup, 1.1, 0.45, 0.48, 0, 0.23, 0.85, 0x8d5b34);  // 琴椅
      this.scene.add(pianoGroup);

      // 玄關迎賓鞋櫃穿鞋凳與傘桶（大門左右兩側）
      addBox(this.scene, 1.8, 0.5, 0.65, 2170 * S, 0.25, 836 * S, 0xc6935d);
      addBox(this.scene, 1.65, 0.1, 0.56, 2170 * S, 0.54, 836 * S, 0xfde68a);
      addCyl(this.scene, 0.2, 0.18, 0.52, 2455 * S, 0.26, 838 * S, 0x2a9d8f);
      addCyl(this.scene, 0.03, 0.03, 0.75, 2452 * S, 0.58, 838 * S, 0xf27a66);

      // 溫暖的家寬敞朝南正門（迎賓地墊 + 門廊燈柱 + 醒目招牌）
      addBox(this.scene, 6.6, 0.056, 2.2, 2320 * S, 0.034, 895 * S, 0xf27a66);
      addBox(this.scene, 9.2, 0.58, 0.48, 2320 * S, 3.15, 875 * S, 0xe07a5f, 0.6);
      for (const lx of [2200, 2440]) {
        addCyl(this.scene, 0.12, 0.16, 1.8, lx * S, 0.9, 895 * S, 0x8d5b34);
        addSphere(this.scene, 0.26, lx * S, 1.9, 895 * S, 0xfef08a);
      }
      const homeSign = this.makeSignSprite("🏡 溫暖的家", "#e07a5f", "#ffffff");
      homeSign.scale.set(4.5, 1.02, 1);
      homeSign.position.set(2320 * S, 4.15, 875 * S);
      this.scene.add(homeSign);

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

      // ===== 4. 商店街屋舍（玻璃櫥窗、木質大門、戶外陽傘茶座與彩旗） =====
      const sb = SHOP_BUILDING_RECT;
      const shopGroup = new THREE.Group();
      shopGroup.position.set((sb.x + sb.w * 0.5) * S, 0, (sb.y + sb.h * 0.5) * S);
      addBox(shopGroup, sb.w * S, 3.0, sb.h * S, 0, 1.5, 0, 0xfff5dc);
      addBox(shopGroup, sb.w * S + 0.08, 0.72, sb.h * S + 0.08, 0, 0.36, 0, 0x2a9d8f);
      // 玻璃櫥窗與大門
      addBox(shopGroup, 2.2, 1.65, 0.14, 0, 0.88, sb.h * S * 0.5 + 0.02, 0x93c5fd, 0.2);
      addBox(shopGroup, 2.4, 1.2, 0.14, -3.2, 1.25, sb.h * S * 0.5 + 0.02, 0xbae6fd, 0.2);
      addBox(shopGroup, 2.4, 1.2, 0.14, 3.2, 1.25, sb.h * S * 0.5 + 0.02, 0xbae6fd, 0.2);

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

      // 商店門外戶外陽傘小桌椅與環保回收小站
      const cafe = new THREE.Group();
      cafe.position.set(275 * S, 0, 1460 * S);
      addCyl(cafe, 0.68, 0.68, 0.08, 0, 0.72, 0, 0xfffdf4);
      addCyl(cafe, 0.08, 0.12, 0.7, 0, 0.36, 0, 0x8d5b34);
      addCyl(cafe, 0.05, 0.05, 2.1, 0, 1.25, 0, 0x9c6234);
      const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.55, 8), mat(0xf59e0b));
      umbrella.position.y = 2.35;
      cafe.add(umbrella);
      for (const sxOff of [-0.95, 0.95]) {
        addCyl(cafe, 0.26, 0.26, 0.44, sxOff, 0.22, 0, 0xf27a66);
      }
      this.scene.add(cafe);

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
      ctx.fillText(`${station.icon} ${station.name}`, 250, 46, 456);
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
      this.stationRing = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 1.85, 36),
        new THREE.MeshBasicMaterial({
          color: 0xf7b838,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4
        })
      );
      this.stationRing.rotation.x = -Math.PI / 2;
      this.stationRing.renderOrder = 4;
      this.stationRing.visible = false;
      this.scene.add(this.stationRing);

      this.approachRing = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.5, 32),
        new THREE.MeshBasicMaterial({
          color: 0x4fb872,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3
        })
      );
      this.approachRing.rotation.x = -Math.PI / 2;
      this.approachRing.renderOrder = 3;
      this.approachRing.visible = false;
      this.scene.add(this.approachRing);

      this.targetMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.42, 24),
        new THREE.MeshBasicMaterial({
          color: 0x3b82f6,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        })
      );
      this.targetMarker.rotation.x = -Math.PI / 2;
      this.targetMarker.renderOrder = 2;
      this.targetMarker.visible = false;
      this.scene.add(this.targetMarker);

      for (const st of SCENARIO_STATIONS) {
        const g = new THREE.Group();
        g.position.set(st.x * S, 0, st.y * S);
        let labelH = 3.2;

        switch (st.visualType) {
          case "morning_podium": {
            // 晨光講台與柔和地毯（大黑板與布告欄已貼齊北牆，不再於室中央懸空擺設第二面黑板）
            addBox(g, 2.4, 0.016, 1.8, 0, 0.058, 0.15, 0xfde68a);
            addBox(g, 1.15, 1.02, 0.72, 0, 0.54, -0.42, 0xb98954);
            addBox(g, 1.25, 0.08, 0.82, 0, 1.07, -0.42, 0x9c6234);
            addSphere(g, 0.22, -0.22, 1.26, -0.42, 0xf59e0b);
            addBox(g, 0.36, 0.08, 0.28, 0.26, 1.14, -0.42, 0x60a5fa);
            break;
          }
          case "classroom_desk": {
            // 雙排學生課桌椅（正對北牆大黑板，附椅背與書本，中間留有走道）
            for (const [dx, dz] of [[-0.95, -1.2], [0.95, -1.2], [-0.95, 0.25], [0.95, 0.25]]) {
              addBox(g, 0.95, 0.08, 0.6, dx, 0.65, dz, 0xdeb887);
              addBox(g, 0.78, 0.58, 0.08, dx, 0.34, dz - 0.16, 0x8d5b34);
              addBox(g, 0.34, 0.05, 0.24, dx - 0.18, 0.71, dz, 0xfffdf4);
              addBox(g, 0.5, 0.08, 0.44, dx, 0.4, dz + 0.52, 0x60a5fa);
              addBox(g, 0.5, 0.36, 0.08, dx, 0.6, dz + 0.72, 0x3b82f6);
            }
            labelH = 3.3;
            break;
          }
          case "study_contest": {
            // 作業與競賽角：軟墊展桌、雙層獎盃、疊放習作簿與直笛
            addBox(g, 1.8, 0.016, 1.4, 0, 0.058, 0, 0xe0f2fe);
            addBox(g, 1.3, 0.75, 0.8, 0, 0.4, -0.2, 0xc6935d);
            addBox(g, 0.34, 0.12, 0.34, -0.36, 0.84, -0.22, 0x8d5b34); // 獎盃底座
            addCyl(g, 0.2, 0.08, 0.3, -0.36, 1.04, -0.22, 0xfbbf24);   // 金色獎盃身
            addBox(g, 0.42, 0.14, 0.34, 0.34, 0.85, -0.22, 0x3b82f6);  // 藍色作業簿
            addBox(g, 0.38, 0.08, 0.3, 0.34, 0.96, -0.22, 0xfef08a);   // 黃色作文簿
            addCyl(g, 0.04, 0.04, 0.6, 0.05, 0.82, 0.05, 0xfff8f0).rotation.z = Math.PI / 2; // 直笛
            break;
          }
          case "lunch_cart": {
            // 營養午餐區：不鏽鋼配膳推車＋湯鍋、餐桌、雙餐盤與左右長凳
            addBox(g, 2.0, 0.9, 1.1, 0, 0.55, -0.2, 0xcbd5e1, 0.35);
            for (const cx of [-0.55, 0.0, 0.55]) {
              addCyl(g, 0.24, 0.2, 0.28, cx, 1.12, -0.2, 0x94a3b8);
            }
            addBox(g, 1.8, 0.55, 0.75, 0, 0.32, 1.1, 0xdeb887);
            addBox(g, 0.45, 0.05, 0.34, -0.4, 0.63, 1.1, 0xfbbf24);
            addBox(g, 0.45, 0.05, 0.34, 0.4, 0.63, 1.1, 0x4fb872);
            addBox(g, 0.42, 0.34, 0.7, -1.18, 0.17, 1.1, 0xc6935d);
            addBox(g, 0.42, 0.34, 0.7, 1.18, 0.17, 1.1, 0xc6935d);
            break;
          }
          case "cleaning_station": {
            // 整潔服務區：三色分類桶、右側掃把與左側藍色水桶拖把
            for (const [bx, col] of [[-0.85, 0x3b82f6], [0, 0xfbbf24], [0.85, 0x4fb872]]) {
              addBox(g, 0.65, 0.95, 0.65, bx, 0.48, -0.3, col);
              addBox(g, 0.7, 0.1, 0.7, bx, 0.98, -0.3, 0xf8fafc);
            }
            addCyl(g, 0.04, 0.04, 1.4, 1.45, 0.7, -0.2, 0x9c6234);
            addBox(g, 0.36, 0.22, 0.12, 1.45, 0.12, -0.2, 0xe9c46a);
            addCyl(g, 0.22, 0.18, 0.36, -1.45, 0.18, -0.2, 0x38bdf8);
            addCyl(g, 0.035, 0.035, 1.35, -1.45, 0.72, -0.2, 0xf8fafc);
            break;
          }
          case "recess_bench": {
            addBox(g, 2.4, 0.016, 1.8, 0, 0.058, 0, 0xfef3c7);
            addBox(g, 1.8, 0.14, 0.65, 0, 0.48, -0.4, 0xc6935d);
            addBox(g, 1.8, 0.48, 0.12, 0, 0.76, -0.7, 0xb98954);
            addBox(g, 0.7, 0.42, 0.55, 0, 0.24, 0.65, 0x60a5fa);
            addSphere(g, 0.18, 0.55, 0.65, -0.35, 0xf472b6);
            break;
          }
          case "nurse_office": {
            addBox(g, 2.1, 0.5, 1.25, 0, 0.3, -0.2, 0xffffff);
            addBox(g, 0.45, 0.18, 1.0, -0.75, 0.62, -0.2, 0x93c5fd);
            addBox(g, 0.9, 0.9, 0.2, 1.2, 1.1, -0.7, 0xffffff);
            addBox(g, 0.55, 0.16, 0.24, 1.2, 1.1, -0.68, 0xef4444);
            addBox(g, 0.16, 0.55, 0.24, 1.2, 1.1, -0.68, 0xef4444);
            break;
          }
          case "living_room": {
            // 沙發朝北面朝電視牆，含左右扶手、彩色抱枕、茶几熱茶組與暖色編織地毯（高於地板 0.050，避免 Z-fighting 閃爍）
            addBox(g, 3.6, 0.016, 3.0, 0, 0.058, 0, 0xfef3c7);
            addBox(g, 2.2, 0.48, 0.88, 0, 0.28, 0.58, 0xf27a66);
            addBox(g, 2.32, 0.52, 0.24, 0, 0.68, 0.92, 0xe0604c);
            addBox(g, 0.24, 0.64, 0.94, -1.12, 0.38, 0.58, 0xe0604c); // 左扶手
            addBox(g, 0.24, 0.64, 0.94, 1.12, 0.38, 0.58, 0xe0604c);  // 右扶手
            addSphere(g, 0.18, -0.68, 0.62, 0.62, 0xfef08a);          // 暖黃抱枕
            addSphere(g, 0.18, 0.68, 0.62, 0.62, 0x93c5fd);           // 天藍抱枕
            // 茶几與小花盆、溫熱茶壺組
            addBox(g, 1.25, 0.36, 0.72, 0, 0.22, -0.48, 0x9c6234);
            addCyl(g, 0.14, 0.16, 0.2, -0.24, 0.5, -0.48, 0xfbbf24);
            addSphere(g, 0.16, 0.26, 0.5, -0.48, 0x4fb872);
            break;
          }
          case "study_room": {
            // 書房與小臥室中央作答區：大圓編織地毯（完整包覆作答光環不穿模）+ 閱讀小矮几與懶骨頭抱枕
            addCyl(g, 2.25, 2.25, 0.016, 0, 0.058, 0, 0xe0f2fe, 32);
            addCyl(g, 2.0, 2.0, 0.014, 0, 0.068, 0, 0xfef9c3, 32);
            // 柔和閱讀小矮桌、故事書與天藍懶骨頭靠墊（偏左擺放，保持中心與南側走道寬敞）
            addCyl(g, 0.4, 0.4, 0.06, -1.15, 0.28, -0.25, 0xc6935d, 18);
            addCyl(g, 0.08, 0.1, 0.24, -1.15, 0.15, -0.25, 0x8d5b34, 12);
            addBox(g, 0.34, 0.06, 0.24, -1.16, 0.34, -0.25, 0x3b82f6);
            addBox(g, 0.3, 0.05, 0.22, -1.12, 0.39, -0.24, 0xfffdf4);
            addSphere(g, 0.26, -1.15, 0.18, 0.32, 0x93c5fd);
            break;
          }
          case "dining_room": {
            // 溫馨餐桌區：暖橘地毯（高於地板 0.050，避免閃爍）+ 原木圓餐桌、三張餐椅、桌巾湯鍋與水果盤（南側留出通道）
            addCyl(g, 1.85, 1.85, 0.016, -0.25, 0.058, 0, 0xfef3c7, 24);
            addCyl(g, 1.05, 1.05, 0.12, -0.25, 0.72, 0, 0xd4a373);
            addCyl(g, 0.18, 0.22, 0.7, -0.25, 0.36, 0, 0x9c6234);
            addCyl(g, 0.42, 0.42, 0.03, -0.25, 0.79, 0, 0xfecdd3); // 圓餐墊
            addCyl(g, 0.2, 0.18, 0.22, -0.35, 0.91, -0.1, 0xf59e0b); // 熱湯鍋
            addSphere(g, 0.13, 0.15, 0.88, 0.15, 0x4fb872);         // 水果籃
            addCyl(g, 0.09, 0.1, 0.26, 0.22, 0.91, -0.24, 0x16a34a);  // 愛心竹筒撲滿
            // 圍繞餐桌的三張木質餐椅（北、西、東，南側保留走道）
            for (const [cx, cz, ry] of [[-0.25, -1.32, 0], [-1.52, 0, Math.PI / 2], [1.02, 0, -Math.PI / 2]]) {
              const ch = new THREE.Group();
              ch.position.set(cx, 0, cz);
              ch.rotation.y = ry;
              addBox(ch, 0.5, 0.08, 0.48, 0, 0.44, 0, 0xc6935d);
              addBox(ch, 0.5, 0.42, 0.08, 0, 0.68, -0.2, 0x8d5b34);
              g.add(ch);
            }
            break;
          }
          case "nature_park": {
            // 花拱門加寬柱距，讓走道寬敞順暢不撞柱
            addCyl(g, 0.12, 0.14, 2.35, -1.7, 1.15, -0.6, 0x8d5b34);
            addCyl(g, 0.12, 0.14, 2.35, 1.7, 1.15, -0.6, 0x8d5b34);
            addBox(g, 3.8, 0.26, 0.38, 0, 2.32, -0.6, 0x4fb872);
            for (const fx of [-1.2, -0.4, 0.4, 1.2]) {
              addSphere(g, 0.16, fx, 2.48, -0.5, fx % 0.8 === 0 ? 0xf472b6 : 0xfef08a);
            }
            for (let i = 0; i < 3; i++) {
              const bfly = new THREE.Group();
              bfly.position.set((i - 1) * 0.7, 1.3 + i * 0.25, 0.4);
              addBox(bfly, 0.22, 0.04, 0.18, -0.1, 0, 0, 0xfbbf24);
              addBox(bfly, 0.22, 0.04, 0.18, 0.1, 0, 0, 0xfbbf24);
              g.add(bfly);
              this.animatedProps.butterflies.push({ mesh: bfly, phase: i * 1.4, baseY: 1.3 + i * 0.25 });
            }
            labelH = 3.75;
            break;
          }
          case "eco_shop": {
            addBox(g, 2.2, 0.92, 0.9, 0, 0.46, -0.2, 0x2a9d8f);
            addBox(g, 2.35, 0.14, 1.05, 0, 0.96, -0.2, 0xfffdf4);
            addBox(g, 0.55, 0.65, 0.48, -0.65, 1.3, -0.2, 0xef4444);
            addCyl(g, 0.12, 0.12, 0.45, 0.45, 1.22, -0.2, 0x60a5fa);
            addCyl(g, 0.12, 0.12, 0.4, 0.8, 1.2, -0.2, 0x4fb872);
            break;
          }
          case "lotus_anger": {
            // 心靈蓮花亭：兩層石階底座 + 四角木柱與休憩長凳 + 雙層飛簷涼亭屋頂 + 蓮花寶頂
            addCyl(g, 1.55, 1.72, 0.2, 0, 0.1, 0, 0xf5e6c8, 8);
            addCyl(g, 1.35, 1.45, 0.16, 0, 0.26, 0, 0xfef3c7, 8);
            // 四角亭柱與橫樑
            for (const [px, pz] of [[-1.02, -1.02], [1.02, -1.02], [-1.02, 1.02], [1.02, 1.02]]) {
              addCyl(g, 0.08, 0.1, 0.18, px, 0.42, pz, 0xd6d3d1, 10);
              addCyl(g, 0.075, 0.085, 2.05, px, 1.45, pz, 0x8d5b34, 12);
            }
            addBox(g, 2.18, 0.12, 0.12, 0, 2.38, -1.02, 0x9c6234);
            addBox(g, 2.18, 0.12, 0.12, 0, 2.38, 1.02, 0x9c6234);
            addBox(g, 0.12, 0.12, 2.18, -1.02, 2.38, 0, 0x9c6234);
            addBox(g, 0.12, 0.12, 2.18, 1.02, 2.38, 0, 0x9c6234);
            // 亭內左右小木凳與中央靜心蓮花座
            addBox(g, 0.34, 0.24, 1.2, -0.96, 0.44, 0, 0xc6935d);
            addBox(g, 0.34, 0.24, 1.2, 0.96, 0.44, 0, 0xc6935d);
            addCyl(g, 0.34, 0.42, 0.36, 0, 0.5, 0, 0xe7d3ad, 14);
            // 雙層六角涼亭屋頂
            const roofLower = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.72, 6), mat(0xd96b4e, 0.72));
            roofLower.position.y = 2.74;
            roofLower.castShadow = true;
            const roofTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.16, 0.08, 6), mat(0xfef3c7, 0.65));
            roofTrim.position.y = 2.41;
            const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(1.32, 0.76, 6), mat(0xe07a5f, 0.68));
            roofUpper.position.y = 3.24;
            roofUpper.castShadow = true;
            g.add(roofLower, roofTrim, roofUpper);

            // 亭內靜心旋轉粉蓮 + 亭頂金色蓮花寶頂
            const lotus = new THREE.Group();
            lotus.position.set(0, 0.95, 0);
            for (let i = 0; i < 6; i++) {
              const ang = (i * Math.PI * 2) / 6;
              const petal = addSphere(lotus, 0.22, Math.cos(ang) * 0.26, 0, Math.sin(ang) * 0.26, 0xf472b6);
              petal.scale.set(0.7, 1.15, 0.7);
            }
            addSphere(lotus, 0.17, 0, 0.1, 0, 0xfbbf24);
            g.add(lotus);
            this.animatedProps.lotuses.push(lotus);

            const finial = new THREE.Group();
            finial.position.set(0, 3.74, 0);
            for (let i = 0; i < 6; i++) {
              const ang = (i * Math.PI * 2) / 6;
              const fp = addSphere(finial, 0.13, Math.cos(ang) * 0.16, 0, Math.sin(ang) * 0.16, 0xf472b6);
              fp.scale.set(0.7, 1.2, 0.7);
            }
            addSphere(finial, 0.12, 0, 0.1, 0, 0xfbbf24);
            g.add(finial);
            this.animatedProps.lotuses.push(finial);
            labelH = 4.45;
            break;
          }
          case "lotus_growth": {
            // 心靈成長樹：雙層玉石底座 + 茂盛多層樹冠與小花 + 樹頂希望結晶
            addCyl(g, 1.42, 1.56, 0.18, 0, 0.09, 0, 0xd1fae5, 16);
            addCyl(g, 1.15, 1.25, 0.16, 0, 0.26, 0, 0xa7f3d0, 16);
            addCyl(g, 0.22, 0.32, 1.35, 0, 0.95, 0, 0x8d5b34);
            addSphere(g, 0.92, 0, 1.92, 0, 0x3fa35b);
            addSphere(g, 0.64, -0.58, 1.68, 0.24, 0x4fb872);
            addSphere(g, 0.64, 0.58, 1.68, 0.22, 0x4fb872);
            addSphere(g, 0.62, 0, 1.72, -0.48, 0x65c97a);
            for (const [bx, by, bz] of [[-0.5, 1.95, 0.68], [0.46, 1.85, 0.65], [0, 2.25, 0.62]]) {
              addSphere(g, 0.11, bx, by, bz, 0xfef08a);
            }
            const gem = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.32, 0),
              mat(0x38bdf8, 0.2, { emissive: 0x0284c7, emissiveIntensity: 0.45 })
            );
            gem.position.set(0, 3.25, 0);
            g.add(gem);
            this.animatedProps.lotuses.push(gem);
            labelH = 4.35;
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

      // ===== 指定地點：♻️ 環保資源回收兌換站 =====
      if (RECYCLE_STATION) {
        const rg = new THREE.Group();
        rg.position.set(RECYCLE_STATION.x * S, 0, RECYCLE_STATION.y * S);
        // 木質地台與綠色環保雨棚
        addBox(rg, 4.3, 0.14, 2.7, 0, 0.07, 0, 0xe7d3ad);
        addBox(rg, 3.3, 0.82, 0.72, 0, 0.55, -0.35, 0x10b981);
        addBox(rg, 3.46, 0.12, 0.86, 0, 1.0, -0.35, 0xfffdf4);
        for (const [px, pz] of [[-1.85, -1.05], [1.85, -1.05], [-1.85, 1.05], [1.85, 1.05]]) {
          addCyl(rg, 0.09, 0.1, 2.55, px, 1.32, pz, 0x8d5b34);
        }
        // 綠白條紋屋頂遮棚
        for (let i = -3; i <= 3; i++) {
          addBox(rg, 0.62, 0.18, 2.85, i * 0.62, 2.65, 0, i % 2 === 0 ? 0x10b981 : 0xfffdf4);
        }
        // 五色資源分類回收桶（寶特瓶藍、廢紙黃、鐵鋁罐紅、廢電池紫、廢塑膠綠）
        const binColors = [0x38bdf8, 0xf59e0b, 0xef4444, 0xa855f7, 0x10b981];
        binColors.forEach((col, idx) => {
          const bx = -1.4 + idx * 0.7;
          addBox(rg, 0.48, 0.66, 0.46, bx, 0.47, 0.68, col);
          addBox(rg, 0.52, 0.1, 0.5, bx, 0.84, 0.68, 0xfffdf4);
        });
        // 櫃檯後方環保志工
        const volunteer = Characters3D.buildVillager3D({
          shirt: "#10b981",
          pants: "#ffffff",
          color: "#ffe0bd",
          hatType: "leaf"
        });
        volunteer.position.set(0, 0.14, -0.92);
        rg.add(volunteer);
        this.scene.add(rg);

        const rsp = this.makeSignSprite("♻️ 環保資源回收兌換站", "#059669", "#ffffff");
        rsp.scale.set(5.6, 1.28, 1);
        rsp.position.set(RECYCLE_STATION.x * S, 3.85, RECYCLE_STATION.y * S);
        this.scene.add(rsp);
        this.recycleStationSprite = rsp;
      }
    }

    makeNpcAphorismSprite(npc, stats) {
      const aph = APHORISM_MAP.get(npc.aphorismId);
      const quote = aph ? aph.quote : "";
      const { hasQuiz, solved, total, allDone } = stats;

      const c = document.createElement("canvas");
      c.width = 520;
      c.height = 142;
      const ctx = c.getContext("2d");

      ctx.fillStyle = allDone ? "rgba(225, 250, 234, 0.97)" : "rgba(255, 251, 232, 0.96)";
      ctx.beginPath();
      ctx.roundRect(10, 8, 500, 122, 24);
      ctx.fill();
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = allDone ? "#22c55e" : "#f59e0b";
      ctx.stroke();

      ctx.font = "900 24px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = allDone ? "#166534" : "#1e40af";
      const headerText = hasQuiz
        ? `${npc.emoji} ${npc.name}（${allDone ? "✅ 已完成" : `🎯 ${solved}/${total} 題`}）`
        : `${npc.emoji} ${npc.name} 的靜思語`;
      ctx.fillText(headerText, 260, 40);

      ctx.font = "800 21px 'Zen Maru Gothic', 'Noto Sans TC', sans-serif";
      ctx.fillStyle = allDone ? "#15803d" : "#7c4d08";
      if (!hasQuiz || allDone) {
        const displayQuote = quote.length > 21 ? `${quote.slice(0, 20)}…` : quote;
        ctx.fillText(`「${displayQuote}」`, 260, 88);
      } else {
        ctx.fillText(`💬 ${npc.role}・等你來挑戰！`, 260, 88);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.72, depthTest: false, depthWrite: false })
      );
      sp.renderOrder = 11;
      sp.scale.set(4.6, 1.24, 1);
      return sp;
    }

    buildCharacters() {
      this.playerGroup = Characters3D.buildProtagonist3D(this.currentAvatarStyle);
      this.scene.add(this.playerGroup);

      const emptySet = new Set();
      for (const npc of NPCS) {
        const mesh = Characters3D.buildVillager3D(npc);
        mesh.position.set(npc.x * S, 0, npc.y * S);
        this.scene.add(mesh);
        this.villagerMeshes.set(npc.id, mesh);

        const stats = getNpcQuizStats(npc, emptySet);
        const nsp = this.makeNpcAphorismSprite(npc, stats);
        nsp.position.set(npc.x * S, 3.25, npc.y * S);
        this.scene.add(nsp);
        this.npcSprites.set(npc.id, { sprite: nsp, solvedCount: stats.solved, allDone: stats.allDone });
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

    syncAvatarStyle(style, cosmetics = {}) {
      const cosKey = `${cosmetics.hat || ""}|${cosmetics.cape || ""}|${cosmetics.pet || ""}`;
      if (this.currentAvatarStyle === style && this.currentCosmeticsKey === cosKey) return;
      this.currentAvatarStyle = style;
      this.currentCosmeticsKey = cosKey;
      const pos = this.playerGroup.position.clone();
      const rot = this.playerGroup.rotation.y;
      this.scene.remove(this.playerGroup);
      this.emoteSprite = null;
      this.activeEmoteKey = null;
      this.playerGroup = Characters3D.buildProtagonist3D(style, cosmetics);
      this.playerGroup.position.copy(pos);
      this.playerGroup.rotation.y = rot;
      this.scene.add(this.playerGroup);
    }

    buildGardenUpgrade3D(gardenId) {
      const meta = GARDEN_UPGRADE_META?.[gardenId];
      if (!meta) return null;
      const g = new THREE.Group();
      if (gardenId === "garden_sakura") {
        g.position.set(meta.x * S, 0, meta.y * S);
        addCyl(g, 0.95, 1.05, 0.14, 0, 0.07, 0, 0xe7d3ad, 14);
        addCyl(g, 0.2, 0.28, 1.45, 0, 0.78, 0, 0x8d5b34);
        addSphere(g, 0.95, 0, 1.9, 0, 0xf9a8d4);
        addSphere(g, 0.68, -0.58, 1.72, 0.24, 0xfbcfe8);
        addSphere(g, 0.68, 0.58, 1.72, -0.22, 0xf472b6);
        addSphere(g, 0.58, 0, 2.25, 0.12, 0xfdf2f8);
        const sp = this.makeSignSprite(meta.name, "#ec4899", "#ffffff");
        sp.scale.set(4.1, 0.96, 1);
        sp.position.set(0, 3.25, 0);
        g.add(sp);
      } else if (gardenId === "garden_sunflowers") {
        g.position.set(meta.x * S, 0, meta.y * S);
        addBox(g, 2.3, 0.24, 1.45, 0, 0.12, 0, 0xa16207);
        addBox(g, 2.06, 0.12, 1.22, 0, 0.22, 0, 0x5c4033);
        const offsets = [[-0.65, -0.25], [0, 0.22], [0.65, -0.22], [-0.32, 0.26], [0.36, 0.24]];
        for (const [fx, fz] of offsets) {
          addCyl(g, 0.035, 0.04, 0.72, fx, 0.56, fz, 0x16a34a, 8);
          addSphere(g, 0.19, fx, 0.95, fz, 0xfacc15);
          addSphere(g, 0.1, fx, 0.96, fz + 0.06, 0x78350f);
        }
        const sp = this.makeSignSprite(meta.name, "#d97706", "#ffffff");
        sp.scale.set(4.1, 0.96, 1);
        sp.position.set(0, 1.9, 0);
        g.add(sp);
      } else if (gardenId === "garden_lotus_pond") {
        g.position.set(meta.x * S, 0, meta.y * S);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.56, 0.18, 22), mat(0xd6d3d1, 0.8));
        rim.position.y = 0.09;
        const water = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 0.2, 22), mat(0x38bdf8, 0.25));
        water.position.y = 0.1;
        g.add(rim, water);
        for (const [lx, lz] of [[-0.45, 0.2], [0.42, -0.25], [0.1, 0.48]]) {
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 14), mat(0x22c55e, 0.7));
          pad.position.set(lx, 0.21, lz);
          g.add(pad);
        }
        const lotus = new THREE.Group();
        lotus.position.set(-0.45, 0.27, 0.2);
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI * 2) / 6;
          const p = addSphere(lotus, 0.1, Math.cos(ang) * 0.13, 0, Math.sin(ang) * 0.13, 0xf472b6);
          p.scale.set(0.75, 1.2, 0.75);
        }
        addSphere(lotus, 0.08, 0, 0.06, 0, 0xfef08a);
        g.add(lotus);
        const sp = this.makeSignSprite(meta.name, "#0ea5e9", "#ffffff");
        sp.scale.set(4.1, 0.96, 1);
        sp.position.set(0, 1.7, 0);
        g.add(sp);
      } else if (gardenId === "garden_lanterns") {
        for (const [lx, lz] of [[1290, 1490], [1470, 1490]]) {
          const sub = new THREE.Group();
          sub.position.set(lx * S, 0, lz * S);
          addCyl(sub, 0.22, 0.28, 0.22, 0, 0.11, 0, 0x94a3b8, 12);
          addCyl(sub, 0.08, 0.1, 1.55, 0, 0.9, 0, 0x334155, 10);
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 14, 12),
            mat(0xfef08a, 0.2, { emissive: 0xf59e0b, emissiveIntensity: 0.75 })
          );
          bulb.position.y = 1.78;
          const roof = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.24, 6), mat(0x10b981, 0.6));
          roof.position.y = 2.04;
          sub.add(bulb, roof);
          if (lx === 1290) {
            const sp = this.makeSignSprite(meta.name, "#f59e0b", "#ffffff");
            sp.scale.set(3.8, 0.9, 1);
            sp.position.set(0, 2.75, 0);
            sub.add(sp);
          }
          g.add(sub);
        }
      }
      return g;
    }

    syncGardenUpgrades(gardenIds) {
      const activeSet = gardenIds instanceof Set ? gardenIds : new Set(gardenIds || []);
      for (const [id, mesh] of this.gardenUpgradeMeshes.entries()) {
        if (!activeSet.has(id)) {
          this.scene.remove(mesh);
          this.gardenUpgradeMeshes.delete(id);
        }
      }
      for (const id of activeSet) {
        if (!this.gardenUpgradeMeshes.has(id)) {
          const mesh = this.buildGardenUpgrade3D(id);
          if (mesh) {
            this.scene.add(mesh);
            this.gardenUpgradeMeshes.set(id, mesh);
          }
        }
      }
    }

    makeMoodBubbleSprite(emoji) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fdf2f8";
      ctx.beginPath();
      ctx.arc(64, 64, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ec4899";
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.font = "60px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(emoji, 64, 67);
      const tex = new THREE.CanvasTexture(c);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(0.95, 0.95, 1);
      return sp;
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
      const nearSchool =
        x >= SCHOOL_BOUNDS.x - 20 && x <= SCHOOL_BOUNDS.x + SCHOOL_BOUNDS.w + 35 &&
        y >= SCHOOL_BOUNDS.y - 20 && y <= SCHOOL_BOUNDS.y + SCHOOL_BOUNDS.h + 40;
      this.schoolRoofFade = nearSchool ? 0 : 1;
      if (this.schoolRoofGroup) this.schoolRoofGroup.visible = !nearSchool;

      const nearHome =
        x >= HOME_BOUNDS.x - 20 && x <= HOME_BOUNDS.x + HOME_BOUNDS.w + 20 &&
        y >= HOME_BOUNDS.y - 20 && y <= HOME_BOUNDS.y + HOME_BOUNDS.h + 40;
      this.homeRoofFade = nearHome ? 0 : 1;
      if (this.homeRoofGroup) this.homeRoofGroup.visible = !nearHome;
    }

    render(state, time) {
      const p = state.player;
      this.syncAvatarStyle(p.avatarStyle || "boy", state.equippedCosmetics || {});
      this.syncGardenUpgrades(state.gardenUpgrades);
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
        if (ud.capeMesh) {
          ud.capeMesh.rotation.x = p.moving ? 0.14 + Math.abs(swing) * 0.24 : Math.sin(time * 2.2) * 0.03;
        }
        if (ud.petGroup) {
          const pud = ud.petGroup.userData || {};
          ud.petGroup.position.y = (pud.baseY || 1.88) + Math.sin(time * 3.8) * 0.14;
          const flap = Math.sin(time * 14) * 0.55;
          if (pud.wingL) pud.wingL.rotation.z = flap;
          if (pud.wingR) pud.wingR.rotation.z = -flap;
          if (pud.halo) pud.halo.rotation.z = time * 1.8;
        }
      }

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

      // 靠近校門／家門入口或進入室內即平滑淡出屋頂，讓入口走道清晰可見
      const nearSchool =
        p.x >= SCHOOL_BOUNDS.x - 20 && p.x <= SCHOOL_BOUNDS.x + SCHOOL_BOUNDS.w + 35 &&
        p.y >= SCHOOL_BOUNDS.y - 20 && p.y <= SCHOOL_BOUNDS.y + SCHOOL_BOUNDS.h + 40;
      this.schoolRoofFade += ((nearSchool ? 0 : 1) - this.schoolRoofFade) * 0.22;
      if (this.schoolRoofGroup) {
        this.schoolRoofGroup.visible = this.schoolRoofFade > 0.04;
        this.schoolRoofGroup.position.y = 2.95 + (1 - this.schoolRoofFade) * 1.4;
        for (const rm of this.schoolRoofMats) rm.opacity = this.schoolRoofFade * 0.96;
      }

      const nearHome =
        p.x >= HOME_BOUNDS.x - 20 && p.x <= HOME_BOUNDS.x + HOME_BOUNDS.w + 20 &&
        p.y >= HOME_BOUNDS.y - 20 && p.y <= HOME_BOUNDS.y + HOME_BOUNDS.h + 40;
      this.homeRoofFade += ((nearHome ? 0 : 1) - this.homeRoofFade) * 0.22;
      if (this.homeRoofGroup) {
        this.homeRoofGroup.visible = this.homeRoofFade > 0.04;
        this.homeRoofGroup.position.y = 2.85 + (1 - this.homeRoofFade) * 1.4;
        for (const rm of this.homeRoofMats) rm.opacity = this.homeRoofFade * 0.96;
      }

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
      for (const fl of this.animatedProps.flags) {
        fl.rotation.y = Math.sin(time * 4.5) * 0.16;
      }
      this.syncDynamicResources(state.activeResources || []);
      for (const dm of this.dropMeshes.values()) {
        dm.group.visible = true;
        dm.orb.rotation.y = time * 1.65;
        dm.orb.position.y = 0.42 + Math.sin(time * 3.1 + dm.group.position.x) * 0.12;
      }

      // NPC 朝向、彈跳與頭頂狀態牌（所有答題完成的 NPC 皆顯示 ✅ 已完成）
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
          const stats = getNpcQuizStats(npc, state.solvedQuestions);
          if (stats.solved !== nEntry.solvedCount || stats.allDone !== nEntry.allDone) {
            const oldOp = nEntry.sprite.material.opacity;
            this.scene.remove(nEntry.sprite);
            const newSp = this.makeNpcAphorismSprite(npc, stats);
            newSp.material.opacity = oldOp;
            newSp.position.set(npc.x * S, 3.25, npc.y * S);
            this.scene.add(newSp);
            nEntry.sprite = newSp;
            nEntry.solvedCount = stats.solved;
            nEntry.allDone = stats.allDone;
          }
          // 已完成的 NPC 在畫面視野內維持較清晰的可見度，方便玩家一眼辨識「✅ 已完成」
          const minFarOp = stats.allDone ? 0.52 : 0.2;
          const targetOp = dist < 420 ? (dist < 150 ? 0.98 : Math.max(minFarOp, 1 - (dist - 150) / 300)) : 0;
          nEntry.sprite.material.opacity += (targetOp - nEntry.sprite.material.opacity) * 0.18;
          nEntry.sprite.visible = nEntry.sprite.material.opacity > 0.03;
          nEntry.sprite.position.y = 3.25 + Math.sin(time * 2.4 + npc.y) * 0.06;
        }

        const empMission = NPC_EMPATHY_MISSIONS?.[npc.id];
        const needsEmpathy = Boolean(empMission && !(state.empathySolved && state.empathySolved.has(npc.id)));
        if (needsEmpathy) {
          if (!vm.userData.moodSprite) {
            const msp = this.makeMoodBubbleSprite(empMission.moodEmoji);
            msp.position.set(0.66, 2.28, 0.14);
            vm.add(msp);
            vm.userData.moodSprite = msp;
          }
          vm.userData.moodSprite.position.y = 2.28 + Math.sin(time * 3.4 + npc.x) * 0.09;
        } else if (vm.userData.moodSprite) {
          vm.remove(vm.userData.moodSprite);
          vm.userData.moodSprite = null;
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

      if (this.recycleStationSprite && RECYCLE_STATION) {
        const rd = Math.hypot(p.x - RECYCLE_STATION.x, p.y - RECYCLE_STATION.y);
        const rOp = rd <= RECYCLE_STATION.radius + 210 ? 0.98 : 0.45;
        this.recycleStationSprite.material.opacity += (rOp - this.recycleStationSprite.material.opacity) * 0.18;
        this.recycleStationSprite.position.y = 3.85 + Math.sin(time * 2.4) * 0.07;
      }

      if (state.activeStation) {
        this.stationRing.visible = true;
        this.stationRing.material.color.setHex(0xf7b838);
        this.stationRing.position.set(state.activeStation.x * S, 0.095, state.activeStation.y * S);
        const s = 1 + Math.sin(time * 3.5) * 0.05;
        this.stationRing.scale.set(s, s, 1);
        this.approachRing.visible = false;
      } else if (state.nearRecycleStation && RECYCLE_STATION) {
        this.stationRing.visible = true;
        this.stationRing.material.color.setHex(0x10b981);
        this.stationRing.position.set(RECYCLE_STATION.x * S, 0.095, RECYCLE_STATION.y * S);
        const s = 1 + Math.sin(time * 3.5) * 0.05;
        this.stationRing.scale.set(s, s, 1);
        this.approachRing.visible = false;
      } else if (nearestApproaching) {
        this.stationRing.visible = false;
        this.approachRing.visible = true;
        this.approachRing.position.set(nearestApproaching.x * S, 0.088, nearestApproaching.y * S);
        const s = 1 + Math.sin(time * 4) * 0.06;
        this.approachRing.scale.set(s, s, 1);
      } else if (
        RECYCLE_STATION &&
        Math.hypot(p.x - RECYCLE_STATION.x, p.y - RECYCLE_STATION.y) <= RECYCLE_STATION.radius + 130
      ) {
        this.stationRing.visible = false;
        this.approachRing.visible = true;
        this.approachRing.position.set(RECYCLE_STATION.x * S, 0.088, RECYCLE_STATION.y * S);
        const s = 1 + Math.sin(time * 4) * 0.06;
        this.approachRing.scale.set(s, s, 1);
      } else {
        this.stationRing.visible = false;
        this.approachRing.visible = false;
      }

      if (state.moveTarget) {
        this.targetMarker.visible = true;
        this.targetMarker.position.set(state.moveTarget.x * S, 0.086, state.moveTarget.y * S);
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

      // 統一走道繪製
      mctx.strokeStyle = "#e6cf9f";
      mctx.lineCap = "round";
      mctx.lineWidth = 4.5;
      for (const seg of ROAD_SEGMENTS) {
        mctx.beginPath();
        mctx.moveTo(seg.x1 * sx, seg.y1 * sy);
        mctx.lineTo(seg.x2 * sx, seg.y2 * sy);
        mctx.stroke();
      }

      // 學校
      mctx.fillStyle = "#60a5fa";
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

      if (RECYCLE_STATION) {
        const rx = RECYCLE_STATION.x * sx;
        const ry = RECYCLE_STATION.y * sy;
        mctx.fillStyle = "#10b981";
        mctx.strokeStyle = "#ffffff";
        mctx.lineWidth = 1.4;
        mctx.fillRect(rx - 4, ry - 4, 8, 8);
        mctx.strokeRect(rx - 4, ry - 4, 8, 8);
      }

      if (GARDEN_UPGRADE_META && state.gardenUpgrades) {
        for (const gId of state.gardenUpgrades) {
          const gm = GARDEN_UPGRADE_META[gId];
          if (!gm) continue;
          mctx.fillStyle = "#ec4899";
          mctx.strokeStyle = "#ffffff";
          mctx.lineWidth = 1.2;
          mctx.beginPath();
          mctx.arc(gm.x * sx, gm.y * sy, 3.2, 0, Math.PI * 2);
          mctx.fill();
          mctx.stroke();
        }
      }

      for (const npc of NPCS) {
        const stats = getNpcQuizStats(npc, state.solvedQuestions);
        if (stats.hasQuiz) {
          mctx.fillStyle = stats.allDone ? "#16a34a" : "#fb923c";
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
  window.JingSiGame.getNpcQuizStats = getNpcQuizStats;
})();
