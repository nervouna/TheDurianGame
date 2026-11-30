// Heroes, Roguelite Run Perks, Kopitiam Armory Shop, Persistent Meta-Progression, Achievements & Penang Codex

const SAVE_KEY = 'durian_slug_penang_save_v1';

export const HEROES = [
  {
    id: 'ah_keong',
    name: '阿强 · AH KEONG',
    title: '汕头街榴莲猛男',
    hp: 110,
    speed: 145,
    maxJumps: 1,
    chainMult: 1.0,
    deflectBonus: 0,
    critChance: 0.1,
    subName: '毒榴莲弹',
    ultVoice: 'SUPER JELAK FEVER!',
    desc: '攻守均衡的南洋街头战神！U键投掷发酵臭榴莲毒弹，上火狂暴挺出大肚腩持续打毒嗝！'
  },
  {
    id: 'mei_ling',
    name: '美玲姐 · MEI LING',
    title: '猛火炒粿条铁锅女王',
    hp: 135,
    speed: 135,
    maxJumps: 1,
    chainMult: 0.96,
    deflectBonus: 14,
    critChance: 0.12,
    subName: '叁巴火锅',
    ultVoice: 'SUPER WOK HEI FURY!',
    desc: '高血量弹反大师！大风车自带猛火锅气护圈，U键投掷叁巴辣椒火海弹（遇毒雾触发沼气大轰爆）！'
  },
  {
    id: 'anand',
    name: '阿南哥 · MAMAK ANAND',
    title: '飞天拉茶神行客',
    hp: 95,
    speed: 165,
    maxJumps: 2,
    chainMult: 1.18,
    deflectBonus: 4,
    critChance: 0.24,
    subName: '拉茶雷杯',
    ultVoice: 'TEH TARIK LIGHTNING RUSH!',
    desc: '天生自带【二段跳】与超长鞭链！暴击率极高，U键投掷滚烫拉茶雷暴杯连锁电击外星人！'
  }
];

export const DIFFICULTIES = [
  {
    id: 'casual',
    name: '街机休闲 · LEPAK',
    hpMult: 0.78,
    dmgMult: 0.75,
    rewardMult: 0.9,
    color: '#a3e635',
    desc: '轻松游览槟城五大景点，尽情砸摊炫榴莲！'
  },
  {
    id: 'arcade',
    name: '南洋标准 · ARCADE',
    hpMult: 1.0,
    dmgMult: 1.0,
    rewardMult: 1.0,
    color: '#ffd166',
    desc: '原汁原味 SNK 街机难度，物理与化学战术并重！'
  },
  {
    id: 'hard',
    name: '槟城修罗 · PADU',
    hpMult: 1.38,
    dmgMult: 1.25,
    rewardMult: 1.45,
    color: '#ff9f1c',
    desc: '外星军团火力凶猛，金币与金榴莲星章掉落 +45%！'
  },
  {
    id: 'hell',
    name: '绝命榴莲王 · HELL',
    hpMult: 1.8,
    dmgMult: 1.5,
    rewardMult: 2.0,
    color: '#ff0054',
    desc: '满屏弹幕与重甲精英，双倍星章奖励，真神挑战！'
  }
];

