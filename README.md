<div align="center">

<img src="./assets/banner.jpg" alt="DURIAN SLUG: PENANG DEFENSE Banner" width="100%" />

# 榴莲弹头：保卫槟城
### **DURIAN SLUG: PENANG DEFENSE**

[![CI](https://github.com/nervouna/TheDurianGame/actions/workflows/ci.yml/badge.svg)](https://github.com/nervouna/TheDurianGame/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-ffd166.svg)](./LICENSE)
[![Engine](https://img.shields.io/badge/Engine-HTML5_Canvas_%2B_WebAudio-a3e635.svg)](./src/game.js)
[![Made in Penang](https://img.shields.io/badge/Crafted_in-Penang_🇲🇾-e63946.svg)](#槟城关卡风物)

**外星军团入侵槟城！操起铁链拴着的带刺榴莲流星锤，用“物理重击 + 生化毒气 + 炫果肉上火狂暴”把火星章鱼怪轰出南洋街头！**  
*An SNK Metal Slug–inspired 2D run-and-gun/beat-'em-up arcade game set in George Town, Penang — where your weapon is a spiked Durian Meteor Hammer.*

</div>

---

## 游戏特色 | Highlights

- **物理 + 化学两开花的榴莲军火库**
  - **短按挥甩 / 下砸震地**：8 方向甩出铁链榴莲砸扁外星人，空中下砸激起地面冲击波。
  - **长按旋转大风车（弹反激光）**：高速舞动榴莲锤绞杀近身敌军，把外星等离子弹**原路弹反**回去反杀，松手释放超远重击！
  - **四款槟城名种榴莲切换**：
    | 槽位 | 图标 | 品种 | 战术特性 |
    | :---: | :---: | :--- | :--- |
    | `1` | `[D]` | **甘榜铁刺榴莲** *(Kampung)* | 无限弹药，扎实物理重锤与铁链弹反 |
    | `2` | `[M]` | **猫山王黄金锤** *(Musang King)* | 1.65× 高伤巨型金刺，砸地释放金色推进冲击波 |
    | `3` | `[B]` | **生化变异臭榴莲** *(Bio-Mutant)* | 裂开喷发黄绿**生化毒香雾**，外星人飙瀑布眼泪、减速 65% 并持续融化 |
    | `4` | `[R]` | **红虾爆浆火榴莲** *(Red Prawn)* | 1.4× 爆炎伤害，飞溅滚烫果肉铺满路面持续灼烧 |
- **开壳炫果肉回血 &「上火大胖子狂暴」**
  - 按 `L` 原地劈开榴莲狂炫果肉恢复 `+35 HP` 并积攒**上火值**；
  - 叠满 100% 触发致敬《合金弹头》吃胖机制的 **Super Jelak 上火狂暴模式**——主角挺出大肚腩、榴莲锤巨大化、伤害暴涨，跑路还会打毒火嗝！拾取**冰镇山竹**可降火并大回血 `+60 HP`。
- **高精像素烘焙的槟城街头生态**
  - 离屏像素烘焙管线（`512×288` 宽屏像素画布、1px Sel-Out 黑边勾线、5 阶球面受光、Bayer 4×4 像素抖动、翻滚火球转黑烟爆炸）。
  - 从**乔治市百年骑楼壁画街**（光大大厦、红瓦百叶窗、娘惹花砖、“姐弟共骑”壁画）一路推进至**汕头街夜市**与**姓氏桥海口 & 槟威大桥**迎战外星噬星母舰 Boss！
  - 掀翻**猛火炒粿条档口**（黑铁锅乱飞）、砸碎**茶室圆桌**（马来西亚红胶椅起飞）、引爆**街边煤气罐（LPG）**、解救被绑架喊 `TOLONG!` 的槟城阿伯！

---

## 快速开玩 | Quick Start

本项目基于原生 ES Modules 与 HTML5 Canvas，**零外部依赖、无需构建打包**。在项目根目录启动任意静态服务器即可开玩：

```bash
git clone https://github.com/nervouna/TheDurianGame.git
cd TheDurianGame
python3 -m http.server 8080 --bind 127.0.0.1
```

随后在浏览器打开 👉 **`http://127.0.0.1:8080`**

---

## 操作键位 | Controls

| 按键 | 动作说明 |
| :--- | :--- |
| `A / D` 或 `← / →` | 左右移动 |
| `W / S` 或 `↑ / ↓` | 瞄准挥锤方向（配合空中下砸） |
| `K` 或 `Space` | 跳跃 |
| `J` 或 `鼠标左键` | **挥舞榴莲流星锤**（**长按蓄力旋转大风车弹反子弹**，松手释放超远重击） |
| `U` 或 `鼠标右键` | **投掷生化变异臭榴莲**（生成大范围毒气云） |
| `L` | **原地劈榴莲炫果肉**（回血 + 叠加上火狂暴槽） |
| `1 ~ 4` 或 `Q` | 切换榴莲品种 |
| `R` | 重新开始当前关卡 |

---

## 项目结构与开发文档 | Architecture & Docs

```text
TheDurianGame/
├── index.html               # 街机框体界面、CRT 扫描线滤镜与键位栏
├── assets/banner.jpg        # 街机海报横幅
├── src/
│   ├── pixel_engine.js      # 1px 自动勾线、球面光影、Bayer 抖动、火球爆炸与物理碎片烘焙引擎
│   ├── art_penang.js        # 槟城多视差背景烘焙（光大、槟威大桥、南洋骑楼、壁画、姓氏桥）
│   ├── sprites.js           # 主角阿强骨骼分件+表情、4款榴莲流星锤、人质阿伯、街头物件与外星军团
│   ├── world.js             # 榴莲武器数值表与槟城 Mission 1 关卡编排
│   ├── audio.js             # Web Audio API 街机合成音效与语音播报
│   └── game.js              # 核心主循环、铁链流星锤物理、毒雾/火海判定与 Boss 战状态机
├── scripts/                 # CI 结构完整性与无头 5 帧渲染冒烟测试脚本
└── PROJECT_STATUS.md        # 详细开发交接文档与下一阶段路线图 (Roadmap)
```

更多架构约定与后续开发计划（如**槟城武装花三轮车载具 Trishaw Slug**、**Mission 2 升旗山缆车 & 极乐寺**、**双人同屏合作**），请查阅 📋 **[PROJECT_STATUS.md](./PROJECT_STATUS.md)**。

---

## 开源协议 | License

本项目基于 [MIT License](./LICENSE) 开源。
