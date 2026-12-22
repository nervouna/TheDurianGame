import { G, clearStageArrays, resetRunClock, triggerAchievement, rng, toggleReduceFlashing } from '../core/state.js';
import { wasJustPressed, getMouseState, hasActiveInput } from '../core/input.js';
import {
  GROUND_Y,
  CAMPAIGN_STAGES,
  buildCampaignStage,
  buildEndlessArena,
  buildBossRushArena
} from '../world.js';
import {
  HEROES,
  DIFFICULTIES,
  RUN_PERKS,
  SHOP_ITEMS,
  META_UPGRADES,
  ACHIEVEMENTS,
  CODEX_ENTRIES,
  writeSaveData,
  getUpgradeCost
} from '../progression.js';
import { sfx } from '../audio.js';
import { spawnVehicleEntity } from './vehicles.js';
import { spawnEnemy } from './enemies.js';
import { buildStageCables } from './cables.js';
import { createStreetProp } from './props.js';
import {
  createHeroEntity,
  createFlailFor,
  prepareHeroForStage
} from './player.js';
import {
  startAttractDemo,
  TITLE_ATTRACT_IDLE_SECONDS
} from './attract_ai.js';

export function startNewRun() {
  const chosenHero = HEROES[G.selectedHeroIdx] || HEROES[0];
  resetRunClock();
  G.attractMode = false;
  G.titleIdleTimer = 0;
  G.score = 0;
  G.combo = 0;
  G.comboTimer = 0;
  G.bestRunCombo = 0;
  G.runStarsEarned = 0;
  G.runPerks = [];
  G.perkDraftChoices = [];
  G.pendingAirdrop = null;

  const vipLv = G.save.upgrades.kopitiam_vip || 0;
  const credLv = G.save.upgrades.arcade_credits || 0;
  G.coins = vipLv * 25;
  G.revives = credLv;

  G.hero = createHeroEntity(chosenHero.id, 76, 0);
  G.flail = createFlailFor(G.hero);

  if (G.coopEnabled) {
    const p2Hero = HEROES[(G.selectedHeroIdx + 1) % HEROES.length];
    G.coopHero = createHeroEntity(p2Hero.id, 52, 1);
    G.coopFlail = createFlailFor(G.coopHero);
  } else {
    G.coopHero = null;
    G.coopFlail = null;
  }

  G.save.heroesPlayed[chosenHero.id] = true;
  if (HEROES.every((h) => G.save.heroesPlayed[h.id])) {
    triggerAchievement('all_heroes');
  }
  writeSaveData(G.save);

  if (G.mode === 'campaign') {
    G.stageIndex = G.startStageIdx;
    G.state = 'map_intro';
    G.mapIntroTimer = 3.2;
    sfx.bgm.play('title');
  } else if (G.mode === 'endless') {
    G.endlessWave = 1;
    loadEndlessWave(1);
  } else if (G.mode === 'boss_rush') {
    G.stageIndex = 0;
    loadBossRushStage(0);
  }
}

export function loadCampaignMission(idx) {
  clearStageArrays();
  resetRunClock();
  G.stageIndex = idx;
  G.camX = 0;
  G.combo = 0;
  G.comboTimer = 0;
  G.maxStageCombo = 0;
  G.stagePowsRescued = 0;

  const built = buildCampaignStage(idx);
  G.levelLength = built.meta.length;
  G.currentBiome = built.meta.biome;
  G.bossTitle = built.meta.bossTitle;

  G.platforms = built.platforms.map((p) => ({ ...p }));
  G.vehicles = built.vehicles.map((v) => spawnVehicleEntity(v));
  if (G.pendingAirdrop) {
    G.vehicles.unshift(spawnVehicleEntity({ x: 135, y: GROUND_Y, type: G.pendingAirdrop }));
    G.pendingAirdrop = null;
  }
  G.props = built.props.map((p) => createStreetProp(p));
  G.cables = buildStageCables(G.currentBiome, G.levelLength);
  G.pows = built.pows.map((p) => ({ ...p }));
  G.waves = built.waves.map((w) => ({ ...w, spawned: false }));

  prepareHeroForStage(G.hero, G.flail, 76);
  if (G.coopHero) prepareHeroForStage(G.coopHero, G.coopFlail, 52);

  G.bannerText = `${built.meta.code}: ${built.meta.name}`;
  G.bannerTimer = 3.2;
  G.bannerMaxTimer = 3.2;
  G.state = 'playing';
  G.m1Cues =
    G.mode === 'campaign' && idx === 0
      ? {
          movedRight: false,
          moveAlpha: 1,
          swung: false,
          swingAlpha: 1,
          mounted: false,
          mountAlpha: 1,
          spun: false,
          spinAlpha: 0,
          spinSeen: 0,
          spinDismissed: false,
          switched: false,
          switchAlpha: 0,
          switchSeen: 0,
          switchDismissed: false,
          ignited: false,
          igniteAlpha: 0
        }
      : null;
  sfx.bgm.play(built.meta.bgm);
  sfx.announce(`MISSION ${idx + 1}, START!`, 0.78, 1.12);
}

