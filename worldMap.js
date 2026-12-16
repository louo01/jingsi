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
    // 教室與午膳區中央隔間（留寬敞通道 y: 290..410）
    { x: 685, y: 162, w: 18, h: 128 },
    { x: 685, y: 410, w: 18, h: 130 },
    // 上方教室與下方走廊保健室隔間（東側留寬敞門廳連接南北與東門出口）
    { x: 182, y: 540, w: 170, h: 16 },
    { x: 520, y: 540, w: 330, h: 16 },
    { x: 1010, y: 540, w: 145, h: 16 }
  ];

  // 溫暖的家外牆與室內隔間（南側寬敞正門 x: 2210..2430，朝南面向大道）
  const HOME_WALL_SEGMENTS = [
    { x: 1940, y: 160, w: 760, h: 22 }, // 北牆
    { x: 1940, y: 160, w: 22, h: 720 }, // 西牆
    { x: 2678, y: 160, w: 22, h: 720 }, // 東牆
    { x: 1940, y: 858, w: 270, h: 22 }, // 南牆左側
    { x: 2430, y: 858, w: 270, h: 22 }, // 南牆右側
    // 客廳與書房隔間（留寬敞通道 y: 295..420）
    { x: 2310, y: 182, w: 16, h: 113 },
    { x: 2310, y: 420, w: 16, h: 100 },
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

  // 商店屋舍主體碰撞（位於商店廣場北側，讓出東側大道與前方人行廣場）
  const SHOP_BUILDING_RECT = { x: 350, y: 1295, w: 260, h: 125 };

  /**
   * 全鎮統一連接走道網（單一資料來源：3D 場景、大地圖、小地圖共用，絕無建築遮擋或錯位）
   */
  const ROAD_SEGMENTS = [
    // 1. 中央東西向主大道（串聯西側校園商店軸線、中央廣場、操場、公園與家門）
    { id: "main-avenue", x1: 710, y1: 1080, x2: 2320, y2: 1080, width: 92, kind: "main" },
    // 2. 學校南正門直通主大道
    { id: "school-south", x1: 710, y1: 880, x2: 710, y2: 1080, width: 96, kind: "main" },
    // 3. 西側林蔭大道南延至商店廣場（繞過商店屋舍東側，不撞牆！）
    { id: "shop-avenue", x1: 710, y1: 1080, x2: 710, y2: 1580, width: 86, kind: "main" },
    // 4. 商店門前步道（連接環保商店站與微笑店老闆）
    { id: "shop-front", x1: 330, y1: 1580, x2: 710, y2: 1580, width: 84, kind: "branch" },
    // 4b. 商店大道南延至指定地點「環保資源回收兌換站」
    { id: "shop-recycle", x1: 710, y1: 1580, x2: 710, y2: 1755, width: 86, kind: "branch" },
    // 5. 學校東門通往操場跑道西側入口
    { id: "school-playground", x1: 1260, y1: 520, x2: 1385, y2: 520, width: 82, kind: "branch" },
    // 6. 操場南側入口通往主大道（不橫切跑道與草皮）
    { id: "playground-south", x1: 1600, y1: 705, x2: 1600, y2: 1080, width: 82, kind: "branch" },
    // 7. 溫暖的家寬敞正門大道
    { id: "home-south", x1: 2320, y1: 880, x2: 2320, y2: 1080, width: 110, kind: "main" },
    // 8. 中央微笑廣場通往心靈蓮花亭（衝突情緒轉折）
    { id: "mind-north", x1: 1380, y1: 960, x2: 1380, y2: 1080, width: 76, kind: "mind" },
    // 9. 中央微笑廣場通往心靈成長樹（挫折自我突破）
    { id: "mind-south", x1: 1380, y1: 1080, x2: 1380, y2: 1560, width: 76, kind: "mind" },
    // 10. 心靈成長區向東穿過公園西門通往公園中心
    { id: "park-west", x1: 1380, y1: 1560, x2: 2240, y2: 1560, width: 78, kind: "branch" },
    // 11. 主大道向南穿過公園北門通往公園中心
    { id: "park-north", x1: 2240, y1: 1080, x2: 2240, y2: 1560, width: 80, kind: "branch" },
    // 12. 公園中心往南接木橋與小鹿姐姐步道
    { id: "park-bridge-ns", x1: 2240, y1: 1560, x2: 2240, y2: 1695, width: 72, kind: "park" },
    { id: "park-bridge-ew", x1: 2040, y1: 1695, x2: 2315, y2: 1695, width: 68, kind: "park" }
  ];

  // 走道交會圓形廣場／門前迎賓石板平台（避免交接處破圖）
  const PLAZA_PADS = [
    { x: 710, y: 1080, r: 66 },
    { x: 710, y: 1580, r: 62 },
    { x: 1380, y: 1080, r: 112 },
    { x: 1600, y: 1080, r: 62 },
    { x: 2240, y: 1080, r: 64 },
    { x: 2320, y: 1080, r: 72 },
    { x: 1380, y: 1560, r: 58 },
    { x: 2240, y: 1560, r: 66 },
    { x: 2240, y: 1695, r: 52 },
    { x: 510, y: 1580, r: 76 },
    { x: 710, y: 1755, r: 74 }
  ];

  // 戶外與室內固定設施碰撞箱（回收兌換站、攤位、家具、籃球架柱、看台、單槓柱、腳踏車架、木棧橋護欄、石燈籠、路燈等）
  const PROP_COLLIDERS = [
    // 指定地點：環保資源回收兌換站攤位主體（停在四週皆在 radius=82 互動範圍內）
    { x: 660, y: 1725, w: 100, h: 60 },
    // 商店與戶外設施
    { x: 482, y: 1564, w: 56, h: 22 },  // 社區環保商店攤位櫃檯
    { x: 245, y: 1442, w: 60, h: 36 },  // 商店戶外陽傘桌椅
    // 操場與校園戶外設施
    { x: 1582, y: 352, w: 16, h: 14 }, // 操場北側籃球架立柱
    { x: 1805, y: 345, w: 38, h: 70 }, // 操場東側看台（北）
    { x: 1805, y: 525, w: 38, h: 70 }, // 操場東側看台（南）
    { x: 1368, y: 219, w: 10, h: 12 }, // 操場單槓左柱
    { x: 1412, y: 219, w: 10, h: 12 }, // 操場單槓右柱
    { x: 1338, y: 734, w: 44, h: 22 }, // 操場西南側腳踏車停放區
    { x: 516, y: 901, w: 28, h: 28 },   // 校門前升旗台
    { x: 561, y: 896, w: 38, h: 24 },   // 校門西側花台
    { x: 821, y: 896, w: 38, h: 24 },   // 校門東側花台
    // 學校室內設施（預留 tp45/tp60 與門口動線）
    { x: 186, y: 218, w: 22, h: 64 },   // 教室西牆班級圖書角書櫃
    { x: 195, y: 347, w: 20, h: 96 },   // 教室儲物櫃
    { x: 715, y: 169, w: 20, h: 18 },   // 飲水機
    { x: 295, y: 247, w: 30, h: 18 },   // 晨光講台
    { x: 505, y: 186, w: 70, h: 24 },   // 教室講台階
    { x: 504, y: 242, w: 72, h: 64 },   // 教室課桌椅區
    { x: 344, y: 440, w: 32, h: 20 },   // 教室學藝作品展桌
    { x: 835, y: 261, w: 50, h: 28 },   // 營養午餐餐車
    { x: 1096, y: 268, w: 58, h: 18 },  // 打掃資源分類桶
    { x: 1150, y: 635, w: 50, h: 30 },  // 保健室病床
    { x: 1130, y: 632, w: 8, h: 42 },   // 保健室屏風
    { x: 274, y: 568, w: 52, h: 20 },   // 走廊休息長凳
    { x: 834, y: 828, w: 82, h: 22 },   // 校門玄關展示櫃與盆栽
    // 溫暖的家室內外設施
    { x: 2162, y: 902, w: 16, h: 16 },  // 家門前郵筒
    { x: 2116, y: 894, w: 18, h: 18 },  // 家門前西側盆栽
    { x: 2501, y: 894, w: 18, h: 18 },  // 家門前東側盆栽
    { x: 2194, y: 889, w: 12, h: 12 },  // 家門左側門燈
    { x: 2434, y: 889, w: 12, h: 12 },  // 家門右側門燈
    { x: 1974, y: 194, w: 42, h: 20 },  // 客廳西北角盆栽與立燈
    { x: 1974, y: 312, w: 16, h: 56 },  // 客廳西牆展示櫃
    { x: 2093, y: 190, w: 54, h: 16 },  // 客廳電視櫃
    { x: 2104, y: 330, w: 32, h: 18 },  // 客廳茶几
    { x: 2088, y: 353, w: 64, h: 24 },  // 客廳沙發
    { x: 2345, y: 189, w: 46, h: 18 },  // 書房北牆大書櫃
    { x: 2436, y: 193, w: 72, h: 25 },  // 書房靠牆書桌、檯燈與書包
    { x: 2464, y: 224, w: 16, h: 16 },  // 書房座椅
    { x: 2453, y: 312, w: 24, h: 24 },  // 書房臥室地毯閱讀小茶几與坐墊
    { x: 2579, y: 267, w: 90, h: 62 },  // 臥室單人床
    { x: 2641, y: 213, w: 22, h: 22 },  // 臥室床頭櫃與鬧鐘
    { x: 2642, y: 420, w: 24, h: 50 },  // 臥室小衣櫃
    { x: 1996, y: 548, w: 58, h: 42 },  // 家庭區木鋼琴與琴椅
    { x: 2147, y: 826, w: 46, h: 18 },  // 玄關穿鞋凳
    { x: 2448, y: 830, w: 14, h: 14 },  // 玄關傘桶
    { x: 2282, y: 650, w: 72, h: 66 },  // 餐桌與三張餐椅
    { x: 2550, y: 544, w: 84, h: 26 },  // 廚房料理台、水槽與瓦斯爐
    { x: 2642, y: 548, w: 24, h: 24 },  // 廚房冰箱
    // 心靈花園與自然公園設施
    { x: 1352, y: 932, w: 56, h: 56 },  // 心靈蓮花台
    { x: 1354, y: 1454, w: 52, h: 52 }, // 心靈成長樹台座
    { x: 2192, y: 1480, w: 10, h: 10 }, // 公園花拱門左柱
    { x: 2278, y: 1480, w: 10, h: 10 }, // 公園花拱門右柱
    { x: 1949, y: 1409, w: 8, h: 8 },   // 公園木涼亭西北柱
    { x: 1993, y: 1409, w: 8, h: 8 },   // 公園木涼亭東北柱
    { x: 1949, y: 1453, w: 8, h: 8 },   // 公園木涼亭西南柱
    { x: 1993, y: 1453, w: 8, h: 8 },   // 公園木涼亭東南柱
    { x: 2295, y: 1658, w: 136, h: 8 }, // 公園木棧橋北側扶手
    { x: 2295, y: 1724, w: 136, h: 8 }, // 公園木棧橋南側扶手
    { x: 2424, y: 1658, w: 8, h: 74 },  // 公園木棧橋前端護欄
    { x: 2330, y: 1805, w: 20, h: 20 }, // 公園石燈籠
    { x: 1212, y: 1010, w: 46, h: 20 }, // 微笑廣場北長椅
    { x: 1502, y: 1130, w: 46, h: 20 }, // 微笑廣場南長椅
    { x: 1257, y: 977, w: 16, h: 16 },  // 微笑廣場路燈（西北）
    { x: 1487, y: 977, w: 16, h: 16 },  // 微笑廣場路燈（東北）
    { x: 1257, y: 1167, w: 16, h: 16 }, // 微笑廣場路燈（西南）
    { x: 1487, y: 1167, w: 16, h: 16 }  // 微笑廣場路燈（東南）
  ];

  const SOLID_RECTS = [
    ...SCHOOL_WALL_SEGMENTS,
    ...HOME_WALL_SEGMENTS,
    ...PARK_FENCE_SEGMENTS,
    SHOP_BUILDING_RECT,
    ...PROP_COLLIDERS
  ];

  // 指定兌換地點：環保資源回收兌換站（位於左下角社區環保市集廣場）
  const RECYCLE_STATION = {
    id: "recycle-exchange",
    zone: "shop",
    zoneTag: "♻️ 指定兌換地點・社區環保市集",
    name: "環保資源回收兌換站",
    subtitle: "交出蒐集到的各類回收資源，兌換實用答題道具！",
    icon: "♻️",
    x: 710,
    y: 1755,
    radius: 82,
    shortDesc: "把沿途蒐集的寶特瓶、廢紙、鐵鋁罐、廢電池與廢塑膠帶來這裡分類回收，就能兌換刪除法、提示燈或雙倍積分卡喔！"
  };

  // 不定時、不定點生成的候選位置池（分布於全鎮各區走道與廣場，確保不與牆體、樹木或站點重疊）
  const RECYCLE_SPAWN_ZONES = [
    { id: "sp-1", x: 1250, y: 1080, spotName: "微笑廣場西側大道" },
    { id: "sp-2", x: 1500, y: 1080, spotName: "微笑廣場東側大道" },
    { id: "sp-3", x: 1380, y: 1210, spotName: "微笑廣場南側林道" },
    { id: "sp-4", x: 1010, y: 1080, spotName: "中央銀杏大道" },
    { id: "sp-5", x: 1930, y: 1080, spotName: "東側歸途大道" },
    { id: "sp-6", x: 710, y: 960, spotName: "校門前大道" },
    { id: "sp-7", x: 710, y: 1220, spotName: "西側林蔭大道北段" },
    { id: "sp-8", x: 710, y: 1410, spotName: "商店林蔭大道" },
    { id: "sp-9", x: 790, y: 1650, spotName: "環保市集廣場" },
    { id: "sp-10", x: 520, y: 1780, spotName: "商店街南廣場" },
    { id: "sp-11", x: 320, y: 1680, spotName: "商店西側花圃旁" },
    { id: "sp-12", x: 315, y: 720, spotName: "校園西側走廊" },
    { id: "sp-13", x: 720, y: 660, spotName: "校園中央穿堂" },
    { id: "sp-14", x: 540, y: 390, spotName: "教室門口走道" },
    { id: "sp-15", x: 960, y: 460, spotName: "午膳區走廊" },
    { id: "sp-16", x: 1190, y: 495, spotName: "學校東側通道" },
    { id: "sp-17", x: 1595, y: 260, spotName: "操場北側跑道" },
    { id: "sp-18", x: 1485, y: 520, spotName: "操場西側草坪" },
    { id: "sp-19", x: 1760, y: 520, spotName: "操場東側跑道" },
    { id: "sp-20", x: 1600, y: 890, spotName: "操場南門步道" },
    { id: "sp-21", x: 2320, y: 960, spotName: "家門前迎賓大道" },
    { id: "sp-22", x: 2080, y: 690, spotName: "家庭客廳前廊" },
    { id: "sp-23", x: 2560, y: 720, spotName: "家庭餐廚角落" },
    { id: "sp-24", x: 2015, y: 450, spotName: "家庭客廳角落" },
    { id: "sp-25", x: 2455, y: 465, spotName: "書房南側走道" },
    { id: "sp-26", x: 2240, y: 1140, spotName: "公園北門大道" },
    { id: "sp-27", x: 2120, y: 1380, spotName: "公園涼亭外" },
    { id: "sp-28", x: 2425, y: 1530, spotName: "自然公園花徑" },
    { id: "sp-29", x: 2240, y: 1790, spotName: "公園南側草地" },
    { id: "sp-30", x: 1920, y: 1560, spotName: "公園西門步道" },
    { id: "sp-31", x: 1620, y: 1560, spotName: "心靈林道東段" },
    { id: "sp-32", x: 1220, y: 1260, spotName: "心靈花園草坪" }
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
      // 中央大道與心靈花園林蔭（保持道路淨空）
      [1110, 965, "golden"], [1780, 965, "sakura"],
      [1120, 1440, "oak"], [1660, 1340, "golden"], [1200, 1780, "oak"], [1620, 1780, "sakura"],
      // 商店區周邊（讓開 x=710 大道與商店門前廣場）
      [210, 1330, "oak"], [845, 1340, "sakura"], [220, 1810, "golden"], [845, 1810, "oak"],
      // 自然公園（右下）林木
      [1920, 1310, "sakura"], [2520, 1300, "oak"], [2560, 1500, "golden"],
      [1930, 1820, "oak"], [2540, 1850, "sakura"],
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
      [240, 1005], [520, 995], [920, 995], [1255, 940],
      [1520, 940], [2060, 960], [2540, 960],
      [1240, 1410], [1520, 1410], [1260, 1650], [1520, 1650],
      [2040, 1410], [2135, 1330], [2380, 1360], [2080, 1800],
      [240, 1690], [835, 1690]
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

  function getActiveGardenColliders() {
    const active = window.jingSiGameInstance?.state?.gardenUpgrades;
    if (!active || typeof active.has !== "function" || active.size === 0) return [];
    const list = [];
    if (active.has("garden_sakura")) {
      list.push({ kind: "circle", x: 1260, y: 1280, r: 27 });
    }
    if (active.has("garden_sunflowers")) {
      list.push({ kind: "rect", x: 1485 - 29, y: 1275 - 19, w: 58, h: 38 });
    }
    if (active.has("garden_lotus_pond")) {
      list.push({ kind: "circle", x: 1495, y: 910, r: 39 });
    }
    if (active.has("garden_lanterns")) {
      list.push({ kind: "circle", x: 1290, y: 1490, r: 10 });
      list.push({ kind: "circle", x: 1470, y: 1490, r: 10 });
    }
    return list;
  }

  function resolveMovement(nx, ny, radius = 16) {
    let x = Math.max(40, Math.min(WORLD_WIDTH - 40, nx));
    let y = Math.max(40, Math.min(WORLD_HEIGHT - 40, ny));
    const npcsList = window.JingSiGame.NPCS || [];
    const gardenCols = getActiveGardenColliders();

    // 執行兩輪碰撞推離，讓走道轉角與門框滑動更平順不會卡死
    for (let pass = 0; pass < 2; pass++) {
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

      for (const gc of gardenCols) {
        if (gc.kind === "rect") {
          const closestX = Math.max(gc.x, Math.min(x, gc.x + gc.w));
          const closestY = Math.max(gc.y, Math.min(y, gc.y + gc.h));
          const dx = x - closestX;
          const dy = y - closestY;
          const distSq = dx * dx + dy * dy;
          if (distSq === 0) {
            const dLeft = x - gc.x;
            const dRight = gc.x + gc.w - x;
            const dTop = y - gc.y;
            const dBot = gc.y + gc.h - y;
            const minEdge = Math.min(dLeft, dRight, dTop, dBot);
            if (minEdge === dLeft) x = gc.x - radius;
            else if (minEdge === dRight) x = gc.x + gc.w + radius;
            else if (minEdge === dTop) y = gc.y - radius;
            else y = gc.y + gc.h + radius;
          } else if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq) || 0.001;
            const overlap = radius - dist;
            x += (dx / dist) * overlap;
            y += (dy / dist) * overlap;
          }
        } else {
          const dx = x - gc.x;
          const dy = y - gc.y;
          const minDist = radius + gc.r;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.001;
            const overlap = minDist - dist;
            if (distSq === 0) {
              y += minDist;
            } else {
              x += (dx / dist) * overlap;
              y += (dy / dist) * overlap;
            }
          }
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

      // 自然公園生態小池塘（木棧橋觀景台 x: 2295..2424, y: 1666..1724 附護欄，不會掉入水池）
      const onParkBridge = x >= 2295 && x <= 2435 && y >= 1658 && y <= 1732;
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

      x = Math.max(40, Math.min(WORLD_WIDTH - 40, x));
      y = Math.max(40, Math.min(WORLD_HEIGHT - 40, y));
    }

    return { x, y };
  }

  function findRandomWalkablePoint(avoidPoints = [], minPlayerDist = 280, playerPos = null) {
    const stationsList = window.JingSiGame.SCENARIO_STATIONS || [];
    const npcsList = window.JingSiGame.NPCS || [];

    const isClearPoint = (x, y) => {
      for (const r of SOLID_RECTS) {
        if (x >= r.x - 28 && x <= r.x + r.w + 28 && y >= r.y - 28 && y <= r.y + r.h + 28) {
          return false;
        }
      }
      for (const gc of getActiveGardenColliders()) {
        if (gc.kind === "rect") {
          if (x >= gc.x - 28 && x <= gc.x + gc.w + 28 && y >= gc.y - 28 && y <= gc.y + gc.h + 28) {
            return false;
          }
        } else if (Math.hypot(x - gc.x, y - gc.y) < gc.r + 28) {
          return false;
        }
      }
      if (Math.hypot((x - 2470) / 132, (y - 1710) / 102) < 1) {
        return false;
      }
      for (const t of TREES) {
        if (Math.hypot(x - t.x, y - t.y) < 44) return false;
      }
      for (const npc of npcsList) {
        if (Math.hypot(x - npc.x, y - npc.y) < 68) return false;
      }
      for (const st of stationsList) {
        if (Math.hypot(x - st.x, y - st.y) < (st.radius || 75) + 18) return false;
      }
      if (RECYCLE_STATION && Math.hypot(x - RECYCLE_STATION.x, y - RECYCLE_STATION.y) < 115) {
        return false;
      }
      if (playerPos && Math.hypot(x - playerPos.x, y - playerPos.y) < minPlayerDist) {
        return false;
      }
      for (const pt of avoidPoints) {
        if (Math.hypot(x - pt.x, y - pt.y) < 185) return false;
      }
      return true;
    };

    const zoneAreas = [
      SCHOOL_BOUNDS,
      PLAYGROUND_BOUNDS,
      HOME_BOUNDS,
      PARK_BOUNDS,
      SHOP_BOUNDS
    ];

    for (let attempt = 0; attempt < 80; attempt++) {
      let rx;
      let ry;
      const roll = Math.random();
      if (roll < 0.42 && ROAD_SEGMENTS.length > 0) {
        const seg = ROAD_SEGMENTS[Math.floor(Math.random() * ROAD_SEGMENTS.length)];
        const t = Math.random();
        const spread = (seg.width || 80) * 0.65;
        rx = seg.x1 + (seg.x2 - seg.x1) * t + (Math.random() - 0.5) * spread;
        ry = seg.y1 + (seg.y2 - seg.y1) * t + (Math.random() - 0.5) * spread;
      } else if (roll < 0.78) {
        const b = zoneAreas[Math.floor(Math.random() * zoneAreas.length)];
        rx = b.x + 42 + Math.random() * Math.max(40, b.w - 84);
        ry = b.y + 42 + Math.random() * Math.max(40, b.h - 84);
      } else {
        rx = 120 + Math.random() * (WORLD_WIDTH - 240);
        ry = 120 + Math.random() * (WORLD_HEIGHT - 240);
      }

      const resolved = resolveMovement(rx, ry, 24);
      const x = Math.round(resolved.x);
      const y = Math.round(resolved.y);
      if (isClearPoint(x, y)) {
        return { x, y };
      }
    }

    const fallback = RECYCLE_SPAWN_ZONES.filter(
      (z) => (!playerPos || Math.hypot(z.x - playerPos.x, z.y - playerPos.y) >= minPlayerDist)
    );
    const pool = fallback.length > 0 ? fallback : RECYCLE_SPAWN_ZONES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { x: pick.x, y: pick.y };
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
    ROAD_SEGMENTS,
    PLAZA_PADS,
    RECYCLE_STATION,
    RECYCLE_SPAWN_ZONES,
    TREES,
    FLOWERS,
    isInsideRect,
    getZoneAt,
    resolveMovement,
    findRandomWalkablePoint
  });
})();
