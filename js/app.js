import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CATEGORIES, EXERCISES, EXERCISE_IDS } from './exercises.js';
import { createEquipmentLibrary } from './equipment.js';
import { solveJoint, getExerciseState } from './kinematics.js';
import { UI_TEXT, EN_EXERCISES } from './i18n.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);

// DOM
const brandTitle = document.getElementById('brand-title');
const langToggle = document.getElementById('lang-toggle');
const hintTag = document.getElementById('hint-tag');
const lightLabel = document.getElementById('light-label');
const layerLabel = document.getElementById('layer-label');
const footerNote = document.getElementById('footer-note');
const prepHeading = document.getElementById('prep-heading');
const motionHeading = document.getElementById('motion-heading');
const legendNeutral = document.getElementById('legend-neutral');

const primaryTabsEl = document.getElementById('primary-tabs');
const exerciseListEl = document.getElementById('exercise-list');
const sidebarTitle = document.getElementById('sidebar-title');
const sidebarCount = document.getElementById('sidebar-count');
const searchInput = document.getElementById('search-input');
const totalSummary = document.getElementById('total-summary');

const wrap = document.getElementById('canvas-wrap');
const loadingEl = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');
const phaseBadge = document.getElementById('phase-badge');
const cardWork = document.getElementById('card-work');
const cardReturn = document.getElementById('card-return');
const btnToggle = document.getElementById('btn-toggle');
const btnSpeed = document.getElementById('btn-speed');
const scrub = document.getElementById('scrub');
const viewButtons = document.querySelectorAll('[data-view]');
const lightButtons = document.querySelectorAll('[data-light]');
const layerButtons = document.querySelectorAll('[data-layer]');
const btnXray = document.getElementById('btn-xray');
const btnIsolate = document.getElementById('btn-isolate');

const exCategoryBadge = document.getElementById('ex-category-badge');
const exEquipmentBadge = document.getElementById('ex-equipment-badge');
const exTitle = document.getElementById('ex-title');
const exSets = document.getElementById('ex-sets');
const exRest = document.getElementById('ex-rest');
const exPrep = document.getElementById('ex-prep');
const workTitle = document.getElementById('work-title');
const workDesc = document.getElementById('work-desc');
const workCallout = document.getElementById('work-callout');
const returnTitle = document.getElementById('return-title');
const returnDesc = document.getElementById('return-desc');
const legendPrimary = document.getElementById('legend-primary');
const legendAssist = document.getElementById('legend-assist');

let lang = localStorage.getItem('workout3d-lang') === 'en' ? 'en' : 'zh';
let currentCategory = 'all';
let searchQuery = '';
let currentId = 'lat-pulldown';
let currentView = 'back34';
const activeLayers = new Set(['muscles']);
let xrayOn = false;
let isolateMuscles = false;

function getExData(id) {
  const base = EXERCISES[id];
  if (lang === 'en' && EN_EXERCISES[id]) {
    return { ...base, ...EN_EXERCISES[id] };
  }
  return base;
}

