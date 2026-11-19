// Durian Varieties ("物理+化学两开花") & Penang Mission 1 Level Data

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
    shockwave: false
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
    shockwave: true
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
    shockwave: false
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
    dmgMult: 1.4,
    chainLen: 62,
    radius: 10,
    infinite: false,
    bioGas: false,
    fireSplash: true,
    shockwave: false
  }
};

export const LEVEL_LENGTH = 2760;
export const GROUND_Y = 236;

export function buildPenangStage1() {
  const props = [
    // George Town Mural Street: Trishaw, Kopitiam tables, Crates
    { x: 185, y: GROUND_Y, type: 'trishaw', hp: 32, drop: 'pulp' },
    { x: 290, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bio' },
    { x: 435, y: GROUND_Y, type: 'kopitiam_set', hp: 18, drop: 'pulp' },
    { x: 515, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'pulp' },
    { x: 565, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },

    // Mid George Town -> Kimberley Night Market
    { x: 750, y: GROUND_Y, type: 'trishaw', hp: 32, drop: 'musang' },
    { x: 890, y: GROUND_Y, type: 'kopitiam_set', hp: 18, drop: null },
    { x: 990, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
    { x: 1125, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'redprawn' },
    { x: 1220, y: GROUND_Y, type: 'kopitiam_set', hp: 18, drop: 'pulp' },
    { x: 1410, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },
    { x: 1580, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bio' },
    { x: 1690, y: GROUND_Y, type: 'trishaw', hp: 32, drop: 'pulp' },
    { x: 1860, y: GROUND_Y, type: 'hawker_cart', hp: 38, drop: 'mangosteen' },
    { x: 1915, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null },

    // Chew Jetty Boardwalk Supplies
    { x: 2190, y: GROUND_Y, type: 'crate', hp: 20, drop: 'musang' },
    { x: 2390, y: GROUND_Y, type: 'crate', hp: 20, drop: 'bio' },
    { x: 2460, y: GROUND_Y, type: 'gas_tank', hp: 12, drop: null }
  ];

  const pows = [
    {
      x: 355,
      y: GROUND_Y,
      state: 'tied',
      timer: 0,
      reward: 'bio',
      line: 'KAMXIA BOSS! 发酵臭榴莲拿去!'
    },
    {
      x: 835,
      y: GROUND_Y,
      state: 'tied',
      timer: 0,
      reward: 'musang',
      line: 'STEADY LAH! 浮罗山背猫山王!'
    },
    {
      x: 1330,
      y: GROUND_Y,
      state: 'tied',
      timer: 0,
      reward: 'redprawn',
      line: 'PADU! 极品红虾爆火榴莲!'
    },
    {
      x: 1790,
      y: GROUND_Y,
      state: 'tied',
      timer: 0,
      reward: 'mangosteen',
      line: '来粒冰山竹降火大回血啦!'
    },
    {
      x: 2290,
      y: GROUND_Y,
      state: 'tied',
      timer: 0,
      reward: 'musang',
      line: '姓氏桥海面有外星母舰啊!!'
    }
  ];

  const waves = [
    {
      triggerX: 60,
      spawned: false,
      banner: '乔治市壁画街 · GEORGE TOWN HERITAGE',
      enemies: [
        { type: 'mars_grunt', x: 380, y: GROUND_Y },
        { type: 'mars_grunt', x: 450, y: GROUND_Y },
        { type: 'mars_grunt', x: 530, y: GROUND_Y }
      ]
    },
    {
      triggerX: 390,
      spawned: false,
      banner: null,
      enemies: [
        { type: 'mars_grunt', x: 680, y: GROUND_Y },
        { type: 'mars_grunt', x: 740, y: GROUND_Y },
        { type: 'ufo', x: 710, y: 98 },
        { type: 'mars_grunt', x: 810, y: GROUND_Y }
      ]
    },
    {
      triggerX: 780,
      spawned: false,
      banner: '汕头街夜市 · KIMBERLEY NIGHT MARKET',
      enemies: [
        { type: 'mars_grunt', x: 1050, y: GROUND_Y },
        { type: 'crab_mech', x: 1150, y: GROUND_Y },
        { type: 'mars_grunt', x: 1210, y: GROUND_Y },
        { type: 'ufo', x: 1110, y: 88 }
      ]
    },
    {
      triggerX: 1240,
      spawned: false,
      banner: null,
      enemies: [
        { type: 'mars_grunt', x: 1500, y: GROUND_Y },
        { type: 'mars_grunt', x: 1560, y: GROUND_Y },
        { type: 'mars_grunt', x: 1620, y: GROUND_Y },
        { type: 'ufo', x: 1540, y: 94 },
        { type: 'ufo', x: 1660, y: 82 }
      ]
    },
    {
      triggerX: 1680,
      spawned: false,
      banner: '姓氏桥海口 · CHEW JETTY WATERFRONT',
      enemies: [
        { type: 'crab_mech', x: 1980, y: GROUND_Y },
        { type: 'mars_grunt', x: 2040, y: GROUND_Y },
        { type: 'mars_grunt', x: 2100, y: GROUND_Y },
        { type: 'crab_mech', x: 2160, y: GROUND_Y }
      ]
    },
    {
      triggerX: 2190,
      spawned: false,
      banner: 'WARNING!! 槟威大桥外星噬星母舰降临!!',
      isBossWave: true,
      enemies: [
        { type: 'boss', x: 2600, y: 122 },
        { type: 'mars_grunt', x: 2500, y: GROUND_Y },
        { type: 'mars_grunt', x: 2640, y: GROUND_Y }
      ]
    }
  ];

  return { props, pows, waves };
}
