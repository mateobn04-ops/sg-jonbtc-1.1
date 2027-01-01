import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sfx } from './audio';
import {
  ABILITIES,
  ABILITY_SPRITE_CROPS,
  EMOTES,
  getAbilityById,
  getAbilityEffectiveCooldown,
  getEmoteById,
  getMapById,
  SKINS,
} from './catalog';
import { hasSuperscript, parseRichText } from './richText';
import {
  buildCharacterRig,
  buildCustomGlbCharacterRig,
  CharacterRig,
  LoadedGlbTemplate,
} from './characterMesh';
import { buildCustomMap } from './customMaps';
import { buildMap, MapBuildResult, MovingObstacle } from './maps';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  AbilityHudState,
  AbilityId,
  AnimId,
  BotRosterEntry,
  CustomMapDef,
  EmoteHudState,
  EmoteId,
  FootstepId,
  GroupMode,
  LocalNetState,
  MapId,
  MatchContext,
  MatchHudSnapshot,
  MatchResult,
  PlayerProfile,
  RoomPlayerState,
  TeamId,
} from './types';
import { DEFAULT_CONTROLS, formatKeyCode, generateShuffledBotRoster, mouseButtonToCode } from './storage';

const BOT_SKIN_TONES = ['#f6c39b', '#e2a478', '#d4a373', '#c68b59', '#b07d62', '#f3d2c1', '#60a5fa', '#4ade80', '#fbbf24', '#f472b6', '#c084fc', '#38bdf8'];
const BOT_BODY_COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#06b6d4', '#f97316', '#6366f1', '#14b8a6', '#e11d48', '#2563eb'];
const BOT_PANTS_COLORS = ['#1e3a8a', '#7f1d1d', '#14532d', '#78350f', '#581c87', '#831843', '#164e63', '#7c2d12', '#312e81', '#115e59', '#881337', '#1e40af'];
const BOT_SHOE_COLORS = ['#0f172a', '#1e293b', '#334155', '#475569', '#172554', '#14532d', '#451a03'];

interface RemoteActorState {
  uid: string;
  name: string;
  skinId: string;
  color: string;
  team?: TeamId;
  slotIndex: number;
  rig: CharacterRig;
  isCustomGlbRig?: boolean;
  nameplate: THREE.Sprite;
  emoteSprite: THREE.Sprite;
  emoteTimer: number;
  emoteMaxTimer: number;
  danceTimer: number;
  activeDanceAnim: AnimId | null;
  discoBallMesh: THREE.Mesh;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  grounded: boolean;
  diving: boolean;
  eliminated: boolean;
  qualified: boolean;
  invisible: boolean;
  shielded: boolean;
  discoBall: boolean;
  punchTimer: number;
  lastActionSeq: number;
  lastHitSeq: number;
  lastHitAppliedAt: number;
}

interface ActorState {
  id: number;
  name: string;
  isPlayer: boolean;
  skinId?: string;
  isCustomGlbRig?: boolean;
  team?: TeamId;
  rig: CharacterRig;
  nameplate: THREE.Sprite;
  emoteSprite: THREE.Sprite;
  emoteTimer: number;
  emoteMaxTimer: number;
  activeEmoteId: EmoteId | null;
  danceTimer: number;
  activeDanceAnim: AnimId | null;
  danceFreeMove: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  diving: boolean;
  diveTimer: number;
  diveUsedInAir: boolean;
  punchTimer: number;
  kickTimer: number;
  kickHitIds: Set<number>;
  kickHitRemoteUids: Set<string>;
  aiCombatCd: number;
  stunTimer: number;
  shieldTimer: number;
  invisTimer: number;
  discoBallTimer: number;
  discoBallMesh: THREE.Mesh;
  speedBoostTimer: number;
  spitUnderblockTimer: number;
  eliminated: boolean;
  qualified: boolean;
  finishTime: number;
  aiTargetX: number;
  aiDecisionTimer: number;
  aiSkill: number;
  aiAbilityTimer: number;
  footstepTimer: number;
  spawnPos: THREE.Vector3;
  lastCheckpointZ: number;
  extraJumps: number;
  history: { x: number; y: number; z: number; yaw: number; t: number }[];
  historyAccum: number;
}

interface RewindGhost {
  group: THREE.Group;
  materials: THREE.Material[];
  ring: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ExplosionEffect {
  group: THREE.Group;
  fireball: THREE.Mesh;
  fireballMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  boomSprite: THREE.Sprite;
  boomMat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
}

interface BananaTrap {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  ownerId: number;
  life: number;
}

interface DiceProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  dirX: number;
  dirZ: number;
  ownerId: number;
  powerScale: number;
  life: number;
  kind?: 'spit' | 'dice' | 'dice_2027' | 'bread';
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

let lilitaLoadPromise: Promise<FontFace[]> | null = null;
function ensureLilitaFont(): Promise<FontFace[]> | null {
  if (typeof document === 'undefined' || !('fonts' in document)) return null;
  if (!lilitaLoadPromise) {
    lilitaLoadPromise = document.fonts.load('400 36px "Lilita One"');
  }
  return lilitaLoadPromise;
}

function createNameplateSprite(
  name: string,
  isPlayer: boolean,
  team?: TeamId,
  opts?: {
    baseWorldHeight?: number;
    maxWorldWidth?: number;
    maxDisplayChars?: number;
  }
): THREE.Sprite {
  const display = name.trim() || 'Jugador';
  let segments = parseRichText(display);
  if (opts?.maxDisplayChars && opts.maxDisplayChars > 0) {
    let remaining = opts.maxDisplayChars;
    const clipped: typeof segments = [];
    for (const seg of segments) {
      if (remaining <= 0) break;
      if (seg.text.length <= remaining) {
        clipped.push(seg);
        remaining -= seg.text.length;
      } else {
        clipped.push({ ...seg, text: `${seg.text.slice(0, remaining)}…` });
        remaining = 0;
        break;
      }
    }
    if (clipped.length > 0) segments = clipped;
  }
  const useSup = hasSuperscript(segments);
  const fontSize = 36;
  const padX = 26;
  const canvasHeight = useSup ? 96 : 64;
  const fontFamily = '"Lilita One", "Fredoka", "Nunito", system-ui, sans-serif';

  const makeFont = (supLevel: number) => {
    const scale = supLevel > 0 ? Math.max(0.55, Math.pow(0.74, supLevel)) : 1;
    const size = Math.round(fontSize * scale);
    return `400 ${size}px ${fontFamily}`;
  };

  const defaultColor =
    team === 'blue'
      ? '#38bdf8'
      : team === 'red'
        ? '#f87171'
        : isPlayer
          ? '#fef08a'
          : '#ffffff';
  const baseY = useSup ? canvasHeight * 0.66 : canvasHeight / 2 + 2;

  const canvas = document.createElement('canvas');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);
  sprite.renderOrder = isPlayer ? 12 : 10;
  const baseWorldHeight = opts?.baseWorldHeight ?? (isPlayer ? 0.52 : 0.44);
  const maxWorldWidth = opts?.maxWorldWidth ?? 5.8;
  const worldHeight = useSup ? baseWorldHeight * (canvasHeight / 64) : baseWorldHeight;

  const draw = () => {
    const measureCtx = canvas.getContext('2d');
    const segWidths: number[] = [];
    let totalWidth = 0;

    for (const seg of segments) {
      let w = seg.text.length * 20;
      if (measureCtx) {
        measureCtx.font = makeFont(seg.supLevel);
        w = measureCtx.measureText(seg.text).width;
      }
      segWidths.push(w);
      totalWidth += w;
    }

    const rawWidth = Math.max(120, Math.ceil(totalWidth) + padX * 2);
    const canvasWidth = Math.min(1024, rawWidth);
    const scaleDown = rawWidth > 1024 ? 1024 / rawWidth : 1;

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);
      ctx.save();
      ctx.translate(canvasWidth / 2, baseY);
      ctx.scale(scaleDown, scaleDown);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;

      let cursorX = -totalWidth / 2;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const scale = seg.supLevel > 0 ? Math.max(0.55, Math.pow(0.74, seg.supLevel)) : 1;
        const yOffset = seg.supLevel > 0 ? -fontSize * 0.48 * seg.supLevel : 0;
        ctx.font = makeFont(seg.supLevel);
        ctx.lineWidth = Math.max(6, Math.round(9 * scale));
        ctx.strokeStyle = '#091431';
        ctx.strokeText(seg.text, cursorX, yOffset);
        ctx.fillStyle = seg.color || defaultColor;
        ctx.fillText(seg.text, cursorX, yOffset);
        cursorX += segWidths[i];
      }
      ctx.restore();
    }

    texture.needsUpdate = true;
    const aspect = canvasWidth / canvasHeight;
    const rawWorldW = worldHeight * aspect;
    if (rawWorldW > maxWorldWidth) {
      const ratio = maxWorldWidth / rawWorldW;
      sprite.scale.set(maxWorldWidth, worldHeight * ratio, 1);
    } else {
      sprite.scale.set(rawWorldW, worldHeight, 1);
    }
  };

  draw();

  if (typeof document !== 'undefined' && 'fonts' in document) {
    if (!document.fonts.check('400 36px "Lilita One"')) {
      let disposed = false;
      texture.addEventListener('dispose', () => {
        disposed = true;
      });
      const p = ensureLilitaFont();
      if (p) {
        p.then(() => {
          if (!disposed) draw();
        }).catch(() => {});
      }
    }
  }

  return sprite;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: MatchHudSnapshot) => void;
  onMatchFinish: (result: MatchResult) => void;
  onExitMatch?: () => void;
  onRequestCustomGlbSkin?: (skinId: string) => void;
}