function applyStaticUIText() {
  const t = UI_TEXT[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = t.pageTitle;
  brandTitle.textContent = t.brandTitle;
  totalSummary.textContent = t.summary(EXERCISE_IDS.length);
  searchInput.placeholder = t.searchPlaceholder;
  hintTag.textContent = t.hint;
  lightLabel.textContent = t.lightLabel;
  layerLabel.textContent = t.layerLabel;
  footerNote.textContent = t.footerNote;
  prepHeading.textContent = t.prepHeading;
  motionHeading.textContent = t.motionHeading;
  legendNeutral.textContent = t.neutralMuscle;
  btnToggle.textContent = playing ? t.pause : t.play;
  langToggle.textContent = lang === 'zh' ? 'EN' : '中文';
  viewButtons.forEach((b) => {
    b.textContent = t.views[b.dataset.view] || b.textContent;
  });
  lightButtons.forEach((b) => {
    b.textContent = t.lights[b.dataset.light] || b.textContent;
  });
  layerButtons.forEach((b) => {
    b.textContent = t.layers[b.dataset.layer] || b.textContent;
  });
  if (btnXray) btnXray.textContent = t.xrayToggle;
  if (btnIsolate) btnIsolate.textContent = t.isolateToggle;
}

// ===== Three.js 场景与灯光 =====
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, wrap.clientWidth / wrap.clientHeight, 0.05, 30);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(wrap.clientWidth, wrap.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
wrap.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.0;
controls.maxDistance = 6.8;
controls.maxPolarAngle = Math.PI * 0.54;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.36;

const hemiLight = new THREE.HemisphereLight('#fffdf9', '#8c929c', 0.52);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#fff4e4', 2.45);
keyLight.position.set(-2.8, 3.6, -2.0);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 14;
keyLight.shadow.camera.left = -2.4;
keyLight.shadow.camera.right = 2.4;
keyLight.shadow.camera.top = 2.8;
keyLight.shadow.camera.bottom = -1.2;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.018;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight('#c8daf0', 0.48);
fillLight.position.set(2.8, 1.6, 2.4);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight('#ffe6dc', 1.32);
rimLight.position.set(1.3, 2.6, 2.4);
scene.add(rimLight);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(3.8, 64),
  new THREE.ShadowMaterial({ opacity: 0.24 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = 0.002;
floor.receiveShadow = true;
scene.add(floor);

const LIGHT_PRESETS = {
  sculpt: {
    env: 0.36, exposure: 1.04, shadowOpacity: 0.24,
    hemi: { color: '#fffdf9', ground: '#8c929c', intensity: 0.52 },
    key:  { color: '#fff4e4', intensity: 2.45, pos: [-2.8, 3.6, -2.0] },
    fill: { color: '#c8daf0', intensity: 0.48, pos: [2.8, 1.6, 2.4] },
    rim:  { color: '#ffe6dc', intensity: 1.32, pos: [1.3, 2.6, 2.4] },
  },
  studio: {
    env: 0.55, exposure: 1.08, shadowOpacity: 0.18,
    hemi: { color: '#ffffff', ground: '#b6bcc6', intensity: 0.85 },
    key:  { color: '#fffaf2', intensity: 1.95, pos: [-2.2, 3.8, -2.3] },
    fill: { color: '#e2ecfa', intensity: 0.78, pos: [2.6, 2.2, 2.6] },
    rim:  { color: '#fff0ea', intensity: 0.92, pos: [0.8, 2.8, 2.0] },
  },
  flat: {
    env: 0.15, exposure: 1.08, shadowOpacity: 0.14,
    hemi: { color: '#fffdf9', ground: '#d2cbc2', intensity: 1.38 },
    key:  { color: '#fffaf2', intensity: 1.72, pos: [-2.2, 3.8, -2.2] },
    fill: { color: '#eef2f7', intensity: 0.95, pos: [2.6, 2.4, 2.6] },
    rim:  { color: '#ffeae4', intensity: 0.52, pos: [0.6, 2.8, 1.8] },
  },
};

function applyLightPreset(name) {
  const p = LIGHT_PRESETS[name];
  if (!p) return;
  lightButtons.forEach((b) => b.classList.toggle('active', b.dataset.light === name));
  scene.environmentIntensity = p.env;
  renderer.toneMappingExposure = p.exposure;
  floor.material.opacity = p.shadowOpacity;
  hemiLight.color.set(p.hemi.color);
  hemiLight.groundColor.set(p.hemi.ground);
  hemiLight.intensity = p.hemi.intensity;
  keyLight.color.set(p.key.color);
  keyLight.intensity = p.key.intensity;
  keyLight.position.set(...p.key.pos);
  fillLight.color.set(p.fill.color);
  fillLight.intensity = p.fill.intensity;
  fillLight.position.set(...p.fill.pos);
  rimLight.color.set(p.rim.color);
  rimLight.intensity = p.rim.intensity;
  rimLight.position.set(...p.rim.pos);
}

let targetCamPos = null;
let targetLookAt = null;
function setView(name, instant = false) {
  currentView = name;
  viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  const v = EXERCISES[currentId].views[name] || EXERCISES[currentId].views.front34;
  if (!v) return;
  if (instant) {
    camera.position.set(...v.pos);
    controls.target.set(...v.target);
    controls.update();
    targetCamPos = null;
    targetLookAt = null;
  } else {
    targetCamPos = V(...v.pos);
    targetLookAt = V(...v.target);
  }
}
controls.addEventListener('start', () => {
  targetCamPos = null;
  targetLookAt = null;
});

const equipmentLib = createEquipmentLibrary(scene);
let activeEquipment = equipmentLib.show(EXERCISES[currentId].machineType);

// ===== 加载 muscles.glb + skeleton.glb，构建 22 根分节骨架（含腰椎/胸椎/锁骨肩胛） =====
const primaryBaseColor = new THREE.Color('#d47c71');
const primaryPeakColor = new THREE.Color('#b63e32');
const assistColor = new THREE.Color('#d99e95');
const neutralColor = new THREE.Color('#c9ccd1');
const tendonColor = new THREE.Color('#e6dfd6');
const boneColor = new THREE.Color('#efe9dc');

let rig = null;
let anatomyRoot = null;
let muscleRecords = [];
let primaryMats = [];
let muscleGroup = null;
let skeletonGroup = null;

const layerGroups = {};
let sharedJoints = null;
let sharedSkeleton = null;

function updateLayerUI() {
  layerButtons.forEach((b) => {
    b.classList.toggle('active', activeLayers.has(b.dataset.layer));
  });
  if (btnXray) btnXray.classList.toggle('active', xrayOn);
  if (btnIsolate) btnIsolate.classList.toggle('active', isolateMuscles);

  Object.entries(layerGroups).forEach(([key, grp]) => {
    if (grp) grp.visible = activeLayers.has(key);
  });

  for (const rec of muscleRecords) {
    rec.mesh.visible = !isolateMuscles || Boolean(rec.isActive);
    if (xrayOn) {
      rec.mat.transparent = true;
      rec.mat.opacity = 0.36;
      rec.mat.depthWrite = false;
    } else {
      rec.mat.transparent = false;
      rec.mat.opacity = 1;
      rec.mat.depthWrite = true;
    }
    rec.mat.needsUpdate = true;
  }
}

function toggleLayer(key) {
  if (activeLayers.has(key)) {
    activeLayers.delete(key);
  } else {
    activeLayers.add(key);
  }
  updateLayerUI();
}

function applyMuscleHighlights(id) {
  const cfg = EXERCISES[id];
  primaryMats = [];
  for (const rec of muscleRecords) {
    if (cfg.primaryRe.test(rec.name)) {
      rec.isActive = true;
      rec.mat.color.copy(primaryBaseColor);
      rec.mat.roughness = 0.34;
      rec.mat.metalness = 0.06;
      rec.mat.emissive.set('#4d120c');
      rec.mat.emissiveIntensity = 0.03;
      primaryMats.push(rec.mat);
    } else if (cfg.assistRe.test(rec.name)) {
      rec.isActive = true;
      rec.mat.color.copy(assistColor);
      rec.mat.roughness = 0.40;
      rec.mat.metalness = 0.05;
      rec.mat.emissive.set('#000000');
      rec.mat.emissiveIntensity = 0;
    } else if (rec.isTendon) {
      rec.isActive = false;
      rec.mat.color.copy(tendonColor);
      rec.mat.roughness = 0.54;
      rec.mat.metalness = 0.02;
      rec.mat.emissive.set('#000000');
      rec.mat.emissiveIntensity = 0;
    } else {
      rec.isActive = false;
      rec.mat.color.copy(neutralColor);
      rec.mat.roughness = 0.42;
      rec.mat.metalness = 0.05;
      rec.mat.emissive.set('#000000');
      rec.mat.emissiveIntensity = 0;
    }
    rec.mesh.visible = !isolateMuscles || rec.isActive;
  }
}

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./3d-assets/draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const loadGLB = (url) => new Promise((resolve, reject) => {
  gltfLoader.load(
    url,
    resolve,
    (xhr) => {
      if (url.includes('muscles') && xhr.total) {
        loadingText.textContent = UI_TEXT[lang].loadingProgress(Math.round((xhr.loaded / xhr.total) * 100));
      }
    },
    reject
  );
});

const isArmRe = /brachii|brachialis|coracobrachialis|deltoid|anconeus|forearm|carpi|digitorum|pollicis|indicis|digiti minimi|palmar|pronator|supinator|brachioradialis|humerus|radius|ulna|carpal|metacarpal|pisiform|scaphoid|lunate|triquetr|trapezium|trapezoid|capitate|hamate|hand|phalanx|lumbrical|interosse/i;
const isLegRe = /gluteus|tensor fasciae|iliotibial|femoris|vastus|sartorius|gracilis|adductor|semitendin|semimembran|pectineus|tibialis|fibular|gastrocnem|soleus|plantaris|popliteus|hallucis|digitorum|foot|calcane|achilles|tarsal|metatars|leg|thigh|knee|ankle|toe|femur|patella|tibia|fibula/i;
const isClavicleRe = /clavicle|scapula/i;

function bindLayerMeshes(meshes, joints, skeleton, rigid) {
  const replaced = new Map();
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const indices = new Uint16Array(pos.count * 4);
    const weights = new Float32Array(pos.count * 4);
    geo.computeBoundingBox();
    const center = geo.boundingBox.getCenter(V(0, 0, 0));
    const fullName = `${mesh.userData.zname} ${mesh.userData.zgroup}`;
    const arm = center.y > 0.60 && (isArmRe.test(fullName) || (/phalanx|lumbrical|interosse/i.test(fullName) && center.y > 0.60));
    const leg = center.y < 0.95 && (isLegRe.test(fullName) || /phalanx|lumbrical|interosse/i.test(fullName));
    const clav = isClavicleRe.test(fullName) && center.y > 1.2;
    const chest = /pectoralis major|latissimus|teres major|teres minor|infraspinatus|supraspinatus|subscapularis/i.test(fullName);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const s = center.x < 0 ? -1 : 1;
      let pairs = [['pelvis', 1]];

      if (rigid) {
        // 骨骼刚体绑定：每块骨头 100% 跟所属段运动，绝不拉伸变形
        if (/cranium|skull|mandible|maxilla|zygomatic|frontal|parietal|occipital|temporal|sphenoid|ethmoid|nasal|lacrimal|palatine|concha|vomer|hyoid|tooth|teeth|cervical/i.test(fullName) || center.y > 1.44) {
          pairs = [['head', 1]];
        } else if (clav) {
          pairs = [[`clavicle${s}`, 1]];
        } else if (arm) {
          const seg = /humerus/i.test(fullName) ? 'arm'
            : /radius|ulna/i.test(fullName) ? 'forearm'
            : /phalanx/i.test(fullName) ? (center.y < 0.716 ? 'tips' : 'fingers')
            : 'hand';
          pairs = [[`${seg}${s}`, 1]];
        } else if (leg) {
          const seg = /femur|patella/i.test(fullName) ? 'thigh'
            : /tibia|fibula/i.test(fullName) ? 'shin'
            : 'foot';
          pairs = [[`${seg}${s}`, 1]];
        } else if (/lumbar|vertebra l/i.test(fullName)) {
          pairs = [['lumbar', 1]];
        } else if (/thoracic|vertebra t|rib|sternum|costal/i.test(fullName)) {
          pairs = [['thoracic', 1]];
        } else {
          pairs = [['pelvis', 1]];
        }
      } else {
        // 肌肉层平滑过渡权重
        if (y > 1.44 && center.y > 1.43) {
          const w = smooth(1.44, 1.51, y);
          pairs = [['thoracic', 1 - w], ['head', w]];
        } else if (clav) {
          pairs = [[`clavicle${s}`, 1]];
        } else if (arm) {
          if (y > 1.32) {
            const w = smooth(0.10, 0.205, Math.abs(x));
            pairs = [[`clavicle${s}`, 1 - w], [`arm${s}`, w]];
          } else if (y > 0.92) {
            const w = 1 - smooth(1.06, 1.135, y);
            pairs = [[`arm${s}`, 1 - w], [`forearm${s}`, w]];
          } else if (y > 0.79) {
            const w = 1 - smooth(0.825, 0.89, y);
            pairs = [[`forearm${s}`, 1 - w], [`hand${s}`, w]];
          } else if (/pollicis|thumb/i.test(fullName)) {
            pairs = [[`hand${s}`, 1]];
          } else if (y > 0.73) {
            const w = 1 - smooth(0.748, 0.785, y);
            pairs = [[`hand${s}`, 1 - w], [`fingers${s}`, w]];
          } else {
            const w = 1 - smooth(0.70, 0.735, y);
            pairs = [[`fingers${s}`, 1 - w], [`tips${s}`, w]];
          }
        } else if (leg) {
          if (y > 0.72) {
            const w = 1 - smooth(0.79, 0.93, y);
            pairs = [['pelvis', 1 - w], [`thigh${s}`, w]];
          } else if (y > 0.15) {
            const w = 1 - smooth(0.40, 0.47, y);
            pairs = [[`thigh${s}`, 1 - w], [`shin${s}`, w]];
          } else {
            const w = 1 - smooth(0.065, 0.13, y);
            pairs = [[`shin${s}`, 1 - w], [`foot${s}`, w]];
          }
        } else if (chest) {
          // 修复背阔肌下缘被腰背肌捅穿：在 y < 1.18 区域，表层肌群必须与里层竖脊肌/腰背筋膜共享相同的 pelvis -> lumbar -> thoracic 权重；
          // 仅在腋下靠近肱骨止点（y > 1.18 且横向 |x| > 0.105）时才混合 arm 权重。
          const isLat = /latissimus/i.test(fullName);
          if (isLat && y < 1.18) {
            if (y > 1.06) {
              const w = smooth(1.06, 1.18, y);
              pairs = [['lumbar', 1 - w], ['thoracic', w]];
            } else if (y > 0.88) {
              const w = smooth(0.88, 0.99, y);
              pairs = [['pelvis', 1 - w], ['lumbar', w]];
            } else {
              pairs = [['pelvis', 1]];
            }
          } else {
            const wArm = isLat
              ? smooth(0.105, 0.21, Math.abs(x)) * smooth(1.18, 1.30, y) * 0.85
              : smooth(0.105, 0.21, Math.abs(x)) * 0.85;
            pairs = [['thoracic', 1 - wArm], [`arm${s}`, wArm]];
          }
        } else if (/trapezius|levator scapulae|rhomboid/i.test(fullName)) {
          if (y < 1.14) {
            const w = smooth(1.06, 1.18, y);
            pairs = [['lumbar', 1 - w], ['thoracic', w]];
          } else {
            const w = smooth(0.05, 0.16, Math.abs(x)) * 0.72;
            pairs = [['thoracic', 1 - w], [`clavicle${s}`, w]];
          }
        } else if (y > 1.06) {
          const w = smooth(1.06, 1.18, y);
          pairs = [['lumbar', 1 - w], ['thoracic', w]];
        } else if (y > 0.88) {
          const w = smooth(0.88, 0.99, y);
          pairs = [['pelvis', 1 - w], ['lumbar', w]];
        } else {
          pairs = [['pelvis', 1]];
        }
      }

      pairs.forEach(([joint, weight], j) => {
        indices[i * 4 + j] = joints[joint].index;
        weights[i * 4 + j] = weight;
      });
    }

    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    const skinned = new THREE.SkinnedMesh(geo, mesh.material);
    skinned.name = mesh.name;
    skinned.castShadow = true;
    skinned.receiveShadow = true;
    skinned.frustumCulled = false;
    skinned.bind(skeleton, new THREE.Matrix4());
    mesh.parent.add(skinned);
    mesh.removeFromParent();
    replaced.set(mesh, skinned);
  }
  return replaced;
}

Promise.all([
  loadGLB('./3d-assets/muscles.glb'),
  loadGLB('./3d-assets/skeleton.glb'),
])
  .then(([muscleGltf, skeletonGltf]) => {
    const root = new THREE.Group();
    muscleGroup = muscleGltf.scene;
    skeletonGroup = skeletonGltf.scene;
    root.add(muscleGroup);
    root.add(skeletonGroup);
    scene.add(root);
    anatomyRoot = root;

    const muscleMeshes = [];
    muscleGroup.traverse((o) => {
      if (!o.isMesh) return;
      const ud = Object.keys(o.userData).length ? o.userData : (o.parent?.userData || {});
      const name = ud.zname || o.name || '';
      const isTendon = ud.zmat === 'Tendon';
      const mat = new THREE.MeshStandardMaterial({
        color: isTendon ? tendonColor : neutralColor,
        roughness: 0.42,
        metalness: 0.05,
      });
      o.material = mat;
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData = { zname: name, zgroup: ud.zgroup || '' };
      muscleRecords.push({ mesh: o, mat, name, isTendon });
      muscleMeshes.push(o);
    });

    const skelMeshes = [];
    const boneMat = new THREE.MeshStandardMaterial({
      color: boneColor,
      roughness: 0.46,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    skeletonGroup.renderOrder = 0;
    muscleGroup.renderOrder = 1;
    skeletonGroup.traverse((o) => {
      if (!o.isMesh) return;
      const ud = Object.keys(o.userData).length ? o.userData : (o.parent?.userData || {});
      o.material = boneMat;
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData = { zname: ud.zname || o.name || '', zgroup: ud.zgroup || '' };
      skelMeshes.push(o);
    });

    // 22 根分节骨骼：骨盆 -> 腰椎 -> 胸椎 -> 左右锁骨/肩胛 + 颈头 + 左右四肢
    const bones = [];
    const joints = {};
    const add = (key, pos) => {
      const bone = new THREE.Bone();
      bone.name = key;
      bone.position.copy(pos);
      root.add(bone);
      joints[key] = { bone, rest: pos.clone(), index: bones.length };
      bones.push(bone);
    };
    add('pelvis', V(0, 0.85, -0.03));
    add('lumbar', V(0, 0.96, -0.04));
    add('thoracic', V(0, 1.16, -0.04));
    add('head', V(0, 1.47, -0.025));
    for (const s of [-1, 1]) {
      add(`clavicle${s}`, V(s * 0.04, 1.38, -0.01));
      add(`arm${s}`, V(s * 0.17, 1.385, -0.03));
      add(`forearm${s}`, V(s * 0.225, 1.10, -0.025));
      add(`hand${s}`, V(s * 0.272, 0.856, 0.005));
      add(`fingers${s}`, V(s * 0.289, 0.766, 0.02));
      add(`tips${s}`, V(s * 0.295, 0.716, 0.022));
      add(`thigh${s}`, V(s * 0.08, 0.85, -0.03));
      add(`shin${s}`, V(s * 0.085, 0.43, -0.025));
      add(`foot${s}`, V(s * 0.075, 0.075, -0.035));
    }
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);

    const muscleMap = bindLayerMeshes(muscleMeshes, joints, skeleton, false);
    bindLayerMeshes(skelMeshes, joints, skeleton, true);
    for (const rec of muscleRecords) {
      if (muscleMap.has(rec.mesh)) rec.mesh = muscleMap.get(rec.mesh);
    }

    sharedJoints = joints;
    sharedSkeleton = skeleton;
    layerGroups.muscles = muscleGroup;
    layerGroups.skeleton = skeletonGroup;

    const dir = (a, b) => b.clone().sub(a).normalize();
    rig = {
      joints,
      aim(key, endKey, start, end) {
        const j = joints[key];
        j.bone.position.copy(start);
        j.bone.quaternion.setFromUnitVectors(dir(j.rest, joints[endKey].rest), dir(start, end));
      },
    };

    updateLayerUI();
    loadingEl.classList.add('hidden');
    switchExercise(currentId, true);
  })
  .catch((err) => {
    loadingText.textContent = UI_TEXT[lang].loadingError;
    console.error(err);
  });

function applyPose(p) {
  if (!rig || !anatomyRoot) return;
  const state = getExerciseState(currentId, p);
  const j = rig.joints;

  const hipRest = V(0, 0.85, -0.03);
  anatomyRoot.rotation.set(state.lean, 0, 0);
  const rotatedHip = hipRest.clone().applyEuler(anatomyRoot.rotation);
  anatomyRoot.position.copy(state.hip).sub(rotatedHip);
  anatomyRoot.updateMatrixWorld(true);

  const inv = anatomyRoot.matrixWorld.clone().invert();
  const local = (pt) => pt.clone().applyMatrix4(inv);
  const invRootQ = anatomyRoot.quaternion.clone().invert();

  // ===== 分节脊柱累计屈伸（骨盆 -> 腰椎 -> 胸椎 -> 头部） =====
  const lumbarQ = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), state.lumbarBend || 0);
  const thoracicQ = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), state.thoracicBend || 0);

  j.pelvis.bone.position.copy(j.pelvis.rest);
  j.pelvis.bone.quaternion.identity();

  j.lumbar.bone.position.copy(j.lumbar.rest);
  j.lumbar.bone.quaternion.copy(lumbarQ);

  const lumbarToThoracic = j.thoracic.rest.clone().sub(j.lumbar.rest).applyQuaternion(lumbarQ);
  const thoracicPos = j.lumbar.rest.clone().add(lumbarToThoracic);
  const spineQ = lumbarQ.clone().multiply(thoracicQ);
  j.thoracic.bone.position.copy(thoracicPos);
  j.thoracic.bone.quaternion.copy(spineQ);

  const thoracicToHead = j.head.rest.clone().sub(j.thoracic.rest).applyQuaternion(spineQ);
  j.head.bone.position.copy(thoracicPos).add(thoracicToHead);
  j.head.bone.quaternion.copy(spineQ);

  // ===== 左右锁骨/肩胛联动 + 四肢 IK =====
  const clavY = state.clavicleY || 0;
  const clavZ = state.clavicleZ || 0;

  for (const s of [-1, 1]) {
    const legState = state.legs[s];
    const hip = j[`thigh${s}`].rest;
    const leg = legState.knee
      ? { joint: local(legState.knee), end: local(legState.ankle) }
      : solveJoint(hip, local(legState.ankle), local(legState.pole), 0.421, 0.356);
    rig.aim(`thigh${s}`, `shin${s}`, hip, leg.joint);
    rig.aim(`shin${s}`, `foot${s}`, leg.joint, leg.end);
    j[`foot${s}`].bone.position.copy(leg.end);
    const worldFootQ = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), legState.footAngle);
    j[`foot${s}`].bone.quaternion.copy(invRootQ).multiply(worldFootQ);

    // 锁骨/肩胛骨随胸椎弯折 + 主动耸肩/沉肩/后缩偏移
    const clavOffset = V(0, clavY, clavZ);
    const clavRestOffset = j[`clavicle${s}`].rest.clone().sub(j.thoracic.rest).applyQuaternion(spineQ);
    j[`clavicle${s}`].bone.position.copy(thoracicPos).add(clavRestOffset).add(clavOffset);
    j[`clavicle${s}`].bone.quaternion.copy(spineQ);

    const shoulderRestOffset = j[`arm${s}`].rest.clone().sub(j.thoracic.rest).applyQuaternion(spineQ);
    const shoulder = thoracicPos.clone().add(shoulderRestOffset).add(clavOffset);

    const a = state.arms[s];
    const arm = a.elbow
      ? { joint: local(a.elbow), end: local(a.wrist) }
      : solveJoint(shoulder, local(a.wrist), local(a.pole), 0.29, 0.248);
    rig.aim(`arm${s}`, `forearm${s}`, shoulder, arm.joint);
    rig.aim(`forearm${s}`, `hand${s}`, arm.joint, arm.end);

    const hand = j[`hand${s}`];
    hand.bone.position.copy(arm.end);
    const targetLocalDir = a.handDir.clone().applyQuaternion(invRootQ).normalize();
    hand.bone.quaternion.setFromUnitVectors(V(s * 0.02, -0.09, 0.015).normalize(), targetLocalDir);

    const finger = j[`fingers${s}`];
    const tip = j[`tips${s}`];
    const curl = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), state.gripCurl);
    finger.bone.position.copy(finger.rest).sub(hand.rest).applyQuaternion(hand.bone.quaternion).add(arm.end);
    finger.bone.quaternion.copy(hand.bone.quaternion).multiply(curl);
    tip.bone.position.copy(tip.rest).sub(finger.rest).applyQuaternion(finger.bone.quaternion).add(finger.bone.position);
    tip.bone.quaternion.copy(finger.bone.quaternion).multiply(curl);

    // 关键保障：用 IK 夹紧后的真实手腕坐标反推握点，确保器械永远锁死掌心
    const actualWristWorld = arm.end.clone().applyMatrix4(anatomyRoot.matrixWorld);
    const gripIdx = s === -1 ? 0 : 1;
    state.grips[gripIdx] = actualWristWorld.addScaledVector(a.handDir, currentId === 'pushup' ? 0 : 0.045);
  }

  anatomyRoot.updateMatrixWorld(true);
  activeEquipment.update(state, p);

  for (const m of primaryMats) {
    m.color.copy(primaryBaseColor).lerp(primaryPeakColor, p);
    m.emissiveIntensity = THREE.MathUtils.lerp(0.02, 0.10, p);
  }
}