export function loadEndlessWave(waveNum) {
  clearStageArrays();
  resetRunClock();
  G.endlessWave = waveNum;
  G.camX = 0;
  G.maxStageCombo = 0;

  const arena = buildEndlessArena(waveNum);
  G.levelLength = arena.length;
  G.currentBiome = arena.biome;
  G.bossTitle = `ENDLESS OVERLORD · WAVE ${waveNum}`;

  G.platforms = arena.platforms;
  G.props = arena.props.map((p) => createStreetProp(p));
  G.cables = buildStageCables(G.currentBiome, G.levelLength);
  if (G.pendingAirdrop) {
    G.vehicles.push(spawnVehicleEntity({ x: 210, y: GROUND_Y, type: G.pendingAirdrop }));
    G.pendingAirdrop = null;
  } else if (waveNum % 4 === 2) {
    G.vehicles.push(spawnVehicleEntity({ x: 240, y: GROUND_Y, type: waveNum >= 6 ? 'wok_mech' : 'trishaw_slug' }));
  }

  prepareHeroForStage(G.hero, G.flail, 360);
  if (G.coopHero) prepareHeroForStage(G.coopHero, G.coopFlail, 330);

  for (const ed of arena.enemies) spawnEnemy(ed);
  G.endlessSpawnDone = true;

  G.bannerText = `汕头街无尽狂潮 · WAVE ${waveNum}!!`;
  G.bannerTimer = 2.6;
  G.bannerMaxTimer = 2.6;
  G.state = 'playing';
  sfx.bgm.play(arena.bgm);
  if (waveNum >= 10) triggerAchievement('endless_10');
}

export function loadBossRushStage(idx) {
  clearStageArrays();
  resetRunClock();
  G.stageIndex = idx;
  G.camX = 0;
  const arena = buildBossRushArena(idx);
  G.levelLength = arena.length;
  G.currentBiome = arena.biome;
  G.bossTitle = arena.meta.bossTitle;
  G.platforms = arena.platforms;
  G.props = arena.props.map((p) => createStreetProp(p));
  G.cables = buildStageCables(G.currentBiome, G.levelLength);
  if (G.pendingAirdrop) {
    G.vehicles.push(spawnVehicleEntity({ x: 160, y: GROUND_Y, type: G.pendingAirdrop }));
    G.pendingAirdrop = null;
  }

  prepareHeroForStage(G.hero, G.flail, 110);
  if (G.coopHero) prepareHeroForStage(G.coopHero, G.coopFlail, 84);

  spawnEnemy(arena.bossDef);
  G.bannerText = `BOSS RUSH ${idx + 1}/5: ${arena.meta.bossTitle}`;
  G.bannerTimer = 3.0;
  G.bannerMaxTimer = 3.0;
  G.state = 'playing';
  sfx.bgm.play('boss');
}

export function restartCurrentStage() {
  if (G.mode === 'campaign') loadCampaignMission(G.stageIndex);
  else if (G.mode === 'endless') loadEndlessWave(1);
  else loadBossRushStage(0);
}