export class StumbleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private destroyed = false;

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  // Active mode
  private mode: 'lobby' | 'customize' | 'profile' | 'match' = 'lobby';
  private profile: PlayerProfile;

  // Lobby / Customize hero
  private stageGroup = new THREE.Group();
  private heroRig: CharacterRig | null = null;
  private customGlbTemplate: LoadedGlbTemplate | null = null;
  private customGlbTemplates = new Map<string, LoadedGlbTemplate>();
  private requestedCustomGlbAt = new Map<string, number>();
  private heroYaw = 0;
  private previewShield = false;
  private previewAnimOverride: AnimId | null = null;
  private dragging = false;
  private lastPointerX = 0;
  private lobbyClouds: THREE.Group[] = [];
  private lobbyGeos: THREE.BufferGeometry[] = [];
  private lobbyMats: THREE.Material[] = [];
  private lobbyTexs: THREE.Texture[] = [];
  private lobbyStars: THREE.Points | null = null;
  private lobbySignMesh: THREE.Mesh | null = null;
  private lobbyLogoTex: THREE.Texture | null = null;
  private lobbyCrystals: Array<{ mesh: THREE.Object3D; baseY: number; phase: number; speed: number }> = [];
  private lobbyParticlesMesh: THREE.InstancedMesh | null = null;
  private lobbyNameplate: THREE.Sprite | null = null;
  private lobbyFireworkTimer = 0.25;
  private lobbyFwSeed = 0;
  private lobbyParticlesData: Array<{
    kind: 0 | 1;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    baseScale: number;
    phase: number;
    r: number;
    g: number;
    b: number;
  }> = [];
  private _fwMat4 = new THREE.Matrix4();
  private _fwPos = new THREE.Vector3();
  private _fwQuat = new THREE.Quaternion();
  private _fwEuler = new THREE.Euler();
  private _fwScale = new THREE.Vector3();
  private _fwCol = new THREE.Color();

  // Match state
  private matchGroup = new THREE.Group();
  private currentMap: MapBuildResult | null = null;
  private currentMapId: MapId = 'humble';
  private currentCustomMapDef: CustomMapDef | null = null;
  private currentContext: MatchContext = { type: 'quick' };
  private currentEventId?: string;
  private currentTournamentId?: string;
  private roundNumber = 1;
  private totalRounds = 1;
  private qualifyTarget = 8;
  private elimTarget = 15;
  private groupMode?: GroupMode;
  private actors: ActorState[] = [];
  private remoteActors = new Map<string, RemoteActorState>();
  private localNetUid: string | null = null;
  private onLocalNetState?: (state: LocalNetState) => void;
  private netSyncAccum = 0;
  private lastSentX = 9999;
  private lastSentY = 9999;
  private lastSentZ = 9999;
  private lastSentYaw = 9999;
  private lastSentElim = false;
  private lastSentQual = false;
  private lastSentInvis = false;
  private lastSentShield = false;
  private lastSentDisco = false;
  private lastSentActionSeq = 0;
  private localActionSeq = 0;
  private localActionKind: '' | 'emote' | 'ability' | 'combo' = '';
  private localActionId = '';
  private lastSentHitSeq = 0;
  private localHitSeq = 0;
  private localHitTargetUid = '';
  private localHitVx = 0;
  private localHitVy = 0;
  private localHitVz = 0;
  private localHitStun = 0;
  private batchingAbilityNet = false;
  private bananas: BananaTrap[] = [];
  private diceProjectiles: DiceProjectile[] = [];
  private particles: Particle[] = [];
  private rewindGhosts: RewindGhost[] = [];
  private explosions: ExplosionEffect[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.19, 0);
  private bananaGeo = new THREE.TorusGeometry(0.32, 0.11, 6, 12, Math.PI * 1.4);
  private bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
  private diceGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private diceMat!: THREE.MeshStandardMaterial;
  private dice2027Mat!: THREE.MeshStandardMaterial;
  private breadGeo = new THREE.BoxGeometry(0.62, 0.38, 0.38);
  private fireballGeo = new THREE.SphereGeometry(0.95, 14, 12);
  private shockwaveGeo = new THREE.RingGeometry(0.55, 1.05, 24);
  private boomTexture: THREE.CanvasTexture | null = null;
  private discoBallGeo = new THREE.SphereGeometry(0.76, 16, 12);
  private discoBallTex!: THREE.CanvasTexture;
  private discoBallMat!: THREE.MeshStandardMaterial;
  private discoBallGhostMat!: THREE.MeshStandardMaterial;
  private emoteTextures = new Map<EmoteId, THREE.CanvasTexture>();
  private abilityTextures = new Map<AbilityId, THREE.CanvasTexture>();
  private spriteSheetCache = new Map<string, HTMLImageElement>();

  private matchPhase: 'countdown' | 'playing' | 'finished' = 'countdown';
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private matchElapsed = 0;
  private timeRemaining = 90;
  private matchUseBots = true;
  private matchTargetTotal = 16;
  private paused = false;
  private cameraYaw = 0;
  private cameraShake = 0;
  private hitstopTimer = 0;
  private hitFlash = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private lastLaserTier = 0;
  private lavaSinkOnlyAnnounced = false;
  private abilitiesUsedCount = 0;
  private jumpsCount = 0;
  private emoteCooldowns: number[] = [0, 0, 0, 0];
  private emoteMaxCooldowns: number[] = [2.5, 2.5, 2.5, 2.5];
  private abilityCooldowns: number[] = [0, 0, 0, 0];
  private abilityMaxCooldowns: number[] = [6, 5, 7, 10];
  private combatPunchCd = 0;
  private combatKickCd = 0;
  private hudEmitAccum = 0;

  // Input state
  private heldKeys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private activeDragPointerId: number | null = null;
  private lastTime = performance.now();
  private totalTime = 0;

  constructor(container: HTMLElement, initialProfile: PlayerProfile, callbacks: EngineCallbacks) {
    this.container = container;
    this.profile = initialProfile;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialProfile.highQuality;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      52,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      260
    );

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.diceMat = new THREE.MeshStandardMaterial({
      map: this.textures.diceFace,
      roughness: 0.25,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
    });
    this.dice2027Mat = new THREE.MeshStandardMaterial({
      map: this.textures.diceFace,
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.75,
      emissive: 0xfacc15,
      emissiveIntensity: 0.65,
    });

    // Procedural faceted disco ball texture & materials
    const dbCanvas = document.createElement('canvas');
    dbCanvas.width = 256;
    dbCanvas.height = 128;
    const dbCtx = dbCanvas.getContext('2d');
    if (dbCtx) {
      dbCtx.fillStyle = '#0f172a';
      dbCtx.fillRect(0, 0, 256, 128);
      const tilePalette = [
        '#e2e8f0', '#f8fafc', '#38bdf8', '#7dd3fc',
        '#c084fc', '#f472b6', '#fde047', '#94a3b8',
      ];
      const cols = 16;
      const rows = 8;
      const tw = 256 / cols;
      const th = 128 / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = (r * 7 + c * 3 + Math.floor(Math.sin(r * 1.7 + c) * 2 + 2)) % tilePalette.length;
          dbCtx.fillStyle = tilePalette[idx];
          dbCtx.fillRect(c * tw + 1, r * th + 1, tw - 2, th - 2);
          dbCtx.fillStyle = 'rgba(255,255,255,0.45)';
          dbCtx.fillRect(c * tw + 2, r * th + 2, tw * 0.45, th * 0.35);
        }
      }
    }
    this.discoBallTex = new THREE.CanvasTexture(dbCanvas);
    this.discoBallTex.colorSpace = THREE.SRGBColorSpace;
    this.discoBallTex.needsUpdate = true;
    this.discoBallMat = new THREE.MeshStandardMaterial({
      map: this.discoBallTex,
      metalness: 0.85,
      roughness: 0.14,
      flatShading: true,
      emissive: 0x38bdf8,
      emissiveMap: this.discoBallTex,
      emissiveIntensity: 0.55,
    });
    this.discoBallGhostMat = new THREE.MeshStandardMaterial({
      map: this.discoBallTex,
      metalness: 0.65,
      roughness: 0.2,
      flatShading: true,
      emissive: 0x38bdf8,
      emissiveMap: this.discoBallTex,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });

    // 3-point balanced rig
    this.hemiLight = new THREE.HemisphereLight(0xcce7ff, 0x7c5a4a, 0.95);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4df, 1.55);
    this.keyLight.position.set(16, 26, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 28;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    this.rimLight.position.set(-14, 10, -18);
    this.scene.add(this.rimLight);

    this.scene.add(this.stageGroup);
    this.scene.add(this.matchGroup);

    this.buildLobbyEnvironment();
    this.rebuildHero();
    this.setMode('lobby');

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private createGradientSkyTexture(topHex: number, bottomHex: number): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#' + topHex.toString(16).padStart(6, '0'));
    g.addColorStop(0.58, '#' + bottomHex.toString(16).padStart(6, '0'));
    g.addColorStop(1, '#' + bottomHex.toString(16).padStart(6, '0'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private setSky(topHex: number, bottomHex: number, fogHex: number, near = 32, far = 140) {
    if (this.scene.background instanceof THREE.Texture) {
      this.scene.background.dispose();
    }
    this.scene.background = this.createGradientSkyTexture(topHex, bottomHex);
    this.scene.fog = new THREE.Fog(fogHex, near, far);
  }

  private lobbyBgTex: THREE.Texture | null = null;

  private updateBgCover(tex: THREE.Texture | null) {
    if (!tex) return;
    const img = tex.image as { width?: number; height?: number } | undefined;
    const imgW = img?.width || 1344;
    const imgH = img?.height || 756;
    const imgAspect = imgW / Math.max(1, imgH);
    const viewAspect = Math.max(0.2, this.camera.aspect || 16 / 9);
    if (viewAspect > imgAspect) {
      tex.repeat.set(1, imgAspect / viewAspect);
      tex.offset.set(0, (1 - imgAspect / viewAspect) / 2);
    } else {
      tex.repeat.set(viewAspect / imgAspect, 1);
      tex.offset.set((1 - viewAspect / imgAspect) / 2, 0);
    }
  }

  private disposeLobbyResources() {
    if (this.lobbyNameplate) {
      if (this.lobbyNameplate.parent) {
        this.lobbyNameplate.parent.remove(this.lobbyNameplate);
      }
      const mat = this.lobbyNameplate.material as THREE.SpriteMaterial;
      if (mat.map) mat.map.dispose();
      mat.dispose();
      this.lobbyNameplate = null;
    }
    this.lobbyStars = null;
    this.lobbySignMesh = null;
    this.lobbyCrystals = [];
    this.lobbyParticlesMesh = null;
    this.lobbyParticlesData = [];
    for (const g of this.lobbyGeos) g.dispose();
    for (const m of this.lobbyMats) m.dispose();
    for (const t of this.lobbyTexs) t.dispose();
    this.lobbyGeos = [];
    this.lobbyMats = [];
    this.lobbyTexs = [];
  }

  private createLobbyBackdropTexture(): THREE.Texture {
    const w = 1600;
    const h = 900;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    // Soft studio silver-white backdrop gradient matching reference image_41e05714.png
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#c8ccd2');
    baseGrad.addColorStop(0.55, '#e2e5ea');
    baseGrad.addColorStop(1, '#9ca3af');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.lobbyBgTex = tex;
    this.updateBgCover(tex);
    return tex;
  }

  private getLobbyLogoTexture(): THREE.Texture {
    if (this.lobbyLogoTex) return this.lobbyLogoTex;
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 1024, 512);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      // Synchronous crisp fallback while PNG bitmap decodes
      ctx.save();
      ctx.translate(512, 165);
      ctx.rotate(-0.045);
      ctx.font = '900 185px "Arial Black", Impact, sans-serif';
      ctx.lineWidth = 42;
      ctx.strokeStyle = '#000000';
      ctx.strokeText('STUMBLE', 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('STUMBLE', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(512, 360);
      ctx.rotate(-0.03);
      ctx.font = '900 215px "Arial Black", Impact, sans-serif';
      ctx.lineWidth = 48;
      ctx.strokeStyle = '#000000';
      ctx.strokeText('JONBTC', 0, 0);
      const grad = ctx.createLinearGradient(0, -100, 0, 100);
      grad.addColorStop(0, '#e879f9');
      grad.addColorStop(0.55, '#a855f7');
      grad.addColorStop(1, '#7e22ce');
      ctx.fillStyle = grad;
      ctx.fillText('JONBTC', 0, 0);
      ctx.restore();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;

    fetch('/assets/aistudio/menu_v2/stumble_jonbtc_logo.png')
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => (blob ? createImageBitmap(blob) : null))
      .then((bmp) => {
        if (!bmp || !this.lobbyLogoTex) return;
        const c2 = c.getContext('2d');
        if (c2) {
          c2.clearRect(0, 0, c.width, c.height);
          c2.drawImage(bmp, 0, 0, c.width, c.height);
        }
        bmp.close();
        this.lobbyLogoTex.needsUpdate = true;
      })
      .catch(() => {});

    this.lobbyLogoTex = tex;
    return tex;
  }

  private createQuartzCrystalGeometry(): THREE.BufferGeometry {
    // 6-sided asymmetric quartz shard prism with pointed pyramid cap
    const geo = new THREE.CylinderGeometry(0.42, 0.58, 1.35, 6, 1, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      if (y > 0.65) {
        pos.setY(i, 1.12);
        pos.setX(i, x * 0.08);
        pos.setZ(i, z * 0.08);
      } else if (y < -0.65) {
        pos.setY(i, -0.95);
        pos.setX(i, x * 0.25);
        pos.setZ(i, z * 0.25);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  private buildLobbyEnvironment() {
    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }
    this.disposeLobbyResources();
    this.lobbyClouds = [];

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // Build crisp glossy black & white chessboard texture matching image_41e05714.png
    const makeChessCanvasTex = (cellsX: number, cellsY: number, repX: number, repY: number) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 1024;
      const ctx = c.getContext('2d')!;
      const cw = 1024 / cellsX;
      const ch = 1024 / cellsY;
      for (let y = 0; y < cellsY; y++) {
        for (let x = 0; x < cellsX; x++) {
          const isLight = (x + y) % 2 === 0;
          ctx.fillStyle = isLight ? '#f4f4f6' : '#16181d';
          ctx.fillRect(x * cw, y * ch, cw, ch);
          ctx.strokeStyle = isLight ? 'rgba(190,196,204,0.4)' : 'rgba(5,7,10,0.65)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repX, repY);
      tex.anisotropy = maxAniso;
      this.lobbyTexs.push(tex);
      return tex;
    };

    // Floor: wide crisp glossy chessboard studio floor
    const floorTex = makeChessCanvasTex(4, 4, 6, 4.5);
    const floorGeo = new THREE.PlaneGeometry(24, 18);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.24,
      metalness: 0.06,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -0.02, -3.5);
    floorMesh.receiveShadow = true;
    this.stageGroup.add(floorMesh);
    this.lobbyGeos.push(floorGeo);
    this.lobbyMats.push(floorMat);

    // Subtle soft bright spotlight puddle right beneath hero feet (like reference image)
    const spotCanvas = document.createElement('canvas');
    spotCanvas.width = 256;
    spotCanvas.height = 256;
    const sctx = spotCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    sg.addColorStop(0, 'rgba(255,255,255,0.34)');
    sg.addColorStop(0.55, 'rgba(240,242,245,0.14)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 256, 256);
    const spotTex = new THREE.CanvasTexture(spotCanvas);
    spotTex.colorSpace = THREE.SRGBColorSpace;
    const glowGeo = new THREE.CircleGeometry(1.55, 48);
    const glowMat = new THREE.MeshBasicMaterial({
      map: spotTex,
      transparent: true,
      depthWrite: false,
    });
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(0, -0.004, 0.22);
    this.stageGroup.add(glowMesh);
    this.lobbyGeos.push(glowGeo);
    this.lobbyMats.push(glowMat);
    this.lobbyTexs.push(spotTex);

    // Contact shadow right under hero feet
    const shadowGeo = new THREE.CircleGeometry(14, 64);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.36 });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -0.008, 0.22);
    shadowMesh.receiveShadow = true;
    this.stageGroup.add(shadowMesh);
    this.lobbyGeos.push(shadowGeo);
    this.lobbyMats.push(shadowMat);

    // Back vertical checkered chess wall matching reference image_41e05714.png
    const wallTex = makeChessCanvasTex(4, 4, 5.5, 2.75);
    const wallGeo = new THREE.PlaneGeometry(24, 12);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.42,
      metalness: 0.04,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.set(0, 5.4, -7.2);
    wallMesh.receiveShadow = true;
    this.stageGroup.add(wallMesh);
    this.lobbyGeos.push(wallGeo);
    this.lobbyMats.push(wallMat);

    // Subtle side walls wrapping the studio so wide viewports never show empty edges
    const sideWallGeo = new THREE.PlaneGeometry(16, 12);
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(sideWallGeo, wallMat);
      sw.position.set(side * 10.6, 5.4, -1.2);
      sw.rotation.y = side * -Math.PI * 0.42;
      this.stageGroup.add(sw);
    }
    this.lobbyGeos.push(sideWallGeo);

    // Sculpted 3D chess piece materials: porcelain ivory & deep satin obsidian
    const ivoryMat = new THREE.MeshStandardMaterial({
      color: 0xeef0f3,
      roughness: 0.28,
      metalness: 0.05,
    });
    const ebonyMat = new THREE.MeshStandardMaterial({
      color: 0x1e2026,
      roughness: 0.30,
      metalness: 0.16,
    });
    this.lobbyMats.push(ivoryMat, ebonyMat);

    const addLobbyPiece = (
      x: number,
      z: number,
      kind: 'pawn' | 'rook' | 'knight' | 'bishop' | 'king',
      mat: THREE.Material,
      scale: number,
      rotY = 0
    ) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);

      const addMesh = (geo: THREE.BufferGeometry, py: number, px = 0, pz = 0, rx = 0, rz = 0) => {
        this.lobbyGeos.push(geo);
        const m = new THREE.Mesh(geo, mat);
        m.position.set(px, py, pz);
        m.rotation.set(rx, 0, rz);
        m.castShadow = true;
        m.receiveShadow = true;
        g.add(m);
        return m;
      };

      // Tiered base
      addMesh(new THREE.CylinderGeometry(0.68, 0.86, 0.34, 24), 0.17);
      addMesh(new THREE.CylinderGeometry(0.56, 0.68, 0.22, 24), 0.44);

      if (kind === 'pawn') {
        addMesh(new THREE.CylinderGeometry(0.28, 0.56, 1.25, 22), 1.15);
        addMesh(new THREE.TorusGeometry(0.38, 0.08, 10, 22), 1.78, 0, 0, Math.PI / 2);
        addMesh(new THREE.SphereGeometry(0.46, 22, 18), 2.22);
      } else if (kind === 'rook') {
        addMesh(new THREE.CylinderGeometry(0.46, 0.60, 1.8, 22), 1.4);
        addMesh(new THREE.CylinderGeometry(0.66, 0.52, 0.46, 22), 2.48);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          addMesh(
            new THREE.BoxGeometry(0.28, 0.36, 0.24),
            2.84,
            Math.cos(a) * 0.46,
            Math.sin(a) * 0.46
          );
        }
      } else if (kind === 'knight') {
        // Sculpted curved Staunton knight profile using ExtrudeGeometry
        const s = new THREE.Shape();
        s.moveTo(-0.48, 0);
        s.quadraticCurveTo(-0.56, 0.62, -0.32, 1.05);
        s.quadraticCurveTo(-0.18, 1.38, -0.45, 1.68); // chest curve
        s.lineTo(-0.76, 1.82); // jaw
        s.quadraticCurveTo(-0.88, 2.02, -0.66, 2.22); // snout
        s.lineTo(-0.24, 2.52); // bridge of nose
        s.lineTo(-0.08, 2.86); // ear tip
        s.quadraticCurveTo(0.18, 2.66, 0.36, 2.38); // mane crest
        s.quadraticCurveTo(0.64, 1.65, 0.56, 0.78); // arched back mane
        s.quadraticCurveTo(0.52, 0.35, 0.46, 0);
        s.closePath();
        const kGeo = new THREE.ExtrudeGeometry(s, {
          depth: 0.46,
          bevelEnabled: true,
          bevelThickness: 0.14,
          bevelSize: 0.12,
          bevelSegments: 4,
          curveSegments: 14,
        });
        kGeo.translate(0, 0.45, -0.23);
        addMesh(kGeo, 0);
      } else if (kind === 'bishop') {
        addMesh(new THREE.CylinderGeometry(0.30, 0.58, 1.85, 22), 1.42);
        addMesh(new THREE.TorusGeometry(0.42, 0.08, 10, 22), 2.34, 0, 0, Math.PI / 2);
        addMesh(new THREE.SphereGeometry(0.44, 22, 18), 2.75).scale.set(0.9, 1.28, 0.9);
        addMesh(new THREE.SphereGeometry(0.14, 14, 12), 3.38);
      } else {
        // King
        addMesh(new THREE.CylinderGeometry(0.36, 0.62, 2.25, 24), 1.62);
        addMesh(new THREE.TorusGeometry(0.50, 0.09, 10, 24), 2.72, 0, 0, Math.PI / 2);
        addMesh(new THREE.CylinderGeometry(0.62, 0.38, 0.56, 24), 3.06);
        addMesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), 3.68);
        addMesh(new THREE.BoxGeometry(0.54, 0.16, 0.16), 3.74);
      }

      this.stageGroup.add(g);
    };

    // Exact chess piece placement matching reference image_41e05714.png:
    // Left side: dark pawn far left, white pawn foreground-left, tall white king + bishop behind STUMBLE
    addLobbyPiece(-4.45, -3.75, 'pawn', ebonyMat, 0.80);
    addLobbyPiece(-3.18, -3.15, 'pawn', ivoryMat, 0.78);
    addLobbyPiece(-2.55, -4.55, 'king', ivoryMat, 0.96);
    addLobbyPiece(-1.95, -5.25, 'bishop', ivoryMat, 0.86);
    // Right side: tall black king behind C, sculpted black knight facing left, black rook far right
    addLobbyPiece(2.65, -4.65, 'king', ebonyMat, 0.96);
    addLobbyPiece(3.48, -3.65, 'knight', ebonyMat, 0.82, 0.25);
    addLobbyPiece(4.42, -3.85, 'rook', ebonyMat, 0.88);

    // HUGE STUMBLE JONBTC Logo Plane right behind hero character (matching image_41e05714.png)
    const logoTex = this.getLobbyLogoTexture();
    const logoGeo = new THREE.PlaneGeometry(5.85, 2.92);
    const logoMat = new THREE.MeshBasicMaterial({
      map: logoTex,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const logoMesh = new THREE.Mesh(logoGeo, logoMat);
    logoMesh.position.set(0, 1.42, -1.75);
    logoMesh.renderOrder = 6;
    this.stageGroup.add(logoMesh);
    this.lobbySignMesh = logoMesh;
    this.lobbyGeos.push(logoGeo);
    this.lobbyMats.push(logoMat);

    if (this.heroRig) {
      this.heroRig.root.position.set(0, 0, 0.28);
      this.stageGroup.add(this.heroRig.root);
    }
    this.updateLobbyNameplate();
  }

  private spawnLobbyFireworkBurst(cx: number, cy: number, cz: number) {
    const palette = [
      [1.0, 0.86, 0.18], // Gold
      [0.96, 0.35, 0.72], // Neon pink
      [0.24, 0.86, 0.98], // Cyan
      [0.72, 0.44, 1.0], // Festive purple
      [0.35, 0.96, 0.58], // Mint
    ];
    this.lobbyFwSeed = (this.lobbyFwSeed + 1) % palette.length;
    const c1 = palette[this.lobbyFwSeed];
    const c2 = palette[(this.lobbyFwSeed + 2) % palette.length];
    let spawned = 0;
    const target = 36;
    for (let i = 70; i < this.lobbyParticlesData.length && spawned < target; i++) {
      const p = this.lobbyParticlesData[i];
      if (p.life > 0) continue;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.6 + Math.random() * 2.1;
      p.x = cx;
      p.y = cy;
      p.z = cz;
      p.vx = Math.sin(phi) * Math.cos(theta) * speed;
      p.vy = Math.cos(phi) * speed * 0.9 + 0.6;
      p.vz = Math.sin(phi) * Math.sin(theta) * speed * 0.5;
      p.maxLife = 1.05 + Math.random() * 0.55;
      p.life = p.maxLife;
      p.baseScale = 0.8 + Math.random() * 0.65;
      const col = spawned % 3 === 0 ? c2 : c1;
      p.r = col[0];
      p.g = col[1];
      p.b = col[2];
      spawned++;
    }
  }

  private createCustomizeBackdropTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1280;
    c.height = 720;
    const ctx = c.getContext('2d')!;

    // Clean bright sky-blue studio backdrop matching Personalizar & Perfil reference screenshots
    const vert = ctx.createLinearGradient(0, 0, 0, 720);
    vert.addColorStop(0, '#3b73d8');
    vert.addColorStop(0.28, '#5eb7f5');
    vert.addColorStop(0.66, '#7ce0ff');
    vert.addColorStop(1, '#32a8f0');
    ctx.fillStyle = vert;
    ctx.fillRect(0, 0, 1280, 720);

    // Soft bright floor spotlight behind character
    const rad = ctx.createRadialGradient(640, 445, 30, 640, 445, 420);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    rad.addColorStop(0.45, 'rgba(186, 240, 255, 0.22)');
    rad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 1280, 720);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private buildCustomizePedestal() {
    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }
    this.disposeLobbyResources();

    // Clean translucent studio floor shadow plane matching reference screenshots
    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(14, 48),
      new THREE.ShadowMaterial({ opacity: 0.22 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -0.01, 0);
    floorMesh.receiveShadow = true;
    this.stageGroup.add(floorMesh);

    if (this.heroRig) {
      this.heroRig.root.position.set(this.mode === 'profile' ? -1.35 : -0.35, 0, 0);
      this.stageGroup.add(this.heroRig.root);
    }
  }

  public updateLobbyNameplate() {
    if (this.lobbyNameplate) {
      if (this.lobbyNameplate.parent) {
        this.lobbyNameplate.parent.remove(this.lobbyNameplate);
      }
      const mat = this.lobbyNameplate.material as THREE.SpriteMaterial;
      if (mat.map) mat.map.dispose();
      mat.dispose();
      this.lobbyNameplate = null;
    }

    // Clean lobby center matching image_4fadcc3b.png (name is shown in top-left header bar)
    return;
  }

  public updatePlayerNameplate() {
    this.updateLobbyNameplate();

    if (this.mode === 'match' && this.actors.length > 0 && this.actors[0]) {
      const playerActor = this.actors[0];
      if (playerActor.isPlayer) {
        if (playerActor.nameplate) {
          this.matchGroup.remove(playerActor.nameplate);
          const mat = playerActor.nameplate.material as THREE.SpriteMaterial;
          if (mat.map) mat.map.dispose();
          mat.dispose();
        }
        const newNp = createNameplateSprite(this.profile.name, true, playerActor.team);
        newNp.position.set(playerActor.pos.x, playerActor.pos.y + 2.55, playerActor.pos.z);
        this.matchGroup.add(newNp);
        playerActor.nameplate = newNp;
        playerActor.name = this.profile.name;
      }
    }
  }

  public updateProfile(profile: PlayerProfile) {
    const nameChanged = profile.name !== this.profile.name;
    const skinChanged =
      profile.equippedSkin !== this.profile.equippedSkin ||
      profile.equippedColor !== this.profile.equippedColor;
    this.profile = profile;
    sfx.setMuted(profile.muted);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && profile.highQuality;
    if (skinChanged) {
      this.rebuildHero();
    }
    if (nameChanged) {
      this.updatePlayerNameplate();
    }
  }

  public setPreviewShield(active: boolean) {
    this.previewShield = active;
  }

  public setPreviewAnim(anim: AnimId | null) {
    this.previewAnimOverride = anim;
  }

  private disposeRig(rig: CharacterRig) {
    rig.dispose?.();
    rig.materials.forEach((m) => m.dispose());
  }

  public registerCustomGlbTemplate(skinId: string, template: LoadedGlbTemplate) {
    if (!skinId) return;
    this.customGlbTemplates.set(skinId, template);
    this.requestedCustomGlbAt.delete(skinId);
    if (this.customGlbTemplate?.id === skinId) {
      this.customGlbTemplate = template;
    }
    // Hot-swap any active remote rivals or local bots wearing this .glb skin
    if (this.mode === 'match') {
      for (const ra of this.remoteActors.values()) {
        if (ra.skinId === skinId) {
          this.swapRemoteActorRig(ra, buildCustomGlbCharacterRig(template, this.textures.contactShadow));
          ra.isCustomGlbRig = true;
        }
      }
      const anyBotHasGlb = this.actors.some((a) => !a.isPlayer && a.isCustomGlbRig);
      let botIdx = 0;
      for (const a of this.actors) {
        if (a.isPlayer) continue;
        const shouldHotAssign = !anyBotHasGlb && botIdx % 5 !== 4;
        if (a.skinId === skinId || shouldHotAssign) {
          a.skinId = skinId;
          a.isCustomGlbRig = true;
          this.swapActorRig(a, buildCustomGlbCharacterRig(template, this.textures.contactShadow));
        }
        botIdx++;
      }
    }
  }

  private swapActorRig(actor: ActorState, newRig: CharacterRig) {
    const oldRoot = actor.rig.root;
    const oldPos = oldRoot.position.clone();
    const oldRotY = oldRoot.rotation.y;
    const oldScale = oldRoot.scale.clone();
    const oldVis = oldRoot.visible;
    this.matchGroup.remove(oldRoot);
    this.disposeRig(actor.rig);

    newRig.root.position.copy(oldPos);
    newRig.root.rotation.y = oldRotY;
    newRig.root.scale.copy(oldScale);
    newRig.root.visible = oldVis;
    this.matchGroup.add(newRig.root);
    actor.rig = newRig;
  }

  private swapRemoteActorRig(ra: RemoteActorState, newRig: CharacterRig) {
    const oldRoot = ra.rig.root;
    const oldPos = oldRoot.position.clone();
    const oldRotY = oldRoot.rotation.y;
    const oldScale = oldRoot.scale.clone();
    const oldVis = oldRoot.visible;
    this.matchGroup.remove(oldRoot);
    this.disposeRig(ra.rig);

    newRig.root.position.copy(oldPos);
    newRig.root.rotation.y = oldRotY;
    newRig.root.scale.copy(oldScale);
    newRig.root.visible = oldVis;
    this.matchGroup.add(newRig.root);
    ra.rig = newRig;
  }

  private hasCustomGlbTemplate(skinId: string): boolean {
    if (!skinId) return false;
    return Boolean(
      this.customGlbTemplates.get(skinId) ||
      (this.customGlbTemplate?.id === skinId ? this.customGlbTemplate : undefined)
    );
  }

  private requestCustomGlbIfNeeded(skinId: string) {
    if (!skinId || !skinId.startsWith('glb_') || this.hasCustomGlbTemplate(skinId)) return;
    const now = Date.now();
    const lastReq = this.requestedCustomGlbAt.get(skinId) || 0;
    if (now - lastReq < 3200) return;
    this.requestedCustomGlbAt.set(skinId, now);
    this.callbacks.onRequestCustomGlbSkin?.(skinId);
  }

  private buildRemoteRig(skinId: string, color: string, slotIndex: number): { rig: CharacterRig; isCustomGlbRig: boolean } {
    if (skinId) {
      const tpl =
        this.customGlbTemplates.get(skinId) ||
        (this.customGlbTemplate?.id === skinId ? this.customGlbTemplate : undefined);
      if (tpl) {
        return { rig: buildCustomGlbCharacterRig(tpl, this.textures.contactShadow), isCustomGlbRig: true };
      }
      if (skinId.startsWith('glb_')) {
        this.requestCustomGlbIfNeeded(skinId);
      }
    }
    const botTone = BOT_SKIN_TONES[(slotIndex + 3) % BOT_SKIN_TONES.length] || '#f6c39b';
    const botBody = BOT_BODY_COLORS[(slotIndex * 3) % BOT_BODY_COLORS.length] || '#3b82f6';
    const botPants = BOT_PANTS_COLORS[(slotIndex * 5) % BOT_PANTS_COLORS.length] || '#1e3a8a';
    const botShoe = BOT_SHOE_COLORS[(slotIndex * 7) % BOT_SHOE_COLORS.length] || '#0f172a';
    return {
      rig: buildCharacterRig(
        skinId || '',
        color || botTone,
        botBody,
        botPants,
        botShoe,
        this.textures.chickenBadge,
        this.textures.contactShadow
      ),
      isCustomGlbRig: false,
    };
  }

  public setCustomGlbTemplate(template: LoadedGlbTemplate | null) {
    this.customGlbTemplate = template;
    if (template) {
      this.customGlbTemplates.set(template.id, template);
      this.requestedCustomGlbAt.delete(template.id);
    }
    this.rebuildHero();
    // If a match is currently running, swap the local player's rig immediately
    if (this.mode === 'match' && this.actors.length > 0 && this.actors[0].isPlayer) {
      const player = this.actors[0];
      const newRig = template
        ? buildCustomGlbCharacterRig(template, this.textures.contactShadow)
        : buildCharacterRig(
            this.profile.equippedSkin,
            this.profile.equippedColor,
            null,
            null,
            null,
            this.textures.chickenBadge,
            this.textures.contactShadow
          );
      player.skinId = template ? template.id : this.profile.equippedSkin;
      player.isCustomGlbRig = Boolean(template);
      this.swapActorRig(player, newRig);
    }
    if (template && this.mode === 'match') {
      for (const ra of this.remoteActors.values()) {
        if (ra.skinId === template.id) {
          this.swapRemoteActorRig(ra, buildCustomGlbCharacterRig(template, this.textures.contactShadow));
          ra.isCustomGlbRig = true;
        }
      }
    }
  }

  private rebuildHero() {
    if (this.heroRig) {
      this.stageGroup.remove(this.heroRig.root);
      this.disposeRig(this.heroRig);
    }
    this.heroRig = this.customGlbTemplate
      ? buildCustomGlbCharacterRig(this.customGlbTemplate, this.textures.contactShadow)
      : buildCharacterRig(
          this.profile.equippedSkin,
          this.profile.equippedColor,
          null,
          null,
          null,
          this.textures.chickenBadge,
          this.textures.contactShadow
        );
    this.heroRig.root.position.set(
      this.mode === 'profile' ? -1.35 : this.mode === 'customize' ? -0.35 : 0,
      0,
      this.mode === 'lobby' ? 0.15 : 0
    );
    this.heroRig.root.scale.setScalar(
      this.mode === 'lobby' ? 0.84 : this.mode === 'customize' || this.mode === 'profile' ? 1.08 : 1.0
    );
    this.stageGroup.add(this.heroRig.root);
  }

  public setMode(newMode: 'lobby' | 'customize' | 'profile' | 'match') {
    this.mode = newMode;
    this.heldKeys.clear();
    this.paused = false;

    if (newMode === 'lobby') {
      this.matchGroup.visible = false;
      this.stageGroup.visible = true;
      this.buildLobbyEnvironment();
      if (this.heroRig) {
        this.heroRig.root.position.set(0, 0.0, 0.28);
        this.heroRig.root.scale.setScalar(0.84);
      }
      this.heroYaw = 0;
      this.previewShield = false;
      this.previewAnimOverride = null;
      if (this.scene.background instanceof THREE.Texture) {
        this.scene.background.dispose();
      }
      this.scene.background = this.createLobbyBackdropTexture();
      this.scene.fog = new THREE.Fog(0xd8dce2, 12, 30);
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x475569);
      this.hemiLight.intensity = 0.98;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 1.18;
      this.keyLight.position.set(2.8, 8.8, 9.5);
      this.rimLight.color.setHex(0xe2e8f0);
      this.rimLight.intensity = 0.36;
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0, 1.24, 5.15);
      this.camera.lookAt(0, 1.16, 0);
    } else if (newMode === 'customize' || newMode === 'profile') {
      if (this.lobbyNameplate) {
        this.lobbyNameplate.visible = false;
      }
      this.matchGroup.visible = false;
      this.stageGroup.visible = true;
      this.buildCustomizePedestal();
      if (this.heroRig) {
        this.heroRig.root.position.set(newMode === 'profile' ? -1.35 : -0.35, 0, 0);
        this.heroRig.root.scale.setScalar(newMode === 'profile' ? 1.12 : 1.06);
      }
      this.heroYaw = newMode === 'profile' ? 0.32 : 0.22;
      if (this.scene.background instanceof THREE.Texture) {
        this.scene.background.dispose();
      }
      this.scene.background = this.createCustomizeBackdropTexture();
      this.scene.fog = null;
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x38bdf8);
      this.hemiLight.intensity = 1.38;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 1.6;
      this.keyLight.position.set(3.5, 9, 10);
      this.rimLight.color.setHex(0xbae6fd);
      this.rimLight.intensity = 0.7;
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(0, 1.38, 5.2);
      this.camera.lookAt(0, 0.96, 0);
    } else {
      if (this.lobbyNameplate) {
        this.lobbyNameplate.visible = false;
      }
      this.stageGroup.visible = false;
      this.matchGroup.visible = true;
    }
  }

  public startMatch(
    mapId: MapId,
    context: MatchContext,
    opts?: {
      themeOverride?: 'sushi' | 'christmas' | 'infected' | 'newyear' | 'chess';
      roundNumber?: number;
      totalRounds?: number;
      eventId?: string;
      tournamentId?: string;
      playerCount?: number;
      qualifyCount?: number;
      elimTarget?: number;
      useBots?: boolean;
      groupMode?: GroupMode;
      localUid?: string;
      localSlotIndex?: number;
      roomPlayers?: RoomPlayerState[];
      botRoster?: BotRosterEntry[];
      onLocalNetState?: (state: LocalNetState) => void;
      customMap?: CustomMapDef;
    }
  ) {
    this.clearMatch();
    this.currentMapId = mapId;
    this.currentCustomMapDef = opts?.customMap ?? null;
    this.currentContext = context;
    this.currentEventId = opts?.eventId;
    this.currentTournamentId = opts?.tournamentId;
    this.roundNumber = opts?.roundNumber || 1;
    this.totalRounds = opts?.totalRounds || 1;
    this.groupMode = context.type === 'group' ? opts?.groupMode || context.mode : undefined;
    this.localNetUid = opts?.localUid || null;
    this.onLocalNetState = opts?.onLocalNetState;
    this.netSyncAccum = 0;
    this.lastSentElim = false;
    this.lastSentQual = false;
    this.lastSentInvis = false;

    const mapDef = getMapById(mapId);
    const mapBuild = opts?.customMap
      ? buildCustomMap(opts.customMap, this.textures)
      : buildMap(mapId, this.textures, opts?.themeOverride);
    this.currentMap = mapBuild;
    this.matchGroup.add(mapBuild.group);

    this.setSky(mapBuild.skyTop, mapBuild.skyBottom, mapBuild.fogColor, mapBuild.fogNear, mapBuild.fogFar);
    this.hemiLight.color.setHex(mapBuild.ambientSky);
    this.hemiLight.groundColor.setHex(mapBuild.ambientGround);
    this.hemiLight.intensity = 0.95;
    this.keyLight.color.setHex(mapBuild.keyColor);
    this.keyLight.intensity = 1.5;

    // Spawn contenders honoring custom Grupo / Play 32-player round settings
    const remotePlayers = (opts?.roomPlayers || []).filter(
      (rp) => rp.uid && rp.uid !== this.localNetUid
    );
    const useBots = opts?.useBots !== undefined ? opts.useBots : true;
    const targetTotal = Math.max(1, Math.min(32, opts?.playerCount || 16));
    this.matchUseBots = useBots;
    this.matchTargetTotal = targetTotal;
    const localPlusBots = useBots
      ? Math.max(1, targetTotal - remotePlayers.length)
      : 1;
    const finalTotal = localPlusBots + remotePlayers.length;
    this.qualifyTarget = opts?.qualifyCount ?? Math.min(mapDef.qualifyCount, Math.max(1, finalTotal - 1));
    this.elimTarget = opts?.elimTarget ?? Math.max(1, finalTotal - 1);

    this.actors = [];
    const botCount = Math.max(0, localPlusBots - 1);
    const takenNames = [
      this.profile.name,
      ...remotePlayers.map((rp) => rp.name),
    ];
    const generatedBots = generateShuffledBotRoster(
      botCount,
      takenNames,
      SKINS.map((s) => s.id)
    );
    const usedNames = new Set<string>(takenNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
    const finalBots: BotRosterEntry[] = [];
    for (let b = 0; b < botCount; b++) {
      const provided = opts?.botRoster?.[b];
      if (provided && provided.name.trim() && !usedNames.has(provided.name.trim().toLowerCase())) {
        const cleanSkin = SKINS.some((s) => s.id === provided.skinId)
          ? provided.skinId
          : generatedBots[b].skinId;
        usedNames.add(provided.name.trim().toLowerCase());
        finalBots.push({ name: provided.name.trim(), skinId: cleanSkin });
      } else {
        finalBots.push(generatedBots[b]);
      }
    }

    const localSlot = opts?.localSlotIndex ?? 0;
    const takenSlots = new Set<number>([localSlot, ...remotePlayers.map((rp) => rp.slotIndex || 0)]);
    const freeSlots: number[] = [];
    for (let s = 0; s < Math.max(32, finalTotal); s++) {
      if (!takenSlots.has(s)) freeSlots.push(s);
    }

    const glbPoolMap = new Map<string, LoadedGlbTemplate>(this.customGlbTemplates);
    if (this.customGlbTemplate && !glbPoolMap.has(this.customGlbTemplate.id)) {
      glbPoolMap.set(this.customGlbTemplate.id, this.customGlbTemplate);
    }
    const shuffledGlbPool = Array.from(glbPoolMap.values()).sort(() => Math.random() - 0.5);

    for (let i = 0; i < localPlusBots; i++) {
      const isPlayer = i === 0;
      const spawnIdx = isPlayer
        ? localSlot
        : (freeSlots[i - 1] ?? i);
      const team: TeamId | undefined =
        this.groupMode === 'teams'
          ? isPlayer && localSlot % 2 === 1
            ? 'red'
            : spawnIdx % 2 === 0
              ? 'blue'
              : 'red'
          : undefined;
      const botEntry = isPlayer ? null : finalBots[i - 1];
      const actorName = isPlayer ? this.profile.name : (botEntry?.name || `Bot${i}`);
      const botIdx = i - 1;
      const useBotGlb =
        !isPlayer &&
        shuffledGlbPool.length > 0 &&
        (shuffledGlbPool.length >= 2 ? botIdx % 5 !== 4 : botIdx % 4 !== 3);
      const botGlbTpl = useBotGlb
        ? shuffledGlbPool[botIdx % shuffledGlbPool.length]
        : null;
      const skinId = isPlayer
        ? this.profile.equippedSkin
        : botGlbTpl
          ? botGlbTpl.id
          : (botEntry?.skinId || SKINS[Math.floor(Math.random() * SKINS.length)]?.id || '');
      const botTone = BOT_SKIN_TONES[i % BOT_SKIN_TONES.length] || '#f6c39b';
      const botBody = BOT_BODY_COLORS[(i * 3) % BOT_BODY_COLORS.length] || '#3b82f6';
      const botPants = BOT_PANTS_COLORS[(i * 5) % BOT_PANTS_COLORS.length] || '#1e3a8a';
      const botShoe = BOT_SHOE_COLORS[(i * 7) % BOT_SHOE_COLORS.length] || '#0f172a';
      const isCustomGlbRig = Boolean(
        (isPlayer && this.customGlbTemplate) || botGlbTpl
      );
      const rig =
        isPlayer && this.customGlbTemplate
          ? buildCustomGlbCharacterRig(this.customGlbTemplate, this.textures.contactShadow)
          : botGlbTpl
            ? buildCustomGlbCharacterRig(botGlbTpl, this.textures.contactShadow)
            : buildCharacterRig(
                skinId,
                isPlayer ? this.profile.equippedColor : botTone,
                isPlayer ? null : botBody,
                isPlayer ? null : botPants,
                isPlayer ? null : botShoe,
                this.textures.chickenBadge,
                this.textures.contactShadow
              );
      const spList = mapBuild.spawnPoints;
      const baseSp = spList[spawnIdx % spList.length] || new THREE.Vector3(0, 1, 0);
      const wave = Math.floor(spawnIdx / Math.max(1, spList.length));
      const sp = baseSp.clone();
      if (wave > 0) {
        if (mapBuild.isRace) {
          sp.x += (spawnIdx % 2 === 0 ? 1 : -1) * 0.7;
          sp.z += wave * 1.45;
        } else {
          sp.x *= 0.62;
          sp.z *= 0.62;
        }
      }
      rig.root.position.copy(sp);
      // Face toward finish (-Z)
      const startYaw = mapBuild.isRace ? Math.PI : Math.atan2(-sp.x, -sp.z);
      rig.root.rotation.y = startYaw;
      this.matchGroup.add(rig.root);

      const nameplate = createNameplateSprite(actorName, isPlayer, team);
      nameplate.position.set(sp.x, sp.y + 2.55, sp.z);
      this.matchGroup.add(nameplate);

      const emoteMat = new THREE.SpriteMaterial({
        map: this.getEmoteTexture('ghost_b'),
        transparent: true,
        depthWrite: false,
      });
      const emoteSprite = new THREE.Sprite(emoteMat);
      emoteSprite.position.set(sp.x, sp.y + 3.5, sp.z);
      emoteSprite.scale.set(1.35, 1.35, 1);
      emoteSprite.visible = false;
      this.matchGroup.add(emoteSprite);

      const discoBallMesh = new THREE.Mesh(this.discoBallGeo, this.discoBallMat);
      discoBallMesh.position.set(sp.x, sp.y + 0.76, sp.z);
      discoBallMesh.castShadow = true;
      discoBallMesh.visible = false;
      this.matchGroup.add(discoBallMesh);

      this.actors.push({
        id: i,
        name: actorName,
        isPlayer,
        skinId,
        isCustomGlbRig,
        team,
        rig,
        nameplate,
        emoteSprite,
        emoteTimer: 0,
        emoteMaxTimer: 2.6,
        activeEmoteId: null,
        danceTimer: 0,
        activeDanceAnim: null,
        danceFreeMove: false,
        pos: sp.clone(),
        vel: new THREE.Vector3(),
        yaw: startYaw,
        grounded: true,
        coyoteTimer: 0.12,
        jumpBuffer: 0,
        diving: false,
        diveTimer: 0,
        diveUsedInAir: false,
        punchTimer: 0,
        kickTimer: 0,
        kickHitIds: new Set<number>(),
        kickHitRemoteUids: new Set<string>(),
        aiCombatCd: 1.5 + Math.random() * 2.5,
        stunTimer: 0,
        shieldTimer: 0,
        invisTimer: 0,
        discoBallTimer: 0,
        discoBallMesh,
        speedBoostTimer: 0,
        spitUnderblockTimer: 0,
        eliminated: false,
        qualified: false,
        finishTime: 0,
        aiTargetX: (Math.random() - 0.5) * 9,
        aiDecisionTimer: 0.12 + Math.random() * 0.2,
        aiSkill: context.type === 'ranked' ? 0.95 + Math.random() * 0.05 : 0.90 + Math.random() * 0.10,
        aiAbilityTimer: 2 + Math.random() * 4,
        footstepTimer: 0,
        spawnPos: sp.clone(),
        lastCheckpointZ: sp.z,
        extraJumps: 0,
        history: [{ x: sp.x, y: sp.y, z: sp.z, yaw: startYaw, t: 0 }],
        historyAccum: 0,
      });
    }

    // Initialize independent cooldowns for Gestos (visual) and Habilidades (playable)
    this.emoteMaxCooldowns = this.profile.equippedEmotes.map((id) => getEmoteById(id).cooldown);
    this.emoteCooldowns = [0, 0, 0, 0];
    this.abilityMaxCooldowns = this.profile.equippedAbilities.map((id) =>
      getAbilityEffectiveCooldown(id, this.profile.abilityLevels[id] || 1)
    );
    this.abilityCooldowns = [0, 0, 0, 0];
    this.combatPunchCd = 0;
    this.combatKickCd = 0;
    this.abilitiesUsedCount = 0;
    this.jumpsCount = 0;

    this.matchPhase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.matchElapsed = 0;
    this.timeRemaining = this.currentCustomMapDef ? 600 : mapDef.durationSec;
    this.paused = false;
    this.cameraYaw = 0;
    this.cameraShake = 0;
    this.hitFlash = 0;
    this.statusBanner = null;
    this.statusBannerTimer = 0;
    this.lastLaserTier = 0;
    this.lavaSinkOnlyAnnounced = false;

    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();

    // Immediately position camera behind player so Ranked & matches frame cleanly on frame 1
    const p0 = this.actors[0];
    if (p0) {
      const dist = mapBuild.isRace ? 9.6 : 12.2;
      const height = mapBuild.isRace ? 5.6 : 7.8;
      this.camera.position.set(p0.pos.x, Math.max(2.2, p0.pos.y + height), p0.pos.z + dist);
      this.camera.lookAt(p0.pos.x, p0.pos.y + 1.5, p0.pos.z - (mapBuild.isRace ? 1.5 : 0));
    }

    this.setMode('match');
    if (this.localNetUid && remotePlayers.length > 0) {
      this.syncRemotePlayers(remotePlayers, this.localNetUid);
    }
    this.emitHud();
  }

  public syncRemotePlayers(players: RoomPlayerState[], localUid: string) {
    if (this.mode !== 'match' || !this.currentMap) return;
    const activeIds = new Set<string>();
    const nowMs = Date.now();
    for (const rp of players) {
      if (!rp.uid || rp.uid === localUid) continue;
      if (rp.updatedAtMs && rp.updatedAtMs > 0 && nowMs - rp.updatedAtMs > 15000) continue;
      activeIds.add(rp.uid);
      const team: TeamId | undefined =
        this.groupMode === 'teams'
          ? rp.team === 'red'
            ? 'red'
            : 'blue'
          : undefined;
      const existing = this.remoteActors.get(rp.uid);
      if (existing) {
        const hasTpl = this.hasCustomGlbTemplate(rp.skinId || '');
        if (
          existing.skinId !== rp.skinId ||
          existing.color !== rp.color ||
          (hasTpl && !existing.isCustomGlbRig)
        ) {
          existing.skinId = rp.skinId;
          existing.color = rp.color;
          const built = this.buildRemoteRig(rp.skinId || '', rp.color || '', rp.slotIndex || 0);
          existing.isCustomGlbRig = built.isCustomGlbRig;
          this.swapRemoteActorRig(existing, built.rig);
        } else if (!hasTpl && rp.skinId?.startsWith('glb_')) {
          this.requestCustomGlbIfNeeded(rp.skinId);
        }
        existing.targetPos.set(rp.x, rp.y, rp.z);
        existing.targetYaw = rp.yaw;
        existing.grounded = rp.grounded;
        existing.diving = rp.diving;
        existing.eliminated = rp.eliminated;
        existing.qualified = rp.qualified;
        existing.invisible = Boolean(rp.invisible);
        existing.shielded = Boolean(rp.shielded);
        existing.discoBall = Boolean(rp.discoBall);
        const incomingSeq = Math.max(0, Math.round(Number(rp.actionSeq) || 0));
        if (incomingSeq !== existing.lastActionSeq && incomingSeq > 0) {
          existing.lastActionSeq = incomingSeq;
          if (
            (rp.actionKind === 'emote' || rp.actionKind === 'ability' || rp.actionKind === 'combo') &&
            rp.actionId
          ) {
            this.executeRemoteAction(existing, rp.actionKind, rp.actionId);
          }
        }
        const incomingHitSeq = Math.max(0, Math.round(Number(rp.hitSeq) || 0));
        if (
          incomingHitSeq > 0 &&
          incomingHitSeq !== existing.lastHitSeq &&
          rp.hitTargetUid &&
          rp.hitTargetUid === this.localNetUid
        ) {
          existing.lastHitSeq = incomingHitSeq;
          existing.lastHitAppliedAt = Date.now();
          this.applyHitToLocalPlayer(
            Number(rp.hitVx) || 0,
            Number(rp.hitVy) || 7.5,
            Number(rp.hitVz) || 0,
            Number(rp.hitStun) || 0.65
          );
        } else if (incomingHitSeq !== existing.lastHitSeq) {
          existing.lastHitSeq = incomingHitSeq;
        }
      } else {
        // When a real player joins a mixed lobby at capacity, replace one bot cleanly
        if (this.matchUseBots && this.actors.length + this.remoteActors.size >= this.matchTargetTotal) {
          let replaceIdx = -1;
          for (let k = this.actors.length - 1; k >= 1; k--) {
            if (!this.actors[k].isPlayer && !this.actors[k].qualified) {
              replaceIdx = k;
              break;
            }
          }
          if (replaceIdx >= 1) {
            const [removed] = this.actors.splice(replaceIdx, 1);
            this.matchGroup.remove(removed.rig.root);
            this.matchGroup.remove(removed.discoBallMesh);
            this.disposeRig(removed.rig);
            this.matchGroup.remove(removed.nameplate);
            const rMat = removed.nameplate.material as THREE.SpriteMaterial;
            rMat.map?.dispose();
            rMat.dispose();
            this.matchGroup.remove(removed.emoteSprite);
            (removed.emoteSprite.material as THREE.SpriteMaterial).dispose();
          }
        }
        const sp =
          this.currentMap.spawnPoints[rp.slotIndex % this.currentMap.spawnPoints.length] ||
          new THREE.Vector3(0, 1, 0);
        const built = this.buildRemoteRig(rp.skinId || '', rp.color || '', rp.slotIndex || 0);
        const rig = built.rig;
        const initPos =
          rp.x === 0 && rp.y === 0 && rp.z === 0
            ? sp.clone()
            : new THREE.Vector3(rp.x, rp.y, rp.z);
        rig.root.position.copy(initPos);
        rig.root.rotation.y = rp.yaw;
        this.matchGroup.add(rig.root);

        const nameplate = createNameplateSprite(rp.name, false, team);
        nameplate.position.set(initPos.x, initPos.y + 2.55, initPos.z);
        this.matchGroup.add(nameplate);

        const emoteMat = new THREE.SpriteMaterial({
          map: this.getEmoteTexture('ghost_b'),
          transparent: true,
          depthWrite: false,
        });
        const emoteSprite = new THREE.Sprite(emoteMat);
        emoteSprite.position.set(initPos.x, initPos.y + 3.55, initPos.z);
        emoteSprite.scale.set(1.35, 1.35, 1);
        emoteSprite.visible = false;
        this.matchGroup.add(emoteSprite);

        const discoBallMesh = new THREE.Mesh(this.discoBallGeo, this.discoBallMat);
        discoBallMesh.position.set(initPos.x, initPos.y + 0.76, initPos.z);
        discoBallMesh.castShadow = true;
        discoBallMesh.visible = false;
        this.matchGroup.add(discoBallMesh);

        this.remoteActors.set(rp.uid, {
          uid: rp.uid,
          name: rp.name,
          skinId: rp.skinId,
          color: rp.color,
          team,
          slotIndex: rp.slotIndex || 0,
          rig,
          isCustomGlbRig: built.isCustomGlbRig,
          nameplate,
          emoteSprite,
          emoteTimer: 0,
          emoteMaxTimer: 2.6,
          danceTimer: 0,
          activeDanceAnim: null,
          discoBallMesh,
          pos: initPos.clone(),
          targetPos: initPos.clone(),
          yaw: rp.yaw,
          targetYaw: rp.yaw,
          grounded: rp.grounded,
          diving: rp.diving,
          eliminated: rp.eliminated,
          qualified: rp.qualified,
          invisible: Boolean(rp.invisible),
          shielded: Boolean(rp.shielded),
          discoBall: Boolean(rp.discoBall),
          punchTimer: 0,
          lastActionSeq: Math.max(0, Math.round(Number(rp.actionSeq) || 0)),
          lastHitSeq: Math.max(0, Math.round(Number(rp.hitSeq) || 0)),
          lastHitAppliedAt: 0,
        });
      }
    }

    // Remove players who left the room
    for (const [uid, ra] of this.remoteActors.entries()) {
      if (!activeIds.has(uid)) {
        this.matchGroup.remove(ra.rig.root);
        this.matchGroup.remove(ra.discoBallMesh);
        this.disposeRig(ra.rig);
        this.matchGroup.remove(ra.nameplate);
        const mat = ra.nameplate.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.dispose();
        this.matchGroup.remove(ra.emoteSprite);
        (ra.emoteSprite.material as THREE.SpriteMaterial).dispose();
        this.remoteActors.delete(uid);
      }
    }
  }

  private clearMatch() {
    if (this.currentMap) {
      this.matchGroup.remove(this.currentMap.group);
      this.currentMap.dispose();
      this.currentMap = null;
    }
    this.currentCustomMapDef = null;
    for (const a of this.actors) {
      this.matchGroup.remove(a.rig.root);
      this.matchGroup.remove(a.discoBallMesh);
      this.disposeRig(a.rig);
      this.matchGroup.remove(a.nameplate);
      const mat = a.nameplate.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.actors = [];
    for (const ra of this.remoteActors.values()) {
      this.matchGroup.remove(ra.rig.root);
      this.matchGroup.remove(ra.discoBallMesh);
      this.disposeRig(ra.rig);
      this.matchGroup.remove(ra.nameplate);
      const mat = ra.nameplate.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
      this.matchGroup.remove(ra.emoteSprite);
      (ra.emoteSprite.material as THREE.SpriteMaterial).dispose();
    }
    this.remoteActors.clear();
    this.onLocalNetState = undefined;
    this.localNetUid = null;
    this.lastSentElim = false;
    this.lastSentQual = false;
    this.lastSentInvis = false;
    this.lastSentShield = false;
    this.lastSentDisco = false;
    this.lastSentActionSeq = 0;
    this.localActionSeq = 0;
    this.localActionKind = '';
    this.localActionId = '';
    this.lastSentHitSeq = 0;
    this.localHitSeq = 0;
    this.localHitTargetUid = '';
    this.localHitVx = 0;
    this.localHitVy = 0;
    this.localHitVz = 0;
    this.localHitStun = 0;
    this.batchingAbilityNet = false;
    for (const b of this.bananas) {
      this.matchGroup.remove(b.mesh);
    }
    this.bananas = [];
    for (const d of this.diceProjectiles) {
      this.matchGroup.remove(d.mesh);
    }
    this.diceProjectiles = [];
    for (const p of this.particles) {
      this.matchGroup.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    for (const g of this.rewindGhosts) {
      this.matchGroup.remove(g.group);
      g.materials.forEach((m) => m.dispose());
    }
    this.rewindGhosts = [];
    for (const ex of this.explosions) {
      this.matchGroup.remove(ex.group);
      ex.fireballMat.dispose();
      ex.ringMat.dispose();
      ex.boomMat.dispose();
    }
    this.explosions = [];
  }

  public setPaused(_p: boolean) {
    // Online mode: pausing is disabled during matches
    this.paused = false;
  }

  private exitMatchByKey() {
    if (this.mode !== 'match') return;
    if (this.onLocalNetState && this.actors[0] && this.matchPhase !== 'finished') {
      this.actors[0].eliminated = true;
      this.publishLocalNetNow();
    }
    this.clearMatch();
    this.setMode('lobby');
    this.callbacks.onExitMatch?.();
  }

  public setTouchMove(dx: number, dy: number) {
    this.touchMoveX = THREE.MathUtils.clamp(dx, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(dy, -1, 1);
  }

  public triggerJump() {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    const p = this.actors[0];
    if (!p || p.eliminated || p.qualified) return;
    if (!p.danceFreeMove) {
      p.danceTimer = 0;
      p.activeDanceAnim = null;
      p.danceFreeMove = false;
    }
    const isBD = this.currentMapId === 'blockdash' || this.currentMapId === 'blockdash_respawn';
    const nearEdgeSaveZone =
      isBD &&
      p.pos.y < -0.05 &&
      p.pos.y > -4.6 &&
      Math.abs(p.pos.x) <= 13.8 &&
      Math.abs(p.pos.z) <= 15.8;

    if (p.grounded || p.coyoteTimer > 0) {
      p.jumpBuffer = 0.14;
    } else if (nearEdgeSaveZone) {
      // Salvada / Underblock clutch vault back onto the Block Dash deck!
      const inX = -Math.sign(p.pos.x) * (Math.abs(p.pos.x) > 10.0 ? 8.8 : 0);
      const inZ = p.pos.z > 12.2 ? -8.5 : p.pos.z < -12.2 ? 8.5 : 0;
      p.vel.y = 13.8;
      if (inX !== 0) p.vel.x = inX;
      if (inZ !== 0) p.vel.z = inZ;
      p.diving = false;
      p.stunTimer = 0;
      p.diveUsedInAir = false;
      sfx.bounce();
      this.jumpsCount++;
      this.spawnBurst(p.pos, 0x22d3ee, 10, 5.0);
      this.spawnBurst(p.pos, 0x4ade80, 6, 4.0);
    } else if (p.extraJumps > 0) {
      // Bonus jump granted by Rewind emote!
      p.extraJumps -= 1;
      p.diving = false;
      p.vel.y = 13.4;
      sfx.jump();
      this.jumpsCount++;
      this.spawnBurst(p.pos, 0x22d3ee, 10, 4.8);
      this.spawnBurst(p.pos, 0x9333ea, 6, 3.8);
    } else if (!p.diveUsedInAir && !p.diving) {
      // Air Dive / Double action!
      this.performDive(p);
    }
  }

  private performDive(a: ActorState) {
    a.diving = true;
    a.diveTimer = 0.42;
    a.diveUsedInAir = true;
    const fx = Math.sin(a.yaw);
    const fz = Math.cos(a.yaw);
    a.vel.x = fx * 15.5;
    a.vel.z = fz * 15.5;
    a.vel.y = Math.max(a.vel.y, 4.4);
    if (a.isPlayer) sfx.dive();
    this.spawnBurst(a.pos, 0xffffff, 6, 3.5);
  }

  public triggerDive() {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    const p = this.actors[0];
    if (!p || p.eliminated || p.qualified || p.diving || p.stunTimer > 0) return;
    if (!p.danceFreeMove) {
      p.danceTimer = 0;
      p.activeDanceAnim = null;
      p.danceFreeMove = false;
    }
    this.performDive(p);
  }

  private isBlockDashMap(): boolean {
    return this.currentMapId === 'blockdash' || this.currentMapId === 'blockdash_respawn';
  }

  public triggerCombatPunch() {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    if (!this.isBlockDashMap()) return;
    const p = this.actors[0];
    if (!p || p.eliminated || p.qualified || p.stunTimer > 0) return;
    if (this.combatPunchCd > 0) return;
    if (!p.danceFreeMove) {
      p.danceTimer = 0;
      p.activeDanceAnim = null;
      p.danceFreeMove = false;
    }
    this.combatPunchCd = 3.5;
    this.performCombatPunch(p);
    this.emitHud();
  }

  public triggerCombatKick() {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    if (!this.isBlockDashMap()) return;
    const p = this.actors[0];
    if (!p || p.eliminated || p.qualified || p.stunTimer > 0) return;
    if (this.combatKickCd > 0) return;
    if (!p.danceFreeMove) {
      p.danceTimer = 0;
      p.activeDanceAnim = null;
      p.danceFreeMove = false;
    }
    this.combatKickCd = 3.5;
    this.performCombatKick(p);
    this.emitHud();
  }

  private breakBlockObstacle(o: MovingObstacle) {
    if (o.broken) return;
    o.broken = true;
    o.mesh.visible = false;
    _vecA.set(o.x, o.y, o.z);
    this.spawnBurst(_vecA, 0xc084fc, 16, 8.5);
    this.spawnBurst(_vecA, 0xfb923c, 14, 7.8);
    this.spawnBurst(_vecA, 0xfde047, 12, 7.0);
    this.spawnBurst(_vecA, 0xffffff, 10, 6.2);
    this.spawnBurst(_vecA, 0x22d3ee, 8, 5.5);
    sfx.punch();
    this.cameraShake = Math.max(this.cameraShake, 0.55);
    this.hitFlash = Math.max(this.hitFlash, 0.45);
  }

  private performCombatPunch(a: ActorState) {
    a.punchTimer = 0.24;
    const fx = Math.sin(a.yaw);
    const fz = Math.cos(a.yaw);
    a.vel.x += fx * 5.2;
    a.vel.z += fz * 5.2;
    if (a.isPlayer) sfx.punch();

    // Forward shockwave burst visual
    _vecA.set(a.pos.x + fx * 1.25, a.pos.y + 0.3, a.pos.z + fz * 1.25);
    this.spawnBurst(_vecA, 0xff7b29, 12, 7.0);
    this.spawnBurst(_vecA, 0xfde047, 8, 5.8);

    // Hit bots in front with strong knockback impulse
    for (const other of this.actors) {
      if (other.id === a.id || other.eliminated || other.qualified) continue;
      if (other.shieldTimer > 0 || other.invisTimer > 0) continue;
      const dx = other.pos.x - a.pos.x;
      const dz = other.pos.z - a.pos.z;
      const dist = Math.hypot(dx, dz);
      const dy = Math.abs(other.pos.y - a.pos.y);
      const forwardDot = dist > 0.01 ? (dx / dist) * fx + (dz / dist) * fz : 1;
      if (dist <= 3.3 && dy < 1.6 && (forwardDot > 0.15 || dist < 1.5)) {
        other.vel.x = fx * 21.5;
        other.vel.z = fz * 21.5;
        other.vel.y = 7.4;
        other.stunTimer = 0.55;
        this.spawnBurst(other.pos, 0xfacc15, 10, 6.2);
        if (a.isPlayer) {
          sfx.hit();
          this.hitstopTimer = 0.045;
          this.cameraShake = 0.45;
        }
        if (other.isPlayer) {
          sfx.hit();
          this.hitFlash = 0.65;
          this.cameraShake = 0.5;
        }
      }
    }

    // Hit real online rivals in front with synced knockback impulse
    if (a.isPlayer) {
      for (const ra of this.remoteActors.values()) {
        if (ra.eliminated || ra.qualified || ra.shielded || ra.invisible) continue;
        const dx = ra.pos.x - a.pos.x;
        const dz = ra.pos.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        const dy = Math.abs(ra.pos.y - a.pos.y);
        const forwardDot = dist > 0.01 ? (dx / dist) * fx + (dz / dist) * fz : 1;
        if (dist <= 3.5 && dy < 1.8 && (forwardDot > 0.1 || dist < 1.6)) {
          this.hitRemoteRival(ra, fx * 21.5, 7.4, fz * 21.5, 0.55, 0xfacc15);
        }
      }
    }

    // Shatter breakable blocks right in front of the punch
    if (this.currentMap) {
      const hitX = a.pos.x + fx * 1.45;
      const hitZ = a.pos.z + fz * 1.45;
      for (const o of this.currentMap.obstacles) {
        if (o.kind !== 'wall' || !o.breakable || o.broken) continue;
        if (
          Math.abs(hitX - o.x) <= o.halfW + 1.05 &&
          Math.abs(hitZ - o.z) <= o.halfD + 1.1 &&
          a.pos.y + 1.85 >= o.y - o.halfH &&
          a.pos.y <= o.y + o.halfH
        ) {
          this.breakBlockObstacle(o);
        }
      }
    }
  }

  private performCombatKick(a: ActorState) {
    a.kickTimer = 0.26;
    a.kickHitIds.clear();
    a.kickHitRemoteUids.clear();
    const fx = Math.sin(a.yaw);
    const fz = Math.cos(a.yaw);
    a.vel.x = fx * 19.5;
    a.vel.z = fz * 19.5;
    a.vel.y = Math.max(a.vel.y, 2.6);
    if (a.isPlayer) sfx.dive();
    this.spawnBurst(a.pos, 0x38bdf8, 8, 4.5);
    this.spawnBurst(a.pos, 0xfde047, 5, 3.8);
  }

  private applyHitToLocalPlayer(vx: number, vy: number, vz: number, stun: number) {
    const lp = this.actors[0];
    if (!lp || lp.eliminated || lp.qualified) return;
    if (lp.shieldTimer > 0 || lp.invisTimer > 0) {
      this.spawnBurst(lp.pos, 0xa855f7, 8, 4.5);
      return;
    }
    lp.vel.x = vx;
    lp.vel.y = Math.max(lp.vel.y, vy);
    lp.vel.z = vz;
    lp.stunTimer = Math.max(lp.stunTimer, stun);
    lp.grounded = false;
    sfx.hit();
    this.hitFlash = 0.65;
    this.cameraShake = 0.52;
    this.spawnBurst(lp.pos, 0xfacc15, 12, 6.2);
  }

  private hitRemoteRival(
    ra: RemoteActorState,
    vx: number,
    vy: number,
    vz: number,
    stun: number,
    color = 0xfacc15
  ) {
    sfx.hit();
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.cameraShake = Math.max(this.cameraShake, 0.45);
    this.spawnBurst(ra.pos, color, 12, 6.4);
    const hLen = Math.hypot(vx, vz) || 1;
    ra.pos.x += (vx / hLen) * 0.55;
    ra.pos.z += (vz / hLen) * 0.55;
    ra.pos.y += 0.25;
    this.localHitTargetUid = ra.uid;
    this.localHitVx = vx;
    this.localHitVy = vy;
    this.localHitVz = vz;
    this.localHitStun = stun;
    this.localHitSeq = (this.localHitSeq + 1) % 999999 || 1;
    if (!this.batchingAbilityNet) {
      this.publishLocalNetNow();
    }
  }

  private publishLocalNetNow() {
    if (!this.onLocalNetState || !this.actors[0]) return;
    const lp = this.actors[0];
    const lpInvis = lp.invisTimer > 0;
    const lpShield = lp.shieldTimer > 0;
    const lpDisco = lp.discoBallTimer > 0;
    this.netSyncAccum = 0;
    this.lastSentX = lp.pos.x;
    this.lastSentY = lp.pos.y;
    this.lastSentZ = lp.pos.z;
    this.lastSentYaw = lp.yaw;
    this.lastSentElim = lp.eliminated;
    this.lastSentQual = lp.qualified;
    this.lastSentInvis = lpInvis;
    this.lastSentShield = lpShield;
    this.lastSentDisco = lpDisco;
    this.lastSentActionSeq = this.localActionSeq;
    this.lastSentHitSeq = this.localHitSeq;
    this.onLocalNetState({
      x: lp.pos.x,
      y: lp.pos.y,
      z: lp.pos.z,
      yaw: lp.yaw,
      grounded: lp.grounded,
      diving: lp.diving,
      eliminated: lp.eliminated,
      qualified: lp.qualified,
      invisible: lpInvis,
      shielded: lpShield,
      discoBall: lpDisco,
      actionKind: this.localActionKind,
      actionId: this.localActionId,
      actionSeq: this.localActionSeq,
      hitTargetUid: this.localHitTargetUid,
      hitVx: this.localHitVx,
      hitVy: this.localHitVy,
      hitVz: this.localHitVz,
      hitStun: this.localHitStun,
      hitSeq: this.localHitSeq,
    });
  }

  private executeRemoteAction(
    ra: RemoteActorState,
    kind: 'emote' | 'ability' | 'combo',
    actionId: string
  ) {
    if (ra.eliminated) return;
    let emoteActionId = '';
    let abilityActionId = '';
    if (kind === 'combo') {
      const [ePart = '', aPart = ''] = actionId.split(':');
      emoteActionId = ePart;
      abilityActionId = aPart;
    } else if (kind === 'emote') {
      emoteActionId = actionId;
    } else {
      abilityActionId = actionId;
    }

    let showedEmoteBubble = false;
    if (emoteActionId && EMOTES.some((e) => e.id === emoteActionId)) {
      const eId = emoteActionId as EmoteId;
      const def = getEmoteById(eId);
      const dur = def.danceAnim
        ? kind === 'combo'
          ? Math.max(def.brakeDuration || 1.7, 2.8)
          : def.brakeDuration || 1.6
        : 2.6;
      const mat = ra.emoteSprite.material as THREE.SpriteMaterial;
      mat.map = this.getEmoteTexture(eId);
      mat.needsUpdate = true;
      ra.emoteMaxTimer = dur;
      ra.emoteTimer = dur;
      ra.emoteSprite.visible = !ra.invisible;
      showedEmoteBubble = true;
      if (def.danceAnim) {
        ra.danceTimer = dur;
        ra.activeDanceAnim = def.danceAnim;
        if (!ra.invisible) {
          this.spawnBurst(ra.pos, parseInt(def.accent.replace('#', ''), 16) || 0x38bdf8, 8, 4.2);
        }
      }
      if (eId === 'fireworks_2027' && !ra.invisible) {
        const burstPos = ra.pos.clone().add(new THREE.Vector3(0, 2.1, 0));
        this.spawnBurst(burstPos, 0xfacc15, 10, 6.2);
        this.spawnBurst(burstPos, 0xec4899, 8, 5.8);
        this.spawnBurst(burstPos, 0x38bdf8, 8, 5.5);
      }
      if (kind === 'emote') return;
    }

    const valid = ABILITIES.some((ab) => ab.id === abilityActionId);
    if (!valid) return;
    const id = abilityActionId as AbilityId;

    // Show the ability icon overhead unless preserved by a Gesto/Baile + Habilidad combo
    if (!showedEmoteBubble) {
      const abMat = ra.emoteSprite.material as THREE.SpriteMaterial;
      abMat.map = this.getAbilityBubbleTexture(id);
      abMat.needsUpdate = true;
      ra.emoteMaxTimer = 1.9;
      ra.emoteTimer = 1.9;
      if (id !== 'invis') {
        ra.emoteSprite.visible = !ra.invisible;
      }
    }

    const fx = Math.sin(ra.yaw);
    const fz = Math.cos(ra.yaw);
    const ownerTag = -100 - ra.slotIndex;

    const applyRemoteAoE = (radius: number, force: number, upVel: number, stun: number, color: number) => {
      const recentlyDirectHit = Date.now() - ra.lastHitAppliedAt < 450;
      for (const other of this.actors) {
        if (other.eliminated || other.qualified || other.shieldTimer > 0 || other.invisTimer > 0) continue;
        if (other.isPlayer && recentlyDirectHit) continue;
        const dist = other.pos.distanceTo(ra.pos);
        if (dist <= radius) {
          _vecA.subVectors(other.pos, ra.pos).setY(0);
          if (_vecA.lengthSq() < 0.01) _vecA.set(fx, 0, fz);
          _vecA.normalize();
          other.vel.x = _vecA.x * force;
          other.vel.z = _vecA.z * force;
          other.vel.y = Math.max(other.vel.y, upVel);
          other.stunTimer = Math.max(other.stunTimer, stun);
          other.grounded = false;
          this.spawnBurst(other.pos, color, 10, 5.8);
          if (other.isPlayer) {
            sfx.hit();
            this.hitFlash = 0.65;
            this.cameraShake = 0.5;
          }
        }
      }
    };

    if (id === 'punch') {
      ra.punchTimer = 0.28;
      this.spawnBurst(ra.pos, 0xfacc15, 14, 7.5);
      applyRemoteAoE(4.8, 17, 7.5, 0.72, 0xfacc15);
    } else if (id === 'shield') {
      ra.shielded = true;
      this.spawnBurst(ra.pos, 0xa855f7, 12, 4.5);
    } else if (id === 'banana') {
      const mesh = new THREE.Mesh(this.bananaGeo, this.bananaMat);
      const bx = ra.pos.x - fx * 1.4;
      const bz = ra.pos.z - fz * 1.4;
      mesh.position.set(bx, ra.pos.y + 0.28, bz);
      mesh.rotation.x = Math.PI / 2;
      this.matchGroup.add(mesh);
      this.bananas.push({ mesh, pos: new THREE.Vector3(bx, ra.pos.y + 0.28, bz), ownerId: ownerTag, life: 12 });
    } else if (id === 'dash') {
      this.spawnBurst(ra.pos, 0x3b82f6, 12, 6.5);
      this.spawnBurst(ra.pos, 0xf97316, 10, 5.0);
      applyRemoteAoE(3.6, 14, 7.5, 0.72, 0x3b82f6);
    } else if (id === 'fish') {
      ra.punchTimer = 0.28;
      this.spawnBurst(ra.pos, 0x0ea5e9, 12, 6.5);
      this.spawnBurst(ra.pos, 0x67e8f9, 10, 6.2);
      applyRemoteAoE(4.6, 16.5, 7.5, 0.72, 0x0ea5e9);
    } else if (id === 'superjump') {
      this.spawnBurst(ra.pos, 0xf97316, 12, 6.0);
      this.spawnBurst(ra.pos, 0xfacc15, 8, 5.0);
    } else if (id === 'invis') {
      ra.emoteSprite.visible = false;
      this.spawnBurst(ra.pos, 0xfb923c, 12, 4.8);
    } else if (id === 'ball') {
      ra.discoBall = true;
      this.spawnBurst(ra.pos, 0x38bdf8, 12, 6.2);
      this.spawnBurst(ra.pos, 0xf472b6, 8, 5.5);
      applyRemoteAoE(4.6, 15.0, 7.5, 0.72, 0x38bdf8);
    } else if (id === 'hug') {
      this.spawnBurst(ra.pos, 0xa855f7, 14, 6.8);
      applyRemoteAoE(4.4, 13.5, 7.5, 0.72, 0xa855f7);
    } else if (id === 'money') {
      this.spawnBurst(ra.pos, 0x3b82f6, 10, 6.0);
      this.spawnBurst(ra.pos, 0xfacc15, 12, 6.5);
      applyRemoteAoE(4.4, 13.5, 7.5, 0.72, 0x3b82f6);
    } else if (id === 'jackbox') {
      this.spawnBurst(ra.pos, 0xef4444, 10, 6.5);
      this.spawnBurst(ra.pos, 0xfacc15, 10, 6.5);
      this.spawnBurst(ra.pos, 0x38bdf8, 10, 6.5);
      applyRemoteAoE(4.8, 15.5, 7.5, 0.72, 0xef4444);
    } else if (id === 'spit') {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.29, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.78, roughness: 0.25 })
      );
      const startPos = new THREE.Vector3(ra.pos.x + fx * 0.75, ra.pos.y + 1.15, ra.pos.z + fz * 0.75);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      this.matchGroup.add(mesh);
      this.diceProjectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(fx * 28, 3.2, fz * 28),
        dirX: fx,
        dirZ: fz,
        ownerId: ownerTag,
        powerScale: 1,
        life: 2.0,
        kind: 'spit',
      });
      this.spawnBurst(startPos, 0xa855f7, 10, 5.2);
      this.spawnBurst(ra.pos, 0x38bdf8, 8, 4.4);
    } else if (id === 'bread') {
      ra.punchTimer = 0.22;
      const mesh = new THREE.Mesh(
        this.breadGeo,
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xea580c, emissiveIntensity: 0.55, roughness: 0.35 })
      );
      const startPos = new THREE.Vector3(ra.pos.x + fx * 0.85, ra.pos.y + 1.05, ra.pos.z + fz * 0.85);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      this.matchGroup.add(mesh);
      this.diceProjectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(fx * 24.5, 4.8, fz * 24.5),
        dirX: fx,
        dirZ: fz,
        ownerId: ownerTag,
        powerScale: 1,
        life: 1.05,
        kind: 'bread',
      });
      this.spawnBurst(startPos, 0xfde047, 7, 4.0);
    } else if (id === 'dice' || id === 'dice_2027_triple') {
      const is2027 = id === 'dice_2027_triple';
      ra.punchTimer = 0.22;
      const mesh = new THREE.Mesh(this.diceGeo, is2027 ? this.dice2027Mat : this.diceMat);
      const startPos = new THREE.Vector3(ra.pos.x + fx * 0.75, ra.pos.y + 1.05, ra.pos.z + fz * 0.75);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      this.matchGroup.add(mesh);
      this.diceProjectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(fx * (is2027 ? 28.5 : 25.5), is2027 ? 4.5 : 4.0, fz * (is2027 ? 28.5 : 25.5)),
        dirX: fx,
        dirZ: fz,
        ownerId: ownerTag,
        powerScale: is2027 ? 3.0 : 1,
        life: 2.2,
        kind: is2027 ? 'dice_2027' : 'dice',
      });
      this.spawnBurst(startPos, is2027 ? 0xfacc15 : 0x38bdf8, is2027 ? 14 : 7, is2027 ? 6.0 : 4.0);
    } else if (id === 'fireclap') {
      ra.punchTimer = 0.26;
      this.spawnBurst(ra.pos, 0xf97316, 16, 7.2);
      this.spawnBurst(ra.pos, 0xfacc15, 10, 5.5);
      applyRemoteAoE(5.0, 16.5, 8.4, 0.65, 0xf97316);
    } else if (id === 'guitar') {
      ra.punchTimer = 0.24;
      this.spawnBurst(ra.pos, 0xec4899, 14, 7.5);
      this.spawnBurst(ra.pos, 0x38bdf8, 10, 6.2);
      applyRemoteAoE(5.2, 15.5, 9.0, 0.55, 0xe879f9);
    } else if (id === 'rewind') {
      this.spawnRewindGhost(ra.pos, ra.yaw);
      this.spawnBurst(ra.pos, 0x22d3ee, 14, 6.0);
      this.spawnBurst(ra.pos, 0x4ade80, 10, 5.0);
      this.spawnBurst(ra.pos, 0x9333ea, 8, 4.4);
    }
  }

  public triggerEmote(slotIndex: number) {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    if (slotIndex < 0 || slotIndex > 3) return;
    const p = this.actors[0];
    if (!p || p.eliminated) return;
    if (this.emoteCooldowns[slotIndex] > 0) return;

    const emoteId = this.profile.equippedEmotes[slotIndex];
    if (!emoteId) return;
    const def = getEmoteById(emoteId);
    const dur = def.danceAnim ? def.brakeDuration || 1.6 : 2.6;

    const mat = p.emoteSprite.material as THREE.SpriteMaterial;
    mat.map = this.getEmoteTexture(emoteId);
    mat.needsUpdate = true;
    p.activeEmoteId = emoteId;
    p.emoteMaxTimer = dur;
    p.emoteTimer = dur;
    p.emoteSprite.visible = true;

    if (def.danceAnim) {
      // Braking dance emote: cancels momentum immediately and plays the 3D dance in place
      p.danceTimer = dur;
      p.activeDanceAnim = def.danceAnim;
      p.danceFreeMove = false;
      p.diving = false;
      p.diveTimer = 0;
      p.vel.x *= 0.1;
      p.vel.z *= 0.1;
      this.spawnBurst(p.pos, parseInt(def.accent.replace('#', ''), 16) || 0x38bdf8, 10, 4.4);
      this.spawnBurst(p.pos, 0xffffff, 5, 3.0);
    }

    if (emoteId === 'fireworks_2027') {
      const burstPos = p.pos.clone().add(new THREE.Vector3(0, 2.1, 0));
      this.spawnBurst(burstPos, 0xfacc15, 12, 6.6);
      this.spawnBurst(burstPos, 0xec4899, 9, 6.0);
      this.spawnBurst(burstPos, 0x38bdf8, 9, 5.8);
      this.spawnBurst(burstPos, 0x4ade80, 6, 5.2);
    }
    this.emoteCooldowns[slotIndex] = def.cooldown || this.emoteMaxCooldowns[slotIndex];
    this.localActionKind = 'emote';
    this.localActionId = emoteId;
    this.localActionSeq = (this.localActionSeq + 1) % 999999 || 1;
    this.publishLocalNetNow();
    sfx.click();
    this.emitHud();
  }

  public triggerComboEmoteAndAbility(emoteSlot: number, abilitySlot: number) {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    if (emoteSlot < 0 || emoteSlot > 3 || abilitySlot < 0 || abilitySlot > 3) return;
    const p = this.actors[0];
    if (!p || p.eliminated || p.qualified) return;
    if (this.emoteCooldowns[emoteSlot] > 0 || this.abilityCooldowns[abilitySlot] > 0) return;

    const emoteId = this.profile.equippedEmotes[emoteSlot];
    const abilityId = this.profile.equippedAbilities[abilitySlot];
    if (!emoteId) {
      this.triggerAbility(abilitySlot);
      return;
    }

    const def = getEmoteById(emoteId);
    const dur = def.danceAnim ? Math.max(def.brakeDuration || 1.7, 2.8) : 2.6;

    // Show Gesto emoji/dance bubble overhead and keep it when ability executes
    const mat = p.emoteSprite.material as THREE.SpriteMaterial;
    mat.map = this.getEmoteTexture(emoteId);
    mat.needsUpdate = true;
    p.activeEmoteId = emoteId;
    p.emoteMaxTimer = dur;
    p.emoteTimer = dur;
    p.emoteSprite.visible = true;

    if (def.danceAnim) {
      // Baile + Habilidad: keeps 3D dance running even while moving, jumping, or double-jumping!
      p.danceTimer = dur;
      p.activeDanceAnim = def.danceAnim;
      p.danceFreeMove = true;
      this.spawnBurst(p.pos, parseInt(def.accent.replace('#', ''), 16) || 0x38bdf8, 10, 4.4);
      this.spawnBurst(p.pos, 0xffffff, 5, 3.0);
    }

    if (emoteId === 'fireworks_2027') {
      const burstPos = p.pos.clone().add(new THREE.Vector3(0, 2.1, 0));
      this.spawnBurst(burstPos, 0xfacc15, 12, 6.6);
      this.spawnBurst(burstPos, 0xec4899, 9, 6.0);
      this.spawnBurst(burstPos, 0x38bdf8, 9, 5.8);
      this.spawnBurst(burstPos, 0x4ade80, 6, 5.2);
    }

    this.batchingAbilityNet = true;
    try {
      this.executeAbility(p, abilityId, true);
    } finally {
      this.batchingAbilityNet = false;
    }

    this.emoteCooldowns[emoteSlot] = def.cooldown || this.emoteMaxCooldowns[emoteSlot];
    this.abilityCooldowns[abilitySlot] = this.abilityMaxCooldowns[abilitySlot];
    this.abilitiesUsedCount++;
    this.localActionKind = 'combo';
    this.localActionId = `${emoteId}:${abilityId}`;
    this.localActionSeq = (this.localActionSeq + 1) % 999999 || 1;
    this.publishLocalNetNow();
    sfx.click();
    this.emitHud();
  }

  public triggerAbility(slotIndex: number) {
    if (this.mode !== 'match' || this.paused || this.matchPhase !== 'playing') return;
    if (slotIndex < 0 || slotIndex > 3) return;
    const p = this.actors[0];
    if (!p || p.eliminated || p.qualified) return;
    if (this.abilityCooldowns[slotIndex] > 0) return;

    if (!p.danceFreeMove) {
      p.danceTimer = 0;
      p.activeDanceAnim = null;
      p.danceFreeMove = false;
    }
    const abilityId = this.profile.equippedAbilities[slotIndex];
    this.batchingAbilityNet = true;
    try {
      this.executeAbility(p, abilityId, false);
    } finally {
      this.batchingAbilityNet = false;
    }
    this.abilityCooldowns[slotIndex] = this.abilityMaxCooldowns[slotIndex];
    this.abilitiesUsedCount++;
    this.localActionKind = 'ability';
    this.localActionId = abilityId;
    this.localActionSeq = (this.localActionSeq + 1) % 999999 || 1;
    this.publishLocalNetNow();
    this.emitHud();
  }

  private executeAbility(a: ActorState, id: AbilityId, preserveEmoteBubble = false) {
    const level = a.isPlayer ? this.profile.abilityLevels[id] || 1 : 5;
    const powerScale = 1 + (level - 1) * 0.035;

    if (!preserveEmoteBubble) {
      // Show the ability icon overhead in a bubble while executing the ability action
      const abMat = a.emoteSprite.material as THREE.SpriteMaterial;
      abMat.map = this.getAbilityBubbleTexture(id);
      abMat.needsUpdate = true;
      a.activeEmoteId = null;
      a.emoteMaxTimer = 1.9;
      a.emoteTimer = 1.9;
      if (id !== 'invis') {
        a.emoteSprite.visible = a.isPlayer || a.invisTimer <= 0;
      }
    }

    const knockNearby = (radius: number, force: number, color: number) => {
      this.spawnBurst(a.pos, color, 14, 7.5);
      for (const other of this.actors) {
        if (other.id === a.id || other.eliminated || other.qualified) continue;
        const dist = other.pos.distanceTo(a.pos);
        if (dist <= radius && other.shieldTimer <= 0 && other.invisTimer <= 0) {
          _vecA.subVectors(other.pos, a.pos).setY(0);
          if (_vecA.lengthSq() < 0.01) _vecA.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
          _vecA.normalize();
          other.vel.x = _vecA.x * force * powerScale;
          other.vel.z = _vecA.z * force * powerScale;
          other.vel.y = 7.5;
          other.stunTimer = 0.72;
          this.spawnBurst(other.pos, color, 10, 6.2);
          if (a.isPlayer) {
            sfx.hit();
            this.hitstopTimer = 0.04;
            this.cameraShake = 0.45;
          }
          if (other.isPlayer) {
            sfx.hit();
            this.hitFlash = 0.65;
            this.cameraShake = 0.5;
          }
        }
      }
      if (a.isPlayer) {
        for (const ra of this.remoteActors.values()) {
          if (ra.eliminated || ra.qualified || ra.shielded || ra.invisible) continue;
          const dist = Math.hypot(ra.pos.x - a.pos.x, ra.pos.z - a.pos.z);
          if (dist <= radius && Math.abs(ra.pos.y - a.pos.y) < 2.4) {
            _vecA.subVectors(ra.pos, a.pos).setY(0);
            if (_vecA.lengthSq() < 0.01) _vecA.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
            _vecA.normalize();
            this.hitRemoteRival(
              ra,
              _vecA.x * force * powerScale,
              7.5,
              _vecA.z * force * powerScale,
              0.72,
              color
            );
          }
        }
      }
    };

    if (id === 'punch') {
      a.punchTimer = 0.28;
      if (a.isPlayer) sfx.punch();
      knockNearby(4.8, 17, 0xfacc15);
    } else if (id === 'shield') {
      a.shieldTimer = 3.4 * powerScale;
      if (a.isPlayer) sfx.shield();
      this.spawnBurst(a.pos, 0xa855f7, 12, 4.5);
    } else if (id === 'banana') {
      if (a.isPlayer) sfx.banana();
      const mesh = new THREE.Mesh(this.bananaGeo, this.bananaMat);
      const bx = a.pos.x - Math.sin(a.yaw) * 1.4;
      const bz = a.pos.z - Math.cos(a.yaw) * 1.4;
      mesh.position.set(bx, a.pos.y + 0.28, bz);
      mesh.rotation.x = Math.PI / 2;
      this.matchGroup.add(mesh);
      this.bananas.push({ mesh, pos: new THREE.Vector3(bx, a.pos.y + 0.28, bz), ownerId: a.id, life: 12 });
    } else if (id === 'dash') {
      a.speedBoostTimer = 0.85;
      const fx = Math.sin(a.yaw);
      const fz = Math.cos(a.yaw);
      a.vel.x = fx * 19.5 * powerScale;
      a.vel.z = fz * 19.5 * powerScale;
      if (a.isPlayer) sfx.dive();
      knockNearby(3.4, 14, 0x3b82f6);
      this.spawnBurst(a.pos, 0xf97316, 10, 5.0);
    } else if (id === 'fish') {
      a.punchTimer = 0.25;
      const fx = Math.sin(a.yaw);
      const fz = Math.cos(a.yaw);
      a.vel.x += fx * 7;
      a.vel.z += fz * 7;
      if (a.isPlayer) sfx.punch();
      knockNearby(4.6, 16.5, 0x0ea5e9);
      this.spawnBurst(a.pos, 0x67e8f9, 10, 6.2);
    } else if (id === 'superjump') {
      a.vel.y = 13.0;
      a.grounded = false;
      if (a.isPlayer) sfx.bounce();
      this.spawnBurst(a.pos, 0xf97316, 12, 6.0);
      this.spawnBurst(a.pos, 0xfacc15, 8, 5.0);
    } else if (id === 'invis') {
      a.invisTimer = 5.0;
      a.emoteSprite.visible = a.isPlayer;
      if (a.isPlayer) sfx.shield();
      this.spawnBurst(a.pos, 0xfb923c, 12, 4.8);
    } else if (id === 'ball') {
      a.discoBallTimer = 4.2;
      a.vel.y = Math.max(a.vel.y, 7.2);
      if (a.isPlayer) sfx.bounce();
      knockNearby(4.6, 15.0, 0x38bdf8);
      this.spawnBurst(a.pos, 0x38bdf8, 12, 6.2);
      this.spawnBurst(a.pos, 0xf472b6, 8, 5.5);
    } else if (id === 'hug' || id === 'money') {
      a.vel.y = Math.max(a.vel.y, 6);
      if (a.isPlayer) sfx.buy();
      knockNearby(4.4, 13.5, id === 'hug' ? 0xa855f7 : 0x3b82f6);
      if (id === 'money') this.spawnBurst(a.pos, 0xfacc15, 10, 6.0);
    } else if (id === 'jackbox') {
      a.vel.y = Math.max(a.vel.y, 7.5);
      if (a.isPlayer) sfx.bounce();
      this.spawnBurst(a.pos, 0xef4444, 10, 6.5);
      this.spawnBurst(a.pos, 0xfacc15, 10, 6.5);
      this.spawnBurst(a.pos, 0x38bdf8, 10, 6.5);
      knockNearby(4.8, 15.5, 0xef4444);
    } else if (id === 'spit') {
      const fx = Math.sin(a.yaw);
      const fz = Math.cos(a.yaw);
      const isBD = this.currentMapId === 'blockdash' || this.currentMapId === 'blockdash_respawn';
      const offDeckEdge = isBD && (Math.abs(a.pos.x) > 10.6 || Math.abs(a.pos.z) > 12.6 || a.pos.y < -0.15);
      const isAirSave = !a.grounded || a.vel.y < -0.5 || a.pos.y < -0.1 || offDeckEdge;

      // 1) Fire high-impact glowing purple spit glob forward to blast rivals!
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.29, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.78, roughness: 0.25 })
      );
      const startPos = new THREE.Vector3(a.pos.x + fx * 0.75, a.pos.y + 1.15, a.pos.z + fz * 0.75);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      this.matchGroup.add(mesh);
      this.diceProjectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(fx * 28, 3.2, fz * 28),
        dirX: fx,
        dirZ: fz,
        ownerId: a.id,
        powerScale,
        life: 2.0,
        kind: 'spit',
      });
      this.spawnBurst(startPos, 0xa855f7, 10, 5.2);

      // 2) Enable Spit Underblock mode (low slide/duck + edge rebound + dive reset!)
      a.spitUnderblockTimer = 0.68;
      a.diveUsedInAir = false;
      a.speedBoostTimer = Math.max(a.speedBoostTimer, 0.42);

      // 3) Instant Spit Save / Underblock Recoil Impulse!
      if (isAirSave) {
        if (offDeckEdge && a.pos.y < 0.25) {
          // Clutch edge/underblock recovery: bounce UP and pull cleanly toward center deck!
          const toCenterX = -a.pos.x;
          const toCenterZ = -a.pos.z;
          const len = Math.hypot(toCenterX, toCenterZ) || 1;
          const rx = (toCenterX / len) * 0.72 + fx * 0.28;
          const rz = (toCenterZ / len) * 0.72 + fz * 0.28;
          const rLen = Math.hypot(rx, rz) || 1;
          a.vel.x = (rx / rLen) * 12.6;
          a.vel.z = (rz / rLen) * 12.6;
          a.vel.y = Math.max(a.vel.y, 14.2);
        } else {
          // Mid-air save: upward hop + crisp forward recovery momentum!
          a.vel.x = fx * 11.8 + a.vel.x * 0.25;
          a.vel.z = fz * 11.8 + a.vel.z * 0.25;
          a.vel.y = Math.max(a.vel.y, 12.4);
        }
        a.grounded = false;
        if (a.isPlayer) sfx.bounce();
        this.spawnBurst(a.pos, 0x38bdf8, 10, 5.0);
        this.spawnBurst(a.pos, 0xd946ef, 8, 4.4);
      } else {
        // Grounded spit: crisp low forward kick for underblocks & dodging!
        a.vel.x += fx * 6.5;
        a.vel.z += fz * 6.5;
        if (a.isPlayer) sfx.punch();
      }
    } else if (id === 'bread') {
      const fx = Math.sin(a.yaw);
      const fz = Math.cos(a.yaw);
      a.punchTimer = 0.2;
      if (a.isPlayer) sfx.punch();
      const mesh = new THREE.Mesh(
        this.breadGeo,
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xea580c, emissiveIntensity: 0.55, roughness: 0.35 })
      );
      const startPos = new THREE.Vector3(a.pos.x + fx * 0.85, a.pos.y + 1.05, a.pos.z + fz * 0.85);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      this.matchGroup.add(mesh);
      this.diceProjectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(fx * 24.5, 4.8, fz * 24.5),
        dirX: fx,
        dirZ: fz,
        ownerId: a.id,
        powerScale,
        life: 1.05,
        kind: 'bread',
      });
      this.spawnBurst(startPos, 0xfde047, 7, 4.0);
    } else if (id === 'dice' || id === 'dice_2027_triple') {
      const is2027 = id === 'dice_2027_triple';
      const fx = Math.sin(a.yaw);
      const fz = Math.cos(a.yaw);
      a.punchTimer = 0.2;
      if (a.isPlayer) sfx.punch();
      const mesh = new THREE.Mesh(this.diceGeo, is2027 ? this.dice2027Mat : this.diceMat);
      const startPos = new THREE.Vector3(a.pos.x + fx * 0.75, a.pos.y + 1.05, a.pos.z + fz * 0.75);
      mesh.position.copy(startPos);
      mesh.castShadow = true;
      this.matchGroup.add(mesh);
      this.diceProjectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(fx * (is2027 ? 28.5 : 25.5), is2027 ? 4.5 : 4.0, fz * (is2027 ? 28.5 : 25.5)),
        dirX: fx,
        dirZ: fz,
        ownerId: a.id,
        powerScale: is2027 ? powerScale * 3.0 : powerScale,
        life: 2.2,
        kind: is2027 ? 'dice_2027' : 'dice',
      });
      this.spawnBurst(startPos, is2027 ? 0xfacc15 : 0x38bdf8, is2027 ? 14 : 7, is2027 ? 6.0 : 4.0);
    } else if (id === 'fireclap') {
      a.punchTimer = 0.25;
      if (a.isPlayer) sfx.punch();
      this.spawnBurst(a.pos, 0xf97316, 16, 7.2);
      this.spawnBurst(a.pos, 0xfacc15, 10, 5.5);
      for (const other of this.actors) {
        if (other.id === a.id || other.eliminated || other.shieldTimer > 0 || other.invisTimer > 0) continue;
        const d = other.pos.distanceTo(a.pos);
        if (d < 5.0 * powerScale) {
          const dir = other.pos.clone().sub(a.pos);
          dir.y = 0;
          if (dir.lengthSq() < 0.01) dir.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
          dir.normalize();
          other.vel.x = dir.x * 16.5 * powerScale;
          other.vel.z = dir.z * 16.5 * powerScale;
          other.vel.y = 8.4;
          other.stunTimer = 0.65;
          this.spawnBurst(other.pos, 0xf97316, 8, 5);
          if (a.isPlayer) {
            sfx.hit();
            this.hitstopTimer = 0.04;
            this.cameraShake = 0.45;
          }
        }
      }
      if (a.isPlayer) {
        for (const ra of this.remoteActors.values()) {
          if (ra.eliminated || ra.qualified || ra.shielded || ra.invisible) continue;
          const d = Math.hypot(ra.pos.x - a.pos.x, ra.pos.z - a.pos.z);
          if (d < 5.0 * powerScale && Math.abs(ra.pos.y - a.pos.y) < 2.4) {
            _vecA.subVectors(ra.pos, a.pos).setY(0);
            if (_vecA.lengthSq() < 0.01) _vecA.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
            _vecA.normalize();
            this.hitRemoteRival(ra, _vecA.x * 16.5 * powerScale, 8.4, _vecA.z * 16.5 * powerScale, 0.65, 0xf97316);
          }
        }
      }
    } else if (id === 'guitar') {
      a.punchTimer = 0.22;
      a.vel.y = Math.max(a.vel.y, 5.5);
      if (a.isPlayer) sfx.bounce();
      this.spawnBurst(a.pos, 0xec4899, 14, 7.5);
      this.spawnBurst(a.pos, 0x38bdf8, 10, 6.2);
      for (const other of this.actors) {
        if (other.id === a.id || other.eliminated || other.shieldTimer > 0 || other.invisTimer > 0) continue;
        const d = other.pos.distanceTo(a.pos);
        if (d < 5.2 * powerScale) {
          const dir = other.pos.clone().sub(a.pos);
          dir.y = 0;
          if (dir.lengthSq() < 0.01) dir.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
          dir.normalize();
          other.vel.x = dir.x * 15.5 * powerScale;
          other.vel.z = dir.z * 15.5 * powerScale;
          other.vel.y = 9.0;
          other.stunTimer = 0.55;
          this.spawnBurst(other.pos, 0xe879f9, 8, 5);
          if (a.isPlayer) {
            sfx.hit();
            this.hitstopTimer = 0.04;
            this.cameraShake = 0.42;
          }
        }
      }
      if (a.isPlayer) {
        for (const ra of this.remoteActors.values()) {
          if (ra.eliminated || ra.qualified || ra.shielded || ra.invisible) continue;
          const d = Math.hypot(ra.pos.x - a.pos.x, ra.pos.z - a.pos.z);
          if (d < 5.2 * powerScale && Math.abs(ra.pos.y - a.pos.y) < 2.4) {
            _vecA.subVectors(ra.pos, a.pos).setY(0);
            if (_vecA.lengthSq() < 0.01) _vecA.set(Math.sin(a.yaw), 0, Math.cos(a.yaw));
            _vecA.normalize();
            this.hitRemoteRival(ra, _vecA.x * 15.5 * powerScale, 9.0, _vecA.z * 15.5 * powerScale, 0.55, 0xe879f9);
          }
        }
      }
    } else if (id === 'rewind') {
      const targetTime = this.matchElapsed - 2.0;
      let targetSnap: { x: number; y: number; z: number; yaw: number; t: number } | null = null;
      if (a.history.length > 0) {
        let bestDiff = Infinity;
        for (const h of a.history) {
          const diff = Math.abs(h.t - targetTime);
          if (diff < bestDiff) {
            bestDiff = diff;
            targetSnap = h;
          }
        }
      }
      // Leave hologram ghost & burst at departure point
      this.spawnRewindGhost(a.pos, a.yaw);
      this.spawnBurst(a.pos, 0x22d3ee, 12, 5.4);
      this.spawnBurst(a.pos, 0x9333ea, 8, 4.5);

      if (targetSnap) {
        a.pos.set(targetSnap.x, targetSnap.y + 0.14, targetSnap.z);
        a.yaw = targetSnap.yaw;
      }
      a.vel.set(0, 0, 0);
      a.diving = false;
      a.diveUsedInAir = false;
      a.stunTimer = 0;
      a.extraJumps = Math.max(a.extraJumps, 1);
      a.rig.root.position.copy(a.pos);
      a.rig.root.rotation.y = a.yaw;

      // Spawn hologram ring & celebratory bursts at destination (2s ago position)
      this.spawnRewindGhost(a.pos, a.yaw);
      this.spawnBurst(a.pos, 0x4ade80, 14, 5.8);
      this.spawnBurst(a.pos, 0x22d3ee, 10, 5.0);
      if (a.isPlayer) sfx.rewind();
    }
  }

  private getEmoteTexture(id: EmoteId): THREE.CanvasTexture {
    const cached = this.emoteTextures.get(id);
    if (cached) return cached;

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const drawBubbleBase = (fillColor: string) => {
      if (!ctx) return { pad: 16, boxW: size - 32, boxH: size - 50 };
      ctx.clearRect(0, 0, size, size);
      const pad = 16;
      const boxW = size - pad * 2;
      const boxH = size - pad * 2 - 18;
      const r = 34;

      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + boxW - r, pad);
      ctx.quadraticCurveTo(pad + boxW, pad, pad + boxW, pad + r);
      ctx.lineTo(pad + boxW, pad + boxH - r);
      ctx.quadraticCurveTo(pad + boxW, pad + boxH, pad + boxW - r, pad + boxH);
      ctx.lineTo(size / 2 + 16, pad + boxH);
      ctx.lineTo(size / 2, pad + boxH + 18);
      ctx.lineTo(size / 2 - 16, pad + boxH);
      ctx.lineTo(pad + r, pad + boxH);
      ctx.quadraticCurveTo(pad, pad + boxH, pad, pad + boxH - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();

      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#0e1e47';
      ctx.stroke();
      return { pad, boxW, boxH };
    };

    const def = getEmoteById(id);

    const drawContent = (img?: HTMLImageElement) => {
      if (!ctx) return;
      const { pad, boxW, boxH } = drawBubbleBase(def.bg);
      const cx = pad + boxW / 2;
      const cy = pad + boxH / 2;

      if (def.imageUrl) {
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
          ctx.save();
          ctx.clip();
          const innerPad = 10;
          const availW = boxW - innerPad * 2;
          const availH = boxH - innerPad * 2;
          const scale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
          const drawW = img.naturalWidth * scale;
          const drawH = img.naturalHeight * scale;
          ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
          ctx.restore();
        }
        return;
      }

      if (id === 'wave_hi') {
        ctx.font = 'bold 118px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👋', cx, cy + 6);
      } else if (id === 'gg') {
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#0e1e47';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(cx - 82, cy - 52, 164, 104, 24);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.font = '900 84px Fredoka, Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('GG', cx, cy + 4);
        ctx.fillText('GG', cx, cy + 4);
      } else if (id === 'heart') {
        ctx.fillStyle = '#ec4899';
        ctx.strokeStyle = '#0e1e47';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 62);
        ctx.bezierCurveTo(cx - 95, cy + 8, cx - 88, cy - 72, cx - 32, cy - 72);
        ctx.bezierCurveTo(cx - 10, cy - 72, cx, cy - 52, cx, cy - 42);
        ctx.bezierCurveTo(cx, cy - 52, cx + 10, cy - 72, cx + 32, cy - 72);
        ctx.bezierCurveTo(cx + 88, cy - 72, cx + 95, cy + 8, cx, cy + 62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.ellipse(cx - 34, cy - 32, 14, 9, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'laugh') {
        ctx.font = 'bold 124px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('😂', cx, cy + 8);
      } else if (id === 'crown_win') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0e1e47';
        ctx.lineWidth = 9;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 68, cy + 36);
        ctx.lineTo(cx - 56, cy - 42);
        ctx.lineTo(cx - 22, cy - 4);
        ctx.lineTo(cx, cy - 56);
        ctx.lineTo(cx + 22, cy - 4);
        ctx.lineTo(cx + 56, cy - 42);
        ctx.lineTo(cx + 68, cy + 36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx - 68, cy + 34, 136, 22);
        ctx.strokeRect(cx - 68, cy + 34, 136, 22);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx, cy + 12, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'cool') {
        ctx.font = 'bold 124px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('😎', cx, cy + 8);
      } else if (id === 'angry') {
        ctx.font = 'bold 124px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('😡', cx, cy + 8);
      } else if (id === 'fireworks_2027') {
        // Golden midnight fireworks badge for Año Nuevo 2027
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.roundRect(cx - 84, cy - 66, 168, 132, 24);
        ctx.fill();
        ctx.stroke();

        const rays = [
          { dx: -44, dy: -26, col: '#facc15' },
          { dx: 46, dy: -22, col: '#38bdf8' },
          { dx: 0, dy: -38, col: '#f472b6' },
        ];
        for (const r of rays) {
          ctx.strokeStyle = r.col;
          ctx.lineWidth = 4;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx + r.dx + Math.cos(a) * 5, cy + r.dy + Math.sin(a) * 5);
            ctx.lineTo(cx + r.dx + Math.cos(a) * 20, cy + r.dy + Math.sin(a) * 20);
            ctx.stroke();
          }
        }

        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 7;
        ctx.font = '900 50px Fredoka, Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('2027', cx, cy + 32);
        ctx.fillText('2027', cx, cy + 32);
      } else if (def.danceAnim) {
        // Stylized 3D dance note + brake badge bubble
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 62, 0, Math.PI * 2);
        ctx.fill();

        // Musical note / dancing spark
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0e1e47';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(cx - 18, cy + 2);
        ctx.lineTo(cx - 18, cy - 42);
        ctx.lineTo(cx + 22, cy - 52);
        ctx.lineTo(cx + 22, cy - 8);
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.ellipse(cx - 28, cy + 6, 15, 11, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(cx + 12, cy - 4, 15, 11, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // FRENA pill inside speech bubble
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.roundRect(cx - 56, cy + 26, 112, 34, 12);
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0e1e47';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px Fredoka, Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('FRENA', cx, cy + 44);
      }
    };

    drawContent();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.emoteTextures.set(id, tex);

    if (def.imageUrl) {
      const img = new Image();
      img.onload = () => {
        drawContent(img);
        tex.needsUpdate = true;
      };
      img.src = def.imageUrl;
    }
    return tex;
  }

  private getAbilityBubbleTexture(id: AbilityId): THREE.CanvasTexture {
    const cached = this.abilityTextures.get(id);
    if (cached) return cached;

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const def = getAbilityById(id);
    const sprite = ABILITY_SPRITE_CROPS[id] || ABILITY_SPRITE_CROPS.punch;

    const drawContent = (img?: HTMLImageElement) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, size, size);
      const pad = 16;
      const boxW = size - pad * 2;
      const boxH = size - pad * 2 - 18;
      const r = 34;

      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + boxW - r, pad);
      ctx.quadraticCurveTo(pad + boxW, pad, pad + boxW, pad + r);
      ctx.lineTo(pad + boxW, pad + boxH - r);
      ctx.quadraticCurveTo(pad + boxW, pad + boxH, pad + boxW - r, pad + boxH);
      ctx.lineTo(size / 2 + 16, pad + boxH);
      ctx.lineTo(size / 2, pad + boxH + 18);
      ctx.lineTo(size / 2 - 16, pad + boxH);
      ctx.lineTo(pad + r, pad + boxH);
      ctx.quadraticCurveTo(pad, pad + boxH, pad, pad + boxH - r);
      ctx.lineTo(pad, pad + r);
      ctx.quadraticCurveTo(pad, pad, pad + r, pad);
      ctx.closePath();

      ctx.fillStyle = def.iconBg || '#f97316';
      ctx.fill();
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();

      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.clip();
        const innerPad = 14;
        const availW = boxW - innerPad * 2;
        const availH = boxH - innerPad * 2;
        const scale = Math.min(availW / sprite.w, availH / sprite.h);
        const drawW = sprite.w * scale;
        const drawH = sprite.h * scale;
        const cx = pad + boxW / 2;
        const cy = pad + boxH / 2;
        ctx.drawImage(
          img,
          sprite.x,
          sprite.y,
          sprite.w,
          sprite.h,
          cx - drawW / 2,
          cy - drawH / 2,
          drawW,
          drawH
        );
        ctx.restore();
      }
    };

    const cachedSheet = this.spriteSheetCache.get(sprite.src);
    drawContent(cachedSheet);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.abilityTextures.set(id, tex);

    if (!cachedSheet) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.spriteSheetCache.set(sprite.src, img);
        // Redraw all cached ability textures that share this sprite sheet
        for (const [abId, abTex] of this.abilityTextures.entries()) {
          const abSprite = ABILITY_SPRITE_CROPS[abId];
          if (abSprite.src === sprite.src) {
            const c = abTex.image as HTMLCanvasElement;
            const cCtx = c.getContext('2d');
            if (cCtx) {
              const abDef = getAbilityById(abId);
              cCtx.clearRect(0, 0, size, size);
              const pad = 16;
              const boxW = size - pad * 2;
              const boxH = size - pad * 2 - 18;
              const r = 34;
              cCtx.beginPath();
              cCtx.moveTo(pad + r, pad);
              cCtx.lineTo(pad + boxW - r, pad);
              cCtx.quadraticCurveTo(pad + boxW, pad, pad + boxW, pad + r);
              cCtx.lineTo(pad + boxW, pad + boxH - r);
              cCtx.quadraticCurveTo(pad + boxW, pad + boxH, pad + boxW - r, pad + boxH);
              cCtx.lineTo(size / 2 + 16, pad + boxH);
              cCtx.lineTo(size / 2, pad + boxH + 18);
              cCtx.lineTo(size / 2 - 16, pad + boxH);
              cCtx.lineTo(pad + r, pad + boxH);
              cCtx.quadraticCurveTo(pad, pad + boxH, pad, pad + boxH - r);
              cCtx.lineTo(pad, pad + r);
              cCtx.quadraticCurveTo(pad, pad, pad + r, pad);
              cCtx.closePath();
              cCtx.fillStyle = abDef.iconBg || '#f97316';
              cCtx.fill();
              cCtx.lineWidth = 11;
              cCtx.strokeStyle = '#fde047';
              cCtx.stroke();
              cCtx.save();
              cCtx.clip();
              const innerPad = 14;
              const availW = boxW - innerPad * 2;
              const availH = boxH - innerPad * 2;
              const scale = Math.min(availW / abSprite.w, availH / abSprite.h);
              const drawW = abSprite.w * scale;
              const drawH = abSprite.h * scale;
              const cx = pad + boxW / 2;
              const cy = pad + boxH / 2;
              cCtx.drawImage(
                img,
                abSprite.x,
                abSprite.y,
                abSprite.w,
                abSprite.h,
                cx - drawW / 2,
                cy - drawH / 2,
                drawW,
                drawH
              );
              cCtx.restore();
              abTex.needsUpdate = true;
            }
          }
        }
      };
      img.src = sprite.src;
    } else if (!cachedSheet.complete) {
      cachedSheet.addEventListener('load', () => {
        drawContent(cachedSheet);
        tex.needsUpdate = true;
      }, { once: true });
    }
    return tex;
  }

  private spawnRewindGhost(pos: THREE.Vector3, yaw: number) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = yaw;

    // Gradient cyan head -> royal blue torso -> purple legs matching user's reference image_f3c2b8b9.png
    const headMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.85, depthWrite: false });
    const torsoMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.8, depthWrite: false });
    const legMat = new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.85, depthWrite: false });
    const auraMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const materials: THREE.Material[] = [headMat, torsoMat, legMat, auraMat];

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.43, 14, 12), headMat);
    head.position.y = 1.54;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.36, 8, 12), torsoMat);
    torso.position.y = 0.88;
    const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 8), legMat);
    legL.position.set(-0.22, 0.36, 0);
    const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 8), legMat);
    legR.position.set(0.22, 0.36, 0);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 6, 8), torsoMat);
    armL.position.set(-0.52, 0.94, 0);
    armL.rotation.z = 0.4;
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 6, 8), torsoMat);
    armR.position.set(0.52, 0.94, 0);
    armR.rotation.z = -0.4;

    // Swirling energy halo ring behind/under the Rewind boy
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.08, 8, 22, Math.PI * 1.55), auraMat);
    ring.position.set(0, 0.92, -0.05);
    ring.rotation.x = 0.25;

    // Small glowing base splash ring
    const base = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.95, 20), auraMat);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.06;

    group.add(head, torso, legL, legR, armL, armR, ring, base);
    this.matchGroup.add(group);
    this.rewindGhosts.push({ group, materials, ring, life: 0, maxLife: 1.15 });
  }

  private getBoomTexture(): THREE.CanvasTexture {
    if (this.boomTexture) return this.boomTexture;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = 128;
      const cy = 74;
      const spikes = 14;
      // Outer red/orange comic starburst
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rx = i % 2 === 0 ? 116 : 72;
        const ry = i % 2 === 0 ? 64 : 38;
        const px = cx + Math.cos(ang) * rx;
        const py = cy + Math.sin(ang) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 110);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#f97316');
      grad.addColorStop(1, '#dc2626');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#091431';
      ctx.stroke();

      // Bold comic ¡BOOM! text
      ctx.font = '900 48px "Lilita One", "Impact", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#091431';
      ctx.strokeText('¡BOOM!', cx, cy + 2);
      const tGrad = ctx.createLinearGradient(0, cy - 26, 0, cy + 26);
      tGrad.addColorStop(0, '#ffffff');
      tGrad.addColorStop(0.45, '#fde047');
      tGrad.addColorStop(1, '#fb923c');
      ctx.fillStyle = tGrad;
      ctx.fillText('¡BOOM!', cx, cy + 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.boomTexture = tex;
    return tex;
  }

  private spawnBreadExplosion(
    origin: THREE.Vector3,
    fallbackDirX: number,
    fallbackDirZ: number,
    ownerId: number,
    powerScale: number
  ) {
    sfx.boom();
    this.cameraShake = Math.max(this.cameraShake, 0.72);
    if (ownerId === 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    }

    // Visual explosion: fireball + expanding shockwave ring + floating "¡BOOM!" comic burst
    const group = new THREE.Group();
    group.position.copy(origin);
    const fireballMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const fireball = new THREE.Mesh(this.fireballGeo, fireballMat);
    fireball.scale.setScalar(0.5);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.shockwaveGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ring.scale.setScalar(0.4);
    const boomMat = new THREE.SpriteMaterial({
      map: this.getBoomTexture(),
      transparent: true,
      depthWrite: false,
    });
    const boomSprite = new THREE.Sprite(boomMat);
    boomSprite.position.set(0, 1.35, 0);
    boomSprite.scale.set(2.9, 1.65, 1);

    group.add(fireball, ring, boomSprite);
    this.matchGroup.add(group);
    this.explosions.push({
      group,
      fireball,
      fireballMat,
      ring,
      ringMat,
      boomSprite,
      boomMat,
      life: 0,
      maxLife: 0.62,
    });

    this.spawnBurst(origin, 0xf97316, 18, 9.5);
    this.spawnBurst(origin, 0xfacc15, 14, 8.2);
    this.spawnBurst(origin, 0xef4444, 12, 7.6);
    this.spawnBurst(origin, 0xffffff, 8, 6.4);

    const blastRadius = 5.4 * powerScale;

    // Shatter breakable blocks within the explosion blast
    if (this.currentMap) {
      for (const o of this.currentMap.obstacles) {
        if (o.kind !== 'wall' || !o.breakable || o.broken) continue;
        const dx = Math.max(0, Math.abs(origin.x - o.x) - o.halfW);
        const dy = Math.max(0, Math.abs(origin.y - o.y) - o.halfH);
        const dz = Math.max(0, Math.abs(origin.z - o.z) - o.halfD);
        if (Math.hypot(dx, dy, dz) <= blastRadius) {
          this.breakBlockObstacle(o);
        }
      }
    }

    // Deduplicate remote direct hit if owner was a remote rival who already pushed a targeted hit
    let recentlyDirectHit = false;
    if (ownerId <= -100) {
      const slotIdx = -100 - ownerId;
      for (const ra of this.remoteActors.values()) {
        if (ra.slotIndex === slotIdx && Date.now() - ra.lastHitAppliedAt < 450) {
          recentlyDirectHit = true;
          break;
        }
      }
    }

    // Blast all nearby local actors (bots + player if thrown by rival)
    for (const other of this.actors) {
      if (other.id === ownerId || other.eliminated || other.qualified) continue;
      if (other.isPlayer && recentlyDirectHit) continue;
      const dx = other.pos.x - origin.x;
      const dz = other.pos.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= blastRadius && Math.abs(other.pos.y + 0.9 - origin.y) < 3.4) {
        if (other.shieldTimer <= 0 && other.invisTimer <= 0) {
          const falloff = Math.max(0.35, 1 - dist / blastRadius);
          let dirX = dx;
          let dirZ = dz;
          const len = Math.hypot(dirX, dirZ);
          if (len > 0.05) {
            dirX /= len;
            dirZ /= len;
          } else {
            dirX = fallbackDirX;
            dirZ = fallbackDirZ;
          }
          const kb = (18.5 + 8.0 * falloff) * powerScale;
          other.vel.x = dirX * kb;
          other.vel.z = dirZ * kb;
          other.vel.y = Math.max(other.vel.y, 9.5 + 3.5 * falloff);
          other.stunTimer = Math.max(other.stunTimer, 0.78);
          other.grounded = false;
          this.spawnBurst(other.pos, 0xf97316, 10, 6.2);
          if (other.isPlayer) {
            sfx.hit();
            this.hitFlash = 0.78;
            this.cameraShake = Math.max(this.cameraShake, 0.72);
          }
        } else {
          this.spawnBurst(other.pos, 0xa855f7, 6, 4.2);
        }
      }
    }

    // Blast all nearby online rivals when thrown by the local player
    if (ownerId === 0) {
      for (const ra of this.remoteActors.values()) {
        if (ra.eliminated || ra.qualified) continue;
        const dx = ra.pos.x - origin.x;
        const dz = ra.pos.z - origin.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= blastRadius && Math.abs(ra.pos.y + 0.9 - origin.y) < 3.4) {
          if (!ra.shielded && !ra.invisible) {
            const falloff = Math.max(0.35, 1 - dist / blastRadius);
            let dirX = dx;
            let dirZ = dz;
            const len = Math.hypot(dirX, dirZ);
            if (len > 0.05) {
              dirX /= len;
              dirZ /= len;
            } else {
              dirX = fallbackDirX;
              dirZ = fallbackDirZ;
            }
            const kb = (18.5 + 8.0 * falloff) * powerScale;
            this.hitRemoteRival(ra, dirX * kb, 9.5 + 3.5 * falloff, dirZ * kb, 0.78, 0xf97316);
          } else {
            this.spawnBurst(ra.pos, 0xa855f7, 6, 4.2);
          }
        }
      }
    }
  }

  private showBanner(msg: string) {
    this.statusBanner = msg;
    this.statusBannerTimer = 1.25;
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: number, count: number, speed: number) {
    if (this.particles.length > 90) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(origin.x, origin.y + 0.6, origin.z);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      const vel = new THREE.Vector3(Math.cos(a) * spd, 2 + Math.random() * 4.5, Math.sin(a) * spd);
      this.matchGroup.add(m);
      this.particles.push({ mesh: m, vel, life: 0, maxLife: 0.45 + Math.random() * 0.3 });
    }
  }

  private getFootstepColor(fs: FootstepId, t: number): number {
    switch (fs) {
      case 'fire':
        return Math.random() > 0.5 ? 0xf97316 : 0xef4444;
      case 'rainbow': {
        const colors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xa855f7];
        return colors[Math.floor(t * 6) % colors.length];
      }
      case 'coins':
        return 0xfbbf24;
      case 'ice':
        return 0x7dd3fc;
      case 'hearts':
        return 0xec4899;
      case 'leaves':
        return 0x4ade80;
      case 'galaxy':
        return Math.random() > 0.5 ? 0x8b5cf6 : 0x38bdf8;
      default:
        return 0xfef08a;
    }
  }

  private stepMatch(dt: number) {
    if (!this.currentMap || this.paused) return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 2.5);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }

    const map = this.currentMap;
    const isBDMapGlobal = this.currentMapId === 'blockdash' || this.currentMapId === 'blockdash_respawn';
    if (!isBDMapGlobal || this.matchPhase === 'playing') {
      map.update(this.totalTime, dt, this.matchElapsed);
    }

    if (this.matchPhase === 'countdown') {
      this.countdownTimer -= dt;
      const ceil = Math.ceil(this.countdownTimer);
      if (ceil !== this.lastCountdownInt && ceil <= 3 && ceil >= 1) {
        this.lastCountdownInt = ceil;
        sfx.countdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.matchPhase = 'playing';
        sfx.countdown(true);
        this.showBanner('¡CORRE!');
      }
      this.updateCamera(dt);
      this.actors.forEach((a) => a.rig.animate(this.totalTime, 0, true, false, false, 'hero'));
      return;
    }

    if (this.matchPhase === 'playing') {
      this.matchElapsed += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.currentMapId === 'lasertracer' || this.currentMapId === 'lasertracer_respawn') {
        if (this.matchElapsed >= 18 && this.lastLaserTier < 1) {
          this.lastLaserTier = 1;
          this.showBanner('¡LÁSERES: MEDIO! ⚡');
        } else if (this.matchElapsed >= 38 && this.lastLaserTier < 2) {
          this.lastLaserTier = 2;
          this.showBanner('¡LÁSERES: ALTO! 🔥');
        }
      } else if (
        (this.currentMapId === 'lavaland' || this.currentMapId === 'lavaland_respawn') &&
        this.matchElapsed >= 120 &&
        !this.lavaSinkOnlyAnnounced
      ) {
        this.lavaSinkOnlyAnnounced = true;
        this.showBanner('¡2 MINUTOS! ¡BLOQUES SOLO HUNDIÉNDOSE! 🔥');
      }
    }

    // Cooldowns (independent for Gestos and Habilidades)
    for (let i = 0; i < 4; i++) {
      if (this.emoteCooldowns[i] > 0) {
        this.emoteCooldowns[i] = Math.max(0, this.emoteCooldowns[i] - dt);
      }
      if (this.abilityCooldowns[i] > 0) {
        this.abilityCooldowns[i] = Math.max(0, this.abilityCooldowns[i] - dt);
      }
    }
    if (this.combatPunchCd > 0) {
      this.combatPunchCd = Math.max(0, this.combatPunchCd - dt);
    }
    if (this.combatKickCd > 0) {
      this.combatKickCd = Math.max(0, this.combatKickCd - dt);
    }

    // Update banana traps
    for (let i = this.bananas.length - 1; i >= 0; i--) {
      const b = this.bananas[i];
      b.life -= dt;
      b.mesh.rotation.z += dt * 1.4;
      if (b.life <= 0) {
        this.matchGroup.remove(b.mesh);
        this.bananas.splice(i, 1);
      }
    }

    // Update thrown projectiles (Spit, Diamond Dice, and explosive Bread Block Throw!)
    for (let i = this.diceProjectiles.length - 1; i >= 0; i--) {
      const dp = this.diceProjectiles[i];
      dp.life -= dt;
      dp.vel.y -= 14 * dt;
      dp.pos.addScaledVector(dp.vel, dt);
      const isBread = dp.kind === 'bread';
      const isSpit = dp.kind === 'spit';

      let hitGround = false;
      if (dp.pos.y <= 0.22 && dp.vel.y < 0) {
        if (isBread) {
          dp.pos.y = 0.22;
          hitGround = true;
        } else if (dp.pos.y < 0.08) {
          dp.pos.y = 0.08;
          dp.vel.y = Math.abs(dp.vel.y) * 0.55;
        }
      }
      dp.mesh.position.copy(dp.pos);
      dp.mesh.rotation.x += (isBread ? 12 : 18) * dt;
      dp.mesh.rotation.y += (isBread ? 10 : 14) * dt;

      if (isBread && Math.random() < 0.45) {
        this.spawnBurst(dp.pos, Math.random() > 0.5 ? 0xf97316 : 0xfacc15, 1, 2.2);
      }

      let hitWall = false;
      if (isBread) {
        for (const o of map.obstacles) {
          if (o.kind !== 'wall' || o.broken) continue;
          if (
            Math.abs(dp.pos.x - o.x) <= o.halfW + 0.35 &&
            Math.abs(dp.pos.y - o.y) <= o.halfH + 0.35 &&
            Math.abs(dp.pos.z - o.z) <= o.halfD + 0.35
          ) {
            hitWall = true;
            break;
          }
        }
      }

      let hitRival = false;
      const is2027 = dp.kind === 'dice_2027';
      const hitDist = isSpit ? 1.38 : isBread ? 1.35 : is2027 ? 1.4 : 1.1;
      const hitHeight = isSpit ? 1.55 : isBread ? 1.5 : is2027 ? 1.5 : 1.35;
      for (const other of this.actors) {
        if (other.id === dp.ownerId || other.eliminated || other.qualified) continue;
        const d = Math.hypot(other.pos.x - dp.pos.x, other.pos.z - dp.pos.z);
        if (d < hitDist && Math.abs(other.pos.y + 0.9 - dp.pos.y) < hitHeight) {
          hitRival = true;
          if (!isBread) {
            if (other.shieldTimer <= 0 && other.invisTimer <= 0) {
              const baseKb = isSpit ? 22.5 : is2027 ? 58.5 : 19.5;
              const kb = baseKb * dp.powerScale;
              other.vel.x = dp.dirX * kb;
              other.vel.z = dp.dirZ * kb;
              other.vel.y = isSpit ? 9.2 : is2027 ? 14.0 : 8.2;
              other.stunTimer = isSpit ? 0.85 : is2027 ? 1.5 : 0.72;
              this.spawnBurst(dp.pos, is2027 ? 0xfacc15 : (isSpit ? 0xa855f7 : 0xffffff), is2027 ? 20 : 12, is2027 ? 8.5 : 6.0);
              this.spawnBurst(dp.pos, is2027 ? 0x38bdf8 : (isSpit ? 0xd946ef : 0xef4444), is2027 ? 16 : 9, is2027 ? 7.0 : 5.2);
              if (is2027) {
                this.spawnBurst(dp.pos, 0xf43f5e, 12, 6.0);
              }
              if (dp.ownerId === 0) {
                sfx.hit();
                this.hitstopTimer = is2027 ? 0.08 : 0.045;
                this.cameraShake = is2027 ? 0.75 : (isSpit ? 0.5 : 0.42);
              }
              if (other.isPlayer) {
                sfx.hit();
                this.hitFlash = is2027 ? 0.95 : 0.65;
                this.cameraShake = is2027 ? 0.85 : 0.52;
              }
            } else {
              this.spawnBurst(dp.pos, 0xa855f7, 6, 4.0);
            }
          }
          break;
        }
      }

      if (!hitRival && dp.ownerId === 0) {
        for (const ra of this.remoteActors.values()) {
          if (ra.eliminated || ra.qualified) continue;
          const d = Math.hypot(ra.pos.x - dp.pos.x, ra.pos.z - dp.pos.z);
          if (d < hitDist && Math.abs(ra.pos.y + 0.9 - dp.pos.y) < hitHeight) {
            hitRival = true;
            if (!isBread) {
              if (!ra.shielded && !ra.invisible) {
                const baseKb = isSpit ? 22.5 : is2027 ? 58.5 : 19.5;
                const kb = baseKb * dp.powerScale;
                this.spawnBurst(dp.pos, is2027 ? 0xfacc15 : (isSpit ? 0xa855f7 : 0xffffff), is2027 ? 20 : 12, is2027 ? 8.5 : 6.0);
                this.hitRemoteRival(
                  ra,
                  dp.dirX * kb,
                  isSpit ? 9.2 : is2027 ? 14.0 : 8.2,
                  dp.dirZ * kb,
                  isSpit ? 0.85 : is2027 ? 1.5 : 0.72,
                  is2027 ? 0xfacc15 : (isSpit ? 0xd946ef : 0xef4444)
                );
              } else {
                this.spawnBurst(dp.pos, 0xa855f7, 6, 4.0);
              }
            }
            break;
          }
        }
      }

      const shouldDetonate = isBread && (hitRival || hitWall || hitGround || dp.life <= 0);
      if (shouldDetonate) {
        this.spawnBreadExplosion(dp.pos, dp.dirX, dp.dirZ, dp.ownerId, dp.powerScale);
      }

      if (shouldDetonate || hitRival || dp.life <= 0) {
        this.matchGroup.remove(dp.mesh);
        this.diceProjectiles.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      pt.vel.y -= 14 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      const s = Math.max(0.01, 1 - pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(s);
      if (pt.life >= pt.maxLife) {
        this.matchGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Update Rewind hologram ghosts
    for (let i = this.rewindGhosts.length - 1; i >= 0; i--) {
      const g = this.rewindGhosts[i];
      g.life += dt;
      const ratio = 1 - g.life / g.maxLife;
      g.ring.rotation.z += dt * 7.5;
      g.group.position.y += dt * 0.45;
      for (const m of g.materials) {
        m.opacity = Math.max(0, ratio * 0.82);
      }
      if (g.life >= g.maxLife) {
        this.matchGroup.remove(g.group);
        g.materials.forEach((m) => m.dispose());
        this.rewindGhosts.splice(i, 1);
      }
    }

    // Update ¡BOOM! explosions
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life += dt;
      const t = Math.min(1, ex.life / ex.maxLife);
      const fireScale = 0.6 + t * 4.4;
      ex.fireball.scale.setScalar(fireScale);
      ex.fireballMat.opacity = Math.max(0, (1 - t) * 0.85);
      ex.fireballMat.color.setHex(t < 0.25 ? 0xfef08a : t < 0.6 ? 0xf97316 : 0xef4444);

      const ringScale = 0.5 + t * 5.2;
      ex.ring.scale.setScalar(ringScale);
      ex.ringMat.opacity = Math.max(0, (1 - t) * 0.9);

      const pop = t < 0.18 ? 0.55 + (t / 0.18) * 0.75 : 1.3 - (t - 0.18) * 0.25;
      ex.boomSprite.position.y = 1.3 + t * 1.9;
      ex.boomSprite.scale.set(2.9 * pop, 1.65 * pop, 1);
      ex.boomMat.opacity = t > 0.65 ? Math.max(0, (1 - t) / 0.35) : 1;

      if (ex.life >= ex.maxLife) {
        this.matchGroup.remove(ex.group);
        ex.fireballMat.dispose();
        ex.ringMat.dispose();
        ex.boomMat.dispose();
        this.explosions.splice(i, 1);
      }
    }

    // Step all 16 actors
    const mapDef = getMapById(this.currentMapId);
    let aliveCount = 0;
    let qualifiedCount = 0;

    for (const a of this.actors) {
      if (a.eliminated) {
        a.rig.root.visible = false;
        a.discoBallMesh.visible = false;
        a.nameplate.visible = false;
        a.emoteSprite.visible = false;
        continue;
      }
      aliveCount++;
      if (a.emoteTimer > 0) a.emoteTimer = Math.max(0, a.emoteTimer - dt);
      if (a.danceTimer > 0) {
        a.danceTimer = Math.max(0, a.danceTimer - dt);
        if (a.danceTimer <= 0) {
          a.activeDanceAnim = null;
          a.danceFreeMove = false;
        }
      }
      if (a.qualified) {
        qualifiedCount++;
        a.discoBallMesh.visible = false;
        a.rig.bodyPivot.visible = true;
        if (a.emoteTimer > 0 && (a.isPlayer || a.invisTimer <= 0)) {
          a.emoteSprite.visible = true;
          a.emoteSprite.position.set(a.pos.x, a.pos.y + 3.55, a.pos.z);
        } else {
          a.emoteSprite.visible = false;
        }
        const qualAnim = a.danceTimer > 0 && a.activeDanceAnim ? a.activeDanceAnim : this.profile.equippedAnim;
        a.rig.animate(this.totalTime, 0, true, false, false, qualAnim);
        continue;
      }

      if (a.stunTimer > 0) a.stunTimer -= dt;
      if (a.shieldTimer > 0) a.shieldTimer -= dt;
      if (a.invisTimer > 0) a.invisTimer = Math.max(0, a.invisTimer - dt);
      if (a.discoBallTimer > 0) a.discoBallTimer = Math.max(0, a.discoBallTimer - dt);
      if (a.speedBoostTimer > 0) a.speedBoostTimer -= dt;
      if (a.spitUnderblockTimer > 0) {
        a.spitUnderblockTimer = Math.max(0, a.spitUnderblockTimer - dt);
        if (Math.random() < 0.35) {
          this.spawnBurst(a.pos, Math.random() < 0.5 ? 0xa855f7 : 0x38bdf8, 1, 2.2);
        }
      }
      if (a.jumpBuffer > 0) a.jumpBuffer -= dt;
      if (a.punchTimer > 0) a.punchTimer = Math.max(0, a.punchTimer - dt);
      if (a.kickTimer > 0) a.kickTimer = Math.max(0, a.kickTimer - dt);
      if (a.aiCombatCd > 0) a.aiCombatCd = Math.max(0, a.aiCombatCd - dt);

      let moveX = 0;
      let moveZ = 0;

      if (this.matchPhase === 'playing') {
        if (a.isPlayer) {
          let ix = this.touchMoveX;
          let iz = this.touchMoveY;
          const ctrl = this.profile.controls || DEFAULT_CONTROLS;
          if (this.heldKeys.has(ctrl.up) || this.heldKeys.has('ArrowUp')) iz -= 1;
          if (this.heldKeys.has(ctrl.down) || this.heldKeys.has('ArrowDown')) iz += 1;
          if (this.heldKeys.has(ctrl.left) || this.heldKeys.has('ArrowLeft')) ix -= 1;
          if (this.heldKeys.has(ctrl.right) || this.heldKeys.has('ArrowRight')) ix += 1;
          const len = Math.hypot(ix, iz);
          if (len > 1) {
            ix /= len;
            iz /= len;
          }
          const sin = Math.sin(this.cameraYaw);
          const cos = Math.cos(this.cameraYaw);
          moveX = ix * cos + iz * sin;
          moveZ = -ix * sin + iz * cos;
        } else {
          // Pro AI bot steering (much smarter & faster reactions)
          a.aiDecisionTimer -= dt;
          if (a.aiDecisionTimer <= 0) {
            a.aiDecisionTimer = 0.12 + Math.random() * 0.16;
            a.aiTargetX = (Math.random() - 0.5) * (map.isRace ? 7.5 : 12);
          }
          if (map.isRace) {
            moveZ = -1;
            let bestPlat = null as (typeof map.platforms)[number] | null;
            let bestScore = Infinity;
            let groundUnderAhead = false;
            for (const p of map.platforms) {
              if (p.fallingTile && (p.fallingTile.fallen || p.fallingTile.triggered)) continue;
              if (p.y > a.pos.y + 2.4) continue;
              if (p.z < a.pos.z - 0.4 && p.z > a.pos.z - 18) {
                const score = (a.pos.z - p.z) * 0.85 + Math.abs(p.x - a.pos.x) * 0.55;
                if (score < bestScore) {
                  bestScore = score;
                  bestPlat = p;
                }
              }
              const lookZ = a.pos.z - 2.1;
              let ldx = a.pos.x - p.x;
              let ldz = lookZ - p.z;
              if (p.rotY) {
                const c = Math.cos(p.rotY);
                const s = Math.sin(p.rotY);
                const rx = ldx * c - ldz * s;
                const rz = ldx * s + ldz * c;
                ldx = rx;
                ldz = rz;
              }
              const inFoot =
                p.shape === 'disc'
                  ? Math.hypot(ldx, ldz) <= p.w / 2 - 0.1
                  : Math.abs(ldx) <= p.w / 2 - 0.1 && Math.abs(ldz) <= p.d / 2 - 0.1;
              if (inFoot && Math.abs(p.y - a.pos.y) < 1.9) {
                groundUnderAhead = true;
              }
            }
            const laneOffset = ((a.id % 5) - 2) * (bestPlat ? Math.min(0.42, bestPlat.w * 0.08) : 0.35);
            const desiredX = bestPlat ? bestPlat.x + laneOffset : a.aiTargetX;
            moveX = THREE.MathUtils.clamp((desiredX - a.pos.x) * 0.72, -1, 1);
            if (!groundUnderAhead && a.grounded) {
              a.jumpBuffer = 0.18;
            } else if (!groundUnderAhead && !a.grounded && !a.diving && !a.diveUsedInAir && a.vel.y < 1.2) {
              this.performDive(a);
            }
            // Jump or dodge obstacles ahead reliably
            for (const o of map.obstacles) {
              const dz = a.pos.z - o.z;
              if (dz > 0.6 && dz < 5.0) {
                if (o.kind === 'wall' || o.kind === 'sweeper' || o.kind === 'laser') {
                  if (a.grounded && Math.abs(a.pos.x - o.x) < 4.2) {
                    a.jumpBuffer = 0.18;
                  }
                } else if (o.kind === 'slider' || o.kind === 'ball') {
                  if (Math.abs(a.pos.x - o.x) < 2.8) {
                    moveX = a.pos.x >= o.x ? 1 : -1;
                  }
                } else if (a.grounded && Math.abs(a.pos.x - o.x) < 3.6 && Math.random() < 0.38 * a.aiSkill) {
                  a.jumpBuffer = 0.16;
                }
              }
            }
          } else {
            // Survival AI: stay away from edges, hop onto safe blocks in Lava Land / Honey Drop, dodge lasers & smash breakable blocks
            const isLavaMap = this.currentMapId === 'lavaland' || this.currentMapId === 'lavaland_respawn';
            const isHoneyMap = this.currentMapId === 'honeydrop' || this.currentMapId === 'honeydrop_respawn';
            if (isLavaMap) {
              let standingBlock: (typeof map.platforms)[number] | null = null;
              let bestTarget: (typeof map.platforms)[number] | null = null;
              let bestScore = Infinity;
              for (const p of map.platforms) {
                const d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z);
                if (d < p.w * 0.52 && Math.abs(p.y - a.pos.y) < 1.2) {
                  standingBlock = p;
                }
                const lb = p.lavaBlock;
                if (!lb || p.y < -1.0) continue;
                if (lb.state === 'down') continue;
                const statePenalty =
                  lb.state === 'up' ? 0 : lb.state === 'rising' ? 1.2 : lb.state === 'shaking' ? 9 : 14;
                const spreadBias = ((a.id * 7) % 5) * 0.6;
                const score = d * 0.7 + statePenalty + Math.abs((p.x + p.z) * 0.15 - spreadBias);
                if (score < bestScore) {
                  bestScore = score;
                  bestTarget = p;
                }
              }
              if (bestTarget) {
                const dx = bestTarget.x - a.pos.x;
                const dz = bestTarget.z - a.pos.z;
                const dist = Math.hypot(dx, dz);
                if (dist > 0.75) {
                  moveX = THREE.MathUtils.clamp((dx / dist) * 0.95, -0.95, 0.95);
                  moveZ = THREE.MathUtils.clamp((dz / dist) * 0.95, -0.95, 0.95);
                }
                const lookX = a.pos.x + moveX * 1.9;
                const lookZ = a.pos.z + moveZ * 1.9;
                const hasSafeAhead = map.platforms.some(
                  (p) =>
                    p.y > -0.5 &&
                    Math.hypot(lookX - p.x, lookZ - p.z) <= p.w * 0.5 &&
                    p.lavaBlock?.state !== 'sinking'
                );
                const dangerUnderFoot =
                  standingBlock?.lavaBlock &&
                  (standingBlock.lavaBlock.state === 'shaking' || standingBlock.lavaBlock.state === 'sinking');
                if ((dangerUnderFoot || !hasSafeAhead) && a.grounded && dist > 1.2) {
                  a.jumpBuffer = 0.15;
                }
              }
            } else if (isHoneyMap) {
              let standingTile: (typeof map.platforms)[number] | null = null;
              let bestTile: (typeof map.platforms)[number] | null = null;
              let bestScore = Infinity;
              for (const p of map.platforms) {
                if (p.fallingTile?.fallen) continue;
                const d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z);
                if (d < 1.7 && Math.abs(p.y - a.pos.y) < 1.2) {
                  standingTile = p;
                }
                if (Math.abs(p.y - a.pos.y) > 2.4) continue;
                const trigPenalty = p.fallingTile?.triggered ? 18 : 0;
                const jitter = ((a.id * 11 + Math.round(p.x * 3)) % 7) * 0.45;
                const score = d + trigPenalty + jitter;
                if (score < bestScore) {
                  bestScore = score;
                  bestTile = p;
                }
              }
              if (bestTile) {
                const dx = bestTile.x - a.pos.x;
                const dz = bestTile.z - a.pos.z;
                const dist = Math.hypot(dx, dz);
                if (dist > 0.45) {
                  moveX = THREE.MathUtils.clamp((dx / dist) * 0.88, -0.88, 0.88);
                  moveZ = THREE.MathUtils.clamp((dz / dist) * 0.88, -0.88, 0.88);
                }
                if ((standingTile?.fallingTile?.triggered || dist > 2.6) && a.grounded) {
                  a.jumpBuffer = 0.14;
                }
              }
            } else {
              const targetZ = Math.sin(this.totalTime * 0.6 + a.id) * 5;
              moveX = THREE.MathUtils.clamp((a.aiTargetX * 0.6 - a.pos.x) * 0.25, -0.9, 0.9);
              moveZ = THREE.MathUtils.clamp((targetZ - a.pos.z) * 0.25, -0.9, 0.9);
            }
            for (const o of map.obstacles) {
              if (o.kind === 'wall') {
                if (o.broken) continue;
                const dz = a.pos.z - o.z;
                if (dz > 0.3 && dz < 4.8 && Math.abs(a.pos.x - o.x) < o.halfW + 0.9) {
                  if (o.breakable) {
                    // Breakable block ahead: face it and smash through with kick/punch/dive!
                    if (dz < 3.4 && Math.abs(a.pos.x - o.x) < o.halfW + 0.45 && a.stunTimer <= 0) {
                      a.yaw = Math.PI;
                      if (a.aiCombatCd <= 0) {
                        a.aiCombatCd = 3.5;
                        if (Math.random() < 0.55) {
                          this.performCombatKick(a);
                        } else {
                          this.performCombatPunch(a);
                        }
                      } else if (!a.diving && a.grounded) {
                        this.performDive(a);
                      }
                    }
                  } else if (o.y - o.halfH > 1.3) {
                    // Elevated underblock: slide underneath
                    if (a.grounded && !a.diving && Math.random() < 0.15 * a.aiSkill) {
                      a.yaw = Math.PI;
                      this.performDive(a);
                    }
                  } else if (o.halfW >= 9.0 && o.y + o.halfH <= 2.2) {
                    // Full-width ground block: jump cleanly over it
                    if (dz < 3.4 && a.grounded) {
                      a.jumpBuffer = 0.14;
                    }
                  } else if (o.bumper) {
                    // Horizontal peach connector bar: jump over it cleanly
                    if (dz < 3.4 && a.grounded) {
                      a.jumpBuffer = 0.14;
                    }
                  } else if (o.spiky && a.grounded) {
                    // Actively steer away from spike blocks with stronger pull toward the nearest gap
                    moveX = a.pos.x >= o.x ? 1.0 : -1.0;
                  } else if (a.grounded) {
                    moveX = a.pos.x > o.x ? 1 : -1;
                  }
                }
              } else if (o.kind === 'track_laser') {
                const dz = a.pos.z - o.z;
                if (o.laserMode === 'horizontal' && dz > 0.2 && dz < 5.2 && a.grounded) {
                  a.jumpBuffer = 0.18;
                } else if (
                  o.laserMode === 'vertical' &&
                  dz > -0.5 &&
                  dz < 7.2 &&
                  Math.abs(a.pos.x - o.x) < 3.0
                ) {
                  moveX = a.pos.x >= o.x ? 1 : -1;
                }
              } else if (o.kind === 'laser') {
                if (o.active === false) continue;
                const cos = Math.cos(o.angle);
                const sin = Math.sin(o.angle);
                const rx = a.pos.x - o.x;
                const rz = a.pos.z - o.z;
                const lx = rx * cos - rz * sin;
                const lz = rx * sin + rz * cos;
                if (Math.abs(lx) < o.halfW + 0.6 && Math.abs(lz) < 3.1 && a.grounded) {
                  a.jumpBuffer = 0.18;
                }
              } else if (o.kind === 'sweeper' && a.grounded) {
                a.jumpBuffer = 0.16;
              }
            }

            // Bots occasionally punch or kick nearby rivals in Block Dash
            if (this.isBlockDashMap() && a.aiCombatCd <= 0 && a.stunTimer <= 0) {
              for (const other of this.actors) {
                if (other.id === a.id || other.eliminated || other.qualified || other.invisTimer > 0) continue;
                if (other.pos.distanceTo(a.pos) < 2.5 && Math.random() < 0.04 * a.aiSkill) {
                  a.yaw = Math.atan2(other.pos.x - a.pos.x, other.pos.z - a.pos.z);
                  a.aiCombatCd = 3.5;
                  if (Math.random() < 0.5) this.performCombatPunch(a);
                  else this.performCombatKick(a);
                  break;
                }
              }
            }
          }
        }
      }

      // Active Kick slide collision against rivals (knockback + 0.6s stun!)
      if (a.kickTimer > 0 && this.matchPhase === 'playing') {
        const fx = Math.sin(a.yaw);
        const fz = Math.cos(a.yaw);
        for (const other of this.actors) {
          if (other.id === a.id || other.eliminated || other.qualified || a.kickHitIds.has(other.id)) continue;
          if (other.shieldTimer > 0 || other.invisTimer > 0) continue;
          const d = Math.hypot(other.pos.x - a.pos.x, other.pos.z - a.pos.z);
          if (d < 1.55 && Math.abs(other.pos.y - a.pos.y) < 1.3) {
            a.kickHitIds.add(other.id);
            other.vel.x = fx * 15.5;
            other.vel.z = fz * 15.5;
            other.vel.y = 6.2;
            other.stunTimer = 0.6;
            this.spawnBurst(other.pos, 0x38bdf8, 10, 5.8);
            if (a.isPlayer) {
              sfx.hit();
              this.hitstopTimer = 0.04;
              this.cameraShake = 0.4;
            }
            if (other.isPlayer) {
              this.hitFlash = 0.65;
              this.cameraShake = 0.45;
            }
          }
        }
        if (a.isPlayer) {
          for (const ra of this.remoteActors.values()) {
            if (ra.eliminated || ra.qualified || a.kickHitRemoteUids.has(ra.uid)) continue;
            if (ra.shielded || ra.invisible) continue;
            const d = Math.hypot(ra.pos.x - a.pos.x, ra.pos.z - a.pos.z);
            if (d < 1.65 && Math.abs(ra.pos.y - a.pos.y) < 1.4) {
              a.kickHitRemoteUids.add(ra.uid);
              this.hitRemoteRival(ra, fx * 15.5, 6.2, fz * 15.5, 0.6, 0x38bdf8);
            }
          }
        }
      }

      // Diving countdown
      if (a.diving) {
        a.diveTimer -= dt;
        if (a.diveTimer <= 0) a.diving = false;
      }

      // Ground check against static platforms
      let onGround = false;
      let groundY = -999;
      let friction = 1.0;
      let boostZ = 0;
      let bounceY = 0;

      for (const p of map.platforms) {
        if (p.fallingTile && p.fallingTile.fallen) continue;
        if (p.lavaBlock && p.y < -2.35) continue;
        if (p.chessDisabled) continue;
        let localDx = a.pos.x - p.x;
        let localDz = a.pos.z - p.z;
        if (p.rotY) {
          const cos = Math.cos(p.rotY);
          const sin = Math.sin(p.rotY);
          const rx = localDx * cos - localDz * sin;
          const rz = localDx * sin + localDz * cos;
          localDx = rx;
          localDz = rz;
        }
        const isBDMainDeck = isBDMapGlobal && p.y === 0 && p.d >= 24;
        const padX = isBDMainDeck ? 0.55 : 0.38;
        const padZ = isBDMainDeck ? 0.65 : 0.38;
        const onFootprint =
          p.shape === 'disc'
            ? Math.hypot(localDx, localDz) <= p.w / 2 + 0.36
            : Math.abs(localDx) <= p.w / 2 + padX && Math.abs(localDz) <= p.d / 2 + padZ;
        if (onFootprint) {
          const dropMargin = a.vel.y < -8 ? 1.15 : 0.85;
          if (a.pos.y >= p.y - dropMargin && a.pos.y <= p.y + 0.55 && a.vel.y <= 1.2) {
            if (p.y > groundY) {
              groundY = p.y;
              onGround = true;
              friction = p.friction ?? 1.0;
              boostZ = p.boostZ ?? 0;
              bounceY = p.bounceY ?? 0;
              if (p.fallingTile && !p.fallingTile.triggered) {
                p.fallingTile.triggered = true;
              }
              if (p.chessCarryVx) {
                a.pos.x += p.chessCarryVx * dt;
              }
              if (p.chessStrikeActive && a.stunTimer <= 0 && a.shieldTimer <= 0) {
                const push = p.chessStrikePush ?? { x: 0, z: 0 };
                a.vel.y = 11.5;
                a.vel.x += push.x;
                a.vel.z += push.z;
                a.stunTimer = 0.48;
                a.grounded = false;
                if (a.isPlayer) sfx.hit();
                this.spawnBurst(a.pos, 0xf43f5e, 10, 5.5);
              }
            }
          }
        }
      }

      if (onGround) {
        a.pos.y = groundY;
        a.vel.y = 0;
        a.grounded = true;
        a.coyoteTimer = 0.13;
        a.diveUsedInAir = false;
        if (bounceY > 0) {
          a.vel.y = bounceY;
          a.grounded = false;
          if (a.isPlayer) sfx.bounce();
          this.spawnBurst(a.pos, 0xf43f5e, 10, 5.2);
        }
      } else {
        a.grounded = false;
        a.coyoteTimer = Math.max(0, a.coyoteTimer - dt);
      }

      // Apply jump from input buffer
      if (a.jumpBuffer > 0 && a.coyoteTimer > 0 && a.stunTimer <= 0) {
        a.vel.y = 9.0;
        a.grounded = false;
        a.coyoteTimer = 0;
        a.jumpBuffer = 0;
        if (a.isPlayer) {
          sfx.jump();
          this.jumpsCount++;
        }
        this.spawnBurst(a.pos, 0xffffff, 5, 2.8);
      }

      // Horizontal acceleration, slippery ice/water-slide drift & downhill water current
      const isWaterSlide = onGround && boostZ < 0 && this.matchPhase === 'playing';
      const baseSpeed =
        (a.isPlayer ? 10.6 : 9.4 * a.aiSkill + 1.0) *
        (a.speedBoostTimer > 0 ? 1.55 : 1.0) *
        (a.discoBallTimer > 0 ? 2.0 : 1.0);
      if (this.matchPhase !== 'playing') {
        a.vel.x = 0;
        a.vel.z = 0;
      } else if (a.danceTimer > 0 && !a.danceFreeMove && a.stunTimer <= 0) {
        // Braking dance emote locks out movement input & rapidly stops all horizontal drift/slide
        const brakePow = a.grounded ? Math.pow(0.0002, dt) : Math.pow(0.02, dt);
        a.vel.x *= brakePow;
        a.vel.z *= brakePow;
        if (Math.abs(a.vel.x) < 0.05) a.vel.x = 0;
        if (Math.abs(a.vel.z) < 0.05) a.vel.z = 0;
      } else if (isWaterSlide) {
        // True slippery water slide: low lateral grip so players drift/glide, plus unstoppable downhill slide current
        if (a.stunTimer <= 0 && !a.diving && a.kickTimer <= 0) {
          const hasInputX = Math.abs(moveX) > 0.05;
          const xAccel = hasInputX ? 11.5 * friction : 1.15 * friction;
          a.vel.x = THREE.MathUtils.lerp(a.vel.x, moveX * baseSpeed * 1.12, Math.min(1, xAccel * dt));
          const desiredVz =
            moveZ < -0.1
              ? Math.min(boostZ * 1.24, -baseSpeed * 1.32)
              : moveZ > 0.1
                ? boostZ * 0.62
                : boostZ;
          if (boostZ <= -20) {
            // Speed boost arrow pad: sharp kick forward + spray
            if (a.vel.z > boostZ * 0.82) {
              a.vel.z = Math.min(a.vel.z, boostZ * 0.85);
              this.spawnBurst(a.pos, 0x38bdf8, 5, 4.5);
            }
            a.vel.z = THREE.MathUtils.lerp(a.vel.z, desiredVz, Math.min(1, 8.5 * dt));
          } else {
            const zRate = a.vel.z > desiredVz ? 3.4 : 1.35;
            a.vel.z = THREE.MathUtils.lerp(a.vel.z, desiredVz, Math.min(1, zRate * dt));
          }
          if (Math.hypot(moveX, moveZ) > 0.12) {
            const targetYaw = Math.atan2(moveX, moveZ);
            let diff = targetYaw - a.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            a.yaw += diff * Math.min(1, 10 * dt);
          }
        } else {
          // Belly-diving or stunned on a water slide keeps you slipping fast down the toboggan!
          a.vel.x *= Math.pow(0.82, dt);
          a.vel.z = THREE.MathUtils.lerp(a.vel.z, boostZ * 1.28, Math.min(1, 2.5 * dt));
        }
        if (Math.hypot(a.vel.x, a.vel.z) > 6.5 && Math.random() < dt * 16) {
          this.spawnBurst(a.pos, 0x7dd3fc, 1, 2.4);
        }
      } else if (a.stunTimer <= 0 && !a.diving && a.kickTimer <= 0) {
        const hasMoveInput = Math.hypot(moveX, moveZ) > 0.05;
        const baseAccel = a.grounded ? 11.5 * friction : 4.2;
        const accel = a.grounded && friction < 0.5 && !hasMoveInput ? baseAccel * 0.35 : baseAccel;
        const targetVx = moveX * baseSpeed;
        const targetVz = moveZ * baseSpeed;
        a.vel.x = THREE.MathUtils.lerp(a.vel.x, targetVx, Math.min(1, accel * dt));
        a.vel.z = THREE.MathUtils.lerp(a.vel.z, targetVz, Math.min(1, accel * dt));
        if (boostZ !== 0) {
          a.vel.z = Math.min(a.vel.z, boostZ);
        }
        if (Math.hypot(moveX, moveZ) > 0.12) {
          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - a.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.yaw += diff * Math.min(1, 13 * dt);
        }
      } else if (a.grounded && a.kickTimer <= 0) {
        const slideDecay = friction < 0.5 ? 0.72 : 0.25;
        a.vel.x *= Math.pow(slideDecay, dt);
        a.vel.z *= Math.pow(slideDecay, dt);
      }

      // Gravity & save previous position for swept anti-tunneling wall collision
      const prevX = a.pos.x;
      const prevY = a.pos.y;
      const prevZ = a.pos.z;
      a.vel.y -= 30 * dt;
      a.pos.addScaledVector(a.vel, dt);

      // Banana slip check
      for (let bi = this.bananas.length - 1; bi >= 0; bi--) {
        const b = this.bananas[bi];
        if (b.ownerId === a.id && b.life > 10.8) continue;
        if (a.pos.distanceTo(b.pos) < 1.15 && a.shieldTimer <= 0 && a.invisTimer <= 0) {
          a.stunTimer = 0.9;
          a.vel.y = 6.5;
          a.vel.z += (Math.random() - 0.5) * 8;
          if (a.isPlayer) sfx.banana();
          this.matchGroup.remove(b.mesh);
          this.bananas.splice(bi, 1);
          this.spawnBurst(a.pos, 0xfacc15, 8, 4.5);
        }
      }

      // Swept 2-pass solid AABB solver for blocks/walls (zero phasing or tunneling in Block Dash!)
      const isBDMap = this.currentMapId === 'blockdash' || this.currentMapId === 'blockdash_respawn';
      const actorR = 0.56;
      const actorH = a.diving || a.kickTimer > 0 || a.spitUnderblockTimer > 0 ? 1.05 : 2.05;
      const isSmashing = a.diving || a.kickTimer > 0 || a.punchTimer > 0;
      for (let pass = 0; pass < 2; pass++) {
        for (const o of map.obstacles) {
          if (o.kind !== 'wall' || o.broken) continue;
          const bMinX = o.x - o.halfW;
          const bMaxX = o.x + o.halfW;
          const bMinY = o.y - o.halfH;
          const bMaxY = o.y + o.halfH;
          const bMinZ = o.z - o.halfD;
          const bMaxZ = o.z + o.halfD;
          const wallDeltaZ = isBDMap ? o.speed * dt : 0;
          const prevWallZ = o.z - wallDeltaZ;
          const prevBMinZ = prevWallZ - o.halfD;
          const prevBMaxZ = prevWallZ + o.halfD;

          const overlapX = Math.min(a.pos.x + actorR, bMaxX) - Math.max(a.pos.x - actorR, bMinX);
          const overlapZ = Math.min(a.pos.z + actorR, bMaxZ) - Math.max(a.pos.z - actorR, bMinZ);
          const overlapY = Math.min(a.pos.y + actorH, bMaxY) - Math.max(a.pos.y, bMinY);

          // Breakable cracked blocks shatter if hit with Dive (plancha), Kick (patada), or Punch (puñetazo)!
          if (o.breakable && isSmashing && overlapX > -0.15 && overlapZ > -0.25 && overlapY > 0) {
            this.breakBlockObstacle(o);
            continue;
          }

          // Spike block / Connector bar hazard: touching blasts the actor backwards like spikes!
          const hitPadX = o.bumper ? -0.04 : -0.26;
          const hitPadZ = o.bumper ? -0.04 : -0.28;
          const hitPadY = o.bumper ? -0.04 : -0.24;
          if (o.spiky && overlapX > hitPadX && overlapZ > hitPadZ && overlapY > hitPadY) {
            if (a.shieldTimer <= 0 && a.stunTimer <= 0.15) {
              const pushFromTop = prevY >= bMaxY - 0.35 && overlapY <= Math.min(overlapX, overlapZ) + 0.35;
              const pushX = a.pos.x >= o.x ? 1 : -1;
              const pushZ = prevZ >= prevWallZ ? 1 : -1;
              if (o.bumper) {
                const dirZ = isBDMap ? 1 : pushZ;
                a.pos.z = dirZ > 0 ? Math.max(a.pos.z, bMaxZ + actorR + 0.35) : Math.min(a.pos.z, bMinZ - actorR - 0.35);
                a.vel.z = dirZ > 0 ? Math.max(17.5, o.speed * 2.0) : -15.5;
                a.vel.y = pushFromTop ? 10.5 : 8.4;
                a.vel.x = (a.pos.x - o.x) * 0.45;
              } else if (pushFromTop) {
                a.pos.y = Math.max(a.pos.y, bMaxY + 0.35);
                a.vel.y = 11.5;
                a.vel.z = Math.max(a.vel.z, 10.5);
                a.vel.x = pushX * 5.0;
              } else if (overlapZ <= overlapX + 0.2) {
                a.pos.z = pushZ > 0 ? bMaxZ + actorR + 0.35 : bMinZ - actorR - 0.35;
                a.vel.z = pushZ > 0 ? Math.max(16.5, o.speed * 1.9) : -14.5;
                a.vel.y = 8.2;
                a.vel.x = pushX * 4.5;
              } else {
                a.pos.x = pushX > 0 ? bMaxX + actorR + 0.35 : bMinX - actorR - 0.35;
                a.vel.x = pushX * 13.5;
                a.vel.y = 7.6;
                a.vel.z = Math.max(a.vel.z, 6.0);
              }
              a.grounded = false;
              a.diving = false;
              a.kickTimer = 0;
              a.stunTimer = 0.45;
              if (o.bumper) {
                this.spawnBurst(a.pos, 0xef4444, 24, 10.0);
                this.spawnBurst(a.pos, 0xf97316, 20, 9.0);
                this.spawnBurst(a.pos, 0xfde047, 16, 8.0);
                this.spawnBurst(a.pos, 0xffffff, 14, 7.0);
              } else {
                this.spawnBurst(a.pos, 0xef4444, 12, 6.2);
                this.spawnBurst(a.pos, 0xfef08a, 6, 4.8);
              }
              if (a.isPlayer) {
                sfx.hit();
                this.hitFlash = o.bumper ? 0.85 : 0.65;
                this.cameraShake = o.bumper ? 0.8 : 0.55;
                this.hitstopTimer = o.bumper ? 0.05 : 0.035;
              }
              continue;
            }
          }

          // Anti-tunneling swept check along Y (jumping/superjumping upward into block underside)
          if (
            pass === 0 &&
            overlapX > 0 &&
            overlapZ > 0 &&
            bMinY - actorH >= 0 &&
            a.vel.y > 0 &&
            prevY + actorH <= bMinY + 0.2 &&
            a.pos.y + actorH >= bMinY
          ) {
            a.pos.y = bMinY - actorH;
            a.vel.y = 0;
            continue;
          }

          // Anti-tunneling swept check along Z for fast-moving walls or dashes (skip if merely grazing a side wall)
          const interiorHitX = prevX + actorR * 0.45 > bMinX && prevX - actorR * 0.45 < bMaxX && overlapX > 0.28;
          if (pass === 0 && interiorHitX && overlapY > 0) {
            const sweptFrontHit = prevZ - actorR >= prevBMaxZ - 0.18 && a.pos.z - actorR <= bMaxZ;
            const sweptBackHit = prevZ + actorR <= prevBMinZ + 0.12 && a.pos.z + actorR >= bMinZ;
            if (sweptFrontHit && !(prevY >= bMaxY - 0.25)) {
              a.pos.z = bMaxZ + actorR;
              if (isBDMap && o.speed > 0) {
                a.vel.z = Math.max(a.vel.z, o.speed * 1.08);
              }
              continue;
            }
            if (sweptBackHit && !(prevY >= bMaxY - 0.25)) {
              a.pos.z = bMinZ - actorR;
              if (a.vel.z > 0) a.vel.z = 0;
              continue;
            }
          }

          if (overlapX > 0 && overlapZ > 0 && overlapY > 0) {
            const topPen = bMaxY - a.pos.y;
            const botPen = a.pos.y + actorH - bMinY;

            // 1. Landing on top of the block (rides moving block cleanly)
            if ((prevY >= bMaxY - 0.34 || topPen <= 0.62) && a.vel.y <= 1.4 && topPen < botPen) {
              a.pos.y = bMaxY;
              if (a.vel.y < 0) a.vel.y = 0;
              a.grounded = true;
              a.coyoteTimer = 0.14;
              a.diveUsedInAir = false;
              if (pass === 0 && isBDMap && o.speed > 0) {
                a.pos.z += o.speed * dt;
              }
            } else if (prevY + actorH <= bMinY + 0.44 && botPen < topPen && a.pos.y < bMinY - 0.15) {
              // 2. Solid underside clamp (never poke upward into underside of elevated block or downward into floor!)
              if (bMinY - actorH < 0) {
                const strictlyBehind = prevZ + actorR <= prevBMinZ + 0.15;
                if (isBDMap && o.speed > 0 && !strictlyBehind) {
                  a.pos.z = bMaxZ + actorR;
                  a.vel.z = Math.max(a.vel.z, o.speed * 1.08);
                } else if (prevZ >= prevWallZ) {
                  a.pos.z = bMaxZ + actorR;
                  if (isBDMap && o.speed > 0) a.vel.z = Math.max(a.vel.z, o.speed * 1.08);
                } else {
                  a.pos.z = bMinZ - actorR;
                  if (a.vel.z > 0) a.vel.z = 0;
                }
              } else {
                a.pos.y = bMinY - actorH;
                if (a.vel.y > 0) a.vel.y = 0;
              }
            } else if (overlapZ <= overlapX || (isBDMap && o.speed > 0 && interiorHitX)) {
              // 3. Push cleanly out of front/back face.
              // On Block Dash moving walls, always bulldoze standing/overlapping actors forward (+Z)
              // unless they were strictly behind the wall's back face (-Z).
              const strictlyBehind = prevZ + actorR <= prevBMinZ + 0.15;
              const pushForward = isBDMap && o.speed > 0 ? !strictlyBehind : prevZ >= prevWallZ;
              if (pushForward) {
                a.pos.z = bMaxZ + actorR;
                if (isBDMap && o.speed > 0) {
                  a.vel.z = Math.max(a.vel.z, o.speed * 1.08);
                } else if (a.vel.z < 0) {
                  a.vel.z = 0;
                }
              } else {
                a.pos.z = bMinZ - actorR;
                if (a.vel.z > 0) a.vel.z = 0;
              }
            } else {
              // 4. Push cleanly out of left/right face using previous relative side
              const wasRight = prevX >= o.x;
              if (wasRight) {
                a.pos.x = bMaxX + actorR;
                if (a.vel.x < 0) a.vel.x = 0;
              } else {
                a.pos.x = bMinX - actorR;
                if (a.vel.x > 0) a.vel.x = 0;
              }
            }
          } else if (
            pass === 0 &&
            isBDMap &&
            (bMinY > 1.2 || (a.spitUnderblockTimer > 0 && !o.spiky && bMinY >= 0.8)) &&
            a.isPlayer &&
            overlapX > 0 &&
            overlapZ > 0 &&
            a.pos.y + actorH <= bMinY &&
            a.speedBoostTimer < 0.45
          ) {
            // Clean underblock bonus when diving/sliding OR using Spit underblock under a block!
            a.speedBoostTimer = a.spitUnderblockTimer > 0 ? 0.72 : 0.55;
            a.diveUsedInAir = false;
            this.spawnBurst(a.pos, a.spitUnderblockTimer > 0 ? 0xa855f7 : 0x22d3ee, 8, 4.2);
          }
        }
      }

      // Post-integration swept floor collision so players NEVER tunnel through the Block Dash floor or other decks
      if (a.vel.y <= 0 || isBDMap) {
        let landedY = -999;
        for (const p of map.platforms) {
          if (p.fallingTile && p.fallingTile.fallen) continue;
          if (p.lavaBlock && p.y < -2.35) continue;
          if (p.chessDisabled) continue;
          let localDx = a.pos.x - p.x;
          let localDz = a.pos.z - p.z;
          if (p.rotY) {
            const cos = Math.cos(p.rotY);
            const sin = Math.sin(p.rotY);
            const rx = localDx * cos - localDz * sin;
            const rz = localDx * sin + localDz * cos;
            localDx = rx;
            localDz = rz;
          }
          const isBDMainDeck = isBDMap && p.y === 0 && p.d >= 24;
          const padX = isBDMainDeck ? 0.55 : 0.38;
          const padZ = isBDMainDeck ? 0.65 : 0.38;
          const onFootprint =
            p.shape === 'disc'
              ? Math.hypot(localDx, localDz) <= p.w / 2 + 0.36
              : Math.abs(localDx) <= p.w / 2 + padX && Math.abs(localDz) <= p.d / 2 + padZ;
          if (!onFootprint) continue;
          const crossedDown = prevY >= p.y - 0.35 && a.pos.y < p.y;
          const slightlyBelow = a.pos.y >= p.y - 0.95 && a.pos.y < p.y && a.vel.y <= 0;
          if ((crossedDown || slightlyBelow) && p.y > landedY) {
            landedY = p.y;
          }
        }
        if (landedY > -900) {
          a.pos.y = landedY;
          if (a.vel.y < 0) a.vel.y = 0;
          a.grounded = true;
          a.coyoteTimer = 0.14;
          a.diveUsedInAir = false;
        }
      }

      // Full 3D solid slab solver for the Block Dash floor (top y=0, bottom y=-2.2, generous border footprint)
      // Guarantees players never fall off when standing on edges and never pass through from above, below, or sides!
      if (isBDMap) {
        const bdHalfW = 11.55;
        const bdHalfD = 13.65;
        const bdBottomY = -2.2;

        const inDeckX = Math.abs(a.pos.x) <= bdHalfW;
        const inDeckZ = Math.abs(a.pos.z) <= bdHalfD;
        if (inDeckX && inDeckZ) {
          // 1. From above / top rim rescue (never sink through y = 0!)
          if (prevY >= -0.85 && a.pos.y < 0) {
            a.pos.y = 0;
            if (a.vel.y < 0) a.vel.y = 0;
            a.grounded = true;
            a.coyoteTimer = 0.14;
            a.diveUsedInAir = false;
          } else if (prevY + actorH <= bdBottomY + 0.35 && a.pos.y + actorH >= bdBottomY) {
            // 2. From below (block jumping/rising UP through the solid underside at y = -2.2!)
            a.pos.y = bdBottomY - actorH;
            if (a.vel.y > 0) a.vel.y = 0;
          } else if (a.pos.y < 0 && a.pos.y + actorH > bdBottomY) {
            // 3. Inside the slab thickness horizontally (entering sideways from below an edge)
            if (a.pos.y >= -0.85) {
              a.pos.y = 0;
              if (a.vel.y < 0) a.vel.y = 0;
              a.grounded = true;
              a.coyoteTimer = 0.14;
              a.diveUsedInAir = false;
            } else if (prevY + actorH <= bdBottomY + 0.65) {
              a.pos.y = bdBottomY - actorH;
              if (a.vel.y > 0) a.vel.y = 0;
            } else if (a.spitUnderblockTimer > 0 && a.pos.y >= -4.8) {
              // Spit underblock side-edge bounce: pops player smoothly up and back onto the deck!
              const signX = a.pos.x >= 0 ? -1 : 1;
              const signZ = a.pos.z >= 0 ? -1 : 1;
              a.pos.y = 0.15;
              a.vel.y = 9.5;
              a.vel.x = signX * Math.max(Math.abs(a.vel.x), 4.5);
              a.vel.z = signZ * Math.max(Math.abs(a.vel.z), 4.5);
              a.diveUsedInAir = false;
              this.spawnBurst(a.pos, 0xa855f7, 8, 4.6);
              if (a.isPlayer) sfx.bounce();
            } else {
              const distX = bdHalfW - Math.abs(a.pos.x);
              const distZ = bdHalfD - Math.abs(a.pos.z);
              if (distX <= distZ) {
                const sign = a.pos.x >= 0 ? 1 : -1;
                a.pos.x = sign * (bdHalfW + 0.04);
                if (sign * a.vel.x < 0) a.vel.x = 0;
              } else {
                const sign = a.pos.z >= 0 ? 1 : -1;
                a.pos.z = sign * (bdHalfD + 0.04);
                if (sign * a.vel.z < 0) a.vel.z = 0;
              }
            }
          }
        }
      }

      // Obstacle collisions (lasers, hammers, sweepers, balls, non-BD knockback)
      for (const o of map.obstacles) {
        if (o.kind === 'side_laser' || o.kind === 'track_laser') {
          // Left/right burning lasers AND moving horizontal/vertical track lasers in Block Dash!
          const hitPadX = o.kind === 'side_laser' ? 0.45 : 0.36;
          const hitPadZ = 0.36;
          const laserBottom = o.y - o.halfH;
          const laserTop = o.y + o.halfH;
          const actorTop = a.pos.y + actorH;
          if (
            Math.abs(a.pos.x - o.x) < o.halfW + hitPadX &&
            Math.abs(a.pos.z - o.z) < o.halfD + hitPadZ &&
            actorTop > laserBottom &&
            a.pos.y < laserTop
          ) {
            this.spawnBurst(a.pos, 0xff4500, 14, 6.2);
            this.spawnBurst(a.pos, 0xfacc15, 8, 5.0);
            if (a.isPlayer) {
              sfx.hit();
              this.hitFlash = 0.92;
              this.cameraShake = 0.8;
              this.hitstopTimer = 0.05;
            }
            if (this.currentMapId === 'blockdash_respawn') {
              a.pos.set((Math.random() - 0.5) * 6, 3.6, 2 + (Math.random() - 0.5) * 4);
              a.vel.set(0, 2.5, 8);
              a.diving = false;
              a.kickTimer = 0;
              a.diveUsedInAir = false;
              a.stunTimer = 0.25;
              a.shieldTimer = Math.max(a.shieldTimer, 1.2);
            } else {
              // Burned & eliminated by laser!
              a.eliminated = true;
              a.rig.root.visible = false;
              a.nameplate.visible = false;
              if (a.isPlayer) {
                sfx.lose();
                this.finishMatch(false, false);
                return;
              }
            }
            break;
          }
          continue;
        }

        if (o.kind === 'laser') {
          if (o.active === false) continue;
          if (a.shieldTimer > 0 || a.invisTimer > 0) continue;
          const cos = Math.cos(o.angle);
          const sin = Math.sin(o.angle);
          const rx = a.pos.x - o.x;
          const rz = a.pos.z - o.z;
          const lx = rx * cos - rz * sin;
          const lz = rx * sin + rz * cos;
          const dy = Math.abs(a.pos.y + 0.55 - o.y);
          if (Math.abs(lx) < o.halfW && Math.abs(lz) < o.halfD + 0.38 && dy < o.halfH + 0.54) {
            this.spawnBurst(a.pos, 0xff2e63, 14, 6.2);
            this.spawnBurst(a.pos, 0xfef08a, 8, 5.0);
            if (a.isPlayer) {
              sfx.hit();
              this.hitFlash = 0.92;
              this.cameraShake = 0.8;
              this.hitstopTimer = 0.05;
            }
            if (this.currentMapId === 'lasertracer_respawn') {
              a.pos.set((Math.random() - 0.5) * 6, 3.6, (Math.random() - 0.5) * 6);
              a.vel.set(0, 1.5, 0);
              a.diving = false;
              a.kickTimer = 0;
              a.diveUsedInAir = false;
              a.stunTimer = 0.2;
              a.shieldTimer = Math.max(a.shieldTimer, 1.25);
            } else {
              a.eliminated = true;
              a.rig.root.visible = false;
              a.nameplate.visible = false;
              if (a.isPlayer) {
                sfx.lose();
                this.finishMatch(false, false);
                return;
              }
            }
            break;
          }
          continue;
        }

        if (a.shieldTimer > 0 || a.invisTimer > 0) continue;

        let hit = false;
        let pushX = 0;
        let pushZ = 0;

        if (o.kind === 'slider' || o.kind === 'ball' || o.kind === 'hammer') {
          const d = Math.hypot(a.pos.x - o.x, a.pos.z - o.z);
          const dy = Math.abs(a.pos.y + 0.8 - o.y);
          if (d < o.radius + 0.48 && dy < o.halfH + 0.9) {
            hit = true;
            const nx = (a.pos.x - o.x) / Math.max(0.01, d);
            const nz = (a.pos.z - o.z) / Math.max(0.01, d);
            pushX = nx * o.knockForce;
            pushZ = nz * o.knockForce;
          }
        } else if (o.kind === 'sweeper') {
          // Transform actor into bar local space
          const cos = Math.cos(o.angle);
          const sin = Math.sin(o.angle);
          const rx = a.pos.x - o.x;
          const rz = a.pos.z - o.z;
          const lx = rx * cos - rz * sin;
          const lz = rx * sin + rz * cos;
          const dy = Math.abs(a.pos.y + 0.55 - o.y);
          if (Math.abs(lx) < o.halfW && Math.abs(lz) < o.halfD + 0.42 && dy < o.halfH + 0.58) {
            hit = true;
            const dir = o.speed >= 0 ? 1 : -1;
            pushX = -Math.sin(o.angle) * o.knockForce * dir + Math.cos(o.angle) * 4;
            pushZ = -Math.cos(o.angle) * o.knockForce * dir - Math.sin(o.angle) * 4;
          }
        }

        if (hit) {
          a.vel.x = pushX;
          a.vel.z = pushZ;
          a.vel.y = 7.8;
          a.stunTimer = 0.65;
          if (a.isPlayer) {
            sfx.hit();
            this.hitFlash = 0.72;
            this.cameraShake = 0.65;
            this.hitstopTimer = 0.045;
          }
          this.spawnBurst(a.pos, 0xfef08a, 8, 5);
          break;
        }
      }

      // Check race checkpoint / lava / fall off
      if (map.isRace && a.grounded && a.pos.z < a.lastCheckpointZ - 12) {
        a.lastCheckpointZ = a.pos.z;
      }

      const lavaKill = map.lavaMesh ? a.pos.y < map.lavaMesh.position.y + 0.25 : false;
      if (a.pos.y < map.killY || lavaKill) {
        if (
          this.currentMapId.endsWith('_respawn') ||
          (this.currentContext.type === 'creative' && !this.matchUseBots)
        ) {
          // Respawn practice mode: instant respawn back onto an active deck/platform with brief shield protection
          let rx = (Math.random() - 0.5) * 6;
          let ry = 3.6;
          let rz = (Math.random() - 0.5) * 6;
          if (this.currentMapId === 'honeydrop_respawn') {
            const clean = map.platforms.filter((p) => !p.fallingTile?.fallen && !p.fallingTile?.triggered);
            const pool = clean.length > 0 ? clean : map.platforms.filter((p) => !p.fallingTile?.fallen);
            if (pool.length > 0) {
              const maxY = Math.max(...pool.map((p) => p.y));
              const topPool = pool.filter((p) => p.y >= maxY - 1.0);
              const pick = topPool[Math.floor(Math.random() * topPool.length)];
              rx = pick.x;
              ry = pick.y + 2.2;
              rz = pick.z;
            } else {
              rx = 0;
              ry = 7.2;
              rz = 6.0;
            }
          } else if (this.currentMapId === 'lavaland_respawn') {
            const upPool = map.platforms.filter(
              (p) => p.lavaBlock && (p.lavaBlock.state === 'up' || p.lavaBlock.state === 'rising') && p.y > 0.2
            );
            const fallbackPool = map.platforms.filter((p) => p.y > -0.8);
            const pool = upPool.length > 0 ? upPool : fallbackPool;
            if (pool.length > 0) {
              const pick = pool[Math.floor(Math.random() * pool.length)];
              rx = pick.x;
              ry = Math.max(2.6, pick.y + 2.2);
              rz = pick.z;
            } else {
              rx = 0;
              ry = 4.5;
              rz = 0;
            }
          } else if (this.currentMapId === 'blockdash_respawn') {
            rz = 2 + (Math.random() - 0.5) * 4;
          }
          a.pos.set(rx, ry, rz);
          a.vel.set(0, 0, 0);
          a.diving = false;
          a.diveUsedInAir = false;
          a.stunTimer = 0;
          a.shieldTimer = Math.max(a.shieldTimer, 1.4);
          this.spawnBurst(a.pos, 0x22d3ee, 12, 5.2);
          if (a.isPlayer) sfx.rewind();
        } else if (map.isRace) {
          // Respawn cleanly onto the nearest solid platform around the racer's last checkpoint
          const targetZ = a.lastCheckpointZ;
          let bestPlat: (typeof map.platforms)[number] | null = null;
          let bestDist = Infinity;
          for (const p of map.platforms) {
            if (p.fallingTile && (p.fallingTile.fake || p.fallingTile.fallen)) continue;
            const dz = Math.abs(p.z - targetZ);
            if (dz < bestDist) {
              bestDist = dz;
              bestPlat = p;
            }
          }
          if (bestPlat) {
            a.pos.set(bestPlat.x, bestPlat.y + 1.8, bestPlat.z);
          } else {
            a.pos.copy(a.spawnPos);
          }
          a.vel.set(0, 0, 0);
          a.diving = false;
          a.diveUsedInAir = false;
          a.stunTimer = 0.25;
          if (a.isPlayer) sfx.hit();
        } else {
          // Survival elimination!
          a.eliminated = true;
          a.rig.root.visible = false;
          aliveCount--;
          if (a.isPlayer) {
            sfx.lose();
            this.finishMatch(false, false);
            return;
          }
        }
      }

      // Race finish check!
      if (map.finishZ !== null && a.pos.z <= map.finishZ) {
        a.qualified = true;
        a.finishTime = this.matchElapsed;
        qualifiedCount++;
        if (a.isPlayer) {
          sfx.win();
          this.spawnBurst(a.pos, 0xfacc15, 22, 9);
          const isFinalRound = this.roundNumber >= this.totalRounds;
          this.finishMatch(isFinalRound && qualifiedCount === 1, true);
          return;
        }
      }

      // Footstep trails for player
      if (a.isPlayer && a.grounded && Math.hypot(a.vel.x, a.vel.z) > 2.2) {
        a.footstepTimer -= dt;
        if (a.footstepTimer <= 0) {
          a.footstepTimer = 0.1;
          this.spawnBurst(a.pos, this.getFootstepColor(this.profile.equippedFootstep, this.totalTime), 1, 1.5);
        }
      }

      // Record position history every ~0.08s for Rewind (last 3.5s)
      if (this.matchPhase === 'playing') {
        a.historyAccum += dt;
        if (a.historyAccum >= 0.08) {
          a.historyAccum = 0;
          a.history.push({ x: a.pos.x, y: a.pos.y, z: a.pos.z, yaw: a.yaw, t: this.matchElapsed });
          const cutoff = this.matchElapsed - 3.5;
          while (a.history.length > 1 && a.history[0].t < cutoff) {
            a.history.shift();
          }
        }
      }

      // Sync visual mesh & true invisibility for rivals
      const rivalHidden = !a.isPlayer && a.invisTimer > 0;
      const isDisco = a.discoBallTimer > 0 && !a.eliminated && a.danceTimer <= 0;
      a.rig.root.position.copy(a.pos);
      a.rig.root.rotation.y = a.yaw;
      a.rig.root.visible = !a.eliminated && !rivalHidden;
      a.rig.bodyPivot.visible = !isDisco;
      a.discoBallMesh.visible = isDisco && !rivalHidden;
      if (isDisco) {
        const horizSpeed = Math.hypot(a.vel.x, a.vel.z);
        const bounce = a.grounded ? Math.abs(Math.sin(this.totalTime * 11)) * 0.16 : 0;
        a.discoBallMesh.position.set(a.pos.x, a.pos.y + 0.76 + bounce, a.pos.z);
        a.discoBallMesh.rotation.x += horizSpeed * dt * 2.2;
        a.discoBallMesh.rotation.y += dt * 4.8;
        a.discoBallMesh.material =
          a.isPlayer && a.invisTimer > 0 ? this.discoBallGhostMat : this.discoBallMat;
        if (horizSpeed > 3 && Math.random() < dt * 14) {
          const colors = [0x38bdf8, 0xf472b6, 0xfde047, 0xffffff];
          this.spawnBurst(a.pos, colors[Math.floor(Math.random() * colors.length)], 1, 2.8);
        }
      }
      a.nameplate.position.set(a.pos.x, a.pos.y + 2.55, a.pos.z);
      a.nameplate.visible = !a.eliminated && !rivalHidden;
      if (a.emoteTimer > 0 && !a.eliminated && !rivalHidden) {
        const elapsed = a.emoteMaxTimer - a.emoteTimer;
        const popScale = elapsed < 0.16 ? 0.4 + (elapsed / 0.16) * 1.1 : 1.45;
        const fade = a.emoteTimer < 0.35 ? Math.max(0, a.emoteTimer / 0.35) : 1;
        a.emoteSprite.visible = true;
        a.emoteSprite.position.set(a.pos.x, a.pos.y + 3.55, a.pos.z);
        a.emoteSprite.scale.set(popScale, popScale, 1);
        (a.emoteSprite.material as THREE.SpriteMaterial).opacity = fade;
      } else {
        a.emoteSprite.visible = false;
      }
      a.rig.setShield(a.shieldTimer > 0, this.totalTime);
      a.rig.setOpacity(rivalHidden ? 0 : a.invisTimer > 0 ? 0.18 : 1);
      const isDancing = a.danceTimer > 0 && a.activeDanceAnim !== null && a.stunTimer <= 0;
      const speedRatio = isDancing ? 0 : Math.min(1, Math.hypot(a.vel.x, a.vel.z) / 10);
      const combatPose =
        isDancing && a.danceFreeMove
          ? undefined
          : a.kickTimer > 0
            ? 'kick'
            : a.punchTimer > 0
              ? 'punch'
              : undefined;
      a.rig.animate(
        this.totalTime,
        speedRatio,
        isDancing ? true : a.grounded,
        isDancing ? false : a.diving,
        a.stunTimer > 0,
        isDancing ? a.activeDanceAnim! : this.profile.equippedAnim,
        combatPose
      );
    }

    // Solid 2-pass body-to-body collision so player and rival skins NEVER pass through each other
    const BODY_MIN_SEP = 1.08;
    const BODY_HEIGHT_OVERLAP = 1.75;
    for (let pass = 0; pass < 2; pass++) {
      // 1) Local actors vs local actors (player & bots)
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i];
        if (a.eliminated || a.qualified || a.invisTimer > 0) continue;
        for (let j = i + 1; j < this.actors.length; j++) {
          const b = this.actors[j];
          if (b.eliminated || b.qualified || b.invisTimer > 0) continue;
          if (Math.abs(b.pos.y - a.pos.y) >= BODY_HEIGHT_OVERLAP) continue;
          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < BODY_MIN_SEP) {
            const nx = dist > 0.001 ? dx / dist : Math.cos(i * 1.7 + j);
            const nz = dist > 0.001 ? dz / dist : Math.sin(i * 1.7 + j);
            const push = (BODY_MIN_SEP - dist) * 0.5;
            a.pos.x -= nx * push;
            a.pos.z -= nz * push;
            b.pos.x += nx * push;
            b.pos.z += nz * push;
            if (pass === 0) {
              const relVn = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
              if (relVn > 0) {
                const imp = relVn * 0.55;
                a.vel.x -= nx * imp;
                a.vel.z -= nz * imp;
                b.vel.x += nx * imp;
                b.vel.z += nz * imp;
              }
            }
          }
        }
      }

      // 2) Local player & bots vs online remote rivals
      if (this.remoteActors.size > 0) {
        for (const a of this.actors) {
          if (a.eliminated || a.qualified || a.invisTimer > 0) continue;
          let rIdx = 0;
          for (const ra of this.remoteActors.values()) {
            rIdx++;
            if (ra.eliminated || ra.qualified || ra.invisible) continue;
            if (Math.abs(ra.pos.y - a.pos.y) >= BODY_HEIGHT_OVERLAP) continue;
            const dx = a.pos.x - ra.pos.x;
            const dz = a.pos.z - ra.pos.z;
            const dist = Math.hypot(dx, dz);
            if (dist < BODY_MIN_SEP) {
              const nx = dist > 0.001 ? dx / dist : Math.cos(rIdx * 2.1);
              const nz = dist > 0.001 ? dz / dist : Math.sin(rIdx * 2.1);
              const overlap = BODY_MIN_SEP - dist;
              a.pos.x += nx * overlap;
              a.pos.z += nz * overlap;
              if (pass === 0) {
                const vn = a.vel.x * nx + a.vel.z * nz;
                if (vn < 0) {
                  a.vel.x -= nx * vn * 1.08;
                  a.vel.z -= nz * vn * 1.08;
                }
              }
            }
          }
        }
      }
    }

    // Re-clamp Block Dash actors out of moving walls after body separation
    // so rival crowding can never shove a standing player backward through a block.
    if (isBDMapGlobal) {
      const actorR = 0.56;
      for (const a of this.actors) {
        if (a.eliminated || a.qualified) continue;
        const actorH = a.diving || a.kickTimer > 0 || a.spitUnderblockTimer > 0 ? 1.05 : 2.05;
        for (const o of map.obstacles) {
          if (o.kind !== 'wall' || o.broken) continue;
          const bMinX = o.x - o.halfW;
          const bMaxX = o.x + o.halfW;
          const bMinY = o.y - o.halfH;
          const bMaxY = o.y + o.halfH;
          const bMinZ = o.z - o.halfD;
          const bMaxZ = o.z + o.halfD;
          const overlapX = Math.min(a.pos.x + actorR, bMaxX) - Math.max(a.pos.x - actorR, bMinX);
          const overlapZ = Math.min(a.pos.z + actorR, bMaxZ) - Math.max(a.pos.z - actorR, bMinZ);
          const overlapY = Math.min(a.pos.y + actorH, bMaxY) - Math.max(a.pos.y, bMinY);
          if (overlapX > 0 && overlapZ > 0 && overlapY > 0 && a.pos.y < bMaxY - 0.35) {
            if (o.speed > 0 && a.pos.z >= o.z - o.halfD * 0.65) {
              a.pos.z = bMaxZ + actorR;
              a.vel.z = Math.max(a.vel.z, o.speed * 1.08);
            } else if (overlapZ <= overlapX) {
              a.pos.z = a.pos.z >= o.z ? bMaxZ + actorR : bMinZ - actorR;
            } else {
              a.pos.x = a.pos.x >= o.x ? bMaxX + actorR : bMinX - actorR;
            }
          }
        }
        // Keep actors safely supported on the deck borders and out of the solid floor slab after bumps
        if (Math.abs(a.pos.x) <= 11.55 && Math.abs(a.pos.z) <= 13.65) {
          if (a.pos.y >= -0.85 && a.pos.y < 0) {
            a.pos.y = 0;
            if (a.vel.y < 0) a.vel.y = 0;
            a.grounded = true;
          } else if (a.pos.y < -0.85 && a.pos.y + actorH > -2.2) {
            const distX = 11.55 - Math.abs(a.pos.x);
            const distZ = 13.65 - Math.abs(a.pos.z);
            if (distX <= distZ) {
              a.pos.x = (a.pos.x >= 0 ? 1 : -1) * 11.59;
            } else {
              a.pos.z = (a.pos.z >= 0 ? 1 : -1) * 13.69;
            }
          }
        }
      }
    }

    // Keep all actor visual roots synced after body/wall separation on every map
    for (const a of this.actors) {
      if (a.eliminated) continue;
      a.rig.root.position.copy(a.pos);
      a.nameplate.position.set(a.pos.x, a.pos.y + 2.55, a.pos.z);
      if (a.discoBallMesh.visible) {
        const bounce = a.grounded ? Math.abs(Math.sin(this.totalTime * 11)) * 0.16 : 0;
        a.discoBallMesh.position.set(a.pos.x, a.pos.y + 0.76 + bounce, a.pos.z);
      }
    }

    // Smoothly interpolate real online remote players in the room
    let remoteAlive = 0;
    let remoteQualified = 0;
    for (const ra of this.remoteActors.values()) {
      if (!ra.isCustomGlbRig && ra.skinId?.startsWith('glb_')) {
        const tpl =
          this.customGlbTemplates.get(ra.skinId) ||
          (this.customGlbTemplate?.id === ra.skinId ? this.customGlbTemplate : undefined);
        if (tpl) {
          this.swapRemoteActorRig(ra, buildCustomGlbCharacterRig(tpl, this.textures.contactShadow));
          ra.isCustomGlbRig = true;
        } else {
          this.requestCustomGlbIfNeeded(ra.skinId);
        }
      }
      if (!ra.eliminated) remoteAlive++;
      if (ra.qualified) remoteQualified++;
      if (ra.emoteTimer > 0) ra.emoteTimer = Math.max(0, ra.emoteTimer - dt);
      if (ra.danceTimer > 0) {
        ra.danceTimer = Math.max(0, ra.danceTimer - dt);
        if (ra.danceTimer <= 0) ra.activeDanceAnim = null;
      }
      if (ra.punchTimer > 0) ra.punchTimer = Math.max(0, ra.punchTimer - dt);
      const moveDist = ra.pos.distanceTo(ra.targetPos);
      if (moveDist > 8) {
        ra.pos.copy(ra.targetPos);
      } else {
        ra.pos.lerp(ra.targetPos, Math.min(1, 11 * dt));
      }
      let yawDiff = ra.targetYaw - ra.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      ra.yaw += yawDiff * Math.min(1, 12 * dt);

      const hidden = ra.eliminated || ra.invisible;
      ra.rig.root.position.copy(ra.pos);
      ra.rig.root.rotation.y = ra.yaw;
      ra.rig.root.visible = !hidden && !ra.discoBall;
      ra.rig.contactShadow.visible = !hidden;
      ra.rig.setShield(ra.shielded && !hidden, this.totalTime);
      ra.nameplate.position.set(ra.pos.x, ra.pos.y + 2.55, ra.pos.z);
      ra.nameplate.visible = !hidden;

      // Synced spinning Disco Bouncing Ball transformation
      ra.discoBallMesh.visible = !hidden && ra.discoBall;
      if (ra.discoBallMesh.visible) {
        const bounce = ra.grounded ? Math.abs(Math.sin(this.totalTime * 11)) * 0.16 : 0;
        ra.discoBallMesh.position.set(ra.pos.x, ra.pos.y + 0.76 + bounce, ra.pos.z);
        ra.discoBallMesh.rotation.y = ra.yaw;
        ra.discoBallMesh.rotation.x += dt * (moveDist > 0.05 ? 10 : 3);
      }

      // Synced overhead Emote / Ability bubble matching local pop-in & fade
      if (ra.emoteTimer > 0 && !hidden) {
        const elapsed = ra.emoteMaxTimer - ra.emoteTimer;
        const popScale = elapsed < 0.14 ? 0.55 + (elapsed / 0.14) * 0.92 : 1.35 + Math.sin(this.totalTime * 8) * 0.04;
        const fade = ra.emoteTimer < 0.35 ? Math.max(0, ra.emoteTimer / 0.35) : 1;
        ra.emoteSprite.visible = true;
        ra.emoteSprite.position.set(ra.pos.x, ra.pos.y + 3.55, ra.pos.z);
        ra.emoteSprite.scale.set(popScale, popScale, 1);
        (ra.emoteSprite.material as THREE.SpriteMaterial).opacity = fade;
      } else {
        ra.emoteSprite.visible = false;
      }

      const isRemoteDancing = ra.danceTimer > 0 && ra.activeDanceAnim !== null;
      const speedRatio = isRemoteDancing ? 0 : Math.min(1, moveDist / Math.max(0.05, dt * 10));
      ra.rig.animate(
        this.totalTime,
        speedRatio,
        isRemoteDancing ? true : ra.grounded,
        isRemoteDancing ? false : ra.diving,
        false,
        isRemoteDancing ? ra.activeDanceAnim! : 'wave',
        ra.punchTimer > 0 ? 'punch' : undefined
      );
    }

    // Publish local player state to Firestore (throttled ~6.6Hz only when moved, + immediate on state/action changes)
    if (this.onLocalNetState && this.actors[0]) {
      const lp = this.actors[0];
      const lpInvis = lp.invisTimer > 0;
      const lpShield = lp.shieldTimer > 0;
      const lpDisco = lp.discoBallTimer > 0;
      this.netSyncAccum += dt;
      const stateChanged =
        lp.eliminated !== this.lastSentElim ||
        lp.qualified !== this.lastSentQual ||
        lpInvis !== this.lastSentInvis ||
        lpShield !== this.lastSentShield ||
        lpDisco !== this.lastSentDisco ||
        this.localActionSeq !== this.lastSentActionSeq ||
        this.localHitSeq !== this.lastSentHitSeq;
      const moved =
        Math.abs(lp.pos.x - this.lastSentX) > 0.03 ||
        Math.abs(lp.pos.y - this.lastSentY) > 0.03 ||
        Math.abs(lp.pos.z - this.lastSentZ) > 0.03 ||
        Math.abs(lp.yaw - this.lastSentYaw) > 0.04;
      if ((this.netSyncAccum >= 0.15 && moved) || stateChanged) {
        this.publishLocalNetNow();
      }
    }

    const totalContenders = this.actors.length + this.remoteActors.size;
    const totalAlive = aliveCount + remoteAlive;
    const totalElim = Math.max(0, totalContenders - totalAlive);
    const totalQual = qualifiedCount + remoteQualified;

    // Survival victory / quota check or race quota / timeout
    if (this.matchPhase === 'playing') {
      if (!map.isRace && totalContenders > 1 && (totalElim >= this.elimTarget || totalAlive <= 1) && !this.actors[0].eliminated) {
        sfx.win();
        const isFinalRound = this.roundNumber >= this.totalRounds;
        this.finishMatch(isFinalRound, true);
        return;
      }
      if (map.isRace && totalQual >= this.qualifyTarget && !this.actors[0].qualified) {
        sfx.lose();
        this.finishMatch(false, false);
        return;
      }
      if (this.timeRemaining <= 0) {
        const playerWon = !map.isRace && !this.actors[0].eliminated;
        if (playerWon) sfx.win();
        else sfx.lose();
        const isFinalRound = this.roundNumber >= this.totalRounds;
        this.finishMatch(isFinalRound && playerWon, playerWon);
        return;
      }
    }

    this.updateCamera(dt);
  }

  private getPlayerRank(): number {
    const p = this.actors[0];
    if (!p) return 1;
    if (this.currentMap?.isRace) {
      let better = 0;
      for (const a of this.actors) {
        if (a.id === p.id) continue;
        if (a.qualified && !p.qualified) better++;
        else if (a.qualified && p.qualified && a.finishTime < p.finishTime) better++;
        else if (!a.qualified && !p.qualified && a.pos.z < p.pos.z) better++;
      }
      for (const ra of this.remoteActors.values()) {
        if (ra.qualified && !p.qualified) better++;
        else if (!ra.qualified && !p.qualified && ra.pos.z < p.pos.z) better++;
      }
      return better + 1;
    } else {
      let aliveBefore = 0;
      for (const a of this.actors) {
        if (!a.eliminated) aliveBefore++;
      }
      for (const ra of this.remoteActors.values()) {
        if (!ra.eliminated) aliveBefore++;
      }
      return p.eliminated ? aliveBefore + 1 : 1;
    }
  }

  private finishMatch(won: boolean, qualified: boolean) {
    if (this.matchPhase === 'finished') return;
    this.matchPhase = 'finished';
    const rank = this.getPlayerRank();
    const isGroup = this.currentContext.type === 'group';
    const isCreative = this.currentContext.type === 'creative';
    const isNoRewards = isGroup || isCreative;
    const isRanked = this.currentContext.type === 'ranked';
    const isTourn = this.currentContext.type === 'tournament';
    const isEvent = this.currentContext.type === 'event';

    const rpDelta = isNoRewards ? 0 : isRanked ? (won ? 95 : qualified ? 45 : rank <= 6 ? 15 : -20) : 0;
    const gemsEarned = isNoRewards ? 0 : won ? (isTourn ? 450 : isEvent ? 120 : 85) : qualified ? 35 : 15;
    const tokensEarned = isNoRewards ? 0 : won ? 20 : qualified ? 10 : 5;
    const crownsEarned = isNoRewards ? 0 : won ? 1 : 0;
    const xpEarned = isNoRewards ? 0 : won ? 110 : qualified ? 65 : 30;
    const abilityTokensEarned = isNoRewards ? 0 : won ? 220 : 90;

    this.emitHud();
    this.callbacks.onMatchFinish({
      won,
      qualified,
      rank,
      totalPlayers: this.actors.length + this.remoteActors.size,
      mapId: this.currentMapId,
      context: this.currentContext,
      gemsEarned,
      tokensEarned,
      crownsEarned,
      rpDelta,
      xpEarned,
      abilityTokensEarned,
      abilitiesUsed: this.abilitiesUsedCount,
      jumpsCount: this.jumpsCount,
      eventId: this.currentEventId,
      tournamentId: this.currentTournamentId,
    });
  }

  private updateCamera(dt: number) {
    const p = this.actors[0];
    if (!p) return;

    const dist = this.currentMap?.isRace ? 9.6 : 12.2;
    const height = this.currentMap?.isRace ? 5.6 : 7.8;

    const targetCamX = p.pos.x + Math.sin(this.cameraYaw) * dist;
    const targetCamZ = p.pos.z + Math.cos(this.cameraYaw) * dist;
    const targetCamY = Math.max(2.2, p.pos.y + height);

    const k = 1 - Math.exp(-8.5 * dt);
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetCamX, k);
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetCamY, k);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetCamZ, k);

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
    }

    _vecB.set(p.pos.x, p.pos.y + 1.5, p.pos.z - (this.currentMap?.isRace ? 1.5 : 0));
    this.camera.lookAt(_vecB);

    // Keep shadow frustum tight around player
    this.keyLight.position.set(p.pos.x + 14, p.pos.y + 24, p.pos.z + 16);
    this.keyLight.target.position.copy(p.pos);
    this.keyLight.target.updateMatrixWorld();
  }

  private emitHud() {
    if (this.mode !== 'match' || !this.currentMap) return;
    const p = this.actors[0];
    const mapDef = getMapById(this.currentMapId);
    const alive =
      this.actors.filter((a) => !a.eliminated).length +
      Array.from(this.remoteActors.values()).filter((r) => !r.eliminated).length;
    const qualified =
      this.actors.filter((a) => a.qualified).length +
      Array.from(this.remoteActors.values()).filter((r) => r.qualified).length;
    const totalPlayers = this.actors.length + this.remoteActors.size;

    let progressPct = 0;
    if (this.currentMap.finishZ !== null && p) {
      progressPct = THREE.MathUtils.clamp((p.pos.z / this.currentMap.finishZ) * 100, 0, 100);
    }

    const emotes: EmoteHudState[] = this.profile.equippedEmotes.map((id, idx) => ({
      id,
      cooldownRemaining: this.emoteCooldowns[idx],
      maxCooldown: this.emoteMaxCooldowns[idx],
      active: Boolean(p && p.emoteTimer > 0 && p.activeEmoteId === id),
    }));

    const abilities: AbilityHudState[] = this.profile.equippedAbilities.map((id, idx) => ({
      id,
      cooldownRemaining: this.abilityCooldowns[idx],
      maxCooldown: this.abilityMaxCooldowns[idx],
      active:
        (id === 'shield' && p?.shieldTimer > 0) ||
        (id === 'invis' && p?.invisTimer > 0) ||
        (id === 'ball' && p?.discoBallTimer > 0),
    }));

    const ctrl = this.profile.controls || DEFAULT_CONTROLS;
    const blueAlive = this.groupMode === 'teams'
      ? this.actors.filter((a) => !a.eliminated && a.team === 'blue').length +
        Array.from(this.remoteActors.values()).filter((r) => !r.eliminated && r.team === 'blue').length
      : undefined;
    const redAlive = this.groupMode === 'teams'
      ? this.actors.filter((a) => !a.eliminated && a.team === 'red').length +
        Array.from(this.remoteActors.values()).filter((r) => !r.eliminated && r.team === 'red').length
      : undefined;

    this.callbacks.onHudUpdate({
      phase: this.matchPhase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      mapId: this.currentMapId,
      mapName: this.currentCustomMapDef ? this.currentCustomMapDef.name : mapDef.name,
      mode: this.currentCustomMapDef ? this.currentCustomMapDef.mode : mapDef.mode,
      timeRemaining: Math.ceil(this.timeRemaining),
      aliveCount: alive,
      qualifiedCount: qualified,
      eliminatedCount: Math.max(0, totalPlayers - alive),
      qualifyTarget: this.qualifyTarget,
      elimTarget: this.elimTarget,
      totalPlayers,
      playerRank: this.getPlayerRank(),
      progressPct,
      eliminated: p?.eliminated || false,
      won: p?.qualified && this.getPlayerRank() === 1 && this.roundNumber >= this.totalRounds,
      emotes,
      abilities,
      statusBanner: this.statusBanner,
      paused: this.paused,
      hitFlash: this.hitFlash,
      contextType: this.currentContext.type,
      roundNumber: this.roundNumber,
      totalRounds: this.totalRounds,
      rankedSeason: this.currentContext.type === 'ranked' ? this.profile.rankedSeason : undefined,
      groupMode: this.groupMode,
      realPlayersCount: 1 + this.remoteActors.size,
      botCount: this.actors.filter((a) => !a.isPlayer).length,
      playerTeam: p?.team,
      blueAlive,
      redAlive,
      emoteControlLabels: [
        formatKeyCode(ctrl.emote1 || DEFAULT_CONTROLS.emote1),
        formatKeyCode(ctrl.emote2 || DEFAULT_CONTROLS.emote2),
        formatKeyCode(ctrl.emote3 || DEFAULT_CONTROLS.emote3),
        formatKeyCode(ctrl.emote4 || DEFAULT_CONTROLS.emote4),
      ],
      controlLabels: [
        formatKeyCode(ctrl.ability1 || DEFAULT_CONTROLS.ability1),
        formatKeyCode(ctrl.ability2 || DEFAULT_CONTROLS.ability2),
        formatKeyCode(ctrl.ability3 || DEFAULT_CONTROLS.ability3),
        formatKeyCode(ctrl.ability4 || DEFAULT_CONTROLS.ability4),
      ],
      isBlockDash: this.isBlockDashMap(),
      punchCooldown: this.combatPunchCd,
      kickCooldown: this.combatKickCd,
      combatLabels: {
        punch: formatKeyCode(ctrl.combatPunch || DEFAULT_CONTROLS.combatPunch),
        kick: formatKeyCode(ctrl.combatKick || DEFAULT_CONTROLS.combatKick),
        dive: formatKeyCode(ctrl.dive || DEFAULT_CONTROLS.dive),
      },
    });
  }

  private tick = () => {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.totalTime += dt;

    if (this.mode === 'lobby') {
      if (this.heroRig) {
        this.heroRig.root.rotation.y = this.heroYaw;
        this.heroRig.setShield(false, this.totalTime);
        this.heroRig.animate(this.totalTime, 0, true, false, false);
        const isCustomGlb = Boolean(
          this.customGlbTemplate && this.customGlbTemplate.id === this.profile.equippedSkin
        );
        if (!isCustomGlb) {
          // Relaxed symmetric hero pose matching reference image_41e05714.png
          if (this.heroRig.leftArm) {
            this.heroRig.leftArm.rotation.z = -0.34 + Math.sin(this.totalTime * 1.8) * 0.025;
            this.heroRig.leftArm.rotation.x = 0.02;
          }
          if (this.heroRig.rightArm) {
            this.heroRig.rightArm.rotation.z = 0.34 - Math.sin(this.totalTime * 1.8) * 0.025;
            this.heroRig.rightArm.rotation.x = 0.02;
          }
        }
      }
      if (this.lobbySignMesh) {
        this.lobbySignMesh.position.y = 1.42 + Math.sin(this.totalTime * 1.1) * 0.012;
      }
      if (this.lobbyCrystals.length > 0) {
        for (const c of this.lobbyCrystals) {
          c.mesh.position.y = c.baseY + Math.sin(this.totalTime * c.speed + c.phase) * 0.045;
          c.mesh.rotation.y += dt * 0.14;
        }
      }
      if (this.lobbyStars) {
        this.lobbyStars.rotation.z = Math.sin(this.totalTime * 0.08) * 0.025;
      }
      if (this.lobbyParticlesMesh) {
        this.lobbyFireworkTimer -= dt;
        if (this.lobbyFireworkTimer <= 0) {
          this.lobbyFireworkTimer = 0.72 + Math.random() * 0.65;
          const bx = (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 2.4);
          const by = 1.9 + Math.random() * 1.8;
          const bz = -3.8 - Math.random() * 2.8;
          this.spawnLobbyFireworkBurst(bx, by, bz);
        }

        const count = this.lobbyParticlesData.length;
        let colorDirty = false;
        for (let i = 0; i < count; i++) {
          const p = this.lobbyParticlesData[i];
          if (p.kind === 0) {
            // Golden particles spiraling up around the podium
            p.vx += dt * 0.85;
            p.y += p.vy * dt;
            if (p.y > 2.45) p.y = 0.04;
            const px = Math.cos(p.vx) * p.vz;
            const pz = 0.1 + Math.sin(p.vx) * p.vz;
            const sc = p.baseScale * (0.65 + 0.35 * Math.sin(this.totalTime * 4.5 + p.phase));
            this._fwPos.set(px, p.y, pz);
            this._fwEuler.set(this.totalTime + p.phase, this.totalTime * 1.3, 0);
            this._fwQuat.setFromEuler(this._fwEuler);
            this._fwScale.setScalar(sc);
            this._fwMat4.compose(this._fwPos, this._fwQuat, this._fwScale);
            this.lobbyParticlesMesh.setMatrixAt(i, this._fwMat4);
            this._fwCol.setRGB(p.r, p.g, p.b);
            this.lobbyParticlesMesh.setColorAt(i, this._fwCol);
            colorDirty = true;
          } else {
            if (p.life > 0) {
              p.life -= dt;
              p.vy -= 2.4 * dt;
              p.vx *= Math.max(0, 1 - 1.2 * dt);
              p.vz *= Math.max(0, 1 - 1.2 * dt);
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.z += p.vz * dt;
              const t = Math.max(0, p.life / p.maxLife);
              const sc = p.baseScale * t;
              this._fwPos.set(p.x, p.y, p.z);
              this._fwEuler.set(t * 4, t * 5, p.phase);
              this._fwQuat.setFromEuler(this._fwEuler);
              this._fwScale.setScalar(Math.max(0.001, sc));
              this._fwMat4.compose(this._fwPos, this._fwQuat, this._fwScale);
              this.lobbyParticlesMesh.setMatrixAt(i, this._fwMat4);
              this._fwCol.setRGB(p.r, p.g, p.b);
              this.lobbyParticlesMesh.setColorAt(i, this._fwCol);
              colorDirty = true;
            } else {
              this._fwPos.set(0, -50, 0);
              this._fwScale.setScalar(0.0001);
              this._fwMat4.compose(this._fwPos, this._fwQuat, this._fwScale);
              this.lobbyParticlesMesh.setMatrixAt(i, this._fwMat4);
            }
          }
        }
        this.lobbyParticlesMesh.instanceMatrix.needsUpdate = true;
        if (colorDirty && this.lobbyParticlesMesh.instanceColor) {
          this.lobbyParticlesMesh.instanceColor.needsUpdate = true;
        }
      }
      this.lobbyClouds.forEach((c, i) => {
        c.position.x += Math.sin(this.totalTime * 0.2 + i) * 0.002;
      });
    } else if (this.mode === 'customize' || this.mode === 'profile') {
      if (this.heroRig) {
        // No auto-rotation in Personalizar / Perfil — only manual drag turns the character
        this.heroRig.root.rotation.y = this.heroYaw;
        this.heroRig.setShield(this.mode === 'customize' ? this.previewShield : false, this.totalTime);
        this.heroRig.animate(
          this.totalTime,
          0,
          true,
          false,
          false,
          this.mode === 'customize' ? this.previewAnimOverride || this.profile.equippedAnim : 'hero'
        );
      }
    } else if (this.mode === 'match') {
      this.stepMatch(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private triggerActionForCode(code: string) {
    const ctrl = this.profile.controls || DEFAULT_CONTROLS;
    if (code === ctrl.jump) {
      this.triggerJump();
    }

    const emoteKeys = [
      ctrl.emote1 || DEFAULT_CONTROLS.emote1,
      ctrl.emote2 || DEFAULT_CONTROLS.emote2,
      ctrl.emote3 || DEFAULT_CONTROLS.emote3,
      ctrl.emote4 || DEFAULT_CONTROLS.emote4,
    ];
    const abilityKeys = [
      ctrl.ability1 || DEFAULT_CONTROLS.ability1,
      ctrl.ability2 || DEFAULT_CONTROLS.ability2,
      ctrl.ability3 || DEFAULT_CONTROLS.ability3,
      ctrl.ability4 || DEFAULT_CONTROLS.ability4,
    ];

    const matchedEmoteSlot = emoteKeys.findIndex((k, idx) => k === code && this.emoteCooldowns[idx] <= 0);
    const matchedAbilitySlot = abilityKeys.findIndex((k, idx) => k === code && this.abilityCooldowns[idx] <= 0);

    if (matchedEmoteSlot >= 0 && matchedAbilitySlot >= 0) {
      this.triggerComboEmoteAndAbility(matchedEmoteSlot, matchedAbilitySlot);
    } else {
      if (matchedEmoteSlot >= 0) this.triggerEmote(matchedEmoteSlot);
      if (matchedAbilitySlot >= 0) this.triggerAbility(matchedAbilitySlot);
    }

    if (code === ctrl.dive || code === 'ShiftRight') {
      this.triggerDive();
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.mode !== 'match') return;
    if (e.code === 'F10') {
      e.preventDefault();
      e.stopPropagation();
      this.exitMatchByKey();
      return;
    }
    const ctrl = this.profile.controls || DEFAULT_CONTROLS;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) || e.code === ctrl.jump) {
      e.preventDefault();
    }
    if (!this.heldKeys.has(e.code)) {
      this.triggerActionForCode(e.code);
    }
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'match' || this.paused) return;
    // Do not intercept clicks on HUD buttons
    if (e.target instanceof Element && e.target.closest('button, input, select')) return;
    const mCode = mouseButtonToCode(e.button);
    if (!mCode) return;
    if (e.button >= 1) {
      e.preventDefault();
    }
    if (!this.heldKeys.has(mCode)) {
      this.triggerActionForCode(mCode);
    }
    this.heldKeys.add(mCode);
  };

  private onMouseUp = (e: MouseEvent) => {
    const mCode = mouseButtonToCode(e.button);
    if (mCode) this.heldKeys.delete(mCode);
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.mode === 'match') {
      e.preventDefault();
    }
  };

  private onAuxClick = (e: MouseEvent) => {
    if (this.mode === 'match' && e.button >= 1) {
      e.preventDefault();
    }
  };

  private onBlur = () => {
    this.heldKeys.clear();
    this.dragging = false;
    this.activeDragPointerId = null;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.activeDragPointerId !== null) return;
    this.activeDragPointerId = e.pointerId;
    this.dragging = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.activeDragPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    if (this.mode === 'lobby' || this.mode === 'customize' || this.mode === 'profile') {
      this.heroYaw += dx * 0.012;
    } else if (this.mode === 'match' && !this.paused) {
      this.cameraYaw -= dx * 0.006;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.activeDragPointerId) return;
    this.dragging = false;
    this.activeDragPointerId = null;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.mode === 'lobby') {
      this.updateBgCover(this.lobbyBgTex);
    }
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('auxclick', this.onAuxClick);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('auxclick', this.onAuxClick);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.clearMatch();
    this.disposeLobbyResources();
    if (this.lobbyBgTex) {
      this.lobbyBgTex.dispose();
      this.lobbyBgTex = null;
    }
    if (this.lobbyLogoTex) {
      this.lobbyLogoTex.dispose();
      this.lobbyLogoTex = null;
    }
    if (this.heroRig) this.disposeRig(this.heroRig);
    this.textures.dispose();
    this.particleGeo.dispose();
    this.bananaGeo.dispose();
    this.bananaMat.dispose();
    this.diceGeo.dispose();
    this.diceMat.dispose();
    this.dice2027Mat.dispose();
    this.breadGeo.dispose();
    this.fireballGeo.dispose();
    this.shockwaveGeo.dispose();
    this.boomTexture?.dispose();
    this.discoBallGeo.dispose();
    this.discoBallTex.dispose();
    this.discoBallMat.dispose();
    this.discoBallGhostMat.dispose();
    for (const tex of this.emoteTextures.values()) tex.dispose();
    this.emoteTextures.clear();
    for (const tex of this.abilityTextures.values()) tex.dispose();
    this.abilityTextures.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