// ===== 导航渲染（一级部位 Tab + 二级动作列表） =====
function renderPrimaryTabs() {
  const t = UI_TEXT[lang];
  primaryTabsEl.innerHTML = CATEGORIES.map((cat) => {
    const count = cat.id === 'all'
      ? EXERCISE_IDS.length
      : EXERCISE_IDS.filter((id) => EXERCISES[id].category === cat.id).length;
    const active = cat.id === currentCategory ? 'active' : '';
    const label = t.categories[cat.id] || cat.label;
    return `<button type="button" class="primary-tab ${active}" role="tab" data-category="${cat.id}" aria-selected="${cat.id === currentCategory}">
      <span>${label}</span>
      <span class="tab-count">${count}</span>
    </button>`;
  }).join('');

  primaryTabsEl.querySelectorAll('.primary-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentCategory = btn.dataset.category;
      renderPrimaryTabs();
      renderExerciseList();
      const filtered = getFilteredIds();
      if (filtered.length && !filtered.includes(currentId)) {
        switchExercise(filtered[0], false);
      }
    });
  });
}

function getFilteredIds() {
  const q = searchQuery.trim().toLowerCase();
  return EXERCISE_IDS.filter((id) => {
    const zh = EXERCISES[id];
    const ex = getExData(id);
    if (currentCategory !== 'all' && zh.category !== currentCategory) return false;
    if (!q) return true;
    return (
      zh.title.toLowerCase().includes(q) ||
      zh.shortName.toLowerCase().includes(q) ||
      zh.equipment.toLowerCase().includes(q) ||
      zh.target.toLowerCase().includes(q) ||
      ex.title.toLowerCase().includes(q) ||
      ex.shortName.toLowerCase().includes(q) ||
      ex.equipment.toLowerCase().includes(q) ||
      ex.target.toLowerCase().includes(q)
    );
  });
}