export const RUN_PERKS = [
  {
    id: 'long_chain',
    name: '祖传加长寒铁链',
    badge: 'CHAIN+',
    durianIcon: 'kampung',
    color: '#dee2e6',
    desc: '流星锤铁链射程 +26%，重击震地冲击波伤害 +35%！'
  },
  {
    id: 'thermobaric_master',
    name: '汕头街毒火连环爆',
    badge: 'INFERNO',
    durianIcon: 'redprawn',
    color: '#f72585',
    desc: '毒火连环爆威力范围+45%，并溅射3枚火榴莲子母弹引燃连锁火海！'
  },
  {
    id: 'triple_deflect',
    name: '八卦铁锅激光弹反',
    badge: 'BEAM!',
    durianIcon: 'musang',
    color: '#ffd166',
    desc: '弹反分裂3发追踪反击弹，并朝前方轰出贯通全屏的紫金铁锅激光！'
  },
  {
    id: 'thorny_shrapnel',
    name: '猫山王漫天飞刺',
    badge: 'SPIKE',
    durianIcon: 'musang',
    color: '#fde047',
    desc: '暴击与松手重击时，向四周迸射 5 枚穿透榴莲尖刺弹片！'
  },
  {
    id: 'thunder_coil',
    name: '黑刺高压电塔阵',
    badge: 'VOLT+',
    durianIcon: 'blackthorn',
    color: '#fb923c',
    desc: '重击插地立起高达3座榴莲电塔，连成高压电弧网持续电晕敌军！'
  },
  {
    id: 'frost_heart',
    name: '竹脚寒冰碎骨劲',
    badge: 'CRYO+',
    durianIcon: 'bamboo',
    color: '#67e8f9',
    desc: '敲碎冰冻状态的外星人时回复 +5 HP，并炸开双倍冰晶散弹！'
  },
  {
    id: 'jelak_gourmet',
    name: '大胃王榴莲仙体',
    badge: 'FEVER',
    durianIcon: 'redprawn',
    color: '#ff758f',
    desc: '按L炫果肉回血提升至 +52 HP，上火狂暴持续时间延长 +4.5 秒！'
  },
  {
    id: 'nyonya_shield',
    name: '娘惹花砖守护盾',
    badge: 'GUARD',
    durianIcon: 'bamboo',
    color: '#72efdd',
    desc: '每波战斗自动充能 30 点娘惹能量护盾，优先抵挡外星伤害！'
  },
  {
    id: 'kopi_rush',
    name: '海南特浓咖啡因',
    badge: 'SPEED',
    durianIcon: 'kampung',
    color: '#dda15e',
    desc: '移动速度 +18%，跳跃高度 +10%，大风车旋转绞杀频率 +25%！'
  },
  {
    id: 'uncle_connections',
    name: '乔治市阿伯人脉王',
    badge: 'UNCLE',
    durianIcon: 'musang',
    color: '#a3e635',
    desc: '解救阿伯额外获赠 +35 RM 金币与双倍名种榴莲弹药！'
  },
  {
    id: 'slug_mechanic',
    name: '核爆弃车改装师',
    badge: 'NUKE+',
    durianIcon: 'blackthorn',
    color: '#ffbe0b',
    desc: '载具甲+60%火力+35%，弃车自爆化作双环核爆菇云并赠娘惹护盾！'
  },
  {
    id: 'vampire_pulp',
    name: '南洋食神连击赏',
    badge: 'COMBO',
    durianIcon: 'bio',
    color: '#c084fc',
    desc: '连击数达 5 以上时，击杀敌人额外掉落 RM 金币并有几率爆果肉！'
  },
  {
    id: 'orbit_satellites',
    name: '双星榴莲卫星盾',
    badge: 'ORBIT',
    durianIcon: 'musang',
    color: '#ffd166',
    desc: '召唤2颗带刺发光榴莲卫星护体旋绕，自动撞伤敌军并击碎来袭飞弹！'
  },
  {
    id: 'gravity_vortex',
    name: '引力黑洞大风车',
    badge: 'VORTEX',
    durianIcon: 'bio',
    color: '#c084fc',
    desc: '大风车旋转卷起紫金引力旋涡吸聚敌军与子弹，蓄满或松手坍缩轰爆！'
  }
];

export const SHOP_ITEMS = [
  {
    id: 'mangosteen_feast',
    name: '冰镇山竹煎蕊拼盘',
    cost: 35,
    color: '#c77dff',
    desc: '立即恢复 +75 HP、清零过热值，并补充 +2 份榴莲果肉！'
  },
  {
    id: 'all_ammo_crate',
    name: '浮罗山背五王军火箱',
    cost: 45,
    color: '#ffd166',
    desc: '全部 5 款特殊榴莲弹药各 +14 发，副武器投掷弹 +3 发！'
  },
  {
    id: 'kopi_vitality',
    name: '顺发老字号特浓海南茶',
    cost: 55,
    color: '#52b788',
    desc: '本局生命上限永久 +25 MaxHP，并恢复 25 HP！'
  },
  {
    id: 'airdrop_trishaw',
    name: '预定下关【武装花布三轮车】',
    cost: 65,
    color: '#ff4d6d',
    desc: '下一关开场直接空投一辆满装甲双联加特林花三轮战车！'
  },
  {
    id: 'airdrop_wokmech',
    name: '预定下关【大排档铁锅机甲】',
    cost: 95,
    color: '#ff9f1c',
    desc: '下一关开场直接空投重装喷气步行铁锅机甲 (Wok-Mech)！'
  },
  {
    id: 'revive_token',
    name: '极乐寺护身续命金牌',
    cost: 80,
    color: '#fde047',
    desc: '获得 +1 枚原地满血复活币（阵亡时自动触发金光震屏复活）！'
  }
];

