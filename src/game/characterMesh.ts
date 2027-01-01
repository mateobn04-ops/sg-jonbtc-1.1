import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getSkinById } from './catalog';
import { defaultRotationForSkin, type GlbRotationDeg } from './customGlbStore';
import { AnimId, SkinDef } from './types';

export interface LoadedGlbTemplate {
  id: string;
  name: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  scale: number;
  offset: THREE.Vector3;
  rotX: number;
  rotY: number;
  rotZ: number;
}

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  materials: THREE.Material[];
  setOpacity: (alpha: number) => void;
  setShield: (active: boolean, time: number) => void;
  animate: (
    time: number,
    speedRatio: number,
    grounded: boolean,
    diving: boolean,
    stunned: boolean,
    idleAnim?: AnimId,
    combatPose?: 'punch' | 'kick'
  ) => void;
  dispose?: () => void;
}

interface ShieldSharedAssets {
  bubbleGeo: THREE.SphereGeometry;
  ringGeo: THREE.RingGeometry;
  boltGeo: THREE.ShapeGeometry;
  shardGeo: THREE.ShapeGeometry;
  boltOutlineGeo: THREE.ShapeGeometry;
  shardOutlineGeo: THREE.ShapeGeometry;
  ringTex: THREE.CanvasTexture | null;
  badgeTex: THREE.CanvasTexture | null;
}
let cachedShieldAssets: ShieldSharedAssets | null = null;

function makeBoltShape(scale: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.08 * scale, 0.24 * scale);
  s.lineTo(0.11 * scale, 0.08 * scale);
  s.lineTo(0.01 * scale, 0.05 * scale);
  s.lineTo(0.14 * scale, -0.22 * scale);
  s.lineTo(-0.07 * scale, -0.02 * scale);
  s.lineTo(0.03 * scale, 0.02 * scale);
  s.closePath();
  return s;
}

function makeShardShape(scale: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.14 * scale, 0.16 * scale);
  s.quadraticCurveTo(0.06 * scale, 0.2 * scale, 0.16 * scale, 0.02 * scale);
  s.lineTo(0.06 * scale, -0.18 * scale);
  s.lineTo(-0.04 * scale, -0.08 * scale);
  s.lineTo(-0.12 * scale, -0.16 * scale);
  s.quadraticCurveTo(-0.06 * scale, 0.02 * scale, -0.14 * scale, 0.16 * scale);
  s.closePath();
  return s;
}

function getShieldSharedAssets(): ShieldSharedAssets {
  if (cachedShieldAssets) return cachedShieldAssets;

  let ringTex: THREE.CanvasTexture | null = null;
  let badgeTex: THREE.CanvasTexture | null = null;

  if (typeof document !== 'undefined') {
    // Soft luminous violet-lavender ground halo ring texture
    const rc = document.createElement('canvas');
    rc.width = 128;
    rc.height = 128;
    const rctx = rc.getContext('2d');
    if (rctx) {
      const grad = rctx.createRadialGradient(64, 64, 34, 64, 64, 64);
      grad.addColorStop(0.0, 'rgba(168, 85, 247, 0.0)');
      grad.addColorStop(0.55, 'rgba(192, 132, 252, 0.25)');
      grad.addColorStop(0.76, 'rgba(232, 121, 249, 0.85)');
      grad.addColorStop(0.88, 'rgba(126, 34, 206, 0.65)');
      grad.addColorStop(1.0, 'rgba(126, 34, 206, 0.0)');
      rctx.fillStyle = grad;
      rctx.fillRect(0, 0, 128, 128);
      ringTex = new THREE.CanvasTexture(rc);
      ringTex.colorSpace = THREE.SRGBColorSpace;
    }

    // Floating Runic Shield badge icon above player nameplate
    const bc = document.createElement('canvas');
    bc.width = 128;
    bc.height = 144;
    const bctx = bc.getContext('2d');
    if (bctx) {
      bctx.clearRect(0, 0, 128, 144);
      bctx.beginPath();
      bctx.moveTo(46, 114);
      bctx.lineTo(82, 114);
      bctx.lineTo(64, 138);
      bctx.closePath();
      bctx.fillStyle = '#f59e0b';
      bctx.fill();
      bctx.lineWidth = 4;
      bctx.strokeStyle = '#78350f';
      bctx.stroke();

      bctx.beginPath();
      bctx.roundRect(14, 10, 100, 106, 20);
      const borderGrad = bctx.createLinearGradient(0, 10, 0, 116);
      borderGrad.addColorStop(0, '#fde047');
      borderGrad.addColorStop(0.5, '#f59e0b');
      borderGrad.addColorStop(1, '#ea580c');
      bctx.fillStyle = borderGrad;
      bctx.fill();
      bctx.lineWidth = 5;
      bctx.strokeStyle = '#4c1d95';
      bctx.stroke();

      bctx.save();
      bctx.beginPath();
      bctx.roundRect(22, 18, 84, 90, 14);
      bctx.clip();
      const bgGrad = bctx.createRadialGradient(64, 62, 10, 64, 62, 58);
      bgGrad.addColorStop(0, '#f3e8ff');
      bgGrad.addColorStop(0.45, '#c084fc');
      bgGrad.addColorStop(1, '#581c87');
      bctx.fillStyle = bgGrad;
      bctx.fill();

      bctx.beginPath();
      bctx.arc(64, 66, 34, 0, Math.PI * 2);
      bctx.strokeStyle = '#a855f7';
      bctx.lineWidth = 6;
      bctx.stroke();
      bctx.fillStyle = 'rgba(233, 213, 255, 0.45)';
      bctx.fill();

      bctx.fillStyle = '#f43f5e';
      bctx.beginPath();
      bctx.arc(64, 52, 12, 0, Math.PI * 2);
      bctx.fill();
      bctx.beginPath();
      bctx.roundRect(53, 63, 22, 24, 9);
      bctx.fill();
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 2.5;
      bctx.beginPath();
      bctx.arc(64, 66, 28, -2.5, -1.2);
      bctx.stroke();

      bctx.strokeStyle = '#7e22ce';
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(92, 42);
      bctx.lineTo(100, 36);
      bctx.lineTo(94, 50);
      bctx.stroke();
      bctx.restore();

      badgeTex = new THREE.CanvasTexture(bc);
      badgeTex.colorSpace = THREE.SRGBColorSpace;
    }
  }

  cachedShieldAssets = {
    bubbleGeo: new THREE.SphereGeometry(1.44, 32, 24),
    ringGeo: new THREE.RingGeometry(0.05, 1.56, 32),
    boltGeo: new THREE.ShapeGeometry(makeBoltShape(1.0)),
    shardGeo: new THREE.ShapeGeometry(makeShardShape(1.0)),
    boltOutlineGeo: new THREE.ShapeGeometry(makeBoltShape(1.3)),
    shardOutlineGeo: new THREE.ShapeGeometry(makeShardShape(1.28)),
    ringTex,
    badgeTex,
  };
  return cachedShieldAssets;
}

