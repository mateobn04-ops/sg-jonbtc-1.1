import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sfx } from '../game/audio';
import {
  BLOCK_META,
  buildFinishArchGroup,
  buildStartDeckGroup,
  calculateLevelBudget,
  CELL_SIZE,
  createWorkshopObjectGroup,
  FINISH_DECK_Z,
  getItemsForWorkshopTab,
  GRID_MAX_X,
  GRID_MAX_Z,
  GRID_MIN_X,
  GRID_MIN_Z,
  WORKSHOP_BUDGET_LIMIT,
  WORKSHOP_TAB_META,
  WorkshopTabId,
} from '../game/customMaps';
import { CustomMapBlock, CustomMapBlockKind, CustomMapDef } from '../game/types';
import { LightningBoltIcon, WorkshopItemIcon, WorkshopTabIcon } from './WorkshopItemIcons';

interface WorkshopEditor3DProps {
  draft: CustomMapDef;
  onChangeDraft: (next: CustomMapDef) => void;
  onSaveDraft: (next: CustomMapDef) => void;
  onPlayTest: (next: CustomMapDef) => void;
  onExitEditor: () => void;
  onExportCode: (next: CustomMapDef) => void;
  onNotify: (msg: string) => void;
}

const SIDE_TABS: WorkshopTabId[] = ['nuevo', 'juguetes', 'physics', 'blocks', 'flags', 'decor'];

