window.JingSiGame = window.JingSiGame || {};

(() => {
  const WORLD_WIDTH = 2800;
  const WORLD_HEIGHT = 2100;

  // 一、學校建築範圍（左上區，正門朝南）
  const SCHOOL_BOUNDS = {
    x: 160,
    y: 140,
    w: 1100,
    h: 740
  };

  // 學校操場範圍（中上區，隔開學校與溫暖的家）
  const PLAYGROUND_BOUNDS = {
    x: 1320,
    y: 140,
    w: 540,
    h: 660
  };

  // 二、溫暖的家範圍（右上區，遠離學校，正門朝南直通中央大道，一眼可見！）
  const HOME_BOUNDS = {
    x: 1940,
    y: 160,
    w: 760,
    h: 720
  };

  // 三B、社區微笑環保商店範圍（左下區）
  const SHOP_BOUNDS = {
    x: 160,
    y: 1260,
    w: 760,
    h: 660
  };

  // 三A、校外教學與自然公園範圍（右下區，開闊無屋頂遮擋）
  const PARK_BOUNDS = {
    x: 1800,
    y: 1200,
    w: 880,
    h: 740
  };

  // 學校外牆與室內隔間（南門 x: 610..810；東門通操場 y: 440..600）
  const SCHOOL_WALL_SEGMENTS = [
    { x: 160, y: 140, w: 1100, h: 22 }, // 北牆
    { x: 160, y: 140, w: 22, h: 740 }, // 西牆
    { x: 1238, y: 140, w: 22, h: 300 }, // 東牆上段
    { x: 1238, y: 600, w: 22, h: 280 }, // 東牆下段
    { x: 160, y: 858, w: 450, h: 22 }, // 南牆左側
    { x: 810, y: 858, w: 450, h: 22 }, // 南牆右側
    // 教室與午膳區中央隔間
    { x: 685, y: 162, w: 18, h: 140 },
    { x: 685, y: 400, w: 18, h: 140 },
    // 上方教室與下方走廊保健室隔間
    { x: 182, y: 540, w: 170, h: 16 },
    { x: 520, y: 540, w: 330, h: 16 },
    { x: 1010, y: 540, w: 228, h: 16 }
  ];

  // 溫暖的家外牆與室內隔間（南側寬敞正門 x: 2210..2430，朝南面向大道）
  const HOME_WALL_SEGMENTS = [
    { x: 1940, y: 160, w: 760, h: 22 }, // 北牆
    { x: 1940, y: 160, w: 22, h: 720 }, // 西牆
    { x: 2678, y: 160, w: 22, h: 720 }, // 東牆
    { x: 1940, y: 858, w: 270, h: 22 }, // 南牆左側
    { x: 2430, y: 858, w: 270, h: 22 }, // 南牆右側
    // 客廳與書房隔間（上方左右）
    { x: 2310, y: 182, w: 16, h: 125 },
    { x: 2310, y: 415, w: 16, h: 105 },
    // 上方客廳書房與下方餐桌洗手間隔間
    { x: 1962, y: 520, w: 145, h: 16 },
    { x: 2245, y: 520, w: 155, h: 16 },
    { x: 2540, y: 520, w: 138, h: 16 }
  ];

  // 自然公園木柵欄（北門 x: 2150..2330；西門 y: 1480..1640）
  const PARK_FENCE_SEGMENTS = [
    { x: 1800, y: 1200, w: 350, h: 16 },
    { x: 2330, y: 1200, w: 350, h: 16 },
    { x: 1800, y: 1200, w: 16, h: 280 },
    { x: 1800, y: 1640, w: 16, h: 300 },
    { x: 2664, y: 1200, w: 16, h: 740 },
    { x: 1800, y: 1924, w: 880, h: 16 }
  ];

  // 商店屋舍主體碰撞
  const SHOP_BUILDING_RECT = { x: 380, y: 1320, w: 260, h: 125 };

  const SOLID_RECTS = [
    ...SCHOOL_WALL_SEGMENTS,
    ...HOME_WALL_SEGMENTS,
    ...PARK_FENCE_SEGMENTS,
    SHOP_BUILDING_RECT
  ];

  const LOTUS_DROPS = [
    {
      id: "drop-1",
      x: 1010,
      y: 1020,
      title: "校園銀杏露珠",
      quote: "有禮貌的小朋友，走在哪裡都會遇到微笑！",
      points: 50
    },
    {
      id: "drop-2",
      x: 1600,
      y: 860,
      title: "操場微風露珠",
      quote: "每天對自己說一句「我可以」，勇氣就會慢慢長大！",
      points: 50
    },
    {
      id: "drop-3",
      x: 1850,
      y: 1030,
      title: "歸途暖陽露珠",
      quote: "回家記得先給爸媽一個大微笑喔！",
      points: 50
    },
    {
      id: "drop-4",
      x: 2450,
      y: 1430,
      title: "森林花香露珠",
      quote: "靜靜欣賞一朵花的綻放，心也會跟著變美麗。",
      points: 50
    }
  ];

  const TREES = generateTrees();
  const FLOWERS = generateFlowers();

  function generateTrees() {
    const candidates = [
      // 西側與北側外圍林蔭
      [80, 240, "sakura"], [80, 580, "oak"], [80, 980, "golden"],
      [80, 1380, "oak"], [80, 1760, "sakura"],
      [280, 65, "oak"], [620, 65, "sakura"], [960, 65, "golden"], [1320, 65, "oak"],
      [1640, 65, "sakura"], [2040, 65, "oak"], [2360, 65, "golden"], [2640, 65, "sakura"],
      // 中央大道與心靈花園林蔭
      [1110, 990, "golden"], [1780, 960, "sakura"],
      [1120, 1460, "oak"], [1640, 1340, "golden"], [1200, 1780, "oak"], [1620, 1780, "sakura"],
      // 商店區周邊
      [230, 1340, "oak"], [820, 1350, "sakura"], [240, 1800, "golden"], [820, 1800, "oak"],
      // 自然公園（右下）林木
      [1920, 1310, "sakura"], [2520, 1300, "oak"], [2560, 1520, "golden"],
      [1930, 1820, "oak"], [2540, 1820, "sakura"],
      // 東側外圍
      [2745, 340, "oak"], [2745, 760, "sakura"], [2745, 1340, "golden"], [2745, 1760, "oak"]
    ];
    return candidates.map(([x, y, kind], idx) => ({
      x,
      y,
      kind,
      fruit: kind === "oak" ? (idx % 3 === 0 ? "apple" : idx % 3 === 1 ? "orange" : null) : null,
      scale: 0.94 + (idx % 3) * 0.1,
      phase: idx * 0.85
    }));
  }

  function generateFlowers() {
    const colors = ["#ff9bb3", "#ffe066", "#ffffff", "#c5b4ff", "#ffb085"];
    const list = [];
    const seeds = [
      [240, 1020], [520, 1010], [920, 1010], [1260, 940],
      [1520, 940], [2060, 960], [2540, 960],
      [1240, 1420], [1520, 1420], [1280, 1620], [1500, 1620],
      [2040, 1420], [2160, 1340], [2380, 1360], [2080, 1740],
      [240, 1620], [760, 1620]
    ];
    seeds.forEach(([x, y], i) => {
      list.push({ x, y, color: colors[i % colors.length], phase: i * 0.65 });
    });
    return list;
  }

  function isInsideRect(x, y, rect, pad = 0) {
    return (
      x >= rect.x + pad &&
      x <= rect.x + rect.w - pad &&
      y >= rect.y + pad &&
      y <= rect.y + rect.h - pad
    );
  }

  function getZoneAt(x, y) {
    if (isInsideRect(x, y, SCHOOL_BOUNDS)) return "school";
    if (isInsideRect(x, y, PLAYGROUND_BOUNDS)) return "playground";
    if (isInsideRect(x, y, HOME_BOUNDS)) return "home";
    if (isInsideRect(x, y, PARK_BOUNDS)) return "park";
    if (isInsideRect(x, y, SHOP_BOUNDS)) return "shop";
    if (Math.hypot(x - 1380, y - 960) < 105 || Math.hypot(x - 1380, y - 1480) < 115) return "mind";
    return "plaza";
  }

  function resolveMovement(nx, ny, radius = 16) {
    let x = Math.max(40, Math.min(WORLD_WIDTH - 40, nx));
    let y = Math.max(40, Math.min(WORLD_HEIGHT - 40, ny));

    for (const r of SOLID_RECTS) {
      const closestX = Math.max(r.x, Math.min(x, r.x + r.w));
      const closestY = Math.max(r.y, Math.min(y, r.y + r.h));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = radius - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      }
    }

    for (const t of TREES) {
      const dx = x - t.x;
      const dy = y - (t.y + 8);
      const minDist = radius + 14;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      }
    }

    const npcsList = window.JingSiGame.NPCS || [];
    for (const npc of npcsList) {
      const dx = x - npc.x;
      const dy = y - npc.y;
      const minDist = radius + 20;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = minDist - dist;
        x += (dx / dist) * overlap;
        y += (dy / dist) * overlap;
      }
    }

    // 自然公園生態小池塘（位於右下區 x: 2470, y: 1710，木棧橋 x: 2310..2410 可走過）
    const onParkBridge = x >= 2305 && x <= 2410 && y >= 1640 && y <= 1750;
    if (!onParkBridge) {
      const lx = 2470;
      const ly = 1710;
      const rx = 112 + radius;
      const ry = 82 + radius;
      const nxNorm = (x - lx) / rx;
      const nyNorm = (y - ly) / ry;
      const ellDist = Math.hypot(nxNorm, nyNorm);
      if (ellDist < 1) {
        const safeDist = ellDist || 0.001;
        x = lx + (nxNorm / safeDist) * rx;
        y = ly + (nyNorm / safeDist) * ry;
      }
    }

    return { x, y };
  }

  Object.assign(window.JingSiGame, {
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
    isInsideRect,
    getZoneAt,
    resolveMovement
  });
})();