export function initTitlePreview() {
  clearStageArrays();
  resetRunClock();
  G.attractMode = false;
  G.titleIdleTimer = 0;
  const built = buildCampaignStage(0);
  G.levelLength = built.meta.length;
  G.currentBiome = 'georgetown';
  G.camX = 0;
  G.menuIndex = 0;
  G.platforms = built.platforms;
  G.props = built.props.map((p) => createStreetProp(p));
  G.cables = buildStageCables(G.currentBiome, G.levelLength);
  G.hero = createHeroEntity('ah_keong', 120, 0);
  G.flail = createFlailFor(G.hero);
  G.coopHero = null;
  G.coopFlail = null;
  G.state = 'title';
}

export function openKopitiamShop() {
  G.state = 'shop';
  G.shopIndex = 0;
  G.popups.length = 0;
  G.toastTimer = 0;
  sfx.bgm.play('shop');

  const unowned = RUN_PERKS.filter((p) => !G.runPerks.some((owned) => owned.id === p.id));
  const pool = unowned.length >= 3 ? [...unowned] : [...RUN_PERKS];
  G.perkDraftChoices = [];
  while (G.perkDraftChoices.length < 3 && pool.length > 0) {
    const rIdx = Math.floor(rng() * pool.length);
    G.perkDraftChoices.push(pool.splice(rIdx, 1)[0]);
  }
}

function applyShopItem(item) {
  const players = [G.hero, G.coopHero].filter(Boolean);
  if (item.id === 'mangosteen_feast') {
    for (const p of players) {
      p.hp = Math.min(p.maxHp, p.hp + 75);
      p.heat = 0;
      p.overheatTimer = 0;
      p.pulpRations = (p.pulpRations || 0) + 2;
      if (p.hp > 0) p.downAnnounce = false;
    }
  } else if (item.id === 'all_ammo_crate') {
    for (const p of players) {
      for (const k of ['musang', 'bio', 'redprawn', 'blackthorn', 'bamboo']) {
        p.ammo[k] = (p.ammo[k] || 0) + 14;
      }
      p.bioBombs = (p.bioBombs || 0) + 3;
    }
  } else if (item.id === 'kopi_vitality') {
    for (const p of players) {
      p.maxHp += 25;
      p.hp = Math.min(p.maxHp, p.hp + 25);
      if (p.hp > 0) p.downAnnounce = false;
    }
  } else if (item.id === 'airdrop_trishaw') {
    G.pendingAirdrop = 'trishaw_slug';
  } else if (item.id === 'airdrop_wokmech') {
    G.pendingAirdrop = 'wok_mech';
  } else if (item.id === 'revive_token') {
    G.revives += 1;
  }
}

function handleShopMenu(up, down, left, right, confirm, m) {
  if (G.perkDraftChoices.length > 0) {
    if (left) {
      G.shopIndex = (G.shopIndex + 2) % 3;
      sfx.menuMove();
    } else if (right) {
      G.shopIndex = (G.shopIndex + 1) % 3;
      sfx.menuMove();
    }
    if (wasJustPressed('Digit1')) G.shopIndex = 0;
    if (wasJustPressed('Digit2')) G.shopIndex = 1;
    if (wasJustPressed('Digit3')) G.shopIndex = 2;

    if (m.moved && m.y >= 84 && m.y <= 258) {
      for (let i = 0; i < 3; i++) {
        const cx0 = 28 + i * 154;
        if (m.x >= cx0 && m.x <= cx0 + 146) G.shopIndex = i;
      }
    }

    if (confirm || wasJustPressed('Digit1') || wasJustPressed('Digit2') || wasJustPressed('Digit3')) {
      const chosen = G.perkDraftChoices[G.shopIndex] || G.perkDraftChoices[0];
      if (chosen) {
        G.runPerks.push(chosen);
        if (chosen.id === 'nyonya_shield') G.hero.shield = 30;
      }
      G.perkDraftChoices = [];
      G.shopIndex = 0;
      sfx.pickup('STEADY LAH!');
    }
    return;
  }

  const totalRows = SHOP_ITEMS.length + 1;
  if (up) {
    G.shopIndex = (G.shopIndex + totalRows - 1) % totalRows;
    sfx.menuMove();
  } else if (down) {
    G.shopIndex = (G.shopIndex + 1) % totalRows;
    sfx.menuMove();
  }

  if (m.moved) {
    if (m.y >= 242) G.shopIndex = SHOP_ITEMS.length;
    else if (m.y >= 76 && m.y < 238) {
      const idx = Math.floor((m.y - 76) / 27);
      if (idx >= 0 && idx < SHOP_ITEMS.length) G.shopIndex = idx;
    }
  }

  const advance =
    wasJustPressed('Space') ||
    wasJustPressed('KeyN') ||
    wasJustPressed('Enter') ||
    (confirm && G.shopIndex === SHOP_ITEMS.length);

  if (advance) {
    sfx.menuConfirm();
    if (G.mode === 'campaign') {
      G.stageIndex++;
      G.state = 'map_intro';
      G.mapIntroTimer = 2.8;
    } else if (G.mode === 'endless') {
      loadEndlessWave(G.endlessWave + 1);
    } else if (G.mode === 'boss_rush') {
      loadBossRushStage(G.stageIndex + 1);
    }
  } else if (wasJustPressed('KeyJ') || m.leftJust) {
    const item = SHOP_ITEMS[G.shopIndex];
    if (item && G.coins >= item.cost) {
      G.coins -= item.cost;
      sfx.coin();
      applyShopItem(item);
    } else {
      sfx.playerHurt();
    }
  }
}