export const META_UPGRADES = [
  {
    id: 'vitality',
    name: '南洋强健体魄',
    maxLv: 5,
    baseCost: 2,
    desc: '每级永久提升所有角色开局生命上限 +12 HP'
  },
  {
    id: 'starting_ammo',
    name: '名种榴莲储备库',
    maxLv: 5,
    baseCost: 2,
    desc: '每级永久提升所有特殊榴莲开局弹药 +5 发（解锁黑刺&青竹开局弹药）'
  },
  {
    id: 'ration_pouch',
    name: '阿伯保鲜饭盒',
    maxLv: 4,
    baseCost: 3,
    desc: '每级永久增加开局随身榴莲果肉 +1 份 & 副武器弹 +1'
  },
  {
    id: 'chain_alloy',
    name: '精锻钨钢流星刺',
    maxLv: 5,
    baseCost: 3,
    desc: '每级永久提升所有榴莲与载具基础伤害 +6%'
  },
  {
    id: 'kopitiam_vip',
    name: '汕头街夜市 VIP',
    maxLv: 4,
    baseCost: 2,
    desc: '每级开局自带 +25 RM 启动资金，金币掉落量 +12%'
  },
  {
    id: 'arcade_credits',
    name: '街机厅老板私房币',
    maxLv: 3,
    baseCost: 5,
    desc: '每级每局免费赠送 +1 次原地满血续命机会！'
  }
];

export const ACHIEVEMENTS = [
  { id: 'first_blood', name: '初尝榴莲刺', desc: '首次用榴莲流星锤砸扁外星侵略者' },
  { id: 'deflect_ace', name: '铁链弹反王', desc: '累计弹反 15 发外星等离子激光' },
  { id: 'thermobaric', name: '毒火沼气宗师', desc: '用火焰引爆生化臭榴莲毒雾触发【毒火连环爆】' },
  { id: 'cryo_breaker', name: '竹脚碎冰拳', desc: '用重锤敲碎被青竹冰榴莲冻住的外星人' },
  { id: 'super_jelak', name: '上火大肚腩', desc: '狂炫榴莲果肉触发上火狂暴模式' },
  { id: 'trishaw_rider', name: '槟城老司机', desc: '驾驶武装花三轮或铁锅机甲碾碎敌群' },
  { id: 'pow_savior', name: '阿伯救星', desc: '累计解救 15 位被绑架的槟城阿伯' },
  { id: 'combo_30', name: 'PADU 连击神', desc: '单次连击达到 30 HIT 以上' },
  { id: 'clear_m1', name: '姓氏桥守护者', desc: '击败第1关噬星母舰，夺回乔治市与槟威大桥' },
  { id: 'clear_m2', name: '极乐寺降龙罗汉', desc: '击败第2关盘塔机甲巨蟒，守护升旗山与极乐寺' },
  { id: 'clear_m3', name: '硅谷晶圆清道夫', desc: '击败第3关晶圆蚀刻巨像，解放峇六拜工厂区' },
  { id: 'clear_m4', name: '海峡渡轮舰长', desc: '击败第4关深海巨鳌战列舰，打通槟威航线' },
  { id: 'campaign_clear', name: '槟城解放英雄', desc: '击败最终暴君佐贡大帝，通关完整五大战役！' },
  { id: 'all_heroes', name: '南洋三杰齐聚', desc: '分别使用阿强、美玲姐、阿南哥完成关卡战斗' },
  { id: 'endless_10', name: '汕头街守夜人', desc: '在夜市无尽肉鸽模式存活突破第 10 波' },
  { id: 'boss_rush_clear', name: '五王讨伐传说', desc: '一命通关【五大魔王连战 (Boss Rush)】模式！' }
];