interface ShieldRigAttachment {
  shieldMesh: THREE.Mesh;
  setOpacity: (alpha: number) => void;
  setShield: (active: boolean, time: number) => void;
}

function attachShieldAndOpacity(
  root: THREE.Group,
  bodyPivot: THREE.Group,
  contactShadow: THREE.Mesh,
  shMat: THREE.MeshBasicMaterial,
  baseShadowOpacity: number,
  mats: THREE.Material[]
): ShieldRigAttachment {
  const shieldAssets = getShieldSharedAssets();
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalDir;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 1.85);
        float rimBand = smoothstep(0.56, 0.92, fresnel);
        float outerEdge = smoothstep(0.84, 0.99, fresnel);

        float w1 = sin(vLocalDir.x * 5.2 + vLocalDir.y * 3.8 + uTime * 2.1);
        float w2 = cos(vLocalDir.z * 4.6 - vLocalDir.y * 4.2 + uTime * 1.65);
        float w3 = sin((vLocalDir.x - vLocalDir.z) * 6.5 + uTime * 2.7);
        float swirl = w1 * 0.45 + w2 * 0.35 + w3 * 0.2;
        float wispMask = smoothstep(0.08, 0.72, swirl) * smoothstep(0.12, 0.75, 1.0 - abs(vLocalDir.y));

        vec3 coreViolet = vec3(0.66, 0.33, 0.97);
        vec3 deepPlum = vec3(0.30, 0.07, 0.48);
        vec3 brightRim = vec3(0.76, 0.28, 1.0);
        vec3 whiteLavender = vec3(0.95, 0.86, 1.0);
        vec3 hotPink = vec3(0.96, 0.16, 0.68);
        vec3 warmBottom = vec3(1.0, 0.91, 0.76);

        vec3 col = mix(coreViolet, deepPlum, wispMask * 0.58 * (1.0 - fresnel * 0.4));

        float leftVeil = smoothstep(0.15, -0.78, vLocalDir.x) * (0.45 + 0.55 * sin(vLocalDir.y * 5.5 - uTime * 1.4));
        col = mix(col, vec3(0.24, 0.05, 0.38), leftVeil * 0.32 * (1.0 - outerEdge));

        col = mix(col, brightRim, rimBand * 0.92);
        col = mix(col, whiteLavender, outerEdge * 0.62);

        float bottomGlow = smoothstep(-0.22, -0.88, vLocalDir.y);
        col = mix(col, warmBottom, bottomGlow * (0.28 + 0.52 * (1.0 - fresnel * 0.35)));

        float pinkArc = exp(-pow((vLocalDir.y + 0.36) * 6.5, 2.0)) *
                        exp(-pow((vLocalDir.x + 0.38 + sin(uTime * 2.0) * 0.08) * 3.8, 2.0)) *
                        smoothstep(-0.2, 0.6, vLocalDir.z);
        col = mix(col, hotPink, clamp(pinkArc * 0.85, 0.0, 0.85));

        vec3 specDir = normalize(vec3(-0.42, 0.60, 0.68));
        float spec = pow(max(dot(N, specDir), 0.0), 18.0);
        col += vec3(1.0, 0.96, 1.0) * spec * 0.65;

        float alpha = 0.08 + wispMask * 0.14 + leftVeil * 0.10 + bottomGlow * 0.14 + rimBand * 0.64 + outerEdge * 0.24 + spec * 0.32 + pinkArc * 0.25;
        alpha = clamp(alpha, 0.08, 0.93);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  mats.push(shieldMat);
  const shieldMesh = new THREE.Mesh(shieldAssets.bubbleGeo, shieldMat);
  shieldMesh.position.y = 1.04;
  shieldMesh.renderOrder = 8;
  shieldMesh.visible = false;

  const shieldRingMat = new THREE.MeshBasicMaterial({
    map: shieldAssets.ringTex || undefined,
    color: shieldAssets.ringTex ? 0xffffff : 0xc084fc,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mats.push(shieldRingMat);
  const shieldRing = new THREE.Mesh(shieldAssets.ringGeo, shieldRingMat);
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = -0.99;
  shieldRing.renderOrder = 5;
  shieldMesh.add(shieldRing);

  const shieldSparksGroup = new THREE.Group();
  const sparkCoreMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sparkHotMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sparkOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x3b0764,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.push(sparkCoreMat, sparkHotMat, sparkOutlineMat);

  interface SparkItem {
    pivot: THREE.Group;
    angle: number;
    baseY: number;
    radius: number;
    speed: number;
    phase: number;
    baseScale: number;
  }
  const shieldSparks: SparkItem[] = [];
  const sparkConfigs = [
    { angle: 0.15, y: 0.42, r: 1.54, scale: 1.05, kind: 'shard', hot: false },
    { angle: 0.55, y: 0.12, r: 1.62, scale: 0.95, kind: 'bolt', hot: true },
    { angle: -0.25, y: -0.18, r: 1.56, scale: 0.88, kind: 'bolt', hot: false },
    { angle: 2.35, y: 0.35, r: 1.52, scale: 0.92, kind: 'shard', hot: true },
    { angle: 3.15, y: -0.1, r: 1.58, scale: 0.85, kind: 'bolt', hot: false },
    { angle: 4.55, y: 0.22, r: 1.56, scale: 0.96, kind: 'shard', hot: false },
  ];
  sparkConfigs.forEach((cfg, idx) => {
    const pivot = new THREE.Group();
    const outline = new THREE.Mesh(
      cfg.kind === 'bolt' ? shieldAssets.boltOutlineGeo : shieldAssets.shardOutlineGeo,
      sparkOutlineMat
    );
    outline.position.z = -0.015;
    const core = new THREE.Mesh(
      cfg.kind === 'bolt' ? shieldAssets.boltGeo : shieldAssets.shardGeo,
      cfg.hot ? sparkHotMat : sparkCoreMat
    );
    pivot.add(outline, core);
    pivot.renderOrder = 9;
    pivot.scale.setScalar(cfg.scale);
    shieldSparksGroup.add(pivot);
    shieldSparks.push({
      pivot,
      angle: cfg.angle,
      baseY: cfg.y,
      radius: cfg.r,
      speed: 1.15 + (idx % 3) * 0.28,
      phase: idx * 1.4,
      baseScale: cfg.scale,
    });
  });
  shieldMesh.add(shieldSparksGroup);

  let shieldBadge: THREE.Sprite | null = null;
  if (shieldAssets.badgeTex) {
    const badgeMat = new THREE.SpriteMaterial({
      map: shieldAssets.badgeTex,
      transparent: true,
      depthWrite: false,
    });
    mats.push(badgeMat);
    shieldBadge = new THREE.Sprite(badgeMat);
    shieldBadge.position.set(0, 2.08, 0);
    shieldBadge.scale.set(0.76, 0.86, 1);
    shieldBadge.renderOrder = 10;
    shieldMesh.add(shieldBadge);
  }

  root.add(shieldMesh);

  const shadowCasters: THREE.Mesh[] = [];
  bodyPivot.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).castShadow) {
      shadowCasters.push(obj as THREE.Mesh);
    }
  });
  let lastTrans: boolean | null = null;
  let lastAlpha = 1;

  const setOpacity = (alpha: number) => {
    const clamped = Math.max(0, Math.min(1, alpha));
    if (Math.abs(clamped - lastAlpha) < 0.005) return;
    lastAlpha = clamped;
    const trans = clamped < 0.99;
    const toggled = lastTrans !== trans;
    lastTrans = trans;

    mats.forEach((m) => {
      if (
        m === shieldMat ||
        m === shieldRingMat ||
        m === sparkCoreMat ||
        m === sparkHotMat ||
        m === sparkOutlineMat ||
        (shieldBadge && m === shieldBadge.material)
      ) {
        return;
      }
      if (m === shMat) {
        m.opacity = baseShadowOpacity * (trans ? clamped * 0.45 : 1);
        return;
      }
      m.transparent = trans;
      m.depthWrite = !trans;
      m.opacity = clamped;
      if (toggled) {
        m.needsUpdate = true;
      }
    });
    contactShadow.visible = clamped > 0.05 && (!trans || clamped >= 0.12);
    if (toggled) {
      for (const mesh of shadowCasters) {
        mesh.castShadow = !trans;
      }
    }
  };

  const setShield = (active: boolean, time: number) => {
    shieldMesh.visible = active;
    if (active) {
      shieldMat.uniforms.uTime.value = time;
      const s = 1 + Math.sin(time * 6.5) * 0.025;
      shieldMesh.scale.setScalar(s);
      shieldSparksGroup.rotation.y = time * 0.85;
      for (let i = 0; i < shieldSparks.length; i++) {
        const sp = shieldSparks[i];
        const a = sp.angle;
        const bob = Math.sin(time * sp.speed * 2.2 + sp.phase) * 0.12;
        const rad = sp.radius + Math.cos(time * 3.1 + sp.phase) * 0.05;
        sp.pivot.position.set(Math.cos(a) * rad, sp.baseY + bob, Math.sin(a) * rad);
        sp.pivot.rotation.y = -a + Math.PI * 0.5;
        sp.pivot.rotation.z = Math.sin(time * 4.2 + sp.phase) * 0.35;
        const pulse = sp.baseScale * (0.82 + 0.28 * Math.abs(Math.sin(time * 5.0 + sp.phase)));
        sp.pivot.scale.setScalar(pulse);
      }
      if (shieldBadge) {
        shieldBadge.position.y = 2.08 + Math.sin(time * 4.0) * 0.06;
      }
    }
  };

  return { shieldMesh, setOpacity, setShield };
}

