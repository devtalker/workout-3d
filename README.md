# 3D Workout Anatomy Library · 3D 解剖训练动作库

Interactive 3D gym exercise library built with **Three.js** and a single Draco-compressed anatomical model (`muscles.glb`, 1.8 MB). Zero build step required — pure static HTML/CSS/ES Modules.

基于 **Three.js** 与单个 Draco 压缩解剖肌肉模型（`muscles.glb`，1.8 MB）构建的交互式 3D 健身动作库。零构建工具，纯静态部署即可运行。

- **Live Demo / 在线体验**: https://devtalker.github.io/workout-3d/

---

## Features / 核心特性

- **24 Exercises across 5 Muscle Groups / 五大部位 24 个动作**
  - **Chest / 胸部 (5)**: Machine Chest Press, Barbell Bench Press, Push-Up, Incline Dumbbell Press, Dumbbell Fly
  - **Back / 背部 (5)**: Lat Pulldown, Seated Cable Row, Barbell Row, Pull-Up, Straight-Arm Pulldown
  - **Shoulders / 肩部 (5)**: Seated Dumbbell Press, Lateral Raise, Front Raise, Reverse Fly, Barbell Shrug
  - **Legs / 腿部 (5)**: Barbell Squat, Romanian Deadlift, Bodyweight Squat, Leg Extension, Glute Bridge
  - **Arms / 手臂 (4)**: Barbell Curl, Hammer Curl, Triceps Pushdown, Triceps Kickback
- **Single Shared 3D Model / 共用单个解剖底模**：Automatic skeletal skinning (`SkinnedMesh`) + analytic two-link IK (`solveJoint`) keeps hands locked onto bars/handles/dumbbells and feet grounded across every pose.
- **Dynamic Muscle Highlighting / 肌群动态高亮**：Primary movers intensify from coral to deep crimson at peak contraction; synergists are highlighted in soft peach.
- **Studio Lighting Presets / 灯光预设**：Built-in `RoomEnvironment` reflections with `Sculpt / Studio / Bright` (`雕塑侧光 / 柔光棚拍 / 原版明亮`) presets.
- **Bilingual UI / 中英文切换**：Instant `中 / EN` toggle persisted in `localStorage`.
- **Interactive Controls / 交互控制**：360° orbit & zoom, camera presets, play/pause, speed toggle (`0.6× / 1.0× / 1.4×`), timeline scrubbing, category tabs, and instant search.

---

## Project Structure / 目录结构

```text
workout-3d/
├── index.html                  # Main app shell / 主页面
├── css/
│   └── style.css               # Responsive warm-neutral studio UI / 样式表
├── js/
│   ├── app.js                  # Three.js scene, lighting, auto-rigging & UI controller
│   ├── exercises.js            # Exercise metadata, muscle regex & camera presets
│   ├── equipment.js            # 14 reusable gym equipment & free-weight builders
│   ├── kinematics.js           # Two-link IK solver & pose trajectories for 24 exercises
│   └── i18n.js                 # Chinese / English UI & exercise translations
├── 3d-assets/
│   ├── muscles.glb             # Draco-compressed 3D muscle anatomy model (1.8 MB)
│   └── draco/                  # Draco WASM decoder
├── .nojekyll                   # Disable Jekyll on GitHub Pages
└── .github/workflows/pages.yml # Auto-deploy to GitHub Pages
```

---

## Local Development / 本地运行

Because browsers block loading `.glb` and `.wasm` over `file://`, serve the directory via HTTP:

由于浏览器禁止通过 `file://` 协议加载 `.glb` 和 `.wasm`，请使用本地 HTTP 服务打开：

```bash
# Python
python3 -m http.server 8765

# or Node.js
npx serve -l 8765 .
```

Then open `http://127.0.0.1:8765/`.

---

## Credits / 致谢

- 3D muscle anatomy model (`muscles.glb`) and Draco decoder are sourced from the open-source project [alex-chan/movement-lab](https://github.com/alex-chan/movement-lab).
- Rendered with [Three.js](https://threejs.org/) (loaded via jsDelivr CDN).