export const CODEX_ENTRIES = [
  { cat: '榴莲军火', name: '[D] 甘榜铁刺榴莲', desc: '槟城老树野生甘榜种，壳硬刺尖，无限挥甩的可靠街机重锤。' },
  { cat: '榴莲军火', name: '[M] 猫山王黄金锤', desc: '顶级金黄色果肉霸主，1.65倍暴击重伤，砸地掀起金色气浪！' },
  { cat: '榴莲军火', name: '[B] 生化变异臭榴莲', desc: '发酵72小时的浓郁毒香，令外星人飙泪减速65%，遇火更会引发沼气大轰爆！' },
  { cat: '榴莲军火', name: '[R] 红虾爆浆火榴莲', desc: '槟城浮罗山背名种，橙红果肉爆裂铺满滚烫火海，持续灼烧敌阵！' },
  { cat: '榴莲军火', name: '[T] 黑刺雷霆王', desc: '马来西亚榴莲之王中王！命中释放高压生物电弧，瞬间串联电焦4名敌人！' },
  { cat: '榴莲军火', name: '[X] 青竹冰魄榴莲', desc: '寒气逼人的翠竹名种，冻结外星人化作冰雕，重锤一砸碎裂满屏冰晶！' },
  { cat: '街头载具', name: '武装花布三轮车 (Trishaw Slug)', desc: '乔治市观光花三轮爆改战车，搭载双联榴莲籽加特林与整颗榴莲重迫击炮！' },
  { cat: '街头载具', name: '大排档铁锅机甲 (Wok-Mech)', desc: '汕头街猛火炒粿条师傅研发的喷气外骨骼，手持巨型黑铁锅护盾与煤气火箭巢！' },
  { cat: '槟城风物', name: '乔治市五脚基与姐弟壁画', desc: '世界文化遗产南洋骑楼长廊、娘惹花砖与街头壁画，是阿强保卫战的起点。' },
  { cat: '槟城风物', name: '姓氏桥水上木屋 (Chew Jetty)', desc: '百年华人海口高脚木屋群，木栈道下海浪拍岸，远眺雄伟槟威大桥。' },
  { cat: '槟城风物', name: '升旗山缆车与极乐寺宝塔', desc: '东南亚最大佛寺万佛宝塔灯火辉煌，俯瞰整座乔治市璀璨夜景。' },
  { cat: '槟城风物', name: '峇六拜东方硅谷与蛇庙', desc: '全球半导体封装重镇与百年青龙蛇庙交织的赛博南洋奇景。' },
  { cat: '槟城风物', name: '槟城老渡轮与浮罗山背', desc: '承载几代人记忆的双层黄白老渡轮，以及盛产黑刺猫山王的浮罗山背神山果园！' },
  { cat: '外星档案', name: '外星噬星母舰 (Mother-Kraken)', desc: '盘踞槟威大桥海面的巨型生化培养皿母舰，极度害怕发酵榴莲味。' },
  { cat: '外星档案', name: '盘塔机甲巨蟒 (Mecha-Naga)', desc: '缠绕极乐寺宝塔的七节金鳞机械巨蟒，能吐出连环等离子火球。' },
  { cat: '外星档案', name: '晶圆巨像 & 深海巨鳌舰', desc: '分别占据峇六拜晶圆厂与马六甲海峡的工业激光巨像与深海战列舰。' },
  { cat: '外星档案', name: '外星榴莲暴君·佐贡大帝', desc: '企图抢走全槟城黑刺与猫山王的宇宙暴君，偷吃神山榴莲后上火暴走变异！' }
];

function createDefaultSave() {
  return {
    stars: 0,
    totalScore: 0,
    totalKills: 0,
    totalDeflects: 0,
    totalPows: 0,
    highestStageCleared: 0,
    bestEndlessWave: 0,
    heroesPlayed: {},
    upgrades: {
      vitality: 0,
      starting_ammo: 0,
      ration_pouch: 0,
      chain_alloy: 0,
      kopitiam_vip: 0,
      arcade_credits: 0
    },
    achievements: {}
  };
}

export function loadSaveData() {
  const fallback = createDefaultSave();
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return fallback;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      upgrades: { ...fallback.upgrades, ...(parsed.upgrades || {}) },
      achievements: { ...(parsed.achievements || {}) },
      heroesPlayed: { ...(parsed.heroesPlayed || {}) }
    };
  } catch (_) {
    return fallback;
  }
}

export function writeSaveData(save) {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    }
  } catch (_) {}
}

export function getUpgradeCost(upgDef, currentLv) {
  return upgDef.baseCost + currentLv * 2;
}

export function unlockAchievement(save, achId, onToast) {
  if (save.achievements[achId]) return false;
  const def = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!def) return false;
  save.achievements[achId] = true;
  save.stars += 1; // Each medal awards +1 bonus Golden Durian Star!
  writeSaveData(save);
  if (onToast) onToast(def);
  return true;
}