function renderExerciseList() {
  const t = UI_TEXT[lang];
  const catLabel = t.categories[currentCategory] || currentCategory;
  sidebarTitle.textContent = searchQuery.trim()
    ? t.sidebarSearch
    : (currentCategory === 'all' ? t.sidebarAll : t.sidebarCat(catLabel));
  const ids = getFilteredIds();
  sidebarCount.textContent = String(ids.length);

  if (!ids.length) {
    exerciseListEl.innerHTML = `<div class="empty-state">${t.empty}</div>`;
    return;
  }

  exerciseListEl.innerHTML = ids.map((id) => {
    const ex = getExData(id);
    const active = id === currentId ? 'active' : '';
    return `<button type="button" class="exercise-item ${active}" data-exercise="${id}">
      <div class="item-top">
        <span class="item-name">${ex.shortName}</span>
        <span class="item-tag">${ex.equipment}</span>
      </div>
      <span class="item-sub">${ex.target}</span>
    </button>`;
  }).join('');

  exerciseListEl.querySelectorAll('.exercise-item').forEach((btn) => {
    btn.addEventListener('click', () => switchExercise(btn.dataset.exercise, false));
  });
}

function renderExerciseCopy(id) {
  const cfg = getExData(id);
  exCategoryBadge.textContent = cfg.categoryLabel;
  exEquipmentBadge.textContent = cfg.equipment;
  exTitle.textContent = cfg.title;
  exSets.textContent = cfg.sets;
  exRest.textContent = cfg.rest;
  exPrep.innerHTML = cfg.prep
    .map((text, i) => `<li><span class="prep-num">${i + 1}</span><span>${text}</span></li>`)
    .join('');
  workTitle.textContent = cfg.workTitle;
  workDesc.textContent = cfg.workDesc;
  workCallout.innerHTML = cfg.callout.map((line) => `<p>${line}</p>`).join('');
  returnTitle.textContent = cfg.returnTitle;
  returnDesc.textContent = cfg.returnDesc;
  legendPrimary.textContent = cfg.primaryText;
  legendAssist.textContent = cfg.assistText;
}