function makeBlockId(): string {
  return `b_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

function formatStopwatch(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function WorkshopEditor3D({
  draft,
  onChangeDraft,
  onSaveDraft,
  onPlayTest,
  onExitEditor,
  onExportCode,
  onNotify,
}: WorkshopEditor3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<WorkshopTabId>('nuevo');
  const [selectedTool, setSelectedTool] = useState<CustomMapBlockKind>('explosive_crate');
  const [placeTierY, setPlaceTierY] = useState(0);
  const [placeRotY, setPlaceRotY] = useState(0);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fps, setFps] = useState(60);
  const [pingMs, setPingMs] = useState(38);
  const [elapsedSec, setElapsedSec] = useState(0);

  const budgetUsed = useMemo(() => calculateLevelBudget(draft.blocks), [draft.blocks]);
  const tabItems = useMemo(() => getItemsForWorkshopTab(activeTab), [activeTab]);

  // Refs synced to Three.js loop without re-creating renderer
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const toolRef = useRef(selectedTool);
  toolRef.current = selectedTool;
  const tierYRef = useRef(placeTierY);
  tierYRef.current = placeTierY;
  const rotYRef = useRef(placeRotY);
  rotYRef.current = placeRotY;
  const selectedIdRef = useRef(selectedBlockId);
  selectedIdRef.current = selectedBlockId;

  const camStateRef = useRef({
    pos: new THREE.Vector3(0, 26, 26),
    yaw: 0, // looking down -Z toward FINISH arch
    pitch: -0.62,
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const dragMoveRef = useRef<{ active: boolean; button: number; lastX: number; lastY: number }>({
    active: false,
    button: 0,
    lastX: 0,
    lastY: 0,
  });
  const hoverCellRef = useRef<{ gx: number; gz: number; valid: boolean }>({ gx: 0, gz: 4, valid: false });
  const objectsGroupRef = useRef<THREE.Group | null>(null);
  const ghostGroupRef = useRef<THREE.Group | null>(null);
  const ghostKindRef = useRef<CustomMapBlockKind | null>(null);
  const highlightBoxRef = useRef<THREE.LineSegments | null>(null);
  const rebuildObjectsFnRef = useRef<(() => void) | null>(null);

  // Elapsed stopwatch & simulated latency wobble
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec((Date.now() - start) / 1000);
      setPingMs(24 + Math.floor(Math.random() * 18));
    }, 80);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const code = e.code;
      keysRef.current[code] = true;

      if (code === 'KeyR') {
        if (selectedIdRef.current) {
          const cur = draftRef.current;
          const nextBlocks = cur.blocks.map((b) =>
            b.id === selectedIdRef.current ? { ...b, rotY: ((b.rotY || 0) + 90) % 360 } : b
          );
          onChangeDraft({ ...cur, blocks: nextBlocks, updatedAt: Date.now() });
          sfx.click();
        } else {
          setPlaceRotY((r) => (r + 90) % 360);
          sfx.click();
        }
      } else if (code === 'Delete' || code === 'Backspace') {
        if (selectedIdRef.current) {
          const id = selectedIdRef.current;
          const cur = draftRef.current;
          onChangeDraft({
            ...cur,
            blocks: cur.blocks.filter((b) => b.id !== id),
            updatedAt: Date.now(),
          });
          setSelectedBlockId(null);
          sfx.click();
        }
      } else if (code === 'Escape') {
        setSelectedBlockId(null);
        setMenuOpen(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onChangeDraft]);

  // Rebuild dynamic placed objects whenever draft.blocks or selectedBlockId changes
  useEffect(() => {
    rebuildObjectsFnRef.current?.();
  }, [draft.blocks, selectedBlockId]);

  // Mount independent Three.js viewport for Workshop 3D Editor
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x3a91f6);
    scene.fog = new THREE.Fog(0x4aa1ff, 95, 250);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(54, w / h, 0.5, 420);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting matching bright Stumble sky viewport
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e3a8a, 1.05);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
    sun.position.set(28, 62, 34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 190;
    sun.shadow.camera.left = -65;
    sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 65;
    sun.shadow.camera.bottom = -110;
    scene.add(sun);

    const staticGeos: THREE.BufferGeometry[] = [];
    const staticMats: THREE.Material[] = [];
    const staticTexs: THREE.Texture[] = [];

    // Iconic blue start deck with golden rails + distant orange FINISH arch
    const startDeck = buildStartDeckGroup(staticGeos, staticMats);
    scene.add(startDeck);

    const finishArch = buildFinishArchGroup(staticGeos, staticMats, staticTexs);
    finishArch.position.set(0, 0, FINISH_DECK_Z);
    scene.add(finishArch);

    // Subtle translucent grid helper plane for placing objects
    const gridHelper = new THREE.GridHelper(GRID_MAX_Z * CELL_SIZE + 8, GRID_MAX_Z + 2, 0x7dd3fc, 0x60a5fa);
    gridHelper.position.set(0, -0.05, -((GRID_MAX_Z * CELL_SIZE) / 2));
    const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.22;
    });
    scene.add(gridHelper);

    // Raycast plane at placement elevation
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hitPt = new THREE.Vector3();

    // Dynamic objects container
    const objectsGroup = new THREE.Group();
    scene.add(objectsGroup);
    objectsGroupRef.current = objectsGroup;

    // Selection wireframe box
    const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(4.2, 4.2, 4.2));
    const hlMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
    const hlBox = new THREE.LineSegments(hlGeo, hlMat);
    hlBox.visible = false;
    scene.add(hlBox);
    highlightBoxRef.current = hlBox;

    // Ghost preview group
    const ghostGroup = new THREE.Group();
    ghostGroup.visible = false;
    scene.add(ghostGroup);
    ghostGroupRef.current = ghostGroup;

    const dynGeos: THREE.BufferGeometry[] = [];
    const dynMats: THREE.Material[] = [];
    const dynTexs: THREE.Texture[] = [];

    const clearDynamic = () => {
      while (objectsGroup.children.length > 0) objectsGroup.remove(objectsGroup.children[0]);
      dynGeos.forEach((g) => g.dispose());
      dynMats.forEach((m) => m.dispose());
      dynTexs.forEach((t) => t.dispose());
      dynGeos.length = 0;
      dynMats.length = 0;
      dynTexs.length = 0;
    };

    const rebuildObjects = () => {
      clearDynamic();
      const blocks = draftRef.current.blocks;
      let foundSelected: THREE.Object3D | null = null;
      for (const b of blocks) {
        const grp = createWorkshopObjectGroup(
          b.kind,
          (g) => {
            dynGeos.push(g);
            return g;
          },
          (m) => {
            dynMats.push(m);
            return m;
          },
          (t) => {
            dynTexs.push(t);
            return t;
          }
        );
        grp.position.set(b.gx * CELL_SIZE, b.levelY * 2.0, -b.gz * CELL_SIZE);
        grp.rotation.y = ((b.rotY || 0) * Math.PI) / 180;
        grp.userData.blockId = b.id;
        grp.traverse((child) => {
          child.userData.blockId = b.id;
        });
        objectsGroup.add(grp);
        if (b.id === selectedIdRef.current) foundSelected = grp;
      }

      if (foundSelected) {
        hlBox.visible = true;
        hlBox.position.set(foundSelected.position.x, foundSelected.position.y + 1.8, foundSelected.position.z);
      } else {
        hlBox.visible = false;
      }
    };
    rebuildObjectsFnRef.current = rebuildObjects;
    rebuildObjects();

    const syncGhostKind = () => {
      if (ghostKindRef.current === toolRef.current) return;
      ghostKindRef.current = toolRef.current;
      while (ghostGroup.children.length > 0) ghostGroup.remove(ghostGroup.children[0]);
      const mesh = createWorkshopObjectGroup(toolRef.current);
      mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m) {
            m.transparent = true;
            m.opacity = 0.52;
            m.depthWrite = false;
          }
        }
      });
      ghostGroup.add(mesh);
    };
    syncGhostKind();

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      groundPlane.constant = -(tierYRef.current * 2.0);
      if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
        const gx = Math.round(hitPt.x / CELL_SIZE);
        const gz = Math.round(-hitPt.z / CELL_SIZE);
        if (gx >= GRID_MIN_X && gx <= GRID_MAX_X && gz >= GRID_MIN_Z && gz <= GRID_MAX_Z) {
          hoverCellRef.current = { gx, gz, valid: true };
          ghostGroup.visible = true;
          ghostGroup.position.set(gx * CELL_SIZE, tierYRef.current * 2.0, -gz * CELL_SIZE);
          ghostGroup.rotation.y = (rotYRef.current * Math.PI) / 180;
          return;
        }
      }
      hoverCellRef.current.valid = false;
      ghostGroup.visible = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragMoveRef.current.active && dragMoveRef.current.button === 2) {
        const dx = e.clientX - dragMoveRef.current.lastX;
        const dy = e.clientY - dragMoveRef.current.lastY;
        dragMoveRef.current.lastX = e.clientX;
        dragMoveRef.current.lastY = e.clientY;
        camStateRef.current.yaw -= dx * 0.0055;
        camStateRef.current.pitch = Math.max(-1.25, Math.min(-0.08, camStateRef.current.pitch - dy * 0.0045));
        return;
      }
      updatePointer(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      dragMoveRef.current = { active: true, button: e.button, lastX: e.clientX, lastY: e.clientY };
      if (e.button === 2) return;
      if (e.button !== 0) return;

      updatePointer(e.clientX, e.clientY);

      // First check if clicking an existing placed object to select it
      const hits = raycaster.intersectObjects(objectsGroup.children, true);
      if (hits.length > 0 && !e.shiftKey) {
        const hitBlockId = hits[0].object.userData.blockId as string | undefined;
        if (hitBlockId) {
          setSelectedBlockId(hitBlockId);
          sfx.click();
          return;
        }
      }

      // Otherwise place new object at hovered cell
      if (hoverCellRef.current.valid) {
        const cur = draftRef.current;
        const cost = BLOCK_META[toolRef.current]?.cost ?? 5;
        const used = calculateLevelBudget(cur.blocks);
        if (used + cost > WORKSHOP_BUDGET_LIMIT) {
          onNotify(`Presupuesto máximo (${WORKSHOP_BUDGET_LIMIT}) alcanzado.`);
          return;
        }
        const newBlock: CustomMapBlock = {
          id: makeBlockId(),
          kind: toolRef.current,
          gx: hoverCellRef.current.gx,
          gz: hoverCellRef.current.gz,
          levelY: tierYRef.current,
          rotY: rotYRef.current,
        };
        onChangeDraft({ ...cur, blocks: [...cur.blocks, newBlock], updatedAt: Date.now() });
        setSelectedBlockId(newBlock.id);
        sfx.click();
      }
    };

    const onPointerUp = () => {
      dragMoveRef.current.active = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cs = camStateRef.current;
      cs.pos.y = Math.max(4, Math.min(82, cs.pos.y + Math.sign(e.deltaY) * 2.4));
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const dom = renderer.domElement;
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let rafId = 0;
    let lastTime = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;
    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      fpsAccum += dt;
      fpsFrames++;
      if (fpsAccum >= 0.45) {
        setFps(Math.round(fpsFrames / fpsAccum));
        fpsAccum = 0;
        fpsFrames = 0;
      }

      syncGhostKind();
      ghostGroup.rotation.y = (rotYRef.current * Math.PI) / 180;

      // Camera keyboard flight (WASD / Arrow keys + Shift/Ctrl)
      const cs = camStateRef.current;
      const moveSpeed = 30 * dt;
      forward.set(-Math.sin(cs.yaw), 0, -Math.cos(cs.yaw));
      right.set(Math.cos(cs.yaw), 0, -Math.sin(cs.yaw));

      const k = keysRef.current;
      if (k.KeyW || k.ArrowUp) cs.pos.addScaledVector(forward, moveSpeed);
      if (k.KeyS || k.ArrowDown) cs.pos.addScaledVector(forward, -moveSpeed);
      if (k.KeyD || k.ArrowRight) cs.pos.addScaledVector(right, moveSpeed);
      if (k.KeyA || k.ArrowLeft) cs.pos.addScaledVector(right, -moveSpeed);
      if (k.ShiftLeft || k.ShiftRight) cs.pos.y = Math.min(82, cs.pos.y + moveSpeed * 0.85);
      if (k.ControlLeft || k.ControlRight) cs.pos.y = Math.max(4, cs.pos.y - moveSpeed * 0.85);

      cs.pos.x = Math.max(-75, Math.min(75, cs.pos.x));
      cs.pos.z = Math.max(-125, Math.min(60, cs.pos.z));

      camera.position.copy(cs.pos);
      const lookDir = new THREE.Vector3(
        -Math.sin(cs.yaw) * Math.cos(cs.pitch),
        Math.sin(cs.pitch),
        -Math.cos(cs.yaw) * Math.cos(cs.pitch)
      );
      camera.lookAt(cs.pos.clone().add(lookDir));

      // Idle spin animation for spinners & fans inside editor preview
      objectsGroup.children.forEach((child) => {
        const sp = child.getObjectByName('spinner_part');
        if (sp) sp.rotation.y += dt * 1.4;
        const fn = child.getObjectByName('fan_blades');
        if (fn) fn.rotation.z += dt * 5.2;
      });

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onContextMenu);
      clearDynamic();
      staticGeos.forEach((g) => g.dispose());
      staticMats.forEach((m) => m.dispose());
      staticTexs.forEach((t) => t.dispose());
      hlGeo.dispose();
      hlMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, [onChangeDraft, onNotify]);

  const handleMoveSelected = (dx: number, dz: number, dy = 0) => {
    if (!selectedBlockId) return;
    const nextBlocks = draft.blocks.map((b) =>
      b.id === selectedBlockId
        ? {
            ...b,
            gx: Math.max(GRID_MIN_X, Math.min(GRID_MAX_X, b.gx + dx)),
            gz: Math.max(GRID_MIN_Z, Math.min(GRID_MAX_Z, b.gz + dz)),
            levelY: Math.max(-1, Math.min(8, b.levelY + dy)),
          }
        : b
    );
    onChangeDraft({ ...draft, blocks: nextBlocks, updatedAt: Date.now() });
    sfx.click();
  };

  const handleRotateSelected = () => {
    if (!selectedBlockId) {
      setPlaceRotY((r) => (r + 90) % 360);
      return;
    }
    const nextBlocks = draft.blocks.map((b) =>
      b.id === selectedBlockId ? { ...b, rotY: ((b.rotY || 0) + 90) % 360 } : b
    );
    onChangeDraft({ ...draft, blocks: nextBlocks, updatedAt: Date.now() });
    sfx.click();
  };

  const handleDeleteSelected = () => {
    if (!selectedBlockId) return;
    onChangeDraft({
      ...draft,
      blocks: draft.blocks.filter((b) => b.id !== selectedBlockId),
      updatedAt: Date.now(),
    });
    setSelectedBlockId(null);
    sfx.click();
  };

  const selectedBlock = useMemo(
    () => draft.blocks.find((b) => b.id === selectedBlockId) || null,
    [draft.blocks, selectedBlockId]
  );

  const rotateCamera = (deltaRad: number) => {
    camStateRef.current.yaw += deltaRad;
    sfx.click();
  };

  const shiftCameraY = (delta: number) => {
    camStateRef.current.pos.y = Math.max(4, Math.min(82, camStateRef.current.pos.y + delta));
    setPlaceTierY((t) => Math.max(0, Math.min(6, t + (delta > 0 ? 1 : -1))));
    sfx.click();
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 overflow-hidden bg-[#3a91f6] select-none">
      {/* Live 3D Three.js Editor Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-crosshair" />

      {/* Center Reticle Dot matching screenshot */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pr-24">
        <div className="h-2.5 w-2.5 rounded-[2px] border border-[#0f172a] bg-white shadow" />
      </div>

      {/* Top Center HUD: ms meter + stopwatch + PRESUPUESTO DE NIVEL */}
      <div className="pointer-events-none absolute left-1/2 top-2 z-20 flex -translate-x-1/2 flex-col items-center gap-1 pr-20">
        <div className="flex items-center gap-2 rounded-lg border-2 border-[#0f172a] bg-[#0f172a]/70 px-3 py-1 backdrop-blur-sm">
          <div className="flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-0.5 text-xs font-black text-[#facc15]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />
            {pingMs} ms
          </div>
          <div className="rounded-full bg-black/50 px-3 py-0.5 font-mono text-xs font-black text-white">
            {formatStopwatch(elapsedSec)}
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#0f172a] bg-[#1e6ad9] px-3 py-0.5 shadow-[0_3px_0_#092554]">
          <LightningBoltIcon className="h-5 w-5" />
          <span className="stumble-text-sm text-xs tracking-wide text-white sm:text-sm">
            PRESUPUESTO DE NIVEL {budgetUsed}/{WORKSHOP_BUDGET_LIMIT}
          </span>
        </div>
      </div>

      {/* Left Controls Column: Hamburger, Playtest Gamepad, Power Exit */}
      <div className="absolute left-2.5 top-3 z-20 flex flex-col gap-2">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMenuOpen((o) => !o);
            }}
            className="stumble-btn flex h-11 w-11 items-center justify-center rounded-lg border-[3px] border-[#0a2356] bg-gradient-to-b from-[#2b9eff] to-[#0f5ed7] shadow-[0_4px_0_#081b44]"
            title="Menú del nivel"
          >
            <div className="flex flex-col gap-1">
              <span className="h-1 w-6 rounded-full bg-white" />
              <span className="h-1 w-6 rounded-full bg-white" />
              <span className="h-1 w-6 rounded-full bg-white" />
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.buy();
            onSaveDraft(draft);
            onPlayTest(draft);
          }}
          className="stumble-btn flex h-12 w-24 items-center justify-center rounded-lg border-[3px] border-[#0a2356] bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] shadow-[0_4px_0_#081b44]"
          title="Probar en Modo Creativo (No oficial)"
        >
          <svg viewBox="0 0 48 30" className="h-8 w-12">
            <path
              d="M11 6 H37 C42 6 45 10 46 16 L47 22 C47 26 43 28 40 25 L34 20 H14 L8 25 C5 28 1 26 1 22 L2 16 C3 10 6 6 11 6 Z"
              fill="#ffffff"
              stroke="#0f172a"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M13 11 V17 M10 14 H16" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="33" cy="12" r="1.8" fill="#0f172a" />
            <circle cx="37" cy="15" r="1.8" fill="#0f172a" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onSaveDraft(draft);
            onExitEditor();
          }}
          className="stumble-btn flex h-12 w-24 items-center justify-center rounded-lg border-[3px] border-[#0a2356] bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] shadow-[0_4px_0_#081b44]"
          title="Guardar y salir al Taller Stumble"
        >
          <svg viewBox="0 0 36 36" className="h-8 w-8">
            <path
              d="M12 10 A11 11 0 1 0 24 10"
              fill="none"
              stroke="#ffffff"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <line x1="18" y1="6" x2="18" y2="17" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" />
          </svg>
        </button>

        {/* Expandable Level Hamburger Menu */}
        {menuOpen && (
          <div className="mt-1 flex w-56 flex-col gap-1.5 rounded-xl border-[3px] border-[#0a2356] bg-[#0b2560]/95 p-2.5 shadow-[0_6px_0_#061438]">
            <p className="truncate text-xs font-black text-[#facc15]">{draft.name}</p>
            <p className="text-[10px] font-bold text-sky-200">
              Objetos: {draft.blocks.length} · Altura: {placeTierY} · Rot: {placeRotY}°
            </p>
            <button
              type="button"
              onClick={() => {
                onSaveDraft(draft);
                onNotify('Nivel guardado en el navegador');
                setMenuOpen(false);
              }}
              className="rounded-lg border-2 border-[#083344] bg-[#22c55e] py-1.5 text-xs font-black text-white"
            >
              Guardar borrador
            </button>
            <button
              type="button"
              onClick={() => {
                onExportCode(draft);
                setMenuOpen(false);
              }}
              className="rounded-lg border-2 border-[#083344] bg-[#0284c7] py-1.5 text-xs font-black text-white"
            >
              Exportar código JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeDraft({ ...draft, blocks: [], updatedAt: Date.now() });
                setSelectedBlockId(null);
                setMenuOpen(false);
                onNotify('Lienzo vaciado');
              }}
              className="rounded-lg border-2 border-[#7f1d1d] bg-[#ef4444] py-1.5 text-xs font-black text-white"
            >
              Limpiar objetos
            </button>
            <span className="pt-1 text-center text-[9px] font-bold text-sky-300/80">
              1.1-CB · LocalStorage · No oficial
            </span>
          </div>
        )}
      </div>

      {/* Selected Object Quick Toolbar (Bottom Left) */}
      {selectedBlock && (
        <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border-[3px] border-[#facc15] bg-[#0b2560]/95 px-2.5 py-2 shadow-[0_5px_0_#061438]">
          <span className="mr-1 text-xs font-black text-white">
            {BLOCK_META[selectedBlock.kind]?.label}
          </span>
          <button
            type="button"
            onClick={() => handleMoveSelected(-1, 0)}
            className="rounded border-2 border-[#0a2356] bg-[#2563eb] px-2 py-1 text-xs font-black text-white"
            title="Mover izquierda"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => handleMoveSelected(1, 0)}
            className="rounded border-2 border-[#0a2356] bg-[#2563eb] px-2 py-1 text-xs font-black text-white"
            title="Mover derecha"
          >
            →
          </button>
          <button
            type="button"
            onClick={() => handleMoveSelected(0, 1)}
            className="rounded border-2 border-[#0a2356] bg-[#2563eb] px-2 py-1 text-xs font-black text-white"
            title="Mover adelante"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => handleMoveSelected(0, -1)}
            className="rounded border-2 border-[#0a2356] bg-[#2563eb] px-2 py-1 text-xs font-black text-white"
            title="Mover atrás"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={() => handleMoveSelected(0, 0, 0.5)}
            className="rounded border-2 border-[#0a2356] bg-[#0ea5e9] px-2 py-1 text-xs font-black text-white"
            title="Subir objeto"
          >
            +Y
          </button>
          <button
            type="button"
            onClick={() => handleMoveSelected(0, 0, -0.5)}
            className="rounded border-2 border-[#0a2356] bg-[#0ea5e9] px-2 py-1 text-xs font-black text-white"
            title="Bajar objeto"
          >
            -Y
          </button>
          <button
            type="button"
            onClick={handleRotateSelected}
            className="rounded border-2 border-[#713f12] bg-[#facc15] px-2 py-1 text-xs font-black text-[#1e1b4b]"
            title="Rotar 90° (Tecla R)"
          >
            Rotar (R)
          </button>
          <button
            type="button"
            onClick={handleDeleteSelected}
            className="rounded border-2 border-[#7f1d1d] bg-[#ef4444] px-2 py-1 text-xs font-black text-white"
            title="Eliminar y reembolsar presupuesto (Supr)"
          >
            Borrar
          </button>
        </div>
      )}

      {/* Camera Rotation (< / >) & Circular Elevation (LeftShift / LeftControl) */}
      <div className="absolute right-[198px] top-[37%] z-20 flex flex-col gap-1.5 sm:right-[218px]">
        <button
          type="button"
          onClick={() => rotateCamera(0.28)}
          className="stumble-btn flex h-11 w-9 items-center justify-center rounded-l-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ffe047] to-[#f5a300] text-2xl font-black text-white shadow-[0_3px_0_#7c3f00]"
          title="Girar cámara izquierda"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => rotateCamera(-0.28)}
          className="stumble-btn flex h-11 w-9 items-center justify-center rounded-l-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ffe047] to-[#f5a300] text-2xl font-black text-white shadow-[0_3px_0_#7c3f00]"
          title="Girar cámara derecha"
        >
          ›
        </button>
      </div>

      <div className="absolute bottom-14 right-[210px] z-20 flex flex-col items-center gap-4 sm:right-[234px]">
        <div className="relative">
          <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-white/80 bg-[#0f172a]/70 px-1.5 py-0.5 text-[10px] font-black text-white">
            LeftShift
          </span>
          <button
            type="button"
            onClick={() => shiftCameraY(3)}
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/80 bg-[#0f172a]/25 text-white backdrop-blur-xs active:scale-95"
            title="Subir cámara y capa de colocación"
          >
            <svg viewBox="0 0 28 28" className="h-7 w-7">
              <path d="M14 5 L23 15 H17 V23 H11 V15 H5 Z" fill="#ffffff" />
            </svg>
          </button>
        </div>

        <div className="relative">
          <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-white/80 bg-[#0f172a]/70 px-1.5 py-0.5 text-[10px] font-black text-white">
            LeftControl
          </span>
          <button
            type="button"
            onClick={() => shiftCameraY(-3)}
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/80 bg-[#0f172a]/25 text-white backdrop-blur-xs active:scale-95"
            title="Bajar cámara y capa de colocación"
          >
            <svg viewBox="0 0 28 28" className="h-7 w-7">
              <path d="M14 23 L23 13 H17 V5 H11 V13 H5 Z" fill="#ffffff" />
            </svg>
          </button>
        </div>
      </div>

      {/* Right Object Catalog Panel + Vertical Icon Tabs */}
      <div className="absolute bottom-0 right-0 top-0 z-30 flex">
        {/* Scrollable Item Cards Column */}
        <div className="flex h-full w-[136px] flex-col border-l-[3px] border-[#0a2356] bg-[#0b4bb3] shadow-[-4px_0_16px_rgba(0,0,0,0.3)] sm:w-[152px]">
          <div className="mx-1.5 mt-1.5 rounded-lg border-2 border-[#0a2356] bg-white py-1 text-center shadow-sm">
            <span className="text-sm font-black tracking-tight text-[#0f172a]">
              {WORKSHOP_TAB_META[activeTab].title}
            </span>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto px-1.5 py-2">
            {tabItems.map((item) => {
              const isSelected = selectedTool === item.kind;
              return (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => {
                    setSelectedTool(item.kind);
                    setSelectedBlockId(null);
                    sfx.click();
                  }}
                  className={`relative flex w-full flex-col overflow-hidden rounded-lg border-[3px] transition-transform active:scale-95 ${
                    isSelected
                      ? 'border-[#facc15] bg-gradient-to-b from-[#1e88e5] to-[#0d47a1] shadow-[0_0_10px_rgba(250,204,21,0.75)]'
                      : 'border-[#0a2356] bg-gradient-to-b from-[#1b74e4] to-[#0f4ea8] hover:border-[#60a5fa]'
                  }`}
                >
                  {/* Lightning bolt cost badge top-left */}
                  <div className="absolute left-0.5 top-0.5 z-10 flex items-center gap-0.5 rounded bg-[#0a2356]/80 px-1 py-0.5">
                    <LightningBoltIcon className="h-3.5 w-3.5" />
                    <span className="text-[11px] font-black leading-none text-white">{item.cost}</span>
                  </div>

                  {/* Cartoon 3D Icon */}
                  <div className="flex items-center justify-center pb-1 pt-2.5">
                    <WorkshopItemIcon kind={item.kind} className="h-12 w-14 drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]" />
                  </div>

                  {/* White label strip at bottom */}
                  <div className="w-full bg-white px-1 py-0.5 text-center">
                    <span className="block truncate text-[10px] font-black leading-tight text-[#0f172a]">
                      {item.name}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vertical Icon Tab Strip */}
        <div className="flex h-full w-[58px] flex-col gap-1 border-l-[3px] border-[#0a2356] bg-[#073486] p-1 sm:w-[64px]">
          {SIDE_TABS.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  const first = getItemsForWorkshopTab(tab)[0];
                  if (first) setSelectedTool(first.kind);
                  sfx.click();
                }}
                title={WORKSHOP_TAB_META[tab].title}
                className={`flex flex-1 flex-col items-center justify-center rounded-lg border-[3px] transition-all active:scale-95 ${
                  active
                    ? 'border-[#0f172a] bg-gradient-to-b from-[#ffe047] to-[#f5a300] shadow-[0_3px_0_#7c3f00]'
                    : 'border-[#082257] bg-gradient-to-b from-[#2092ff] to-[#0c56c8] hover:brightness-110'
                }`}
              >
                <WorkshopTabIcon tab={tab} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Live FPS Counter Bottom-Right (over panel border matching screenshot) */}
      <div className="pointer-events-none absolute bottom-1.5 right-2 z-40 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[11px] font-black text-[#f87171]">
        {fps} FPS
      </div>
    </div>
  );
}