export function handleMenus(dt) {
  if (wasJustPressed('KeyM')) {
    sfx.toggleMute();
  }

  const m = getMouseState();
  const up = wasJustPressed('KeyW') || wasJustPressed('ArrowUp');
  const down = wasJustPressed('KeyS') || wasJustPressed('ArrowDown');
  const left = wasJustPressed('KeyA') || wasJustPressed('ArrowLeft');
  const right = wasJustPressed('KeyD') || wasJustPressed('ArrowRight');
  const confirm = wasJustPressed('KeyJ') || wasJustPressed('Space') || wasJustPressed('Enter') || m.leftJust;
  const back = wasJustPressed('Escape') || m.rightJust;

  if (G.state === 'title') {
    sfx.bgm.play('title');
    if (up) {
      G.menuIndex = (G.menuIndex + 4) % 5;
      sfx.menuMove();
    } else if (down) {
      G.menuIndex = (G.menuIndex + 1) % 5;
      sfx.menuMove();
    }
    if (m.moved && m.y >= 90 && m.y <= 245) {
      const hovered = Math.floor((m.y - 90) / 31);
      if (hovered >= 0 && hovered < 5) G.menuIndex = hovered;
    }
    if (confirm) {
      G.titleIdleTimer = 0;
      sfx.menuConfirm();
      if (G.menuIndex === 0) {
        G.mode = 'campaign';
        G.state = 'select';
      } else if (G.menuIndex === 1) {
        G.mode = 'endless';
        G.state = 'select';
      } else if (G.menuIndex === 2) {
        G.mode = 'boss_rush';
        G.state = 'select';
      } else if (G.menuIndex === 3) {
        G.menuIndex = 0;
        G.state = 'upgrades';
      } else if (G.menuIndex === 4) {
        G.menuIndex = 0;
        G.state = 'codex';
      }
      return;
    }
    if (up || down || back || hasActiveInput()) {
      G.titleIdleTimer = 0;
    } else if (!G.attractMode) {
      G.titleIdleTimer = (G.titleIdleTimer || 0) + dt;
      if (G.titleIdleTimer >= TITLE_ATTRACT_IDLE_SECONDS - 1e-4) {
        startAttractDemo();
      }
    }
  } else if (G.state === 'select') {
    if (left) {
      G.selectedHeroIdx = (G.selectedHeroIdx + HEROES.length - 1) % HEROES.length;
      sfx.menuMove();
    } else if (right) {
      G.selectedHeroIdx = (G.selectedHeroIdx + 1) % HEROES.length;
      sfx.menuMove();
    }
    if (up) {
      G.difficultyIdx = (G.difficultyIdx + DIFFICULTIES.length - 1) % DIFFICULTIES.length;
      sfx.menuMove();
    } else if (down) {
      G.difficultyIdx = (G.difficultyIdx + 1) % DIFFICULTIES.length;
      sfx.menuMove();
    }
    if (wasJustPressed('KeyC') || wasJustPressed('Tab')) {
      G.coopEnabled = !G.coopEnabled;
      sfx.menuMove();
    }
    if (G.mode === 'campaign') {
      const maxUnlocked = Math.min(CAMPAIGN_STAGES.length - 1, G.save.highestStageCleared || 0);
      if (wasJustPressed('KeyQ')) {
        G.startStageIdx = (G.startStageIdx + maxUnlocked) % (maxUnlocked + 1);
        sfx.menuMove();
      } else if (wasJustPressed('KeyE')) {
        G.startStageIdx = (G.startStageIdx + 1) % (maxUnlocked + 1);
        sfx.menuMove();
      }
    }
    if (m.leftJust) {
      for (let i = 0; i < HEROES.length; i++) {
        const cx0 = 38 + i * 148;
        if (m.x >= cx0 && m.x <= cx0 + 140 && m.y >= 46 && m.y <= 180) {
          G.selectedHeroIdx = i;
          sfx.menuConfirm();
          startNewRun();
          return;
        }
      }
    }
    if (back) {
      G.state = 'title';
      G.menuIndex = 0;
    } else if (confirm) {
      sfx.menuConfirm();
      startNewRun();
    }
  } else if (G.state === 'map_intro') {
    G.mapIntroTimer -= dt;
    if (G.mapIntroTimer <= 0 || confirm) {
      loadCampaignMission(G.stageIndex);
    }
  } else if (G.state === 'stage_clear') {
    if (confirm) {
      sfx.menuConfirm();
      openKopitiamShop();
    }
  } else if (G.state === 'shop') {
    handleShopMenu(up, down, left, right, confirm, m);
  } else if (G.state === 'upgrades') {
    if (up) {
      G.menuIndex = (G.menuIndex + META_UPGRADES.length - 1) % META_UPGRADES.length;
      sfx.menuMove();
    } else if (down) {
      G.menuIndex = (G.menuIndex + 1) % META_UPGRADES.length;
      sfx.menuMove();
    }
    if (back) {
      G.state = 'title';
      G.menuIndex = 3;
    } else if (confirm) {
      const u = META_UPGRADES[G.menuIndex];
      const lv = G.save.upgrades[u.id] || 0;
      const cost = getUpgradeCost(u, lv);
      if (lv < u.maxLv && G.save.stars >= cost) {
        G.save.stars -= cost;
        G.save.upgrades[u.id] = lv + 1;
        writeSaveData(G.save);
        sfx.pickup('UPGRADE COMPLETE!');
      } else {
        sfx.playerHurt();
      }
    }
  } else if (G.state === 'codex') {
    const list = G.codexTab === 1 ? ACHIEVEMENTS : CODEX_ENTRIES;
    if (left || right) {
      G.codexTab = 1 - G.codexTab;
      G.menuIndex = 0;
      sfx.menuMove();
    } else if (up) {
      G.menuIndex = (G.menuIndex + list.length - 1) % list.length;
      sfx.menuMove();
    } else if (down) {
      G.menuIndex = (G.menuIndex + 1) % list.length;
      sfx.menuMove();
    }
    if (back) {
      G.state = 'title';
      G.menuIndex = 4;
    }
  } else if (G.state === 'paused') {
    if (wasJustPressed('Escape') || wasJustPressed('KeyP')) {
      G.state = 'playing';
      return;
    }
    const pauseItemCount = 5;
    if (up) {
      G.pauseIndex = (G.pauseIndex + pauseItemCount - 1) % pauseItemCount;
      sfx.menuMove();
    } else if (down) {
      G.pauseIndex = (G.pauseIndex + 1) % pauseItemCount;
      sfx.menuMove();
    }
    if (confirm) {
      if (G.pauseIndex === 0) G.state = 'playing';
      else if (G.pauseIndex === 1) sfx.toggleMute();
      else if (G.pauseIndex === 2) {
        toggleReduceFlashing();
        sfx.menuMove();
      } else if (G.pauseIndex === 3) restartCurrentStage();
      else if (G.pauseIndex === 4) initTitlePreview();
    }
  } else if (G.state === 'victory') {
    if (confirm || back) {
      initTitlePreview();
    }
  } else if (G.state === 'gameover') {
    if (wasJustPressed('KeyR') || wasJustPressed('KeyJ') || m.leftJust) {
      G.hero.hp = G.hero.maxHp;
      restartCurrentStage();
    } else if (back || wasJustPressed('Space')) {
      initTitlePreview();
    }
  }
}