const TARGET_CHARACTER_HEIGHT = 1.96;
const MAX_CHARACTER_HORIZ = 2.6;

export async function loadGlbTemplateFromBlob(
  blob: Blob,
  id: string,
  name: string,
  rotation?: GlbRotationDeg
): Promise<LoadedGlbTemplate> {
  const objectUrl = URL.createObjectURL(blob);
  const loader = new GLTFLoader();
  try {
    const gltf = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
      (resolve, reject) => {
        loader.load(
          objectUrl,
          (res) => resolve(res),
          undefined,
          (err) => reject(err)
        );
      }
    );

    const model = gltf.scene;
    model.updateMatrixWorld(true);
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.frustumCulled = false;
        }
        const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        rawMats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std && std.map) {
            std.map.colorSpace = THREE.SRGBColorSpace;
          }
        });
      }
    });

    const rot = rotation || defaultRotationForSkin(name, id);
    const rotPivot = new THREE.Group();
    rotPivot.rotation.set(
      THREE.MathUtils.degToRad(rot.rotX),
      THREE.MathUtils.degToRad(rot.rotY),
      THREE.MathUtils.degToRad(rot.rotZ)
    );
    rotPivot.add(model);
    rotPivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(rotPivot);
    let scale = 1;
    const offset = new THREE.Vector3(0, 0, 0);
    if (!box.isEmpty()) {
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const height = size.y;
      const maxHoriz = Math.max(size.x, size.z);
      if (height > 0.0001) {
        scale = TARGET_CHARACTER_HEIGHT / height;
        if (maxHoriz * scale > MAX_CHARACTER_HORIZ && maxHoriz > 0.0001) {
          scale = MAX_CHARACTER_HORIZ / maxHoriz;
        }
      } else if (maxHoriz > 0.0001) {
        scale = MAX_CHARACTER_HORIZ / maxHoriz;
      }
      if (!Number.isFinite(scale) || scale <= 0) {
        scale = 1;
      }
      offset.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    }

    return {
      id,
      name,
      scene: rotPivot,
      animations: gltf.animations || [],
      scale,
      offset,
      rotX: rot.rotX,
      rotY: rot.rotY,
      rotZ: rot.rotZ,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function buildCustomGlbCharacterRig(
  template: LoadedGlbTemplate,
  contactShadowTex: THREE.CanvasTexture | null
): CharacterRig {
  const mats: THREE.Material[] = [];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const headGroup = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  bodyPivot.add(headGroup, leftArm, rightArm, leftLeg, rightLeg);

  const baseShadowOpacity = contactShadowTex ? 0.72 : 0.32;
  const shMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex || undefined,
    color: 0x0b1636,
    transparent: true,
    opacity: baseShadowOpacity,
    depthWrite: false,
  });
  mats.push(shMat);
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), shMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const cloned = SkeletonUtils.clone(template.scene) as THREE.Group;
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }
      if (Array.isArray(mesh.material)) {
        const clonedArr = mesh.material.map((m) => {
          const cm = m.clone();
          mats.push(cm);
          return cm;
        });
        mesh.material = clonedArr;
      } else if (mesh.material) {
        const cm = mesh.material.clone();
        mats.push(cm);
        mesh.material = cm;
      }
    }
  });

  const modelHolder = new THREE.Group();
  modelHolder.position.copy(template.offset);
  modelHolder.scale.setScalar(template.scale);
  modelHolder.add(cloned);
  bodyPivot.add(modelHolder);

  // Set up embedded AnimationMixer if the .glb includes animation clips
  let mixer: THREE.AnimationMixer | null = null;
  let idleAction: THREE.AnimationAction | null = null;
  let runAction: THREE.AnimationAction | null = null;
  let jumpAction: THREE.AnimationAction | null = null;
  let activeAction: THREE.AnimationAction | null = null;
  let lastAnimTime: number | null = null;

  if (template.animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    const clips = template.animations;
    const idleClip =
      clips.find((c) => /idle|stand|wait|breath/i.test(c.name)) || clips[0];
    const runClip =
      clips.find((c) => /run|sprint|walk|jog|move/i.test(c.name)) || null;
    const jumpClip =
      clips.find((c) => /jump|air|fall|hop/i.test(c.name)) || null;

    idleAction = mixer.clipAction(idleClip);
    idleAction.play();
    activeAction = idleAction;

    if (runClip && runClip !== idleClip) {
      runAction = mixer.clipAction(runClip);
    }
    if (jumpClip && jumpClip !== idleClip && jumpClip !== runClip) {
      jumpAction = mixer.clipAction(jumpClip);
    }
  }

  const switchAction = (next: THREE.AnimationAction | null, timeScale = 1) => {
    if (!next) return;
    next.timeScale = timeScale;
    if (next === activeAction) return;
    if (activeAction) {
      activeAction.fadeOut(0.18);
    }
    next.reset().fadeIn(0.18).play();
    activeAction = next;
  };

  const { shieldMesh, setOpacity, setShield } = attachShieldAndOpacity(
    root,
    bodyPivot,
    contactShadow,
    shMat,
    baseShadowOpacity,
    mats
  );

  const animate = (
    time: number,
    speedRatio: number,
    grounded: boolean,
    diving: boolean,
    stunned: boolean,
    idleAnim?: AnimId,
    combatPose?: 'punch' | 'kick'
  ) => {
    if (mixer) {
      const delta = lastAnimTime !== null ? Math.min(Math.max(time - lastAnimTime, 0), 0.05) : 0;
      lastAnimTime = time;
      if (!grounded && jumpAction) {
        switchAction(jumpAction, 1);
      } else if (speedRatio > 0.08 && runAction) {
        switchAction(runAction, 0.8 + Math.min(speedRatio, 1.3) * 0.65);
      } else if (idleAction) {
        switchAction(idleAction, 1);
      }
      mixer.update(delta);
    }

    if (stunned) {
      bodyPivot.rotation.set(Math.sin(time * 18) * 0.25, time * 11, Math.cos(time * 16) * 0.25);
      bodyPivot.position.y = 0;
      return;
    }

    if (combatPose === 'kick') {
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, -0.55, 0.35);
      bodyPivot.rotation.y = 0.22;
      bodyPivot.rotation.z = -0.12;
      bodyPivot.position.y = 0.18;
      return;
    }

    if (combatPose === 'punch') {
      bodyPivot.rotation.x = 0.25;
      bodyPivot.rotation.y = 0.42;
      bodyPivot.rotation.z = 0;
      bodyPivot.position.y = 0.06;
      return;
    }

    if (diving) {
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 1.28, 0.25);
      bodyPivot.rotation.y = 0;
      bodyPivot.rotation.z = THREE.MathUtils.lerp(bodyPivot.rotation.z, 0, 0.25);
      bodyPivot.position.y = 0.42;
      return;
    }

    bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0, 0.2);
    bodyPivot.rotation.y = THREE.MathUtils.lerp(bodyPivot.rotation.y, 0, 0.25);

    if (!grounded) {
      bodyPivot.position.y = THREE.MathUtils.lerp(bodyPivot.position.y, 0, 0.2);
      bodyPivot.rotation.z = 0;
      return;
    }

    if (speedRatio > 0.08) {
      const cycle = time * (10 + speedRatio * 5.5);
      bodyPivot.position.y = runAction ? 0 : Math.abs(Math.cos(cycle)) * 0.1 * speedRatio;
      bodyPivot.rotation.z = Math.sin(cycle) * 0.05 * speedRatio;
      return;
    }

    bodyPivot.rotation.z = 0;
    if (idleAnim === 'dance') {
      bodyPivot.position.y = Math.abs(Math.sin(time * 7)) * 0.14;
      bodyPivot.rotation.z = Math.sin(time * 3.5) * 0.12;
    } else if (idleAnim === 'backflip') {
      const p = (time * 1.4) % 2;
      if (p < 1) {
        bodyPivot.position.y = Math.sin(p * Math.PI) * 1.4;
        bodyPivot.rotation.x = -p * Math.PI * 2;
      } else {
        bodyPivot.position.y = 0;
        bodyPivot.rotation.x = 0;
      }
    } else if (idleAnim === 'spin') {
      bodyPivot.position.y = 0;
      bodyPivot.rotation.y = time * 5.2;
    } else if (idleAnim === 'cheer') {
      bodyPivot.position.y = Math.abs(Math.sin(time * 6.5)) * 0.2;
    } else if (idleAnim === 'shuffle') {
      bodyPivot.position.y = Math.abs(Math.sin(time * 12)) * 0.16;
      bodyPivot.rotation.z = Math.sin(time * 6) * 0.16;
      bodyPivot.rotation.y = Math.sin(time * 4) * 0.35;
    } else if (idleAnim === 'robot') {
      const step = Math.floor(time * 4.5);
      bodyPivot.position.y = step % 2 === 0 ? 0.06 : 0;
      bodyPivot.rotation.z = step % 2 === 0 ? 0.08 : -0.08;
      bodyPivot.rotation.y = ((step % 4) - 1.5) * 0.22;
    } else {
      bodyPivot.position.y = 0;
    }
  };

  const dispose = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
      mixer = null;
    }
  };

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldMesh,
    contactShadow,
    materials: mats,
    setOpacity,
    setShield,
    animate,
    dispose,
  };
}

