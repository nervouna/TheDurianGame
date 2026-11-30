// 6 Iconic Malaysian Durian Varieties + 5 Full Penang Campaign Missions + Endless Roguelite & Boss Rush Builders
import { rng } from './core/state.js';

export const DURIAN_ORDER = ['kampung', 'musang', 'bio', 'redprawn', 'blackthorn', 'bamboo'];

export const DURIAN_VARIETIES = {
  kampung: {
    id: 'kampung',
    slot: 1,
    badge: 'D',
    name: '甘榜铁刺榴莲',
    voice: 'IRON DURIAN!',
    shellColor: '#4f772d',
    spikeColor: '#90a955',
    pulpColor: '#ecf39e',
    highlightColor: '#90a955',
    trailColor: 'rgba(144, 169, 85, ALPHA)',
    dmgMult: 1.0,
    chainLen: 58,
    radius: 9,
    infinite: true,
    bioGas: false,
    fireSplash: false,
    shockwave: false,
    lightning: false,
    cryo: false
  },
  musang: {
    id: 'musang',
    slot: 2,
    badge: 'M',
    name: '猫山王黄金锤',
    voice: 'MUSANG KING!',
    shellColor: '#ca8a04',
    spikeColor: '#fef08a',
    pulpColor: '#fde047',
    highlightColor: '#eab308',
    trailColor: 'rgba(250, 204, 21, ALPHA)',
    dmgMult: 1.65,
    chainLen: 68,
    radius: 11,
    infinite: false,
    bioGas: false,
    fireSplash: false,
    shockwave: true,
    lightning: false,
    cryo: false
  },
  bio: {
    id: 'bio',
    slot: 3,
    badge: 'B',
    name: '生化变异臭榴莲',
    voice: 'BIO GAS DURIAN!',
    shellColor: '#65a30d',
    spikeColor: '#a3e635',
    pulpColor: '#c084fc',
    highlightColor: '#bef264',
    trailColor: 'rgba(163, 230, 53, ALPHA)',
    dmgMult: 1.15,
    chainLen: 62,
    radius: 10,
    infinite: false,
    bioGas: true,
    fireSplash: false,
    shockwave: false,
    lightning: false,
    cryo: false
  },
  redprawn: {
    id: 'redprawn',
    slot: 4,
    badge: 'R',
    name: '红虾爆浆火榴莲',
    voice: 'RED PRAWN BLAST!',
    shellColor: '#c1121f',
    spikeColor: '#ff9f1c',
    pulpColor: '#ffbf69',
    highlightColor: '#ff4d6d',
    trailColor: 'rgba(255, 107, 53, ALPHA)',
    dmgMult: 1.42,
    chainLen: 62,
    radius: 10,
    infinite: false,
    bioGas: false,
    fireSplash: true,
    shockwave: false,
    lightning: false,
    cryo: false
  },
  blackthorn: {
    id: 'blackthorn',
    slot: 5,
    badge: 'T',
    name: '黑刺雷霆王',
    voice: 'BLACK THORN THUNDER!',
    shellColor: '#78350f',
    spikeColor: '#fb923c',
    pulpColor: '#fde047',
    highlightColor: '#f59e0b',
    trailColor: 'rgba(251, 146, 60, ALPHA)',
    dmgMult: 1.5,
    chainLen: 66,
    radius: 10,
    infinite: false,
    bioGas: false,
    fireSplash: false,
    shockwave: false,
    lightning: true,
    cryo: false
  },
  bamboo: {
    id: 'bamboo',
    slot: 6,
    badge: 'X',
    name: '青竹冰魄榴莲',
    voice: 'GREEN BAMBOO CRYO!',
    shellColor: '#0e7490',
    spikeColor: '#67e8f9',
    pulpColor: '#e0f2fe',
    highlightColor: '#22d3ee',
    trailColor: 'rgba(103, 232, 249, ALPHA)',
    dmgMult: 1.32,
    chainLen: 62,
    radius: 10,
    infinite: false,
    bioGas: false,
    fireSplash: false,
    shockwave: false,
    lightning: false,
    cryo: true
  }
};

export const GROUND_Y = 236;
export const LEVEL_LENGTH = 3300;

