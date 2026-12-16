window.JingSiGame = window.JingSiGame || {};

(() => {
  function mat(color, roughness = 0.72, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, ...extra });
  }

  function makeBox(w, h, d, color, roughness = 0.72) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, roughness));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeSphere(r, color, roughness = 0.65, wSeg = 20, hSeg = 16) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, wSeg, hSeg), mat(color, roughness));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeCyl(rt, rb, h, color, roughness = 0.72, seg = 16) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, roughness));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function getPresetColors(preset) {
    if (preset === "girl") {
      return {
        polo: 0x2563eb,        // 亮眼校園藍 POLO 衫
        poloCollar: 0x1d4ed8,  // 深一階藍色 POLO 翻領
        poloTrim: 0x93c5fd,    // 領緣水藍點綴
        pants: 0xf8fafc,       // 潔淨白色長褲
        shoe: 0xffffff,        // 白色運動鞋
        shoeAccent: 0x3b82f6,  // 藍色鞋緣
        bag: 0x60a5fa,         // 晴空藍小背包
        bagTrim: 0xfef3c7,
        hair: 0x4a2e20,        // 溫暖栗棕色長髮
        hairClip: 0x38bdf8,    // 水藍髮夾/髮圈
        skin: 0xffe6d0
      };
    }
    return {
      polo: 0x2563eb,          // 亮眼校園藍 POLO 衫
      poloCollar: 0x1d4ed8,    // 深一階藍色 POLO 翻領
      poloTrim: 0x93c5fd,
      pants: 0xf8fafc,         // 潔淨白色長褲
      shoe: 0xf8fafc,          // 白色運動鞋
      shoeAccent: 0x2563eb,    // 藍色鞋底邊
      bag: 0x3b82f6,           // 活力藍書包
      bagTrim: 0xdbeafe,
      hair: 0x241a16,          // 深萃咖啡短髮
      hairClip: 0x38bdf8,
      skin: 0xffe2c6
    };
  }

  /**
   * 3D 穿著「藍色 POLO 衫＋白色長褲」的主角（支援男生 / 女生自由切換與再生造型配件）
   */
  function buildProtagonist3D(preset = "boy", cosmetics = {}) {
    const isGirl = preset === "girl";
    const pal = getPresetColors(preset);
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 22),
      new THREE.MeshBasicMaterial({ color: 0x1e3318, transparent: true, opacity: 0.28 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    root.add(shadowDisc);

    // ===== 雙腿：白色長褲 + 藍白校園運動鞋 =====
    const buildLeg = (xPos) => {
      const leg = new THREE.Group();
      leg.position.set(xPos, 0.6, 0);

      // 白色長褲褲管（從大腿一路延伸至腳踝）
      const pantLeg = makeCyl(0.118, 0.105, 0.42, pal.pants, 0.68);
      pantLeg.position.y = -0.2;
      // 褲腳微摺邊
      const pantHem = makeCyl(0.11, 0.112, 0.05, 0xe2e8f0, 0.72);
      pantHem.position.y = -0.39;

      // 運動鞋
      const shoe = makeSphere(0.142, pal.shoe, 0.55);
      shoe.scale.set(0.96, 0.68, 1.38);
      shoe.position.set(0, -0.47, 0.06);

      const sole = makeCyl(0.135, 0.14, 0.042, pal.shoeAccent, 0.5);
      sole.scale.set(0.96, 1, 1.36);
      sole.position.set(0, -0.52, 0.06);

      leg.add(pantLeg, pantHem, shoe, sole);
      return leg;
    };

    const legL = buildLeg(-0.18);
    const legR = buildLeg(0.18);
    bodyGroup.add(legL, legR);

    // ===== 身體：藍色 POLO 衫（翻領、門襟鈕扣、校徽） + 白色長褲腰頭 =====
    const pantsWaist = makeCyl(0.33, 0.355, 0.25, pal.pants, 0.68);
    pantsWaist.position.y = 0.67;
    const beltLine = makeCyl(0.335, 0.335, 0.05, 0x1e40af, 0.55);
    beltLine.position.y = 0.78;
    bodyGroup.add(pantsWaist, beltLine);

    // 藍色 POLO 衫主體
    const poloTorso = makeCyl(0.3, 0.34, 0.56, pal.polo, 0.7);
    poloTorso.position.y = 1.03;
    bodyGroup.add(poloTorso);

    // POLO 衫下擺自然垂落感
    const poloHem = makeCyl(0.342, 0.348, 0.06, pal.poloCollar, 0.7);
    poloHem.position.y = 0.79;
    bodyGroup.add(poloHem);

    // POLO 經典翻領
    const collarRing = makeCyl(0.23, 0.31, 0.09, pal.poloCollar, 0.65);
    collarRing.position.y = 1.29;
    bodyGroup.add(collarRing);

    for (const sx of [-0.11, 0.11]) {
      const collarWing = makeBox(0.13, 0.08, 0.06, pal.poloCollar, 0.65);
      collarWing.position.set(sx, 1.26, 0.24);
      collarWing.rotation.z = sx < 0 ? -0.35 : 0.35;
      collarWing.rotation.x = -0.25;
      bodyGroup.add(collarWing);
    }

    // 領口門襟（Placket）與兩顆白色 POLO 小鈕扣
    const placket = makeBox(0.08, 0.24, 0.04, pal.poloCollar, 0.65);
    placket.position.set(0, 1.16, 0.3);
    bodyGroup.add(placket);

    for (const by of [1.21, 1.12]) {
      const btn = makeSphere(0.022, 0xffffff, 0.3);
      btn.castShadow = false;
      btn.position.set(0, by, 0.325);
      bodyGroup.add(btn);
    }

    // 左胸精緻小蓮花／靜思小校徽
    const crest = makeSphere(0.046, 0xfef08a, 0.4);
    crest.scale.set(1, 1, 0.4);
    crest.position.set(0.15, 1.13, 0.3);
    bodyGroup.add(crest);

    // 書包（活力藍/晴空藍校園雙肩包）
    const bag = makeBox(0.48, 0.5, 0.22, pal.bag, 0.58);
    bag.position.set(0, 1.0, -0.33);
    const bagFlap = makeBox(0.44, 0.24, 0.06, pal.bagTrim, 0.55);
    bagFlap.position.set(0, 1.1, -0.44);
    const clasp = makeBox(0.08, 0.08, 0.04, 0xfbbf24, 0.3);
    clasp.position.set(0, 0.98, -0.47);
    bodyGroup.add(bag, bagFlap, clasp);

    // ===== 雙手：藍色 POLO 短袖 + 溫暖手臂與小手 =====
    const buildArm = (xPos) => {
      const arm = new THREE.Group();
      arm.position.set(xPos, 1.21, 0);

      // 短袖袖口
      const shortSleeve = makeCyl(0.105, 0.112, 0.2, pal.polo, 0.68);
      shortSleeve.position.y = -0.09;
      const sleeveRim = makeCyl(0.114, 0.114, 0.035, pal.poloTrim, 0.6);
      sleeveRim.position.y = -0.18;

      // 裸露前臂與小手
      const forearm = makeCyl(0.08, 0.075, 0.22, pal.skin, 0.72);
      forearm.position.y = -0.27;
      const hand = makeSphere(0.1, pal.skin, 0.7);
      hand.position.y = -0.41;

      arm.add(shortSleeve, sleeveRim, forearm, hand);
      return arm;
    };

    const armL = buildArm(-0.38);
    const armR = buildArm(0.38);
    bodyGroup.add(armL, armR);

    // ===== 頭部：1.18x 可愛 Q 版比例五官與髮型 =====
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.85, 0);
    headGroup.scale.setScalar(1.18);
    bodyGroup.add(headGroup);

    const head = makeSphere(0.53, pal.skin, 0.7, 26, 20);
    head.receiveShadow = false;
    head.scale.set(1.01, 0.98, 0.97);
    headGroup.add(head);

    for (const sx of [-0.52, 0.52]) {
      const ear = makeSphere(0.11, 0xffd3ae);
      ear.receiveShadow = false;
      ear.scale.set(0.85, 1.05, 0.75);
      ear.position.set(sx, -0.02, 0);
      headGroup.add(ear);
    }

    if (!isGirl) {
      // 活力小男生：圓順俐落露額短髮（戴鴨舌帽時微收後腦髮量避免穿模）
      const capOn = cosmetics.hat === "eco_cap";
      const hairBack = makeSphere(0.54, pal.hair, 0.74);
      hairBack.receiveShadow = false;
      hairBack.scale.set(capOn ? 0.95 : 0.99, capOn ? 0.94 : 0.98, capOn ? 0.84 : 0.92);
      hairBack.position.set(0, capOn ? 0.05 : 0.08, capOn ? -0.08 : -0.13);
      headGroup.add(hairBack);

      const hairCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.545, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
        mat(pal.hair, 0.68)
      );
      hairCrown.castShadow = false;
      hairCrown.scale.set(1.01, 1.0, 1.0);
      hairCrown.rotation.x = -0.2;
      hairCrown.position.set(0, 0.08, -0.04);
      headGroup.add(hairCrown);

      // 自然貼合前額的微斜分瀏海（皆高於眉眼，不遮擋眼睛）
      const fringeRight = makeSphere(1, pal.hair, 0.68, 16, 12);
      fringeRight.castShadow = false;
      fringeRight.receiveShadow = false;
      fringeRight.scale.set(0.25, 0.105, 0.13);
      fringeRight.rotation.set(0.16, 0.26, -0.24);
      fringeRight.position.set(0.13, 0.31, 0.4);

      const fringeLeft = makeSphere(1, pal.hair, 0.68, 16, 12);
      fringeLeft.castShadow = false;
      fringeLeft.receiveShadow = false;
      fringeLeft.scale.set(0.21, 0.095, 0.125);
      fringeLeft.rotation.set(0.16, -0.28, 0.28);
      fringeLeft.position.set(-0.15, 0.31, 0.39);

      const fringeCenter = makeSphere(1, pal.hair, 0.68, 14, 10);
      fringeCenter.castShadow = false;
      fringeCenter.receiveShadow = false;
      fringeCenter.scale.set(0.14, 0.085, 0.115);
      fringeCenter.rotation.set(0.18, 0.06, -0.18);
      fringeCenter.position.set(-0.01, 0.34, 0.42);

      headGroup.add(fringeRight, fringeLeft, fringeCenter);
    } else {
      // 氣質小女生：原本的柔順齊瀏海／八字瀏海 + 雙馬尾披肩 + 水藍髮箍髮飾
      const capOn = cosmetics.hat === "eco_cap";
      const hairBack = makeSphere(capOn ? 0.52 : 0.545, pal.hair, 0.74);
      hairBack.receiveShadow = false;
      hairBack.position.set(0, capOn ? 0.05 : 0.08, -0.06);
      headGroup.add(hairBack);

      const hairCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.545, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
        mat(pal.hair, 0.68)
      );
      hairCrown.castShadow = false;
      hairCrown.position.set(0, 0.08, -0.04);
      headGroup.add(hairCrown);

      for (const side of [-1, 1]) {
        const curtain = makeSphere(1, pal.hair, 0.68, 16, 12);
        curtain.castShadow = false;
        curtain.receiveShadow = false;
        curtain.scale.set(0.29, 0.16, 0.14);
        curtain.rotation.set(0.26, side * 0.42, -side * 0.46);
        curtain.position.set(side * 0.21, 0.29, 0.39);
        headGroup.add(curtain);

        const sideLock = makeSphere(1, pal.hair, 0.7, 12, 10);
        sideLock.castShadow = false;
        sideLock.scale.set(0.11, 0.4, 0.12);
        sideLock.rotation.set(0.06, 0, side * 0.14);
        sideLock.position.set(side * 0.46, -0.2, 0.12);
        headGroup.add(sideLock);

        // 可愛雙馬尾 + 水藍色髮圈
        const tieRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.032, 8, 16), mat(pal.hairClip, 0.35));
        tieRing.position.set(side * 0.48, 0.2, -0.14);
        tieRing.rotation.y = side * 0.6;
        const tail = makeSphere(0.18, pal.hair, 0.7);
        tail.castShadow = false;
        tail.scale.set(0.8, 1.55, 0.8);
        tail.position.set(side * 0.58, -0.02, -0.2);
        tail.rotation.z = side * 0.28;
        headGroup.add(tieRing, tail);
      }

      const backDrape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.54, 0.56, 18, 1, false, Math.PI * 0.52, Math.PI * 0.96),
        mat(pal.hair, 0.72)
      );
      backDrape.castShadow = false;
      backDrape.position.set(0, -0.22, -0.1);
      headGroup.add(backDrape);

      // 藍色小髮夾
      const clip = makeBox(0.12, 0.055, 0.05, pal.hairClip, 0.35);
      clip.position.set(0.32, 0.3, 0.36);
      clip.rotation.z = -0.3;
      headGroup.add(clip);
    }

    // 五官
    for (const sx of isGirl ? [-0.185, 0.185] : [-0.165, 0.165]) {
      const eye = makeSphere(isGirl ? 0.105 : 0.082, isGirl ? 0x2b1b14 : 0x1b2336, 0.12);
      eye.castShadow = false;
      eye.receiveShadow = false;
      eye.scale.set(isGirl ? 0.86 : 0.84, isGirl ? 1.15 : 1.05, 0.52);
      eye.position.set(sx, isGirl ? -0.02 : 0.005, isGirl ? 0.47 : 0.476);

      const shineTop = new THREE.Mesh(
        new THREE.SphereGeometry(isGirl ? 0.036 : 0.027, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shineTop.position.set(sx - (isGirl ? 0.028 : 0.02), isGirl ? 0.028 : 0.032, isGirl ? 0.52 : 0.512);
      headGroup.add(eye, shineTop);

      if (isGirl) {
        const shineBot = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        shineBot.position.set(sx + 0.026, -0.048, 0.515);
        headGroup.add(shineBot);

        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.03), mat(pal.hair));
        brow.position.set(sx, 0.135, 0.47);
        brow.rotation.z = sx < 0 ? 0.12 : -0.12;
        headGroup.add(brow);
      } else {
        // 眉尾微揚、貼合額頭弧度的陽光英氣眉型
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.028, 0.034), mat(pal.hair));
        brow.position.set(sx, 0.138, 0.478);
        brow.rotation.set(0, sx < 0 ? -0.2 : 0.2, sx < 0 ? -0.08 : 0.08);
        headGroup.add(brow);
      }
    }

    const nose = makeSphere(isGirl ? 0.048 : 0.038, isGirl ? 0xf4978e : 0xf2a58d, 0.52);
    nose.castShadow = false;
    nose.scale.set(isGirl ? 1.05 : 0.95, 0.85, 0.9);
    nose.position.set(0, isGirl ? -0.085 : -0.062, isGirl ? 0.525 : 0.518);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(isGirl ? 0.072 : 0.084, isGirl ? 0.016 : 0.018, 6, 14, Math.PI),
      new THREE.MeshBasicMaterial({ color: isGirl ? 0xb5535c : 0x8f4332 })
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, isGirl ? -0.175 : -0.148, isGirl ? 0.505 : 0.506);
    headGroup.add(nose, smile);

    // ===== 方案 1：可穿戴 3D 再生造型配件（頭飾 / 環保小披風 / 跟隨小夥伴） =====
    if (cosmetics.hat === "leaf_clip") {
      // 可愛頭頂小嫩葉芽（坐落於頭頂上方，不穿模）
      const sprout = new THREE.Group();
      sprout.position.set(0, 0.61, 0.02);
      const baseBud = makeSphere(0.055, 0x16a34a, 0.5);
      const stem = makeCyl(0.02, 0.026, 0.16, 0x16a34a, 0.55);
      stem.position.set(0, 0.08, 0);

      const leafL = makeSphere(0.11, 0x4ade80, 0.42);
      leafL.castShadow = false;
      leafL.scale.set(1.35, 0.36, 0.72);
      leafL.position.set(-0.11, 0.17, 0);
      leafL.rotation.z = -0.48;

      const leafR = makeSphere(0.1, 0x22c55e, 0.45);
      leafR.castShadow = false;
      leafR.scale.set(1.25, 0.34, 0.68);
      leafR.position.set(0.11, 0.16, 0);
      leafR.rotation.z = 0.48;

      const dew = makeSphere(0.036, 0xfef08a, 0.25);
      dew.castShadow = false;
      dew.position.set(0, 0.18, 0.02);
      sprout.add(baseBud, stem, leafL, leafR, dew);
      headGroup.add(sprout);
    } else if (cosmetics.hat === "eco_cap") {
      // Q 版圓頂棒球帽＋弧形帽簷＋後方調節扣環（360° 包覆不穿模）
      const capGroup = new THREE.Group();
      capGroup.position.set(0, 0.16, -0.04);
      capGroup.rotation.x = -0.14;

      const capCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.52, metalness: 0.04, side: THREE.DoubleSide })
      );
      capCrown.castShadow = false;
      capCrown.scale.set(1.02, 0.94, 1.05);

      const capBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.606, 0.612, 0.085, 28, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.52, metalness: 0.04, side: THREE.DoubleSide })
      );
      capBand.scale.set(1.02, 1, 1.05);
      capBand.position.set(0, 0.02, 0);

      const capTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.598, 0.026, 8, 30),
        mat(0xfef08a, 0.42)
      );
      capTrim.rotation.x = Math.PI / 2;
      capTrim.scale.set(1.02, 1.05, 1);
      capTrim.position.set(0, 0.065, 0);

      const backStrap = makeBox(0.22, 0.055, 0.04, 0xfef3c7, 0.48);
      backStrap.castShadow = false;
      backStrap.position.set(0, 0.015, -0.635);
      const backBuckle = makeBox(0.07, 0.065, 0.05, 0x10b981, 0.4);
      backBuckle.castShadow = false;
      backBuckle.position.set(0, 0.015, -0.642);

      const topButton = makeSphere(0.055, 0x10b981, 0.4);
      topButton.castShadow = false;
      topButton.position.set(0, 0.56, 0);

      const emblem = makeSphere(0.075, 0xffffff, 0.4);
      emblem.castShadow = false;
      emblem.scale.set(1.15, 0.95, 0.35);
      emblem.position.set(0, 0.25, 0.565);
      const emblemDot = makeSphere(0.038, 0x22c55e, 0.4);
      emblemDot.castShadow = false;
      emblemDot.scale.set(1, 1, 0.4);
      emblemDot.position.set(0, 0.25, 0.592);

      // 圓弧形鴨舌帽簷
      const visor = makeSphere(0.42, 0x10b981, 0.48, 22, 12);
      visor.castShadow = false;
      visor.scale.set(1.06, 0.12, 0.84);
      visor.position.set(0, 0.03, 0.54);
      visor.rotation.x = 0.22;

      capGroup.add(capCrown, capBand, capTrim, backStrap, backBuckle, topButton, emblem, emblemDot, visor);
      headGroup.add(capGroup);
    } else if (cosmetics.hat === "lotus_crown") {
      // 柔和薄荷綠髮箍＋頭頂粉嫩立體小蓮花
      const headband = new THREE.Mesh(
        new THREE.TorusGeometry(0.578, 0.026, 8, 28),
        mat(0x6ee7b7, 0.42)
      );
      headband.rotation.x = Math.PI / 2 - 0.18;
      headband.position.set(0, 0.25, -0.03);
      headGroup.add(headband);

      const crownGroup = new THREE.Group();
      crownGroup.position.set(0, 0.64, 0.02);
      const pad = makeCyl(0.2, 0.16, 0.035, 0x4ade80, 0.55, 16);
      pad.castShadow = false;
      crownGroup.add(pad);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const petal = makeSphere(0.082, 0xf472b6, 0.38);
        petal.castShadow = false;
        petal.scale.set(0.75, 1.35, 0.58);
        petal.position.set(Math.cos(ang) * 0.125, 0.06, Math.sin(ang) * 0.125);
        petal.rotation.z = -Math.cos(ang) * 0.55;
        petal.rotation.x = Math.sin(ang) * 0.55;
        crownGroup.add(petal);
      }
      const center = makeSphere(0.072, 0xfbbf24, 0.32);
      center.castShadow = false;
      center.position.y = 0.08;
      crownGroup.add(center);
      headGroup.add(crownGroup);
    }

    let capeMesh = null;
    if (cosmetics.cape === "eco_cape") {
      // 繞領環保披風：領圍＋胸前金扣＋弧形垂墜斗篷（繞過書包不懸空）
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.045, 8, 22),
        mat(0x10b981, 0.55)
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 1.27, -0.02);
      const chestClasp = makeSphere(0.055, 0xfbbf24, 0.32);
      chestClasp.castShadow = false;
      chestClasp.position.set(0, 1.24, 0.28);
      bodyGroup.add(collar, chestClasp);

      const capeGroup = new THREE.Group();
      capeGroup.position.set(0, 1.25, -0.2);
      const cloak = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.52, 0.78, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.6, side: THREE.DoubleSide })
      );
      cloak.castShadow = true;
      cloak.position.set(0, -0.39, -0.18);
      cloak.rotation.x = 0.22;

      const cloakTrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.505, 0.53, 0.07, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.45, side: THREE.DoubleSide })
      );
      cloakTrim.position.set(0, -0.74, -0.26);
      cloakTrim.rotation.x = 0.22;
      capeGroup.add(cloak, cloakTrim);
      bodyGroup.add(capeGroup);
      capeMesh = capeGroup;
    }

    let petGroup = null;
    if (cosmetics.pet === "pet_butterfly") {
      petGroup = new THREE.Group();
      petGroup.position.set(0.76, 1.88, -0.1);
      const pBody = makeCyl(0.035, 0.03, 0.22, 0x334155, 0.6);
      pBody.rotation.x = Math.PI / 2;
      const wingL = makeSphere(0.14, 0x38bdf8, 0.35);
      wingL.scale.set(1.25, 0.22, 0.95);
      wingL.position.set(-0.14, 0.02, 0);
      const wingR = makeSphere(0.14, 0xfef08a, 0.35);
      wingR.scale.set(1.25, 0.22, 0.95);
      wingR.position.set(0.14, 0.02, 0);
      petGroup.add(pBody, wingL, wingR);
      petGroup.userData = { kind: "butterfly", wingL, wingR, baseY: 1.88 };
      root.add(petGroup);
    } else if (cosmetics.pet === "pet_firefly") {
      petGroup = new THREE.Group();
      petGroup.position.set(-0.76, 1.92, -0.05);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 14, 12),
        mat(0xfef08a, 0.2, { emissive: 0xf59e0b, emissiveIntensity: 0.75 })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.02, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.75 })
      );
      halo.rotation.x = Math.PI / 2;
      const wingL = makeSphere(0.08, 0xe0f2fe, 0.3);
      wingL.scale.set(1.2, 0.2, 0.7);
      wingL.position.set(-0.14, 0.04, -0.04);
      const wingR = makeSphere(0.08, 0xe0f2fe, 0.3);
      wingR.scale.set(1.2, 0.2, 0.7);
      wingR.position.set(0.14, 0.04, -0.04);
      petGroup.add(orb, halo, wingL, wingR);
      petGroup.userData = { kind: "firefly", halo, wingL, wingR, baseY: 1.92 };
      root.add(petGroup);
    }

    root.userData = { bodyGroup, headGroup, armL, armR, legL, legR, shadowDisc, capeMesh, petGroup };
    return root;
  }

  /**
   * 3D 親切生活夥伴 NPC（靜思小天使、林老師、護理師阿姨、媽媽、公園志工、店老闆）
   */
  function buildVillager3D(npc) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 18),
      new THREE.MeshBasicMaterial({ color: 0x1e3318, transparent: true, opacity: 0.26 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    const skinCol = new THREE.Color(npc.color).getHex();
    const shirtCol = new THREE.Color(npc.shirt || "#4fb872").getHex();
    const pantsCol = new THREE.Color(npc.pants || "#ffffff").getHex();

    // 褲裝/下身
    for (const sx of [-0.16, 0.16]) {
      const leg = makeCyl(0.1, 0.09, 0.38, pantsCol);
      leg.position.set(sx, 0.26, 0);
      const shoe = makeSphere(0.12, 0x3b2f2f);
      shoe.scale.set(1, 0.65, 1.3);
      shoe.position.set(sx, 0.08, 0.04);
      bodyGroup.add(leg, shoe);
    }

    const torso = makeCyl(0.31, 0.35, 0.62, shirtCol);
    torso.position.y = 0.78;
    bodyGroup.add(torso);

    for (const sx of [-0.39, 0.39]) {
      const arm = makeCyl(0.08, 0.075, 0.38, shirtCol);
      arm.position.set(sx, 0.86, 0.02);
      const hand = makeSphere(0.09, skinCol);
      hand.position.set(sx, 0.64, 0.02);
      bodyGroup.add(arm, hand);
    }

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.54;
    bodyGroup.add(headGroup);

    const head = makeSphere(0.49, skinCol, 0.72);
    head.receiveShadow = false;
    headGroup.add(head);

    const hairCol = npc.hatType === "lotus" ? 0x3f2e25 : 0x2d1e18;
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.51, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mat(hairCol, 0.72)
    );
    hair.position.set(0, 0.06, -0.03);
    headGroup.add(hair);

    if (npc.hatType === "lotus") {
      // 靜思小天使：頭頂粉嫩小蓮花髮飾（不加光環）
      const lotusCenter = makeSphere(0.11, 0xf472b6, 0.5);
      lotusCenter.position.set(0, 0.56, 0.06);
      headGroup.add(lotusCenter);
    } else if (npc.hatType === "glasses") {
      for (const sx of [-0.18, 0.18]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 16), mat(0x334155, 0.3));
        rim.position.set(sx, 0.02, 0.48);
        headGroup.add(rim);
      }
      const bridge = makeBox(0.12, 0.02, 0.02, 0x334155);
      bridge.position.set(0, 0.02, 0.48);
      headGroup.add(bridge);
    } else if (npc.hatType === "nurse") {
      const cap = makeBox(0.34, 0.16, 0.14, 0xffffff, 0.4);
      cap.position.set(0, 0.54, 0.05);
      const crossH = makeBox(0.12, 0.036, 0.03, 0xef4444);
      crossH.position.set(0, 0.54, 0.13);
      const crossV = makeBox(0.036, 0.12, 0.03, 0xef4444);
      crossV.position.set(0, 0.54, 0.13);
      headGroup.add(cap, crossH, crossV);
    } else if (npc.hatType === "bun") {
      const bun = makeSphere(0.18, hairCol, 0.72);
      bun.position.set(0, 0.46, -0.34);
      headGroup.add(bun);
    } else if (npc.hatType === "leaf") {
      const hat = makeCyl(0.34, 0.55, 0.16, 0x4fb872, 0.7);
      hat.position.set(0, 0.44, 0);
      headGroup.add(hat);
    } else if (npc.hatType === "cap") {
      const capTop = makeCyl(0.42, 0.48, 0.2, 0xf59e0b, 0.65);
      capTop.position.set(0, 0.42, 0);
      const visor = makeBox(0.46, 0.04, 0.25, 0xd97706);
      visor.position.set(0, 0.34, 0.38);
      headGroup.add(capTop, visor);
    }

    for (const sx of [-0.17, 0.17]) {
      const eye = makeSphere(0.075, 0x261810, 0.2);
      eye.castShadow = false;
      eye.position.set(sx, 0.02, 0.45);
      const shine = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      shine.position.set(sx - 0.02, 0.05, 0.5);
      const blush = makeSphere(0.065, 0xff8fa3, 0.9);
      blush.castShadow = false;
      blush.scale.set(1.2, 0.65, 0.3);
      blush.position.set(sx * 1.45, -0.09, 0.42);
      headGroup.add(eye, shine, blush);
    }

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.015, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x9f4a3c })
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.15, 0.47);
    headGroup.add(smile);

    root.userData = { bodyGroup, headGroup, hopTimer: 0, emoteSprite: null };
    return root;
  }

  window.JingSiGame.Characters3D = {
    buildProtagonist3D,
    buildVillager3D
  };
})();