export function buildCharacterRig(
  skinId: string,
  skinToneOverride: string | null,
  bodyColorOverride: string | null,
  pantsColorOverride: string | null,
  shoeColorOverride: string | null,
  _chickenBadgeTex: THREE.CanvasTexture | null,
  contactShadowTex: THREE.CanvasTexture | null
): CharacterRig {
  const skin: SkinDef = getSkinById(skinId);
  const mats: THREE.Material[] = [];

  const mkMat = (color: string | number, roughness = 0.52, metalness = 0.05, emissive?: string | number) => {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive: emissive !== undefined ? new THREE.Color(emissive) : new THREE.Color(0x000000),
      emissiveIntensity: emissive !== undefined ? 0.55 : 0,
    });
    mats.push(m);
    return m;
  };

  const tone = skinToneOverride || skin.skinTone;
  const bodyColor = bodyColorOverride || skin.bodyColor;
  const pantsColor = pantsColorOverride || skin.pantsColor;
  const shoeColor = shoeColorOverride || skin.shoeColor;
  const bodyMat = mkMat(bodyColor, 0.28, 0.08);
  const pantsMat = mkMat(pantsColor, 0.34, 0.05);
  const skinMat = mkMat(tone, 0.28, 0.03);
  const shoeMat = mkMat(shoeColor, 0.28, 0.12);
  const eyeMat = mkMat(0x0b1224, 0.14, 0.15);
  const whiteMat = mkMat(0xffffff, 0.32, 0.06);

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Soft contact shadow directly under feet
  const shMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex || undefined,
    color: 0x0b1636,
    transparent: true,
    opacity: contactShadowTex ? 0.72 : 0.32,
    depthWrite: false,
  });
  mats.push(shMat);
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), shMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Legs (pivot at hip) with glossy rounded sneakers
  const buildLeg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.22, 0.56, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 8, 14), pantsMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    g.add(thigh);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.165, 0.065, 16),
      whiteMat
    );
    cuff.position.y = -0.355;
    g.add(cuff);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.17, 10, 14), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.45, 0.08);
    shoe.castShadow = true;
    g.add(shoe);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), whiteMat);
    toeCap.scale.set(1.02, 0.62, 0.85);
    toeCap.position.set(0, -0.47, 0.18);
    g.add(toeCap);

    for (let li = 0; li < 3; li++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.022, 0.028), whiteMat);
      lace.position.set(0, -0.368 - li * 0.032, 0.052 + li * 0.05);
      lace.rotation.x = 0.46;
      g.add(lace);
    }

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.075, 0.41), whiteMat);
    sole.position.set(0, -0.525, 0.075);
    g.add(sole);
    return g;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (chunky rounded toy-vinyl Stumble body)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.36, 12, 20), bodyMat);
  torso.scale.set(1.06, 1.0, 0.88);
  torso.position.y = 0.84;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Smooth rounded neck collar connecting shirt to head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.14, 14), skinMat);
  neck.position.set(0, 1.19, 0.02);
  bodyPivot.add(neck);

  // Shorts/Belt transition separating torso & pants
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.415, 0.395, 0.22, 18), pantsMat);
  belt.scale.set(1.05, 1, 0.86);
  belt.position.y = 0.61;
  bodyPivot.add(belt);

  // Arms (pivot at shoulder)
  const buildArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.5, 1.06, 0);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.16, 8, 12), bodyMat);
    sleeve.position.y = -0.1;
    sleeve.rotation.z = side * 0.24;
    sleeve.castShadow = true;
    g.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.18, 8, 12), skinMat);
    forearm.position.set(side * 0.08, -0.32, 0.04);
    forearm.castShadow = true;
    g.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), skinMat);
    hand.position.set(side * 0.09, -0.46, 0.06);
    hand.castShadow = true;
    g.add(hand);

    return g;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.54;
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.425, 24, 20), skinMat);
  head.scale.set(1.05, 1.0, 0.96);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Signature pill eyes
  const eyeGeo = new THREE.CapsuleGeometry(0.04, 0.105, 6, 12);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.135, -0.02, 0.388);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.135, -0.02, 0.388);
  headGroup.add(eyeL, eyeR);

  // Friendly curved smile
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.017, 6, 16, Math.PI * 0.85), eyeMat);
  smile.rotation.z = Math.PI * 1.08;
  smile.position.set(0, -0.15, 0.392);
  headGroup.add(smile);

  // Starter skin headgear (Mr. Stumble green cap / Ms. Stumble pink cap + bow)
  if (skin.accessory === 'mr_cap' || skin.accessory === 'ms_cap_bow') {
    const capMat = mkMat(skin.hatColor, 0.28, 0.06);
    const capAccentMat = mkMat(skin.accentColor, 0.3, 0.08);
    // Rounded cap dome sitting cleanly over the upper head
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.455, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat
    );
    capDome.scale.set(1.06, 0.96, 1.02);
    capDome.position.set(0, 0.14, -0.01);
    capDome.castShadow = true;
    headGroup.add(capDome);

    // Thick band rim
    const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.042, 10, 26), capMat);
    capBand.rotation.x = Math.PI / 2;
    capBand.scale.set(1.04, 0.99, 1);
    capBand.position.set(0, 0.13, -0.005);
    headGroup.add(capBand);

    // Forward visor bill
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, 0.05, 18, 1, false, -Math.PI * 0.45, Math.PI * 0.9), capMat);
    visor.rotation.y = Math.PI * 0.5;
    visor.rotation.x = 0.08;
    visor.scale.set(1.0, 1.0, 1.18);
    visor.position.set(0, 0.115, 0.31);
    visor.castShadow = true;
    headGroup.add(visor);

    // Top cap button
    const topBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.04, 12), capAccentMat);
    topBtn.position.set(0, 0.575, -0.01);
    headGroup.add(topBtn);

    if (skin.accessory === 'ms_cap_bow') {
      // Cute side bow on cap
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0.28, 0.42, 0.22);
      bowGroup.rotation.set(0.15, -0.45, -0.35);
      const bowLoopL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), capAccentMat);
      bowLoopL.scale.set(1.3, 0.85, 0.55);
      bowLoopL.position.x = -0.085;
      const bowLoopR = bowLoopL.clone();
      bowLoopR.position.x = 0.085;
      const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), capMat);
      bowGroup.add(bowLoopL, bowLoopR, bowKnot);
      headGroup.add(bowGroup);

      // Cute back ponytail
      const hairMat = mkMat('#7c2d12', 0.35, 0.05);
      const ponytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 12), hairMat);
      ponytail.position.set(0, 0.05, -0.46);
      ponytail.rotation.x = 0.55;
      ponytail.castShadow = true;
      headGroup.add(ponytail);

      // Subtle eyelashes
      const lashGeo = new THREE.BoxGeometry(0.06, 0.018, 0.018);
      const lashL = new THREE.Mesh(lashGeo, eyeMat);
      lashL.position.set(-0.18, 0.045, 0.382);
      lashL.rotation.z = -0.42;
      const lashR = new THREE.Mesh(lashGeo, eyeMat);
      lashR.position.set(0.18, 0.045, 0.382);
      lashR.rotation.z = 0.42;
      headGroup.add(lashL, lashR);
    }
  }

  const baseShadowOpacity = contactShadowTex ? 0.72 : 0.32;
  const { shieldMesh, setOpacity, setShield } = attachShieldAndOpacity(
    root,
    bodyPivot,
    contactShadow,
    shMat,
    baseShadowOpacity,
    mats
  );

  const animate = (
    time: number,
    speedRatio: number,
    grounded: boolean,
    diving: boolean,
    stunned: boolean,
    idleAnim?: AnimId,
    combatPose?: 'punch' | 'kick'
  ) => {
    if (stunned) {
      bodyPivot.rotation.set(Math.sin(time * 18) * 0.25, time * 11, Math.cos(time * 16) * 0.25);
      leftArm.rotation.x = -2.2;
      rightArm.rotation.x = -2.2;
      leftLeg.rotation.x = 0.4;
      rightLeg.rotation.x = -0.4;
      return;
    }

    if (combatPose === 'kick') {
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, -0.78, 0.35);
      bodyPivot.rotation.y = 0.25;
      bodyPivot.rotation.z = -0.15;
      bodyPivot.position.y = 0.22;
      rightLeg.rotation.x = -1.45;
      leftLeg.rotation.x = 0.55;
      leftArm.rotation.set(-0.9, 0, -0.65);
      rightArm.rotation.set(0.6, 0, 0.45);
      return;
    }

    if (combatPose === 'punch') {
      bodyPivot.rotation.x = 0.28;
      bodyPivot.rotation.y = 0.48;
      bodyPivot.rotation.z = 0;
      bodyPivot.position.y = 0.08;
      rightArm.rotation.set(-1.62, 0, -0.12);
      leftArm.rotation.set(0.75, 0, -0.35);
      leftLeg.rotation.x = -0.4;
      rightLeg.rotation.x = 0.45;
      return;
    }

    if (diving) {
      bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 1.35, 0.25);
      bodyPivot.rotation.y = 0;
      bodyPivot.rotation.z = THREE.MathUtils.lerp(bodyPivot.rotation.z, 0, 0.25);
      bodyPivot.position.y = 0.45;
      leftArm.rotation.x = -2.5;
      rightArm.rotation.x = -2.5;
      leftLeg.rotation.x = 0.2;
      rightLeg.rotation.x = 0.2;
      return;
    }

    bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0, 0.2);
    bodyPivot.rotation.y = THREE.MathUtils.lerp(bodyPivot.rotation.y, 0, 0.25);

    if (!grounded) {
      bodyPivot.position.y = THREE.MathUtils.lerp(bodyPivot.position.y, 0, 0.2);
      bodyPivot.rotation.z = 0;
      leftLeg.rotation.x = -0.45;
      rightLeg.rotation.x = 0.45;
      leftArm.rotation.x = -1.6;
      rightArm.rotation.x = -1.6;
      leftArm.rotation.z = -0.3;
      rightArm.rotation.z = 0.3;
      return;
    }

    if (speedRatio > 0.08) {
      const cycle = time * (10 + speedRatio * 5.5);
      const amp = 0.72 * Math.min(1, speedRatio);
      leftLeg.rotation.x = Math.sin(cycle) * amp;
      rightLeg.rotation.x = -Math.sin(cycle) * amp;
      leftArm.rotation.x = -Math.sin(cycle) * amp * 0.9;
      rightArm.rotation.x = Math.sin(cycle) * amp * 0.9;
      leftArm.rotation.z = -0.18;
      rightArm.rotation.z = 0.18;
      bodyPivot.position.y = Math.abs(Math.cos(cycle)) * 0.12 * speedRatio;
      bodyPivot.rotation.z = Math.sin(cycle) * 0.06 * speedRatio;
      headGroup.rotation.z = -Math.sin(cycle) * 0.05;
      headGroup.rotation.x = 0.05;
      return;
    }

    leftLeg.rotation.x = 0;
    rightLeg.rotation.x = 0;
    headGroup.rotation.set(0, 0, 0);
    bodyPivot.rotation.z = 0;
    bodyPivot.position.y = Math.sin(time * 3.1) * 0.04;

    if (idleAnim === 'wave') {
      leftArm.rotation.set(0, 0, -0.18);
      rightArm.rotation.set(-2.35, 0, 0.45 + Math.sin(time * 6.5) * 0.25);
      headGroup.rotation.z = Math.sin(time * 2.5) * 0.06;
    } else if (idleAnim === 'dance') {
      bodyPivot.position.y = Math.abs(Math.sin(time * 7)) * 0.16;
      bodyPivot.rotation.z = Math.sin(time * 3.5) * 0.14;
      leftArm.rotation.set(-1.1 + Math.sin(time * 7) * 0.5, 0, -0.4);
      rightArm.rotation.set(-1.1 - Math.sin(time * 7) * 0.5, 0, 0.4);
    } else if (idleAnim === 'backflip') {
      const p = (time * 1.4) % 2;
      if (p < 1) {
        bodyPivot.position.y = Math.sin(p * Math.PI) * 1.4;
        bodyPivot.rotation.x = -p * Math.PI * 2;
      } else {
        bodyPivot.position.y = 0;
        bodyPivot.rotation.x = 0;
      }
      leftArm.rotation.set(-2.1, 0, -0.2);
      rightArm.rotation.set(-2.1, 0, 0.2);
    } else if (idleAnim === 'hero') {
      leftArm.rotation.set(-0.35, 0, -0.65);
      rightArm.rotation.set(-0.35, 0, 0.65);
      bodyPivot.position.y = Math.sin(time * 2.5) * 0.03;
    } else if (idleAnim === 'spin') {
      bodyPivot.rotation.y = time * 5.2;
      leftArm.rotation.set(0, 0, -1.2);
      rightArm.rotation.set(0, 0, 1.2);
    } else if (idleAnim === 'cheer') {
      bodyPivot.position.y = Math.abs(Math.sin(time * 6.5)) * 0.24;
      leftArm.rotation.set(-2.6, 0, -0.25);
      rightArm.rotation.set(-2.6, 0, 0.25);
    } else if (idleAnim === 'shuffle') {
      const beat = time * 12;
      bodyPivot.position.y = Math.abs(Math.sin(beat)) * 0.18;
      bodyPivot.rotation.z = Math.sin(beat * 0.5) * 0.15;
      bodyPivot.rotation.y = Math.sin(beat * 0.35) * 0.32;
      leftLeg.rotation.x = Math.sin(beat) * 0.55;
      rightLeg.rotation.x = -Math.sin(beat) * 0.55;
      leftArm.rotation.set(-1.3 + Math.cos(beat) * 0.45, 0, -0.5);
      rightArm.rotation.set(-1.3 - Math.cos(beat) * 0.45, 0, 0.5);
    } else if (idleAnim === 'robot') {
      const step = Math.floor(time * 4.5);
      bodyPivot.position.y = step % 2 === 0 ? 0.05 : 0;
      bodyPivot.rotation.z = step % 2 === 0 ? 0.06 : -0.06;
      headGroup.rotation.z = step % 3 === 0 ? 0.18 : step % 3 === 1 ? -0.18 : 0;
      leftArm.rotation.set(step % 2 === 0 ? -1.55 : -0.5, 0, -0.35);
      rightArm.rotation.set(step % 2 === 1 ? -1.55 : -0.5, 0, 0.35);
      leftLeg.rotation.x = step % 2 === 0 ? -0.25 : 0.15;
      rightLeg.rotation.x = step % 2 === 1 ? -0.25 : 0.15;
    }
  };

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldMesh,
    contactShadow,
    materials: mats,
    setOpacity,
    setShield,
    animate,
  };
}