export const CAMPAIGN_STAGES = [
  {
    index: 0,
    code: 'MISSION 1',
    name: '乔治市古迹保卫战',
    sub: 'GEORGE TOWN HERITAGE -> CHEW JETTY',
    mapPin: { x: 356, y: 112 },
    biome: 'georgetown',
    bgm: 'stage1',
    length: 3300,
    bossType: 'boss',
    bossTitle: '外星噬星母舰 · MOTHER-KRAKEN MK-PENANG'
  },
  {
    index: 1,
    code: 'MISSION 2',
    name: '升旗山缆车 · 极乐寺降魔',
    sub: 'PENANG HILL FUNICULAR -> KEK LOK SI PAGODA',
    mapPin: { x: 300, y: 126 },
    biome: 'penang_hill',
    bgm: 'stage2',
    length: 3600,
    bossType: 'boss_naga',
    bossTitle: '盘塔机甲巨蟒 · MECHA-NAGA MK-II'
  },
  {
    index: 2,
    code: 'MISSION 3',
    name: '峇六拜硅谷 · 蛇庙赛博战',
    sub: 'BAYAN LEPAS WAFER FAB -> SNAKE TEMPLE',
    mapPin: { x: 318, y: 196 },
    biome: 'bayan_lepas',
    bgm: 'stage3',
    length: 3800,
    bossType: 'boss_wafer',
    bossTitle: '晶圆蚀刻巨像 · WAFER OVERLORD 9000'
  },
  {
    index: 3,
    code: 'MISSION 4',
    name: '槟威老渡轮 · 北海货柜港',
    sub: 'PENANG FERRY ARMADA -> BUTTERWORTH PORT',
    mapPin: { x: 408, y: 122 },
    biome: 'ferry_strait',
    bgm: 'stage4',
    length: 4000,
    bossType: 'boss_leviathan',
    bossTitle: '深海巨鳌战列舰 · DREADNOUGHT BELACAN-X'
  },
  {
    index: 4,
    code: 'FINAL MISSION',
    name: '浮罗山背神山 · 母巢大决战',
    sub: 'BALIK PULAU SACRED ORCHARD -> HIVE CORE',
    mapPin: { x: 242, y: 158 },
    biome: 'balik_pulau',
    bgm: 'stage5',
    length: 4300,
    bossType: 'boss_emperor',
    bossTitle: '外星榴莲暴君 · EMPEROR ZORGON'
  }
];

