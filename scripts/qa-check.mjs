#!/usr/bin/env node
/**
 * 自动化几何 QA 校验脚本
 * 检查全部 24 个动作在 p = 0 / 0.25 / 0.5 / 0.75 / 1.0 下：
 *   1. 肩关节（含脊柱弯折与锁骨偏移）-> 手腕目标距离是否超过最大臂展 (0.538m)
 *   2. 髋关节 -> 脚踝距离是否超过最大腿长 (0.777m)
 *   3. 脚踝高度是否穿入地面 (y < 0.03m)
 *
 * 运行方式：node scripts/qa-check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 极简 Vector3 / Quaternion mock 以便零依赖运行 kinematics.js
class Vec3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new Vec3(this.x, this.y, this.z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  crossVectors(a, b) {
    this.x = a.y * b.z - a.z * b.y;
    this.y = a.z * b.x - a.x * b.z;
    this.z = a.x * b.y - a.y * b.x;
    return this;
  }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  rotateX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    const y = this.y * c - this.z * s;
    const z = this.y * s + this.z * c;
    this.y = y; this.z = z;
    return this;
  }
}

const THREE = {
  Vector3: Vec3,
  MathUtils: {
    clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    lerp: (a, b, t) => a + (b - a) * t,
  },
};

const kinSrc = fs.readFileSync(path.join(ROOT, 'js/kinematics.js'), 'utf8')
  .replace("import * as THREE from 'three';", '')
  .replace(/export function /g, 'function ');

const ctx = { THREE, Math, console };
vm.createContext(ctx);
vm.runInContext(kinSrc, ctx);

const exSrc = fs.readFileSync(path.join(ROOT, 'js/exercises.js'), 'utf8');
const ids = [...exSrc.matchAll(/^  '([a-z0-9-]+)': \{/gm)].map((m) => m[1]);

const MAX_ARM = 0.29 + 0.248;
const MAX_LEG = 0.421 + 0.356;
const FRAMES = [0, 0.25, 0.5, 0.75, 1.0];

let warnCount = 0;
for (const id of ids) {
  const issues = [];
  for (const p of FRAMES) {
    const st = ctx.getExerciseState(id, p);
    const lean = st.lean || 0;
    const spine = lean + (st.lumbarBend || 0) + (st.thoracicBend || 0);

    // 近似计算世界坐标系下左右肩（含脊柱弯折与锁骨偏移）
    const lumbarOff = new Vec3(0, 0.96 - 0.85, -0.04 + 0.03).rotateX(lean);
    const thOff = new Vec3(0, 1.16 - 0.96, 0).rotateX(lean + (st.lumbarBend || 0));
    const thWorld = st.hip.clone().add(lumbarOff).add(thOff);

    for (const s of [-1, 1]) {
      const shOff = new Vec3(s * 0.17, 1.385 - 1.16, 0.01).rotateX(spine);
      const clavOff = new Vec3(0, st.clavicleY || 0, st.clavicleZ || 0).rotateX(lean);
      const shWorld = thWorld.clone().add(shOff).add(clavOff);
      const arm = st.arms[s];
      if (arm && arm.wrist) {
        const dArm = shWorld.distanceTo(arm.wrist);
        if (dArm > MAX_ARM + 0.008) {
          issues.push(`p=${p} 臂展超限 ${(dArm * 100).toFixed(1)}cm > ${(MAX_ARM * 100).toFixed(1)}cm`);
        }
      }

      const hipOff = new Vec3(s * 0.08, 0, 0);
      const hipWorld = st.hip.clone().add(hipOff);
      const leg = st.legs[s];
      if (leg && leg.ankle) {
        const dLeg = hipWorld.distanceTo(leg.ankle);
        if (dLeg > MAX_LEG + 0.015) {
          issues.push(`p=${p} 腿长超限 ${(dLeg * 100).toFixed(1)}cm > ${(MAX_LEG * 100).toFixed(1)}cm`);
        }
        if (leg.ankle.y < 0.03) {
          issues.push(`p=${p} 脚踝穿地 y=${leg.ankle.y.toFixed(3)}m`);
        }
      }
    }
  }

  if (issues.length) {
    warnCount += issues.length;
    console.log(`⚠️  ${id.padEnd(24)} ${[...new Set(issues)].slice(0, 3).join(' | ')}`);
  } else {
    console.log(`✅  ${id.padEnd(24)} OK`);
  }
}

console.log(`\n检查完成：共 ${ids.length} 个动作 × ${FRAMES.length} 关键帧，警告 ${warnCount} 处。`);