function switchExercise(id, instantCam = false) {
  currentId = id;
  const cfg = EXERCISES[id];
  activeEquipment = equipmentLib.show(cfg.machineType);
  renderExerciseList();
  renderExerciseCopy(id);
  if (muscleRecords.length) applyMuscleHighlights(id);
  setView(cfg.defaultView, instantCam);
  elapsed = 520;
  applyPose(0.5);
}

// ===== 动画循环 =====
const T_WORK = 1450;
const T_HOLD_PEAK = 450;
const T_RETURN = 1950;
const T_HOLD_START = 350;
const TOTAL = T_WORK + T_HOLD_PEAK + T_RETURN + T_HOLD_START;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

const speeds = [0.6, 1.0, 1.4];
let speedIdx = 1;
let playing = true;
let elapsed = 520;
let lastNow = null;

function updateUI(phaseName, p) {
  const cfg = getExData(currentId);
  scrub.value = Math.round(p * 1000);
  if (phaseName === 'work' || phaseName === 'hold-peak') {
    cardWork.classList.add('active');
    cardReturn.classList.remove('active');
    phaseBadge.textContent = phaseName === 'hold-peak' ? cfg.holdPeakLabel : cfg.workLabel;
  } else {
    cardWork.classList.remove('active');
    cardReturn.classList.add('active');
    phaseBadge.textContent = phaseName === 'hold-start' ? cfg.holdStartLabel : cfg.returnLabel;
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  if (lastNow === null) lastNow = now;
  const dt = Math.min(now - lastNow, 60);
  lastNow = now;

  if (playing) {
    elapsed = (elapsed + dt * speeds[speedIdx]) % TOTAL;
  }

  let p = 0;
  let phaseName = 'work';
  if (elapsed < T_WORK) {
    p = easeInOutCubic(elapsed / T_WORK);
    phaseName = 'work';
  } else if (elapsed < T_WORK + T_HOLD_PEAK) {
    p = 1;
    phaseName = 'hold-peak';
  } else if (elapsed < T_WORK + T_HOLD_PEAK + T_RETURN) {
    p = 1 - easeInOutSine((elapsed - T_WORK - T_HOLD_PEAK) / T_RETURN);
    phaseName = 'return';
  } else {
    p = 0;
    phaseName = 'hold-start';
  }

  applyPose(p);
  updateUI(phaseName, p);

  if (targetCamPos && targetLookAt) {
    camera.position.lerp(targetCamPos, 0.09);
    controls.target.lerp(targetLookAt, 0.09);
    if (camera.position.distanceTo(targetCamPos) < 0.01) {
      targetCamPos = null;
      targetLookAt = null;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

// 事件绑定
langToggle.addEventListener('click', () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('workout3d-lang', lang);
  applyStaticUIText();
  renderPrimaryTabs();
  renderExerciseList();
  renderExerciseCopy(currentId);
});
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value;
  renderExerciseList();
});
btnToggle.addEventListener('click', () => {
  playing = !playing;
  btnToggle.textContent = playing ? UI_TEXT[lang].pause : UI_TEXT[lang].play;
});
btnSpeed.addEventListener('click', () => {
  speedIdx = (speedIdx + 1) % speeds.length;
  btnSpeed.textContent = `${speeds[speedIdx].toFixed(1)}×`;
});
scrub.addEventListener('input', () => {
  playing = false;
  btnToggle.textContent = UI_TEXT[lang].play;
  const p = Number(scrub.value) / 1000;
  elapsed = p * T_WORK;
  applyPose(p);
  updateUI('work', p);
});
viewButtons.forEach((btn) => {
  btn.addEventListener('click', () => setView(btn.dataset.view, false));
});
lightButtons.forEach((btn) => {
  btn.addEventListener('click', () => applyLightPreset(btn.dataset.light));
});
layerButtons.forEach((btn) => {
  btn.addEventListener('click', () => toggleLayer(btn.dataset.layer));
});
if (btnXray) {
  btnXray.addEventListener('click', () => {
    xrayOn = !xrayOn;
    updateLayerUI();
  });
}
if (btnIsolate) {
  btnIsolate.addEventListener('click', () => {
    isolateMuscles = !isolateMuscles;
    updateLayerUI();
  });
}
cardWork.addEventListener('click', () => { elapsed = 0; });
cardReturn.addEventListener('click', () => { elapsed = T_WORK + T_HOLD_PEAK; });

window.addEventListener('resize', () => {
  camera.aspect = wrap.clientWidth / wrap.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(wrap.clientWidth, wrap.clientHeight);
});

// 初始化
applyLightPreset('sculpt');
applyStaticUIText();
renderPrimaryTabs();
renderExerciseList();
renderExerciseCopy(currentId);
setView(EXERCISES[currentId].defaultView, true);
requestAnimationFrame(animate);