export function buildCampaignStage(stageIndex = 0) {
  const meta = CAMPAIGN_STAGES[stageIndex] || CAMPAIGN_STAGES[0];

  if (stageIndex === 0) {
    // MISSION 1: George Town Heritage -> Kimberley Night Market -> Chew Jetty
    const platforms = [
      { x: 260, y: 178, w: 86, style: 'awning' },
      { x: 640, y: 174, w: 94, style: 'awning' },
      { x: 1080, y: 176, w: 96, style: 'awning' },
      { x: 1490, y: 168, w: 92, style: 'awning' },
      { x: 1980, y: 176, w: 90, style: 'awning' },
      { x: 2560, y: 180, w: 86, style: 'awning' },
      { x: 2920, y: 176, w: 88, style: 'awning' }
    ];
    const vehicles = [
      { x: 935, y: GROUND_Y, type: 'trishaw_slug' }
    ];
    const props = [
      { x: 185, y: GROUND_Y, type: 'trishaw_decor', hp: 32, drop: 'pulp' },
      { x: 290, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bio' },
      { x: 435, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: 'pulp' },
      { x: 515, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'redprawn' },
      { x: 565, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 650, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: null },
      { x: 750, y: GROUND_Y, type: 'trishaw', hp: 32, drop: 'musang' },
      { x: 890, y: GROUND_Y, type: 'kopitiam_set', hp: 18, drop: null },
      { x: 1030, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 1105, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: 'pulp' },
      { x: 1185, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'blackthorn' },
      { x: 1320, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: 'pulp' },
      { x: 1510, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 1620, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: null },
      { x: 1720, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bamboo' },
      { x: 1880, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'mangosteen' },
      { x: 1945, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 2115, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: 'pulp' },
      { x: 2340, y: GROUND_Y, type: 'crate', hp: 20, drop: 'musang' },
      { x: 2620, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bio' },
      { x: 2740, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null }
    ];
    const pows = [
      { x: 355, y: GROUND_Y, state: 'tied', timer: 0, reward: 'bio', line: 'KAMXIA BOSS! 发酵臭榴莲拿去!' },
      { x: 835, y: GROUND_Y, state: 'tied', timer: 0, reward: 'musang', line: 'STEADY LAH! 前面有改装花三轮车[F]!' },
      { x: 1380, y: GROUND_Y, state: 'tied', timer: 0, reward: 'redprawn', line: 'PADU! 毒雾配红虾火=沼气大爆炸!' },
      { x: 1820, y: GROUND_Y, state: 'tied', timer: 0, reward: 'mangosteen', line: '来粒冰山竹降火大回血啦!' },
      { x: 2460, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '槟城黑刺王! 一锤连锁闪电!' },
      { x: 2820, y: GROUND_Y, state: 'tied', timer: 0, reward: 'musang', line: '姓氏桥海面外星母舰来啦!!' }
    ];
    const waves = [
      {
        triggerX: 60,
        spawned: false,
        banner: '乔治市壁画街 · GEORGE TOWN HERITAGE',
        enemies: [
          { type: 'mars_grunt', x: 380, y: GROUND_Y },
          { type: 'mars_grunt', x: 455, y: GROUND_Y },
          { type: 'mars_grunt', x: 535, y: GROUND_Y }
        ]
      },
      {
        triggerX: 400,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'mars_grunt', x: 690, y: GROUND_Y },
          { type: 'jetpack_raider', x: 740, y: 120 },
          { type: 'ufo', x: 720, y: 96 },
          { type: 'mars_grunt', x: 820, y: GROUND_Y }
        ]
      },
      {
        triggerX: 860,
        spawned: false,
        banner: '汕头街夜市 · 跳上武装花三轮 [F] 开碾!',
        enemies: [
          { type: 'mars_grunt', x: 1150, y: GROUND_Y },
          { type: 'crab_mech', x: 1240, y: GROUND_Y },
          { type: 'mars_grunt', x: 1300, y: GROUND_Y },
          { type: 'ufo', x: 1190, y: 88 },
          { type: 'mars_grunt', x: 1360, y: GROUND_Y }
        ]
      },
      {
        triggerX: 1360,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'shield_brute', x: 1640, y: GROUND_Y },
          { type: 'mars_grunt', x: 1700, y: GROUND_Y },
          { type: 'jetpack_raider', x: 1680, y: 112 },
          { type: 'ufo', x: 1760, y: 84 }
        ]
      },
      {
        triggerX: 1850,
        spawned: false,
        banner: '姓氏桥海口 · CHEW JETTY WATERFRONT',
        enemies: [
          { type: 'crab_mech', x: 2150, y: GROUND_Y },
          { type: 'mars_grunt', x: 2220, y: GROUND_Y },
          { type: 'kamikaze_jelly', x: 2190, y: 140 },
          { type: 'crab_mech', x: 2310, y: GROUND_Y }
        ]
      },
      {
        triggerX: 2360,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'mars_grunt', x: 2620, y: GROUND_Y },
          { type: 'shield_brute', x: 2690, y: GROUND_Y },
          { type: 'ufo', x: 2660, y: 90 }
        ]
      },
      {
        triggerX: 2730,
        spawned: false,
        banner: 'WARNING!! 槟威大桥外星噬星母舰降临!!',
        isBossWave: true,
        enemies: [
          { type: 'boss', x: 3130, y: 122 },
          { type: 'mars_grunt', x: 3020, y: GROUND_Y },
          { type: 'mars_grunt', x: 3180, y: GROUND_Y }
        ]
      }
    ];
    return { meta, platforms, vehicles, props, pows, waves };
  }

  if (stageIndex === 1) {
    // MISSION 2: Penang Hill Funicular -> Kek Lok Si Pagoda
    const platforms = [
      { x: 280, y: 176, w: 92, style: 'temple' },
      { x: 420, y: 132, w: 84, style: 'temple' },
      { x: 820, y: 174, w: 96, style: 'temple' },
      { x: 1240, y: 172, w: 96, style: 'temple' },
      { x: 1380, y: 128, w: 84, style: 'temple' },
      { x: 1840, y: 174, w: 104, style: 'temple' },
      { x: 2360, y: 170, w: 96, style: 'temple' },
      { x: 2510, y: 128, w: 88, style: 'temple' },
      { x: 3120, y: 174, w: 92, style: 'temple' },
      { x: 3310, y: 140, w: 84, style: 'temple' }
    ];
    const vehicles = [
      { x: 1060, y: GROUND_Y, type: 'trishaw_slug' }
    ];
    const props = [
      { x: 240, y: GROUND_Y, type: 'incense_urn', hp: 24, drop: 'musang' },
      { x: 480, y: GROUND_Y, type: 'kopitiam_set', hp: 18, drop: 'pulp' },
      { x: 640, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 940, y: GROUND_Y, type: 'incense_urn', hp: 24, drop: 'blackthorn' },
      { x: 1310, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'pulp' },
      { x: 1580, y: GROUND_Y, type: 'incense_urn', hp: 24, drop: 'bamboo' },
      { x: 1920, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 2180, y: GROUND_Y, type: 'incense_urn', hp: 24, drop: 'mangosteen' },
      { x: 2660, y: GROUND_Y, type: 'crate', hp: 20, drop: 'redprawn' },
      { x: 2940, y: GROUND_Y, type: 'incense_urn', hp: 24, drop: 'musang' }
    ];
    const pows = [
      { x: 390, y: GROUND_Y, state: 'tied', timer: 0, reward: 'bamboo', line: '升旗山冷飕飕! 青竹冰榴莲冻住他们!' },
      { x: 990, y: GROUND_Y, state: 'tied', timer: 0, reward: 'musang', line: '阿弥陀佛! 开花三轮冲上鹤山啦!' },
      { x: 1660, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '极乐寺香炉里有金叶币和仙气!' },
      { x: 2280, y: GROUND_Y, state: 'tied', timer: 0, reward: 'mangosteen', line: '吃粒山竹压压惊! 塔顶有大蟒蛇!' },
      { x: 2880, y: GROUND_Y, state: 'tied', timer: 0, reward: 'redprawn', line: '跳上宝塔石台躲巨蟒俯冲!!' }
    ];
    const waves = [
      {
        triggerX: 70,
        spawned: false,
        banner: '升旗山百年缆车道 · PENANG HILL VIADUCT',
        enemies: [
          { type: 'jetpack_raider', x: 380, y: 120 },
          { type: 'mars_grunt', x: 430, y: GROUND_Y },
          { type: 'mortar_bug', x: 520, y: GROUND_Y }
        ]
      },
      {
        triggerX: 480,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'shield_brute', x: 760, y: GROUND_Y },
          { type: 'jetpack_raider', x: 820, y: 105 },
          { type: 'jetpack_raider', x: 890, y: 125 },
          { type: 'mortar_bug', x: 920, y: GROUND_Y }
        ]
      },
      {
        triggerX: 980,
        spawned: false,
        banner: '半山观景台 · HILLTOP OVERLOOK',
        enemies: [
          { type: 'crab_mech', x: 1290, y: GROUND_Y },
          { type: 'mars_grunt', x: 1360, y: GROUND_Y },
          { type: 'kamikaze_jelly', x: 1330, y: 130 },
          { type: 'kamikaze_jelly', x: 1410, y: 110 },
          { type: 'sniper_drone', x: 1450, y: 95 }
        ]
      },
      {
        triggerX: 1540,
        spawned: false,
        banner: '鹤山极乐寺山门 · KEK LOK SI TEMPLE',
        enemies: [
          { type: 'shield_brute', x: 1840, y: GROUND_Y },
          { type: 'mortar_bug', x: 1930, y: GROUND_Y },
          { type: 'ufo', x: 1890, y: 88 },
          { type: 'mars_grunt', x: 2010, y: GROUND_Y }
        ]
      },
      {
        triggerX: 2120,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'crab_mech', x: 2420, y: GROUND_Y },
          { type: 'sniper_drone', x: 2480, y: 92 },
          { type: 'jetpack_raider', x: 2540, y: 118 },
          { type: 'shield_brute', x: 2600, y: GROUND_Y }
        ]
      },
      {
        triggerX: 2980,
        spawned: false,
        banner: 'WARNING!! 万佛宝塔盘塔机甲巨蟒苏醒!!',
        isBossWave: true,
        enemies: [
          { type: 'boss_naga', x: 3420, y: 126 },
          { type: 'jetpack_raider', x: 3320, y: 110 }
        ]
      }
    ];
    return { meta, platforms, vehicles, props, pows, waves };
  }

  if (stageIndex === 2) {
    // MISSION 3: Bayan Lepas Silicon Wafer Fab & Snake Temple
    const platforms = [
      { x: 310, y: 174, w: 96, style: 'cyber' },
      { x: 740, y: 168, w: 104, style: 'cyber' },
      { x: 900, y: 126, w: 88, style: 'cyber' },
      { x: 1380, y: 172, w: 100, style: 'cyber' },
      { x: 1920, y: 168, w: 108, style: 'cyber' },
      { x: 2090, y: 126, w: 90, style: 'cyber' },
      { x: 2640, y: 174, w: 96, style: 'cyber' },
      { x: 3300, y: 172, w: 94, style: 'cyber' },
      { x: 3500, y: 136, w: 88, style: 'cyber' }
    ];
    const vehicles = [
      { x: 1180, y: GROUND_Y, type: 'wok_mech' }
    ];
    const props = [
      { x: 260, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'bamboo' },
      { x: 540, y: GROUND_Y, type: 'crate', hp: 20, drop: 'blackthorn' },
      { x: 820, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: null },
      { x: 1110, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'pulp' },
      { x: 1480, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'bio' },
      { x: 1690, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 2040, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'mangosteen' },
      { x: 2420, y: GROUND_Y, type: 'crate', hp: 20, drop: 'redprawn' },
      { x: 2790, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'musang' },
      { x: 3090, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null }
    ];
    const pows = [
      { x: 420, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '打爆液氮罐可以瞬间冰封全场外星人!' },
      { x: 1040, y: GROUND_Y, state: 'tied', timer: 0, reward: 'musang', line: '前面有我们研发的【铁锅重装机甲】[F]!!' },
      { x: 1780, y: GROUND_Y, state: 'tied', timer: 0, reward: 'bamboo', line: '小心红线狙击机! 用大风车把激光弹回去!' },
      { x: 2520, y: GROUND_Y, state: 'tied', timer: 0, reward: 'mangosteen', line: '蛇庙青龙显灵! 冰山竹给你补满状态!' },
      { x: 3140, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '晶圆巨像怕黑刺闪电与重锤破甲!!' }
    ];
    const waves = [
      {
        triggerX: 60,
        spawned: false,
        banner: '峇六拜无尘晶圆厂 · BAYAN LEPAS SILICON FAB',
        enemies: [
          { type: 'sniper_drone', x: 390, y: 102 },
          { type: 'mars_grunt', x: 440, y: GROUND_Y },
          { type: 'shield_brute', x: 510, y: GROUND_Y }
        ]
      },
      {
        triggerX: 520,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'kamikaze_jelly', x: 790, y: 132 },
          { type: 'kamikaze_jelly', x: 850, y: 112 },
          { type: 'crab_mech', x: 880, y: GROUND_Y },
          { type: 'sniper_drone', x: 940, y: 92 }
        ]
      },
      {
        triggerX: 1120,
        spawned: false,
        banner: '大排档铁锅重装机甲 [F] 出击!!',
        enemies: [
          { type: 'shield_brute', x: 1420, y: GROUND_Y },
          { type: 'crab_mech', x: 1510, y: GROUND_Y },
          { type: 'mortar_bug', x: 1590, y: GROUND_Y },
          { type: 'jetpack_raider', x: 1480, y: 108 },
          { type: 'sniper_drone', x: 1640, y: 88 }
        ]
      },
      {
        triggerX: 1760,
        spawned: false,
        banner: '蛇庙赛博祭坛 · CYBER SNAKE SANCTUARY',
        enemies: [
          { type: 'kamikaze_jelly', x: 2040, y: 128 },
          { type: 'kamikaze_jelly', x: 2110, y: 142 },
          { type: 'shield_brute', x: 2160, y: GROUND_Y },
          { type: 'mortar_bug', x: 2240, y: GROUND_Y },
          { type: 'ufo', x: 2190, y: 86 }
        ]
      },
      {
        triggerX: 2480,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'crab_mech', x: 2780, y: GROUND_Y },
          { type: 'sniper_drone', x: 2840, y: 96 },
          { type: 'sniper_drone', x: 2920, y: 114 },
          { type: 'shield_brute', x: 2960, y: GROUND_Y }
        ]
      },
      {
        triggerX: 3180,
        spawned: false,
        banner: 'WARNING!! 晶圆蚀刻巨像 WAFER OVERLORD 启动!!',
        isBossWave: true,
        enemies: [
          { type: 'boss_wafer', x: 3620, y: 120 },
          { type: 'sniper_drone', x: 3500, y: 88 }
        ]
      }
    ];
    return { meta, platforms, vehicles, props, pows, waves };
  }

  if (stageIndex === 3) {
    // MISSION 4: Penang Cross-Channel Ferry -> Butterworth Container Port
    const platforms = [
      { x: 260, y: 172, w: 110, style: 'cyber' },
      { x: 420, y: 128, w: 96, style: 'cyber' },
      { x: 880, y: 172, w: 112, style: 'cyber' },
      { x: 1440, y: 170, w: 116, style: 'cyber' },
      { x: 1610, y: 126, w: 96, style: 'cyber' },
      { x: 2160, y: 172, w: 108, style: 'cyber' },
      { x: 2780, y: 170, w: 108, style: 'cyber' },
      { x: 3480, y: 170, w: 104, style: 'cyber' },
      { x: 3680, y: 130, w: 92, style: 'cyber' }
    ];
    const vehicles = [
      { x: 640, y: GROUND_Y, type: 'trishaw_slug' },
      { x: 2340, y: GROUND_Y, type: 'wok_mech' }
    ];
    const props = [
      { x: 320, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 560, y: GROUND_Y, type: 'crate', hp: 20, drop: 'musang' },
      { x: 960, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'redprawn' },
      { x: 1280, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'bamboo' },
      { x: 1740, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 2020, y: GROUND_Y, type: 'kopitiam_set', hp: 18, drop: 'mangosteen' },
      { x: 2560, y: GROUND_Y, type: 'crate', hp: 20, drop: 'blackthorn' },
      { x: 2920, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
      { x: 3240, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bio' }
    ];
    const pows = [
      { x: 470, y: GROUND_Y, state: 'tied', timer: 0, reward: 'redprawn', line: '槟城老渡轮绝不投降! 上花三轮轰他!' },
      { x: 1180, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '自爆水母可以用大风车当乒乓球拍回去!!' },
      { x: 1920, y: GROUND_Y, state: 'tied', timer: 0, reward: 'mangosteen', line: '跨过马六甲海峡就到北海码头啦!' },
      { x: 2680, y: GROUND_Y, state: 'tied', timer: 0, reward: 'musang', line: '开铁锅机甲迎战深海战列舰!' },
      { x: 3320, y: GROUND_Y, state: 'tied', timer: 0, reward: 'bamboo', line: '跳上渡轮二层甲板躲避鱼雷齐射!!' }
    ];
    const waves = [
      {
        triggerX: 60,
        spawned: false,
        banner: '槟城双层老渡轮甲板 · PENANG FERRY DECK',
        enemies: [
          { type: 'jetpack_raider', x: 390, y: 112 },
          { type: 'mars_grunt', x: 450, y: GROUND_Y },
          { type: 'mortar_bug', x: 520, y: GROUND_Y },
          { type: 'ufo', x: 490, y: 88 }
        ]
      },
      {
        triggerX: 620,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'crab_mech', x: 920, y: GROUND_Y },
          { type: 'jetpack_raider', x: 980, y: 108 },
          { type: 'shield_brute', x: 1050, y: GROUND_Y },
          { type: 'kamikaze_jelly', x: 1020, y: 138 }
        ]
      },
      {
        triggerX: 1240,
        spawned: false,
        banner: '海峡风暴中心 · STRAITS OF MALACCA',
        enemies: [
          { type: 'sniper_drone', x: 1540, y: 92 },
          { type: 'mortar_bug', x: 1600, y: GROUND_Y },
          { type: 'crab_mech', x: 1690, y: GROUND_Y },
          { type: 'jetpack_raider', x: 1750, y: 115 }
        ]
      },
      {
        triggerX: 1960,
        spawned: false,
        banner: '北海集装箱码头 · BUTTERWORTH CONTAINER PORT',
        enemies: [
          { type: 'shield_brute', x: 2260, y: GROUND_Y },
          { type: 'crab_mech', x: 2480, y: GROUND_Y },
          { type: 'mortar_bug', x: 2560, y: GROUND_Y },
          { type: 'ufo', x: 2520, y: 84 }
        ]
      },
      {
        triggerX: 2740,
        spawned: false,
        banner: null,
        enemies: [
          { type: 'crab_mech', x: 3040, y: GROUND_Y },
          { type: 'sniper_drone', x: 3110, y: 94 },
          { type: 'kamikaze_jelly', x: 3160, y: 126 },
          { type: 'shield_brute', x: 3210, y: GROUND_Y }
        ]
      },
      {
        triggerX: 3380,
        spawned: false,
        banner: 'WARNING!! 深海巨鳌战列舰 BELACAN-X 浮出水面!!',
        isBossWave: true,
        enemies: [
          { type: 'boss_leviathan', x: 3830, y: GROUND_Y - 6 },
          { type: 'jetpack_raider', x: 3700, y: 104 }
        ]
      }
    ];
    return { meta, platforms, vehicles, props, pows, waves };
  }

  // MISSION 5: Balik Pulau Sacred Durian Orchard -> Alien Hive Core Finale!
  const platforms = [
    { x: 320, y: 172, w: 96, style: 'orchard' },
    { x: 840, y: 168, w: 104, style: 'orchard' },
    { x: 1010, y: 124, w: 88, style: 'orchard' },
    { x: 1560, y: 172, w: 104, style: 'orchard' },
    { x: 2180, y: 168, w: 104, style: 'orchard' },
    { x: 2820, y: 170, w: 100, style: 'cyber' },
    { x: 3740, y: 172, w: 100, style: 'cyber' },
    { x: 3940, y: 130, w: 96, style: 'cyber' }
  ];
  const vehicles = [
    { x: 720, y: GROUND_Y, type: 'trishaw_slug' },
    { x: 2620, y: GROUND_Y, type: 'wok_mech' }
  ];
  const props = [
    { x: 250, y: GROUND_Y, type: 'durian_tree', hp: 42, drop: 'musang' },
    { x: 590, y: GROUND_Y, type: 'durian_tree', hp: 42, drop: 'blackthorn' },
    { x: 960, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
    { x: 1280, y: GROUND_Y, type: 'durian_tree', hp: 42, drop: 'redprawn' },
    { x: 1680, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'mangosteen' },
    { x: 2040, y: GROUND_Y, type: 'durian_tree', hp: 42, drop: 'bio' },
    { x: 2480, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'bamboo' },
    { x: 3020, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
    { x: 3420, y: GROUND_Y, type: 'crate', hp: 20, drop: 'blackthorn' },
    { x: 3560, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'mangosteen' }
  ];
  const pows = [
    { x: 430, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '猛砸百年老榴莲树会掉巨型天降榴莲砸扁外星人!!' },
    { x: 1140, y: GROUND_Y, state: 'tied', timer: 0, reward: 'musang', line: '保住浮罗山背的猫山王老母树啊!!' },
    { x: 1860, y: GROUND_Y, state: 'tied', timer: 0, reward: 'mangosteen', line: '外星暴君佐贡把果园吸进母巢核心了!' },
    { x: 2560, y: GROUND_Y, state: 'tied', timer: 0, reward: 'redprawn', line: '驾驶铁锅机甲杀进外星母巢核心!!' },
    { x: 3490, y: GROUND_Y, state: 'tied', timer: 0, reward: 'blackthorn', line: '决战时刻! 全槟城阿伯都在为你呐喊!!' }
  ];
  const waves = [
    {
      triggerX: 60,
      spawned: false,
      banner: '浮罗山背百年神山果园 · BALIK PULAU ORCHARD',
      enemies: [
        { type: 'mars_grunt', x: 380, y: GROUND_Y },
        { type: 'jetpack_raider', x: 440, y: 112 },
        { type: 'shield_brute', x: 520, y: GROUND_Y },
        { type: 'ufo', x: 490, y: 86 }
      ]
    },
    {
      triggerX: 680,
      spawned: false,
      banner: null,
      enemies: [
        { type: 'crab_mech', x: 980, y: GROUND_Y },
        { type: 'mortar_bug', x: 1060, y: GROUND_Y },
        { type: 'sniper_drone', x: 1120, y: 92 },
        { type: 'kamikaze_jelly', x: 1040, y: 130 }
      ]
    },
    {
      triggerX: 1380,
      spawned: false,
      banner: '神山老树保卫战 · SACRED BLACK THORN GROVE',
      enemies: [
        { type: 'shield_brute', x: 1700, y: GROUND_Y },
        { type: 'crab_mech', x: 1790, y: GROUND_Y },
        { type: 'jetpack_raider', x: 1750, y: 108 },
        { type: 'mortar_bug', x: 1880, y: GROUND_Y },
        { type: 'sniper_drone', x: 1840, y: 88 }
      ]
    },
    {
      triggerX: 2360,
      spawned: false,
      banner: '突入外星噬星母巢 · ALIEN BIOMECH HIVE CORE',
      enemies: [
        { type: 'crab_mech', x: 2740, y: GROUND_Y },
        { type: 'crab_mech', x: 2860, y: GROUND_Y },
        { type: 'kamikaze_jelly', x: 2790, y: 122 },
        { type: 'sniper_drone', x: 2910, y: 92 }
      ]
    },
    {
      triggerX: 3040,
      spawned: false,
      banner: null,
      enemies: [
        { type: 'shield_brute', x: 3320, y: GROUND_Y },
        { type: 'mortar_bug', x: 3400, y: GROUND_Y },
        { type: 'jetpack_raider', x: 3360, y: 104 },
        { type: 'sniper_drone', x: 3460, y: 88 }
      ]
    },
    {
      triggerX: 3640,
      spawned: false,
      banner: 'FINAL WARNING!! 外星榴莲暴君·佐贡大帝降临!!',
      isBossWave: true,
      enemies: [
        { type: 'boss_emperor', x: 4120, y: 118 },
        { type: 'shield_brute', x: 3980, y: GROUND_Y }
      ]
    }
  ];
  return { meta, platforms, vehicles, props, pows, waves };
}

export function buildPenangStage1() {
  return buildCampaignStage(0);
}

// Kimberley Night Market Endless Roguelite Arena Builder!
export function buildEndlessArena(waveNum = 1) {
  const biomes = ['georgetown', 'penang_hill', 'bayan_lepas', 'ferry_strait', 'balik_pulau'];
  const biome = biomes[Math.floor((waveNum - 1) / 3) % biomes.length];
  const bgms = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5'];
  const bgm = waveNum % 5 === 0 ? 'boss' : bgms[Math.floor((waveNum - 1) / 3) % bgms.length];

  const platforms = [
    { x: 140, y: 172, w: 96, style: biome === 'penang_hill' ? 'temple' : 'awning' },
    { x: 330, y: 132, w: 96, style: 'cyber' },
    { x: 520, y: 172, w: 96, style: biome === 'penang_hill' ? 'temple' : 'awning' }
  ];

  const props = [
    { x: 120, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'pulp' },
    { x: 255, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: 'pulp' },
    { x: 380, y: GROUND_Y, type: waveNum % 2 === 0 ? 'cryo_vat' : 'gas_tank', hp: 14, drop: null },
    { x: 505, y: GROUND_Y, type: 'kopitiam_table', hp: 20, drop: null },
    { x: 640, y: GROUND_Y, type: 'durian_tree', hp: 42, drop: 'musang' }
  ];

  const pool = [
    'mars_grunt',
    'ufo',
    'jetpack_raider',
    'shield_brute',
    'mortar_bug',
    'kamikaze_jelly',
    'sniper_drone',
    'crab_mech'
  ];

  const enemies = [];
  const count = Math.min(14, 4 + Math.floor(waveNum * 1.35));
  const maxIdx = Math.min(pool.length, 3 + Math.floor(waveNum * 0.8));

  for (let i = 0; i < count; i++) {
    const t = pool[Math.floor(rng() * maxIdx)];
    const sideX = i % 2 === 0 ? 560 + (i * 35) % 180 : 40 + (i * 29) % 120;
    const isAir = t === 'ufo' || t === 'jetpack_raider' || t === 'kamikaze_jelly' || t === 'sniper_drone';
    enemies.push({
      type: t,
      x: sideX,
      y: isAir ? 86 + (i % 3) * 18 : GROUND_Y
    });
  }

  // Every 5th Endless Wave spawns an Escalating Boss!
  const bossCycle = ['boss', 'boss_naga', 'boss_wafer', 'boss_leviathan', 'boss_emperor'];
  let isBossWave = false;
  if (waveNum % 5 === 0) {
    isBossWave = true;
    const bType = bossCycle[(Math.floor(waveNum / 5) - 1) % bossCycle.length];
    enemies.push({
      type: bType,
      x: 590,
      y: bType === 'boss_leviathan' ? GROUND_Y - 6 : 120
    });
  }

  return {
    length: 768,
    biome,
    bgm,
    platforms,
    props,
    isBossWave,
    enemies
  };
}

// Boss Rush Mode Arena Builder (5 Colossal Bosses Back-to-Back!)
export function buildBossRushArena(bossIdx = 0) {
  const stageMeta = CAMPAIGN_STAGES[bossIdx] || CAMPAIGN_STAGES[0];
  return {
    meta: stageMeta,
    length: 680,
    biome: stageMeta.biome,
    bgm: 'boss',
    platforms: [
      { x: 110, y: 172, w: 96, style: 'cyber' },
      { x: 290, y: 132, w: 92, style: 'temple' },
      { x: 470, y: 172, w: 96, style: 'cyber' }
    ],
    props: [
      { x: 95, y: GROUND_Y, type: 'crate', hp: 20, drop: 'musang' },
      { x: 340, y: GROUND_Y, type: 'cryo_vat', hp: 16, drop: 'blackthorn' },
      { x: 580, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'mangosteen' }
    ],
    bossDef: {
      type: stageMeta.bossType,
      x: 530,
      y: stageMeta.bossType === 'boss_leviathan' ? GROUND_Y - 6 : 120
    }
  };
}
