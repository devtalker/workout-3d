import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createEquipmentLibrary(scene) {
  const whiteFrame = new THREE.MeshStandardMaterial({ color: '#ece9e4', metalness: 0.18, roughness: 0.42 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#b4b9c0', metalness: 0.82, roughness: 0.25 });
  const seatLeather = new THREE.MeshStandardMaterial({ color: '#24272c', metalness: 0.1, roughness: 0.68 });
  const rollerPad = new THREE.MeshStandardMaterial({ color: '#f0ede8', metalness: 0.05, roughness: 0.6 });
  const plateMat = new THREE.MeshStandardMaterial({ color: '#22252a', metalness: 0.45, roughness: 0.48 });
  const barMat = new THREE.MeshStandardMaterial({ color: '#23262b', metalness: 0.55, roughness: 0.35 });
  const cableMat = new THREE.MeshStandardMaterial({ color: '#1c1f24', metalness: 0.25, roughness: 0.55 });
  const pinMat = new THREE.MeshStandardMaterial({ color: '#b04f46', metalness: 0.3, roughness: 0.45 });
  const matSurface = new THREE.MeshStandardMaterial({ color: '#d8d2c9', metalness: 0.02, roughness: 0.92 });

  const makeBox = (parent, size, pos, mat = whiteFrame) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...pos);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const makeCyl = (parent, r, mat = whiteFrame, seg = 20) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, seg), mat);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const link = (mesh, a, b) => {
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.y = Math.max(0.001, a.distanceTo(b));
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  };
  const makeRod = (parent, a, b, r = 0.025, mat = whiteFrame) => {
    const m = makeCyl(parent, r, mat);
    link(m, V(...a), V(...b));
    return m;
  };

  function createBarbellMesh(parent, barLen = 1.50, plateR = 0.165) {
    const g = new THREE.Group();
    parent.add(g);
    link(makeCyl(g, 0.016, chrome), V(-barLen / 2, 0, 0), V(barLen / 2, 0, 0));
    for (const s of [-1, 1]) {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(plateR, plateR, 0.045, 28), plateMat);
      outer.rotation.z = Math.PI / 2;
      outer.position.set(s * (barLen / 2 - 0.18), 0, 0);
      outer.castShadow = true;
      g.add(outer);

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(plateR * 0.78, plateR * 0.78, 0.036, 24), plateMat);
      inner.rotation.z = Math.PI / 2;
      inner.position.set(s * (barLen / 2 - 0.115), 0, 0);
      inner.castShadow = true;
      g.add(inner);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 16), pinMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(s * (barLen / 2 - 0.07), 0, 0);
      g.add(ring);
    }
    return g;
  }

  function createDumbbellMesh(parent) {
    const g = new THREE.Group();
    parent.add(g);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 16), chrome);
    handle.rotation.z = Math.PI / 2;
    handle.castShadow = true;
    g.add(handle);
    for (const s of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.055, 8), plateMat);
      head.rotation.z = Math.PI / 2;
      head.position.set(s * 0.10, 0, 0);
      head.castShadow = true;
      g.add(head);
    }
    return g;
  }

  function addWeightTower(group, towerZ, height = 1.66, pinSide = -1) {
    makeBox(group, [0.075, height, 0.075], [0, height / 2 + 0.02, towerZ - pinSide * 0.14]);
    makeRod(group, [-0.11, 0.06, towerZ], [-0.11, height - 0.02, towerZ], 0.014, chrome);
    makeRod(group, [0.11, 0.06, towerZ], [0.11, height - 0.02, towerZ], 0.014, chrome);
    makeBox(group, [0.36, 0.07, 0.22], [0, height, towerZ - pinSide * 0.04]);

    for (let i = 0; i < 6; i++) makeBox(group, [0.28, 0.046, 0.16], [0, 0.10 + i * 0.056, towerZ], plateMat);
    const movingStack = new THREE.Group();
    group.add(movingStack);
    for (let i = 0; i < 4; i++) makeBox(movingStack, [0.28, 0.046, 0.16], [0, i * 0.056, towerZ], plateMat);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 12), pinMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(0, 0.056, towerZ + pinSide * 0.10);
    movingStack.add(pin);
    return movingStack;
  }

  const registry = {};

  function reg(name, builder) {
    const eq = builder();
    eq.group.visible = false;
    scene.add(eq.group);
    registry[name] = eq;
  }

  // 1. 高位下拉机
  reg('lat-pulldown', () => {
    const group = new THREE.Group();
    const towerZ = 0.88;
    makeBox(group, [0.12, 0.06, 1.38], [0, 0.03, 0.34]);
    makeBox(group, [0.78, 0.06, 0.09], [0, 0.03, towerZ]);
    makeBox(group, [0.46, 0.05, 0.08], [0, 0.025, -0.26]);
    const movingStack = addWeightTower(group, towerZ, 1.96, -1);
    makeBox(group, [0.07, 0.075, 0.90], [0, 1.96, 0.52]);
    makeBox(group, [0.07, 0.39, 0.08], [0, 0.22, -0.02]);
    makeBox(group, [0.38, 0.075, 0.36], [0, 0.44, -0.02], seatLeather);
    makeRod(group, [0, 0.06, 0.42], [0, 0.72, 0.42], 0.028);
    makeRod(group, [-0.26, 0.70, 0.32], [0.26, 0.70, 0.32], 0.062, rollerPad);
    makeRod(group, [0, 0.70, 0.32], [0, 0.70, 0.42], 0.022);

    const frontWheel = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 10, 28), plateMat);
    frontWheel.position.set(0, 1.92, 0.16);
    frontWheel.rotation.y = Math.PI / 2;
    group.add(frontWheel);
    const rearWheel = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 10, 24), plateMat);
    rearWheel.position.set(0, 1.92, towerZ);
    rearWheel.rotation.y = Math.PI / 2;
    group.add(rearWheel);

    link(makeCyl(group, 0.008, cableMat), V(0, 1.98, 0.16), V(0, 1.98, towerZ));
    const frontCable = makeCyl(group, 0.010, cableMat);
    const rearCable = makeCyl(group, 0.008, cableMat);

    const barGroup = new THREE.Group();
    group.add(barGroup);
    const curve = new THREE.CatmullRomCurve3([
      V(-0.48, -0.06, 0), V(-0.31, 0, 0), V(0, 0, 0), V(0.31, 0, 0), V(0.48, -0.06, 0),
    ]);
    const barMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.016, 14, false), barMat);
    barMesh.castShadow = true;
    barGroup.add(barMesh);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.07, 14), chrome);
    collar.position.set(0, 0.04, 0);
    barGroup.add(collar);

    return {
      group,
      update(state, p) {
        const c = state.grips[0].clone().add(state.grips[1]).multiplyScalar(0.5);
        barGroup.position.copy(c);
        link(frontCable, c.clone().add(V(0, 0.06, 0)), V(0, 1.92, 0.16));
        const stackY = 0.45 + 0.36 * p;
        movingStack.position.y = stackY;
        link(rearCable, V(0, stackY + 0.20, towerZ), V(0, 1.92, towerZ));
        frontWheel.rotation.x = p * 5.2;
      },
    };
  });

  // 2. 坐姿划船机
  reg('cable-row', () => {
    const group = new THREE.Group();
    const towerZ = 1.08;
    makeBox(group, [0.12, 0.06, 1.72], [0, 0.03, 0.42]);
    makeBox(group, [0.76, 0.06, 0.09], [0, 0.03, towerZ]);
    makeBox(group, [0.48, 0.05, 0.08], [0, 0.025, -0.36]);
    makeBox(group, [0.07, 0.39, 0.08], [0, 0.22, -0.04]);
    makeBox(group, [0.38, 0.075, 0.38], [0, 0.44, -0.02], seatLeather);

    for (const s of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.36), seatLeather);
      plate.position.set(s * 0.145, 0.20, 0.72);
      plate.rotation.x = -0.78;
      plate.castShadow = true;
      plate.receiveShadow = true;
      group.add(plate);
      makeRod(group, [s * 0.145, 0.05, 0.80], [s * 0.145, 0.16, 0.74], 0.02);
    }

    const movingStack = addWeightTower(group, towerZ, 1.66, -1);
    const lowPulley = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 10, 24), plateMat);
    lowPulley.position.set(0, 0.90, towerZ - 0.04);
    lowPulley.rotation.y = Math.PI / 2;
    group.add(lowPulley);
    makeRod(group, [0, 0.90, towerZ + 0.14], [0, 0.90, towerZ - 0.02], 0.022);
    const topPulley = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 10, 24), plateMat);
    topPulley.position.set(0, 1.60, towerZ);
    topPulley.rotation.y = Math.PI / 2;
    group.add(topPulley);

    const rearCable = makeCyl(group, 0.008, cableMat);
    const pullCable = makeCyl(group, 0.009, cableMat);
    const barGroup = new THREE.Group();
    group.add(barGroup);
    link(makeCyl(barGroup, 0.016, barMat), V(-0.22, 0, 0), V(0.22, 0, 0));
    link(makeCyl(barGroup, 0.016, barMat), V(-0.19, -0.045, 0), V(-0.19, 0.045, 0));
    link(makeCyl(barGroup, 0.016, barMat), V(0.19, -0.045, 0), V(0.19, 0.045, 0));
    link(makeCyl(barGroup, 0.016, chrome), V(0, 0, 0), V(0, 0, 0.05));

    return {
      group,
      update(state, p) {
        const c = state.grips[0].clone().add(state.grips[1]).multiplyScalar(0.5);
        barGroup.position.copy(c);
        link(pullCable, c.clone().add(V(0, 0, 0.04)), V(0, 0.90, towerZ - 0.04));
        const stackY = 0.45 + 0.30 * p;
        movingStack.position.y = stackY;
        link(rearCable, V(0, stackY + 0.20, towerZ), V(0, 1.60, towerZ));
        lowPulley.rotation.x = p * 4.5;
      },
    };
  });

  // 3. 坐姿推胸机
  reg('chest-press', () => {
    const group = new THREE.Group();
    const towerZ = -0.58;
    makeBox(group, [0.95, 0.06, 0.98], [0, 0.03, -0.22]);
    makeBox(group, [0.07, 0.39, 0.08], [0, 0.22, -0.02]);
    makeBox(group, [0.38, 0.075, 0.36], [0, 0.44, -0.02], seatLeather);
    makeBox(group, [0.07, 0.78, 0.07], [0, 0.62, -0.24]);
    makeBox(group, [0.34, 0.68, 0.07], [0, 0.86, -0.17], seatLeather);
    const movingStack = addWeightTower(group, towerZ, 1.62, 1);
    const cable = makeCyl(group, 0.009, cableMat);
    const arms = [];
    const handles = [];
    for (const s of [-1, 1]) {
      makeRod(group, [s * 0.44, 0.06, -0.26], [s * 0.44, 1.44, -0.26], 0.028);
      arms.push(makeCyl(group, 0.023, whiteFrame));
      handles.push(makeCyl(group, 0.019, barMat));
    }
    return {
      group,
      update(state, p) {
        for (let i = 0; i < 2; i++) {
          const s = i === 0 ? -1 : 1;
          const g = state.grips[i];
          link(arms[i], V(s * 0.44, 1.40, -0.26), g);
          link(handles[i], g.clone().add(V(0, -0.09, 0)), g.clone().add(V(0, 0.09, 0)));
        }
        const stackY = 0.45 + 0.30 * p;
        movingStack.position.y = stackY;
        link(cable, V(0, stackY + 0.20, towerZ), V(0, 1.58, towerZ));
      },
    };
  });

  // 4. 坐姿腿屈伸机
  reg('leg-extension', () => {
    const group = new THREE.Group();
    const towerZ = -0.58;
    makeBox(group, [0.85, 0.06, 1.15], [0, 0.03, -0.12]);
    makeBox(group, [0.07, 0.39, 0.08], [0, 0.22, -0.02]);
    makeBox(group, [0.40, 0.075, 0.38], [0, 0.44, 0.02], seatLeather);
    makeBox(group, [0.07, 0.72, 0.07], [0, 0.62, -0.24]);
    makeBox(group, [0.36, 0.62, 0.07], [0, 0.84, -0.17], seatLeather);
    const movingStack = addWeightTower(group, towerZ, 1.56, 1);
    const cable = makeCyl(group, 0.008, cableMat);
    const levers = [makeCyl(group, 0.022, whiteFrame), makeCyl(group, 0.022, whiteFrame)];
    const roller = makeCyl(group, 0.058, rollerPad);
    for (const s of [-1, 1]) {
      makeRod(group, [s * 0.28, 0.44, -0.12], [s * 0.28, 0.56, 0.02], 0.017, barMat);
    }
    return {
      group,
      update(state, p) {
        const lAnk = state.legs[-1].ankle;
        const rAnk = state.legs[1].ankle;
        const mid = lAnk.clone().add(rAnk).multiplyScalar(0.5).add(V(0, 0.04, 0.055));
        link(roller, mid.clone().add(V(-0.28, 0, 0)), mid.clone().add(V(0.28, 0, 0)));
        for (let i = 0; i < 2; i++) {
          const s = i === 0 ? -1 : 1;
          link(levers[i], V(s * 0.24, 0.50, 0.26), mid.clone().setX(s * 0.24));
        }
        const stackY = 0.45 + 0.28 * p;
        movingStack.position.y = stackY;
        link(cable, V(0, stackY + 0.20, towerZ), V(0, 1.52, towerZ));
      },
    };
  });

  // 5. 高位绳索直杆（用于直臂下压、绳索下压）
  reg('high-cable-bar', () => {
    const group = new THREE.Group();
    const towerZ = 0.82;
    makeBox(group, [0.12, 0.06, 1.15], [0, 0.03, 0.38]);
    makeBox(group, [0.76, 0.06, 0.09], [0, 0.03, towerZ]);
    const movingStack = addWeightTower(group, towerZ, 1.94, -1);
    makeBox(group, [0.07, 0.075, 0.62], [0, 1.94, 0.56]);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 10, 24), plateMat);
    wheel.position.set(0, 1.90, 0.28);
    wheel.rotation.y = Math.PI / 2;
    group.add(wheel);
    link(makeCyl(group, 0.008, cableMat), V(0, 1.95, 0.28), V(0, 1.95, towerZ));
    const frontCable = makeCyl(group, 0.009, cableMat);
    const rearCable = makeCyl(group, 0.008, cableMat);
    const bar = makeCyl(group, 0.016, barMat);
    return {
      group,
      update(state, p) {
        const l = state.grips[0];
        const r = state.grips[1];
        const c = l.clone().add(r).multiplyScalar(0.5);
        link(bar, l.clone().add(V(-0.08, 0, 0)), r.clone().add(V(0.08, 0, 0)));
        link(frontCable, c, V(0, 1.90, 0.28));
        const stackY = 0.45 + 0.32 * p;
        movingStack.position.y = stackY;
        link(rearCable, V(0, stackY + 0.20, towerZ), V(0, 1.90, towerZ));
        wheel.rotation.x = p * 4.5;
      },
    };
  });

  // 6. 单杠引体向上架
  reg('pullup-bar', () => {
    const group = new THREE.Group();
    for (const s of [-1, 1]) {
      makeBox(group, [0.08, 2.28, 0.08], [s * 0.62, 1.14, 0]);
      makeBox(group, [0.16, 0.05, 0.92], [s * 0.62, 0.025, 0]);
    }
    makeRod(group, [-0.66, 2.18, 0], [0.66, 2.18, 0], 0.019, barMat);
    makeRod(group, [-0.62, 2.26, 0], [0.62, 2.26, 0], 0.026, whiteFrame);
    return { group, update() {} };
  });

  // 7. 平板杠铃卧推
  reg('bench-press', () => {
    const group = new THREE.Group();
    makeBox(group, [0.34, 0.07, 1.18], [0, 0.41, -0.08], seatLeather);
    makeBox(group, [0.07, 0.38, 0.08], [0, 0.19, -0.52]);
    makeBox(group, [0.07, 0.38, 0.08], [0, 0.19, 0.34]);
    makeBox(group, [0.46, 0.05, 0.09], [0, 0.025, -0.52]);
    makeBox(group, [0.46, 0.05, 0.09], [0, 0.025, 0.34]);
    for (const s of [-1, 1]) {
      makeBox(group, [0.06, 1.05, 0.06], [s * 0.56, 0.525, -0.34]);
      makeBox(group, [0.18, 0.04, 0.52], [s * 0.56, 0.02, -0.34]);
    }
    const barbell = createBarbellMesh(group, 1.62, 0.175);
    return {
      group,
      update(state) {
        barbell.position.copy(state.grips[0].clone().add(state.grips[1]).multiplyScalar(0.5));
      },
    };
  });

  // 8. 平板凳 + 双哑铃（飞鸟）
  reg('bench-db', () => {
    const group = new THREE.Group();
    makeBox(group, [0.34, 0.07, 1.18], [0, 0.41, -0.08], seatLeather);
    makeBox(group, [0.07, 0.38, 0.08], [0, 0.19, -0.52]);
    makeBox(group, [0.07, 0.38, 0.08], [0, 0.19, 0.34]);
    makeBox(group, [0.46, 0.05, 0.09], [0, 0.025, -0.52]);
    makeBox(group, [0.46, 0.05, 0.09], [0, 0.025, 0.34]);
    const dbs = [createDumbbellMesh(group), createDumbbellMesh(group)];
    return {
      group,
      update(state) {
        dbs[0].position.copy(state.grips[0]);
        dbs[1].position.copy(state.grips[1]);
        dbs[0].rotation.set(0, 0, Math.PI / 2);
        dbs[1].rotation.set(0, 0, Math.PI / 2);
      },
    };
  });

  // 9. 上斜凳 + 双哑铃（上斜卧推）
  reg('incline-db', () => {
    const group = new THREE.Group();
    makeBox(group, [0.44, 0.05, 0.96], [0, 0.025, -0.08]);
    makeBox(group, [0.36, 0.07, 0.34], [0, 0.43, 0.06], seatLeather);
    makeBox(group, [0.07, 0.39, 0.07], [0, 0.22, 0.08]);
    const backrest = makeBox(group, [0.34, 0.68, 0.07], [0, 0.72, -0.22], seatLeather);
    backrest.rotation.x = -0.56;
    const dbs = [createDumbbellMesh(group), createDumbbellMesh(group)];
    return {
      group,
      update(state) {
        dbs[0].position.copy(state.grips[0]);
        dbs[1].position.copy(state.grips[1]);
        dbs[0].rotation.set(0, 0, 0);
        dbs[1].rotation.set(0, 0, 0);
      },
    };
  });

  // 10. 直立靠背椅 + 双哑铃（坐姿推举）
  reg('seat-db', () => {
    const group = new THREE.Group();
    makeBox(group, [0.44, 0.05, 0.78], [0, 0.025, -0.08]);
    makeBox(group, [0.07, 0.39, 0.08], [0, 0.22, -0.02]);
    makeBox(group, [0.38, 0.075, 0.36], [0, 0.44, -0.02], seatLeather);
    makeBox(group, [0.07, 0.72, 0.07], [0, 0.62, -0.24]);
    makeBox(group, [0.34, 0.62, 0.07], [0, 0.84, -0.17], seatLeather);
    const dbs = [createDumbbellMesh(group), createDumbbellMesh(group)];
    return {
      group,
      update(state) {
        dbs[0].position.copy(state.grips[0]);
        dbs[1].position.copy(state.grips[1]);
      },
    };
  });

  // 11. 独立杠铃
  reg('barbell', () => {
    const group = new THREE.Group();
    const barbell = createBarbellMesh(group, 1.50, 0.165);
    return {
      group,
      update(state) {
        barbell.position.copy(state.grips[0].clone().add(state.grips[1]).multiplyScalar(0.5));
      },
    };
  });

  // 12. 独立双哑铃
  reg('dumbbells', () => {
    const group = new THREE.Group();
    const dbs = [createDumbbellMesh(group), createDumbbellMesh(group)];
    return {
      group,
      update(state) {
        dbs[0].position.copy(state.grips[0]);
        dbs[1].position.copy(state.grips[1]);
        const rotY = state.dbRotY || 0;
        dbs[0].rotation.set(0, rotY, 0);
        dbs[1].rotation.set(0, rotY, 0);
      },
    };
  });

  // 13. 瑜伽垫
  reg('mat', () => {
    const group = new THREE.Group();
    const mat = makeBox(group, [0.84, 0.02, 1.82], [0, 0.01, -0.04], matSurface);
    mat.castShadow = false;
    return { group, update() {} };
  });

  // 14. 纯徒手无器械
  reg('none', () => ({ group: new THREE.Group(), update() {} }));

  return {
    show(type) {
      Object.entries(registry).forEach(([k, v]) => {
        v.group.visible = k === type;
      });
      return registry[type] || registry.none;
    },
  };
}
