import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function solveJoint(start, end, pole, upper, lower) {
  const axis = end.clone().sub(start);
  const raw = axis.length();
  const d = THREE.MathUtils.clamp(raw, 0.001, upper + lower - 0.001);
  axis.normalize();
  const actual = start.clone().addScaledVector(axis, d);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const bend = pole.clone().sub(start).addScaledVector(axis, -pole.clone().sub(start).dot(axis));
  if (bend.lengthSq() < 1e-8) bend.crossVectors(axis, V(1, 0, 0));
  bend.normalize();
  return {
    joint: start
      .clone()
      .addScaledVector(axis, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along))),
    end: actual,
  };
}

// 统一语义：p = 0 为起始/伸展位，p = 1 为顶峰发力收缩位
export function getExerciseState(id, p) {
  const k = 1 - p;
  const state = {
    hip: V(0, 0.54, -0.03),
    legs: {},
    arms: {},
    grips: [],
    lean: 0,
    gripCurl: -1.35,
    dbRotY: 0,
    lumbarBend: 0,
    thoracicBend: 0,
    clavicleY: 0,
    clavicleZ: 0,
  };

  for (const s of [-1, 1]) {
    // 默认站立双脚
    state.legs[s] = {
      ankle: V(s * 0.145, 0.075, 0.0),
      knee: V(s * 0.145, 0.44, 0.03),
      footAngle: 0,
      pole: V(s * 0.16, 0.45, 0.45),
    };
  }

  switch (id) {
    // ---------- 胸部 ----------
    case 'machine-chest-press': {
      state.lean = -0.04;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.14, 0.10, 0.38), knee: V(s * 0.14, 0.50, 0.34), footAngle: 0, pole: V(s * 0.16, 0.65, 0.42) };
        const handDir = V(0, 0, 1);
        state.arms[s] = { wrist: V(s * 0.28, 1.00, 0.16 + 0.28 * p), pole: V(s * 0.64, 0.90, -0.08), handDir };
      }
      break;
    }
    case 'bench-press': {
      state.hip = V(0, 0.56, 0.36);
      state.lean = -Math.PI / 2;
      state.thoracicBend = -0.06;
      state.clavicleY = -0.015;
      state.clavicleZ = -0.022;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.16, 0.08, 0.78), knee: V(s * 0.15, 0.49, 0.72), footAngle: 0, pole: V(s * 0.22, 0.85, 0.72) };
        state.arms[s] = { wrist: V(s * 0.33, 0.78 + 0.26 * p, -0.15), pole: V(s * 0.68, 0.62, 0.04), handDir: V(0, 1, 0) };
      }
      break;
    }
    case 'pushup': {
      const pitch = 0.14 + 0.19 * p;
      state.lean = Math.PI / 2 - pitch;
      state.gripCurl = 0.0;
      const hipDist = 0.78;
      state.hip = V(0, 0.09 + Math.sin(pitch) * hipDist, -0.62 + Math.cos(pitch) * hipDist);
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.14, 0.085, -0.62), knee: null, footAngle: 1.25, pole: V(s * 0.14, -0.4, -0.25) };
        state.arms[s] = { wrist: V(s * 0.31, 0.048, 0.44), pole: V(s * 0.66, 0.55, 0.22), handDir: V(0, 0, 1) };
      }
      break;
    }
    case 'incline-db-press': {
      state.hip = V(0, 0.52, 0.05);
      state.lean = -0.56;
      state.thoracicBend = -0.05;
      state.clavicleY = -0.014;
      state.clavicleZ = -0.018;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.16, 0.10, 0.52), knee: V(s * 0.16, 0.48, 0.42), footAngle: 0, pole: V(s * 0.18, 0.65, 0.48) };
        state.arms[s] = {
          wrist: V(s * (0.30 - 0.10 * p), 0.96 + 0.36 * p, 0.02 + 0.10 * p),
          pole: V(s * 0.64, 0.85, -0.18),
          handDir: V(0, 1, 0.25).normalize(),
        };
      }
      break;
    }
    case 'db-fly': {
      state.hip = V(0, 0.56, 0.36);
      state.lean = -Math.PI / 2;
      state.thoracicBend = -0.05;
      state.clavicleZ = -0.020;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.16, 0.08, 0.78), knee: V(s * 0.15, 0.49, 0.72), footAngle: 0, pole: V(s * 0.22, 0.85, 0.72) };
        const angle = THREE.MathUtils.lerp(0.18, 1.32, p);
        const radius = 0.46;
        state.arms[s] = {
          wrist: V(s * (0.17 + Math.cos(angle) * radius * 0.78), 0.58 + Math.sin(angle) * radius, -0.16),
          pole: V(s * 0.75, 0.52, 0.02),
          handDir: V(-s * 0.6, 0.8, 0).normalize(),
        };
      }
      break;
    }

    // ---------- 背部 ----------
    case 'lat-pulldown': {
      state.lean = -0.07 - 0.05 * p;
      state.thoracicBend = -0.06 * p;
      state.clavicleY = -0.026 * p;
      state.clavicleZ = -0.016 * p;
      for (const s of [-1, 1]) {
        const knee = state.hip.clone().add(V(s * 0.125, -0.01, Math.sqrt(0.421 ** 2 - 0.04 ** 2 - 0.02 ** 2)));
        state.legs[s] = { ankle: V(s * 0.125, 0.11, 0.39), knee, footAngle: 0, pole: V(s * 0.16, 0.68, 0.43) };
        state.arms[s] = { wrist: V(s * 0.35, 1.07 + 0.41 * k, 0.16), pole: V(s * 0.62, 1.04, -0.02), handDir: V(0, 1, 0) };
      }
      break;
    }
    case 'cable-row': {
      state.lean = -0.04 - 0.08 * p;
      state.thoracicBend = -0.07 * p;
      state.clavicleZ = -0.030 * p;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.22, 0.65), knee: V(s * 0.145, 0.56, 0.34), footAngle: -0.78, pole: V(s * 0.16, 0.78, 0.36) };
        state.arms[s] = { wrist: V(s * 0.19, 0.92, 0.18 + 0.26 * k), pole: V(s * 0.56, 0.92, -0.18), handDir: V(0, 0, 1) };
      }
      break;
    }
    case 'barbell-row': {
      state.hip = V(0, 0.78, -0.14);
      state.lean = 0.88;
      state.lumbarBend = 0.03;
      state.thoracicBend = -0.07 * p;
      state.clavicleZ = -0.028 * p;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.075, 0.02), knee: V(s * 0.145, 0.44, 0.08), footAngle: 0, pole: V(s * 0.16, 0.45, 0.45) };
        state.arms[s] = {
          wrist: V(s * 0.24, 0.62 + 0.26 * p, 0.32 - 0.16 * p),
          pole: V(s * 0.58, 1.15, -0.25),
          handDir: V(0, -1, 0.15).normalize(),
        };
      }
      break;
    }
    case 'pullup': {
      const lift = 0.40 * p;
      state.hip = V(0, 1.24 + lift, -0.04);
      state.lean = -0.06;
      state.thoracicBend = -0.05 * p;
      state.clavicleY = -0.028 * p;
      state.clavicleZ = -0.018 * p;
      for (const s of [-1, 1]) {
        state.legs[s] = {
          ankle: V(s * 0.09, 0.52 + lift, -0.16),
          knee: V(s * 0.13, 0.84 + lift, 0.02),
          footAngle: 0.4,
          pole: V(s * 0.15, 0.88 + lift, 0.35),
        };
        state.arms[s] = {
          wrist: V(s * 0.34, 2.13, 0.0),
          pole: V(s * 0.65, 1.65 + lift * 0.4, -0.06),
          handDir: V(0, 1, 0),
        };
      }
      break;
    }
    case 'straight-arm-pulldown': {
      state.hip = V(0, 0.82, -0.18);
      state.lean = 0.30;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.075, -0.10), knee: V(s * 0.145, 0.45, -0.04), footAngle: 0, pole: V(s * 0.16, 0.48, 0.45) };
        const angle = THREE.MathUtils.lerp(0.28, -0.92, p);
        const reach = 0.48;
        state.arms[s] = {
          wrist: V(s * 0.22, 1.32 + Math.sin(angle) * reach, -0.02 + Math.cos(angle) * reach),
          pole: V(s * 0.38, 1.05, -0.35),
          handDir: V(0, 0.2, 1).normalize(),
        };
      }
      break;
    }

    // ---------- 肩部 ----------
    case 'seated-db-press': {
      state.hip = V(0, 0.54, -0.03);
      state.lean = -0.05;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.15, 0.10, 0.38), knee: V(s * 0.15, 0.50, 0.34), footAngle: 0, pole: V(s * 0.18, 0.65, 0.45) };
        state.arms[s] = {
          wrist: V(s * (0.31 - 0.10 * p), 1.15 + 0.38 * p, 0.05),
          pole: V(s * 0.66, 1.02, -0.05),
          handDir: V(0, 1, 0),
        };
      }
      break;
    }
    case 'lateral-raise': {
      state.hip = V(0, 0.85, -0.03);
      state.dbRotY = Math.PI / 2;
      for (const s of [-1, 1]) {
        const a = THREE.MathUtils.lerp(0.16, 1.48, p);
        state.arms[s] = {
          wrist: V(s * (0.19 + Math.sin(a) * 0.47), 1.38 - Math.cos(a) * 0.47, 0.03),
          pole: V(s * 0.45, 1.38, -0.32),
          handDir: V(s * Math.sin(a), -Math.cos(a), 0).normalize(),
        };
      }
      break;
    }
    case 'front-raise': {
      state.hip = V(0, 0.85, -0.03);
      for (const s of [-1, 1]) {
        const a = THREE.MathUtils.lerp(0.16, 1.46, p);
        state.arms[s] = {
          wrist: V(s * 0.21, 1.38 - Math.cos(a) * 0.47, -0.02 + Math.sin(a) * 0.47),
          pole: V(s * 0.34, 1.05, -0.35),
          handDir: V(0, -Math.cos(a), Math.sin(a)).normalize(),
        };
      }
      break;
    }
    case 'reverse-fly': {
      state.hip = V(0, 0.78, -0.12);
      state.lean = 0.84;
      state.dbRotY = Math.PI / 2;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.075, 0.0), knee: V(s * 0.145, 0.44, 0.07), footAngle: 0, pole: V(s * 0.16, 0.45, 0.45) };
        const spread = THREE.MathUtils.lerp(0.06, 0.44, p);
        const y = THREE.MathUtils.lerp(0.68, 1.08, p);
        const z = THREE.MathUtils.lerp(0.32, 0.18, p);
        state.arms[s] = {
          wrist: V(s * (0.17 + spread), y, z),
          pole: V(s * 0.45, 1.25, -0.12),
          handDir: V(s * 0.6, -0.6, 0.2).normalize(),
        };
      }
      break;
    }
    case 'barbell-shrug': {
      state.hip = V(0, 0.85, -0.03);
      state.clavicleY = 0.052 * p;
      state.clavicleZ = -0.01 * p;
      for (const s of [-1, 1]) {
        state.arms[s] = {
          wrist: V(s * 0.24, 0.89 + 0.052 * p, 0.12),
          pole: V(s * 0.36, 1.12, -0.15),
          handDir: V(0, -1, 0),
        };
      }
      break;
    }

    // ---------- 腿部 ----------
    case 'squat': {
      state.hip = V(0, 0.85 - 0.34 * k, -0.03 - 0.16 * k);
      state.lean = 0.12 + 0.32 * k;
      state.lumbarBend = 0.04 * k;
      state.thoracicBend = -0.04 * k;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.18, 0.075, 0.02), knee: null, footAngle: 0, pole: V(s * 0.24, 0.48, 0.55) };
        const sy = state.hip.y + 0.535 * Math.cos(state.lean);
        const sz = state.hip.z + 0.535 * Math.sin(state.lean);
        state.arms[s] = {
          wrist: V(s * 0.36, sy + 0.04, sz - 0.10),
          pole: V(s * 0.58, sy - 0.25, sz - 0.22),
          handDir: V(0, 1, 0),
        };
      }
      break;
    }
    case 'rdl': {
      state.lean = 0.96 * k;
      state.hip = V(0, 0.85 - 0.06 * k, -0.03 - 0.22 * k);
      state.lumbarBend = 0.03 * k;
      state.thoracicBend = -0.05 * k;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.075, -0.02), knee: V(s * 0.145, 0.45, 0.02), footAngle: 0, pole: V(s * 0.16, 0.48, 0.45) };
        const sy = state.hip.y + 0.535 * Math.cos(state.lean);
        const sz = state.hip.z + 0.535 * Math.sin(state.lean);
        state.arms[s] = {
          wrist: V(s * 0.24, sy - 0.48, sz + 0.10 * p + 0.02 * k),
          pole: V(s * 0.38, sy - 0.20, sz - 0.18),
          handDir: V(0, -1, 0),
        };
      }
      break;
    }
    case 'bodyweight-squat': {
      state.hip = V(0, 0.85 - 0.34 * k, -0.03 - 0.16 * k);
      state.lean = 0.10 + 0.30 * k;
      state.gripCurl = 0.0;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.18, 0.075, 0.02), knee: null, footAngle: 0, pole: V(s * 0.24, 0.48, 0.55) };
        const sy = state.hip.y + 0.535 * Math.cos(state.lean);
        const sz = state.hip.z + 0.535 * Math.sin(state.lean);
        state.arms[s] = {
          wrist: V(s * 0.20, sy - 0.02 - 0.42 * p, sz + 0.44 * k + 0.10 * p),
          pole: V(s * 0.36, sy - 0.22, sz - 0.22),
          handDir: V(0, -0.4 * p, 1).normalize(),
        };
      }
      break;
    }
    case 'leg-extension': {
      state.hip = V(0, 0.54, -0.03);
      state.lean = -0.06;
      for (const s of [-1, 1]) {
        const knee = state.hip.clone().add(V(s * 0.125, -0.01, Math.sqrt(0.421 ** 2 - 0.04 ** 2 - 0.02 ** 2)));
        const angle = 1.38 * p;
        const ankle = knee.clone().add(V(0, -0.356 * Math.cos(angle), 0.356 * Math.sin(angle)));
        state.legs[s] = { ankle, knee, footAngle: -angle, pole: V(s * 0.16, 0.72, 0.45) };
        state.arms[s] = { wrist: V(s * 0.28, 0.56, 0.02), pole: V(s * 0.46, 0.80, -0.14), handDir: V(0, -1, 0) };
      }
      break;
    }
    case 'glute-bridge': {
      const lift = 0.22 * p;
      const tilt = -Math.PI / 2 + 0.36 * p;
      state.lean = tilt;
      state.lumbarBend = -0.12 * p;
      state.thoracicBend = -0.08 * p;
      state.gripCurl = 0.0;
      state.hip = V(0, 0.14 + lift, 0.22);
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.16, 0.075, 0.56), knee: V(s * 0.16, 0.45 + lift * 0.25, 0.46), footAngle: 0, pole: V(s * 0.18, 0.85, 0.52) };
        state.arms[s] = { wrist: V(s * 0.26, 0.07, -0.02), pole: V(s * 0.42, 0.12, -0.10), handDir: V(0, 0, 1) };
      }
      break;
    }

    // ---------- 手臂 ----------
    case 'barbell-curl': {
      state.hip = V(0, 0.85, -0.03);
      for (const s of [-1, 1]) {
        const elbow = V(s * 0.22, 1.10, 0.02);
        const angle = 0.22 + 2.02 * p;
        const handDir = V(0, -Math.cos(angle), Math.sin(angle));
        state.arms[s] = {
          elbow,
          wrist: elbow.clone().addScaledVector(handDir, 0.248),
          pole: V(s * 0.32, 1.05, -0.25),
          handDir,
        };
      }
      break;
    }
    case 'hammer-curl': {
      state.hip = V(0, 0.85, -0.03);
      state.dbRotY = Math.PI / 2;
      for (const s of [-1, 1]) {
        const elbow = V(s * 0.22, 1.10, 0.02);
        const angle = 0.20 + 2.05 * p;
        const handDir = V(0, -Math.cos(angle), Math.sin(angle));
        state.arms[s] = {
          elbow,
          wrist: elbow.clone().addScaledVector(handDir, 0.248),
          pole: V(s * 0.32, 1.05, -0.25),
          handDir,
        };
      }
      break;
    }
    case 'triceps-pushdown': {
      state.hip = V(0, 0.85, -0.18);
      state.lean = 0.10;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.075, -0.16), knee: V(s * 0.145, 0.45, -0.12), footAngle: 0, pole: V(s * 0.16, 0.48, 0.45) };
        const elbow = V(s * 0.21, 1.10, -0.06);
        const angle = 1.52 * (1 - p) + 0.14 * p;
        const handDir = V(0, -Math.cos(angle), Math.sin(angle));
        state.arms[s] = {
          elbow,
          wrist: elbow.clone().addScaledVector(handDir, 0.248),
          pole: V(s * 0.32, 1.05, -0.25),
          handDir,
        };
      }
      break;
    }
    case 'triceps-kickback': {
      state.hip = V(0, 0.78, -0.14);
      state.lean = 0.82;
      state.dbRotY = Math.PI / 2;
      for (const s of [-1, 1]) {
        state.legs[s] = { ankle: V(s * 0.145, 0.075, 0.0), knee: V(s * 0.145, 0.44, 0.06), footAngle: 0, pole: V(s * 0.16, 0.45, 0.45) };
        const elbow = V(s * 0.23, 1.05, 0.02);
        const angle = THREE.MathUtils.lerp(0.08, -1.42, p); // 0.08 竖直向下 -> -1.42 向后伸直
        const handDir = V(0, -Math.cos(angle), Math.sin(angle));
        state.arms[s] = {
          elbow,
          wrist: elbow.clone().addScaledVector(handDir, 0.248),
          pole: V(s * 0.40, 1.25, -0.15),
          handDir,
        };
      }
      break;
    }
  }

  for (const s of [-1, 1]) {
    state.grips.push(state.arms[s].wrist.clone().addScaledVector(state.arms[s].handDir, id === 'pushup' ? 0 : 0.045));
  }
  return state;
}
