import { useEffect, useRef, useState } from 'react';
import {
  BetaSkinsModal,
  FriendsModal,
  MissionsModal,
  NewsModal,
  OnlineQueueModal,
  ProfileStatsModal,
  ReplaysModal,
  Season2027Modal,
  SettingsModal,
  SpinWheelModal,
  StumblePassModal,
} from './components/CommonModals';
import { CustomizeScreen } from './components/CustomizeScreen';
import { EventsScreen } from './components/EventsScreen';
import { FriendsDirectoryModal } from './components/FriendsDirectoryModal';
import { LobbyHud, type LobbyModalId } from './components/LobbyHud';
import { LoadingScreen } from './components/LoadingScreen';
import { MatchHud } from './components/MatchHud';
import { RankedScreen } from './components/RankedScreen';
import { ShopScreen } from './components/ShopScreen';
import { SpotifyMusicModal } from './components/SpotifyMusicModal';
import { TournamentsScreen } from './components/TournamentsScreen';
import { WorkshopModal } from './components/WorkshopModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { sfx } from './game/audio';
import { type VerifiedPackGrant } from './game/gemPacks';
import { EVENTS, getAbilityById, getEmoteById, getRankTier, MAPS, SKINS, TOURNAMENTS } from './game/catalog';
import { musicPlayer } from './game/musicPlayer';
import { loadGlbTemplateFromBlob, type LoadedGlbTemplate } from './game/characterMesh';
import {
  defaultRotationForSkin,
  getActiveCustomGlbSkin,
  getAllLocalCustomGlbSkins,
  getCustomGlbSkinById,
  listCustomGlbSkins,
  markCustomGlbSkinSynced,
  normalizeDeg,
  saveCustomGlbSkin,
  saveDownloadedCustomGlbSkin,
  setActiveCustomGlbSkin,
  updateCustomGlbSkinRotation,
  type CustomGlbSkinSummary,
  type StoredCustomGlbSkin,
} from './game/customGlbStore';
import {
  cleanGlbDisplayName,
  formatGlbBatchToast,
  isQuotaLimitMessage,
  partitionGlbFiles,
  runBoundedQueue,
  type GlbUploadProgress,
} from './game/glbUpload';
import { StumbleEngine } from './game/engine';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  acceptFriendRequest,
  auth,
  claimGlobalPlayerName,
  createOnlineRoom,
  deleteGameInvite,
  deleteOnlineRoom,
  downloadSharedCustomSkinBlob,
  ensureRemotePlayerAccount,
  findPlayerByName,
  getEffectiveUser,
  getSharedCustomSkinWithBlob,
  joinOnlineRoom,
  joinOrCreatePublicMatch,
  leaveOnlineRoom,
  listSharedCustomSkins,
  normalizeRoomCode,
  publishLocalPlayerNetState,
  removeFriendship,
  respondToGameInvite,
  sendFriendRequest,
  sendGameInvite,
  signInWithGoogle,
  signOutUser,
  startOnlineRoomRound,
  subscribeToFriendships,
  subscribeToGameInvites,
  subscribeToRoom,
  syncRemotePlayerStats,
  updateSharedCustomSkinRotation,
  uploadSharedCustomSkin,
  type CloudUser,
} from './firebase';
import {
  applyXpGain,
  claimNameLocally,
  createDefaultProfile,
  findLocalRoom,
  generateRoomCode,
  isNameTakenLocally,
  loadMatchReplays,
  loadProfile,
  recordMatchReplay,
  saveLocalRoom,
  saveProfile,
  type MatchReplayRecord,
} from './game/storage';
import {
  AbilityId,
  AnimId,
  ControlBindings,
  CustomizeTab,
  CustomMapDef,
  EmoteId,
  BotRosterEntry,
  EventDef,
  FootstepId,
  FriendRecord,
  GameInviteRecord,
  GroupConfig,
  GroupMode,
  InviteType,
  LocalNetState,
  MapId,
  MatchHudSnapshot,
  MatchResult,
  MissionDef,
  OnlineRoomState,
  PlayerProfile,
  RoomPlayerState,
  ScreenId,
  SkinDef,
  TeamId,
  TournamentDef,
} from './game/types';
import {
  loadCustomMaps,
  loadWorkshopFavorites,
  loadWorkshopRecents,
  pushWorkshopRecent,
  saveCustomMaps,
  saveWorkshopFavorites,
} from './game/customMaps';

type ActiveModal = 'none' | LobbyModalId | 'profile';

type PendingPlayIntent =
  | { kind: 'quick' }
  | { kind: 'ranked'; mapId?: MapId }
  | { kind: 'event'; event: EventDef }
  | { kind: 'tournament'; tournament: TournamentDef };

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StumbleEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [isLoading, setIsLoading] = useState(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [screen, setScreen] = useState<ScreenId>('lobby');
  const [customizeInitialTab, setCustomizeInitialTab] = useState<CustomizeTab>('skins');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [toast, setToast] = useState<string | null>(null);
  const [matchHud, setMatchHud] = useState<MatchHudSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [activeTournament, setActiveTournament] = useState<{ def: TournamentDef; roundIdx: number } | null>(null);
  const [activeGroup, setActiveGroup] = useState<{ config: GroupConfig; roundIdx: number; points: number } | null>(null);
  const [activeQuickRun, setActiveQuickRun] = useState<{ roundIdx: number; maps: MapId[] } | null>(null);
  const [customMaps, setCustomMaps] = useState<CustomMapDef[]>(() => loadCustomMaps());
  const [workshopFavs, setWorkshopFavs] = useState<string[]>(() => loadWorkshopFavorites());
  const [workshopRecents, setWorkshopRecents] = useState<string[]>(() => loadWorkshopRecents());
  const [activeCustomMap, setActiveCustomMap] = useState<CustomMapDef | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomState | null>(null);
  const [roomPlayers, setRoomPlayers] = useState<RoomPlayerState[]>([]);
  const [onlineQueueLabel, setOnlineQueueLabel] = useState<string>('Partida Online');
  const [holdQueueCountdown, setHoldQueueCountdown] = useState<boolean>(false);
  const [friendships, setFriendships] = useState<FriendRecord[]>([]);
  const [gameInvites, setGameInvites] = useState<GameInviteRecord[]>([]);
  const [initialJoinCode, setInitialJoinCode] = useState<string>('');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [guestUser] = useState<CloudUser>(() => getEffectiveUser(profile.name));
  const [authLoading, setAuthLoading] = useState(false);
  const [customSkins, setCustomSkins] = useState<CustomGlbSkinSummary[]>([]);
  const [activeCustomSkinId, setActiveCustomSkinId] = useState<string | null>(null);
  const [loadingGlbSkin, setLoadingGlbSkin] = useState(false);
  const [glbUploadProgress, setGlbUploadProgress] = useState<GlbUploadProgress | null>(null);
  const [loadingCustomSkinId, setLoadingCustomSkinId] = useState<string | null>(null);
  const customGlbTemplateRef = useRef<LoadedGlbTemplate | null>(null);
  const remoteGlbLoadingRef = useRef<Map<string, Promise<void>>>(new Map());
  const loadedGlbTemplatesRef = useRef<Map<string, LoadedGlbTemplate>>(new Map());
  const remoteNameHashRef = useRef<string | null>(null);
  const profileRef = useRef<PlayerProfile>(profile);
  profileRef.current = profile;
  const onlineRoomRef = useRef<OnlineRoomState | null>(null);
  onlineRoomRef.current = onlineRoom;
  const roomPlayersRef = useRef<RoomPlayerState[]>([]);
  roomPlayersRef.current = roomPlayers;
  const activeEventRef = useRef<EventDef | null>(null);
  const activeTournamentRef = useRef<TournamentDef | null>(null);
  const quickRunMapsRef = useRef<MapId[]>([]);
  const queuedBotRosterRef = useRef<BotRosterEntry[] | undefined>(undefined);
  const lastStartedStampRef = useRef<number>(0);
  const [musicState, setMusicState] = useState(() => musicPlayer.getState());
  const [replays, setReplays] = useState<MatchReplayRecord[]>(() => loadMatchReplays());
  const [embedSlotEl, setEmbedSlotEl] = useState<HTMLDivElement | null>(null);
  const [embedRect, setEmbedRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const matchStartMsRef = useRef<number>(Date.now());
  const prevProfileMutedRef = useRef<boolean>(profile.muted);

  const activeUser: CloudUser = authUser ?? guestUser;
  const getActiveUser = (): CloudUser => getEffectiveUser(profileRef.current.name);

  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');
  const incomingFriendRequestsCount = friendships.filter(
    (f) => f.status === 'pending' && f.requesterUid !== activeUser.uid
  ).length;
  const incomingInvites = gameInvites.filter(
    (inv) => inv.toUid === activeUser.uid && inv.status === 'pending'
  );
  const friendsBadgeCount = incomingFriendRequestsCount + incomingInvites.length;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  // Persist profile on every change
  useEffect(() => {
    saveProfile(profile);
    engineRef.current?.updateProfile(profile);
  }, [profile]);

  // Subscribe to music controller & keep Spotify/theme audio coordinated cleanly
  useEffect(() => {
    return musicPlayer.subscribe(() => setMusicState(musicPlayer.getState()));
  }, []);

  useEffect(() => {
    if (prevProfileMutedRef.current !== profile.muted) {
      prevProfileMutedRef.current = profile.muted;
      musicPlayer.setMuted(profile.muted);
    }
  }, [profile.muted]);

  useEffect(() => {
    if (screen === 'match' && musicPlayer.getState().track.source === 'theme') {
      musicPlayer.pausePlayback();
    }
  }, [screen]);

  useEffect(() => {
    if (modal !== 'music' || !embedSlotEl) {
      setEmbedRect(null);
      return;
    }
    const updateRect = () => {
      const r = embedSlotEl.getBoundingClientRect();
      setEmbedRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    updateRect();
    const ro = new ResizeObserver(updateRect);
    ro.observe(embedSlotEl);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [modal, embedSlotEl]);

  const handleGrantVerifiedPack = (grant: VerifiedPackGrant): boolean => {
    const storageKey = 'sj_claimed_payment_sessions_v1';
    let claimed: string[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(parsed)) {
        claimed = parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      claimed = [];
    }

    if (claimed.includes(grant.sessionId)) {
      showToast('Esta compra ya fue acreditada anteriormente.');
      return false;
    }
    if (grant.isStarter && profileRef.current.starterClaimed) {
      showToast('El Paquete de inicio ya está activo en tu cuenta.');
      return false;
    }

    claimed.push(grant.sessionId);
    try {
      localStorage.setItem(storageKey, JSON.stringify(claimed.slice(-100)));
    } catch {
      // Non-fatal storage error
    }

    setProfile((p) => ({
      ...p,
      gems: p.gems + Math.max(0, grant.gems),
      tokens: p.tokens + Math.max(0, grant.tokens),
      starterClaimed: grant.isStarter ? true : p.starterClaimed,
      freeSpinReady: grant.isStarter ? true : p.freeSpinReady,
    }));

    const parts: string[] = [];
    if (grant.gems > 0) parts.push(`+${grant.gems} Gemas`);
    if (grant.tokens > 0) parts.push(`+${grant.tokens} Fichas`);
    showToast(`¡Compra verificada! ${parts.join(' · ')}`);
    return true;
  };

  // Verify Stripe Checkout return redirect once on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    const sessionId = params.get('session_id')?.trim() || '';
    if (!paymentStatus) return;

    params.delete('payment');
    params.delete('session_id');
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    if (paymentStatus === 'cancel') {
      showToast('Pago cancelado. No se realizó ningún cargo.');
      return;
    }
    if (paymentStatus !== 'success' || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(sessionId)) {
      return;
    }

    fetch('/api/payments/verify-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!ok || !data?.verified || !data?.sessionId || !data?.packId) {
          showToast(data?.error || 'No se pudo verificar el pago.');
          return;
        }
        const credited = handleGrantVerifiedPack({
          sessionId: String(data.sessionId),
          packId: data.packId,
          name: String(data.name || 'Oferta de gemas'),
          gems: Number(data.gems) || 0,
          tokens: Number(data.tokens) || 0,
          isStarter: Boolean(data.isStarter),
        });
        if (credited) sfx.buy();
      })
      .catch(() => {
        showToast('Error al verificar tu pago con el servidor.');
      });
  }, []);

  const refreshCustomSkins = async (): Promise<CustomGlbSkinSummary[]> => {
    const localList = await listCustomGlbSkins();
    const remoteList = await listSharedCustomSkins();
    const byId = new Map<string, CustomGlbSkinSummary>();
    for (const r of remoteList) {
      byId.set(r.id, r);
    }
    for (const l of localList) {
      const rem = byId.get(l.id);
      byId.set(l.id, {
        ...l,
        syncedToCloud: l.syncedToCloud || Boolean(rem),
        uploaderUid: l.uploaderUid || rem?.uploaderUid,
        uploaderName: l.uploaderName || rem?.uploaderName,
        chunkCount: rem?.chunkCount,
        isRemoteOnly: false,
      });
    }
    const merged = Array.from(byId.values()).sort((a, b) => a.createdAt - b.createdAt);
    setCustomSkins(merged);
    void preloadGlbTemplatesForBots(merged);
    return merged;
  };

  const preloadGlbTemplatesForBots = async (skinsList: CustomGlbSkinSummary[]) => {
    const candidates = skinsList.slice(-10);
    for (const s of candidates) {
      if (!s.id || loadedGlbTemplatesRef.current.has(s.id)) continue;
      await ensureCustomGlbLoadedForId(s.id);
    }
  };

  // Automatically restore permanently saved .glb skins from IndexedDB on startup (active + bot pool)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [allRecords, active] = await Promise.all([
          getAllLocalCustomGlbSkins(),
          getActiveCustomGlbSkin(),
        ]);
        if (cancelled) return;
        const summaries: CustomGlbSkinSummary[] = allRecords.map(
          ({ id, name, fileName, sizeBytes, createdAt, rotX, rotY, rotZ, syncedToCloud, uploaderUid, uploaderName }) => ({
            id,
            name,
            fileName,
            sizeBytes,
            createdAt,
            rotX,
            rotY,
            rotZ,
            syncedToCloud,
            uploaderUid,
            uploaderName,
          })
        );
        setCustomSkins(summaries);
        if (active) {
          const rot = { rotX: active.rotX, rotY: active.rotY, rotZ: active.rotZ };
          const template = await loadGlbTemplateFromBlob(active.blob, active.id, active.name, rot);
          if (cancelled) return;
          customGlbTemplateRef.current = template;
          loadedGlbTemplatesRef.current.set(active.id, template);
          setActiveCustomSkinId(active.id);
          setProfile((p) => ({ ...p, equippedSkin: active.id }));
          engineRef.current?.setCustomGlbTemplate(template);
          engineRef.current?.registerCustomGlbTemplate(active.id, template);
          const activeUserForUpload = getActiveUser();
          void uploadSharedCustomSkin(activeUserForUpload, profileRef.current.name, active).then((res) => {
            if (res.ok && !active.syncedToCloud) {
              void markCustomGlbSkinSynced(active.id, activeUserForUpload.uid, profileRef.current.name);
            }
          });
        }
        // Preload remaining local .glb skins so bots can also wear varied .glb skins
        for (const item of allRecords.slice(-12)) {
          if (cancelled) return;
          if (loadedGlbTemplatesRef.current.has(item.id)) continue;
          try {
            const rot = { rotX: item.rotX, rotY: item.rotY, rotZ: item.rotZ };
            const tpl = await loadGlbTemplateFromBlob(item.blob, item.id, item.name, rot);
            if (cancelled) return;
            loadedGlbTemplatesRef.current.set(item.id, tpl);
            engineRef.current?.registerCustomGlbTemplate(item.id, tpl);
          } catch {
            // Skip corrupted local .glb entry
          }
        }
      } catch {
        // Ignore IndexedDB / corrupted model errors gracefully
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ensureActiveLocalGlbUploaded = async () => {
    const user = getActiveUser();
    try {
      const targetId = profileRef.current.equippedSkin;
      const stored =
        (targetId && targetId.startsWith('glb_') ? await getCustomGlbSkinById(targetId) : null) ||
        (await getActiveCustomGlbSkin());
      if (!stored) return;
      const res = await uploadSharedCustomSkin(user, profileRef.current.name, stored);
      if (res.ok && !stored.syncedToCloud) {
        await markCustomGlbSkinSynced(stored.id, user.uid, profileRef.current.name);
      }
    } catch {
      // Ignore transient upload verification failures
    }
  };

  const ensureCustomGlbLoadedForId = async (skinId: string): Promise<void> => {
    if (!skinId || !skinId.startsWith('glb_')) return;
    const cached = loadedGlbTemplatesRef.current.get(skinId);
    if (cached) {
      engineRef.current?.registerCustomGlbTemplate(skinId, cached);
      return;
    }
    const existingPromise = remoteGlbLoadingRef.current.get(skinId);
    if (existingPromise) return existingPromise;

    const job = (async () => {
      try {
        let stored = await getCustomGlbSkinById(skinId);
        if (!stored) {
          const fetched = await getSharedCustomSkinWithBlob(skinId);
          if (!fetched) return;
          stored = await saveDownloadedCustomGlbSkin(fetched.meta, fetched.blob, { setActive: false });
          void refreshCustomSkins();
        }
        const rot = { rotX: stored.rotX, rotY: stored.rotY, rotZ: stored.rotZ };
        const tpl = await loadGlbTemplateFromBlob(stored.blob, stored.id, stored.name, rot);
        loadedGlbTemplatesRef.current.set(stored.id, tpl);
        engineRef.current?.registerCustomGlbTemplate(stored.id, tpl);
      } catch {
        // Ignore transient remote model fetch errors
      } finally {
        remoteGlbLoadingRef.current.delete(skinId);
      }
    })();

    remoteGlbLoadingRef.current.set(skinId, job);
    return job;
  };

  const handleUploadGlbSkins = async (inputFiles: File[] | FileList) => {
    const { valid, invalid } = partitionGlbFiles(Array.from(inputFiles));
    if (valid.length === 0) {
      showToast(
        formatGlbBatchToast({
          total: 0,
          succeeded: 0,
          shared: 0,
          localOnly: 0,
          failed: 0,
          invalidCount: invalid.length || 1,
        })
      );
      return;
    }

    const total = valid.length;
    setLoadingGlbSkin(true);
    setGlbUploadProgress({
      phase: 'saving',
      total,
      completed: 0,
      currentName: cleanGlbDisplayName(valid[0].name),
      succeeded: 0,
      failed: 0,
      shared: 0,
      localOnly: 0,
    });

    const user = getActiveUser();
    const uploaderName = profileRef.current.name;
    const savedRecords: StoredCustomGlbSkin[] = [];
    const addedSummaries: CustomGlbSkinSummary[] = [];
    let failed = 0;
    let lastTemplate: LoadedGlbTemplate | null = null;
    let lastSaved: StoredCustomGlbSkin | null = null;

    try {
      for (let i = 0; i < valid.length; i++) {
        const file = valid[i];
        const displayName = cleanGlbDisplayName(file.name);
        setGlbUploadProgress({
          phase: 'saving',
          total,
          completed: i,
          currentName: displayName,
          succeeded: savedRecords.length,
          failed,
          shared: 0,
          localOnly: 0,
        });

        try {
          const rot = defaultRotationForSkin(displayName, file.name);
          const tempId = `temp_${Date.now()}_${i}`;
          const template = await loadGlbTemplateFromBlob(file, tempId, displayName, rot);
          const saved = await saveCustomGlbSkin(file, {
            rotation: rot,
            uploaderUid: user.uid,
            uploaderName,
            setActive: false,
          });
          template.id = saved.id;
          template.name = saved.name;
          loadedGlbTemplatesRef.current.set(saved.id, template);
          engineRef.current?.registerCustomGlbTemplate(saved.id, template);

          savedRecords.push(saved);
          addedSummaries.push({
            id: saved.id,
            name: saved.name,
            fileName: saved.fileName,
            sizeBytes: saved.sizeBytes,
            createdAt: saved.createdAt,
            rotX: saved.rotX,
            rotY: saved.rotY,
            rotZ: saved.rotZ,
            syncedToCloud: false,
            uploaderUid: saved.uploaderUid,
            uploaderName: saved.uploaderName,
            isRemoteOnly: false,
          });
          lastTemplate = template;
          lastSaved = saved;

          // Update visible grid incrementally without thrashing renders on giant batches
          if (total <= 12 || addedSummaries.length % 10 === 0 || i === valid.length - 1) {
            const batchSlice = [...addedSummaries];
            setCustomSkins((prev) => {
              const byId = new Map(prev.map((item) => [item.id, item]));
              for (const s of batchSlice) byId.set(s.id, s);
              return Array.from(byId.values()).sort((a, b) => a.createdAt - b.createdAt);
            });
          }
        } catch {
          failed += 1;
        }

        if (total > 1 && i < valid.length - 1) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      if (lastSaved && lastTemplate) {
        await setActiveCustomGlbSkin(lastSaved.id);
        customGlbTemplateRef.current = lastTemplate;
        engineRef.current?.setCustomGlbTemplate(lastTemplate);
        setActiveCustomSkinId(lastSaved.id);
        setProfile((p) => ({ ...p, equippedSkin: lastSaved!.id }));
        sfx.win();
      }

      let shared = 0;
      let localOnly = 0;
      let quotaHit = false;
      let syncedCount = 0;

      if (savedRecords.length > 0) {
        setGlbUploadProgress({
          phase: 'syncing',
          total: savedRecords.length,
          completed: 0,
          currentName: savedRecords[0].name,
          succeeded: savedRecords.length,
          failed,
          shared: 0,
          localOnly: 0,
        });

        await runBoundedQueue(savedRecords, 2, async (rec) => {
          if (quotaHit) {
            localOnly += 1;
            syncedCount += 1;
            return;
          }
          const cloudRes = await uploadSharedCustomSkin(user, uploaderName, rec);
          if (cloudRes.ok) {
            await markCustomGlbSkinSynced(rec.id, user.uid, uploaderName);
            shared += 1;
          } else {
            if (isQuotaLimitMessage(cloudRes.error)) {
              quotaHit = true;
            }
            localOnly += 1;
          }
          syncedCount += 1;
          if (savedRecords.length <= 12 || syncedCount % 5 === 0 || syncedCount === savedRecords.length) {
            setGlbUploadProgress({
              phase: 'syncing',
              total: savedRecords.length,
              completed: syncedCount,
              currentName: rec.name,
              succeeded: savedRecords.length,
              failed,
              shared,
              localOnly,
            });
          }
        });
      }

      showToast(
        formatGlbBatchToast({
          total,
          succeeded: savedRecords.length,
          shared,
          localOnly,
          failed,
          invalidCount: invalid.length,
          lastName: lastSaved?.name,
          quotaHit,
        })
      );
      await refreshCustomSkins();
    } finally {
      setGlbUploadProgress(null);
      setLoadingGlbSkin(false);
    }
  };

  const handleSelectCustomSkin = async (id: string) => {
    setLoadingCustomSkinId(id);
    try {
      let stored = await getCustomGlbSkinById(id);
      if (!stored) {
        const meta = customSkins.find((s) => s.id === id);
        if (!meta || !meta.chunkCount) {
          showToast('No se encontró la skin en el almacenamiento.');
          return;
        }
        const blob = await downloadSharedCustomSkinBlob(meta.id, meta.chunkCount);
        if (!blob) {
          showToast('No se pudo descargar la skin compartida.');
          return;
        }
        stored = await saveDownloadedCustomGlbSkin(meta, blob);
        await refreshCustomSkins();
      }
      const rot = { rotX: stored.rotX, rotY: stored.rotY, rotZ: stored.rotZ };
      const template = await loadGlbTemplateFromBlob(stored.blob, stored.id, stored.name, rot);
      await setActiveCustomGlbSkin(stored.id);
      customGlbTemplateRef.current = template;
      loadedGlbTemplatesRef.current.set(stored.id, template);
      setActiveCustomSkinId(stored.id);
      setProfile((p) => ({ ...p, equippedSkin: stored.id }));
      engineRef.current?.setCustomGlbTemplate(template);
      showToast(`Skin equipada: ${stored.name}`);
    } catch {
      showToast('Error al cargar la skin guardada.');
    } finally {
      setLoadingCustomSkinId(null);
    }
  };

  const handleRotateActiveCustomSkin = async (axis: 'x' | 'y') => {
    const id = activeCustomSkinId;
    if (!id) return;
    try {
      const stored = await getCustomGlbSkinById(id);
      if (!stored) return;
      const nextRot = {
        rotX: axis === 'x' ? normalizeDeg(stored.rotX + 90) : stored.rotX,
        rotY: axis === 'y' ? normalizeDeg(stored.rotY + 90) : stored.rotY,
        rotZ: stored.rotZ,
      };
      const updated = await updateCustomGlbSkinRotation(id, nextRot);
      if (!updated) return;
      const template = await loadGlbTemplateFromBlob(updated.blob, updated.id, updated.name, nextRot);
      customGlbTemplateRef.current = template;
      loadedGlbTemplatesRef.current.set(updated.id, template);
      engineRef.current?.setCustomGlbTemplate(template);
      const curUser = getActiveUser();
      if (!updated.uploaderUid || updated.uploaderUid === curUser.uid) {
        void updateSharedCustomSkinRotation(id, nextRot.rotX, nextRot.rotY, nextRot.rotZ);
      }
      await refreshCustomSkins();
    } catch {
      showToast('No se pudo rotar la skin.');
    }
  };

  const handleResetToBaseSkin = async (targetSkinId?: string, silent = false) => {
    try {
      await setActiveCustomGlbSkin('__none__');
    } catch {
      // Ignore IndexedDB errors
    }
    customGlbTemplateRef.current = null;
    setActiveCustomSkinId(null);
    engineRef.current?.setCustomGlbTemplate(null);
    setProfile((p) => ({
      ...p,
      equippedSkin: targetSkinId || SKINS[0]?.id || 'jonbtc_gold',
    }));
    if (!silent) {
      showToast('Personaje base equipado');
    }
  };

  const handleRedeemCreatorCode = (rawCode: string): { ok: boolean; message: string } => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      return { ok: false, message: 'Escribe un código de creador.' };
    }
    if (code === '2027') {
      const redeemed = profileRef.current.redeemedCodes || [];
      if (redeemed.includes('2027')) {
        return { ok: false, message: 'Ya canjeaste el código 2027 anteriormente.' };
      }
      sfx.win();
      setProfile((p) => {
        const nextOwned: EmoteId[] = p.ownedEmotes.includes('fireworks_2027')
          ? p.ownedEmotes
          : [...p.ownedEmotes, 'fireworks_2027'];
        const nextEquipped: EmoteId[] = [...p.equippedEmotes];
        if (!nextEquipped.includes('fireworks_2027')) {
          nextEquipped[0] = 'fireworks_2027';
        }
        const nextProfile: PlayerProfile = {
          ...p,
          gems: p.gems + 2027,
          ownedEmotes: nextOwned,
          equippedEmotes: nextEquipped,
          redeemedCodes: [...(p.redeemedCodes || []), '2027'],
        };
        if (remoteNameHashRef.current) {
          void syncRemotePlayerStats(getActiveUser(), remoteNameHashRef.current, nextProfile);
        }
        return nextProfile;
      });
      showToast('¡Código 2027 canjeado! +2.027 Gemas y Gesto Feliz 2027 🎆');
      return {
        ok: true,
        message: '¡Canjeado! +2.027 Gemas y Gesto "Feliz 2027 🎆" desbloqueado (tecla M).',
      };
    }
    return { ok: false, message: 'Código inválido. Prueba con un código activo de la beta.' };
  };

  // Read ?room=CODE query parameter when opening a shared room link
  useEffect(() => {
    try {
      const codeParam = new URLSearchParams(window.location.search).get('room');
      const clean = codeParam ? normalizeRoomCode(codeParam) : '';
      if (clean.length >= 4) {
        setInitialJoinCode(clean);
        setModal('group');
      }
    } catch {
      // Ignore URL parse errors
    }
  }, []);

  // Subscribe to real-time updates for active online Grupo room & paired players
  useEffect(() => {
    const code = onlineRoom?.code;
    if (!code) return;
    const unsub = subscribeToRoom(
      code,
      (nextRoom) => {
        if (!nextRoom) {
          setOnlineRoom(null);
          setRoomPlayers([]);
          return;
        }
        setOnlineRoom(nextRoom);
      },
      (players) => {
        setRoomPlayers(players);
        const curUser = getActiveUser();
        for (const rp of players) {
          if (rp.uid !== curUser.uid && rp.skinId?.startsWith('glb_')) {
            void ensureCustomGlbLoadedForId(rp.skinId);
          }
        }
        const curRoom = onlineRoomRef.current;
        const myPlayer = players.find((p) => p.uid === curUser.uid);
        if (
          curRoom &&
          curRoom.status === 'waiting' &&
          myPlayer &&
          myPlayer.skinId !== profileRef.current.equippedSkin
        ) {
          const slot = myPlayer.slotIndex ?? 0;
          const myTeam: TeamId | '' =
            myPlayer.team ?? (curRoom.mode === 'teams' ? (slot % 2 === 0 ? 'blue' : 'red') : '');
          void publishLocalPlayerNetState(curUser, curRoom.code, profileRef.current, myTeam, slot, {
            x: myPlayer.x,
            y: myPlayer.y,
            z: myPlayer.z,
            yaw: myPlayer.yaw,
            grounded: myPlayer.grounded,
            diving: myPlayer.diving,
            eliminated: false,
            qualified: false,
            invisible: false,
            shielded: false,
            discoBall: false,
            actionKind: '',
            actionId: '',
            actionSeq: 0,
          });
        }
        engineRef.current?.syncRemotePlayers(players, curUser.uid);
      }
    );
    return unsub;
  }, [onlineRoom?.code]);

  // Keep local player's room skinId in sync if changed while waiting in an online room
  useEffect(() => {
    const user = getActiveUser();
    if (!onlineRoom || onlineRoom.status !== 'waiting') return;
    const myPlayer = roomPlayersRef.current.find((p) => p.uid === user.uid);
    if (!myPlayer) return;
    if (myPlayer.skinId !== profile.equippedSkin) {
      const slot = myPlayer.slotIndex ?? 0;
      const myTeam: TeamId | '' =
        myPlayer.team ?? (onlineRoom.mode === 'teams' ? (slot % 2 === 0 ? 'blue' : 'red') : '');
      void publishLocalPlayerNetState(user, onlineRoom.code, profile, myTeam, slot, {
        x: myPlayer.x,
        y: myPlayer.y,
        z: myPlayer.z,
        yaw: myPlayer.yaw,
        grounded: myPlayer.grounded,
        diving: myPlayer.diving,
        eliminated: false,
        qualified: false,
        invisible: false,
        shielded: false,
        discoBall: false,
        actionKind: '',
        actionId: '',
        actionSeq: 0,
      });
    }
  }, [profile.equippedSkin, onlineRoom?.code, onlineRoom?.status]);

  // Auto-launch the match simultaneously for BOTH host & paired guests when room switches to playing
  useEffect(() => {
    if (!onlineRoom || onlineRoom.status !== 'playing' || !onlineRoom.roundMapId) return;
    if (onlineRoom.startedAtMs <= 0 || onlineRoom.startedAtMs === lastStartedStampRef.current) return;
    lastStartedStampRef.current = onlineRoom.startedAtMs;

    const user = getActiveUser();
    const players = roomPlayersRef.current;
    const myPlayer = players.find((p) => p.uid === user.uid);
    const mySlot = myPlayer?.slotIndex ?? 0;
    const myTeam: TeamId | '' =
      myPlayer?.team ?? (onlineRoom.mode === 'teams' ? (mySlot % 2 === 0 ? 'blue' : 'red') : '');
    const netCb = (state: LocalNetState) => {
      void publishLocalPlayerNetState(user, onlineRoom.code, profileRef.current, myTeam, mySlot, state);
    };

    if (onlineRoom.code.startsWith('PUBQ')) {
      const roundIdx = Math.max(0, (onlineRoom.roundNumber || 1) - 1);
      const rule = QUICK_ROUND_RULES[roundIdx] || QUICK_ROUND_RULES[0];
      const existingMaps = quickRunMapsRef.current.length >= 3 ? quickRunMapsRef.current : buildQuickMaps();
      const maps = [...existingMaps];
      maps[roundIdx] = onlineRoom.roundMapId;
      quickRunMapsRef.current = maps;
      setActiveTournament(null);
      setActiveGroup(null);
      setActiveQuickRun({ roundIdx, maps });
      const queuedRoster = roundIdx === 0 ? queuedBotRosterRef.current : undefined;
      queuedBotRosterRef.current = undefined;
      launchMatch(onlineRoom.roundMapId, 'quick', {
        roundNumber: roundIdx + 1,
        totalRounds: 3,
        playerCount: rule.playerCount,
        qualifyCount: rule.qualifyCount,
        elimTarget: rule.elimTarget,
        useBots: true,
        localUid: user?.uid,
        localSlotIndex: mySlot,
        roomPlayers: players,
        botRoster: queuedRoster,
        onLocalNetState: netCb,
      });
      return;
    }

    if (onlineRoom.code.startsWith('PUBR')) {
      setActiveTournament(null);
      setActiveGroup(null);
      setActiveQuickRun(null);
      const queuedRoster = queuedBotRosterRef.current;
      queuedBotRosterRef.current = undefined;
      launchMatch(onlineRoom.roundMapId, 'ranked', {
        playerCount: onlineRoom.playerCount,
        useBots: true,
        localUid: user?.uid,
        localSlotIndex: mySlot,
        roomPlayers: players,
        botRoster: queuedRoster,
        onLocalNetState: netCb,
      });
      return;
    }

    if (onlineRoom.code.startsWith('PUBE')) {
      const matchedEv =
        activeEventRef.current ||
        EVENTS.find((ev) => ev.mapId === onlineRoom.roundMapId) ||
        EVENTS[0];
      setActiveTournament(null);
      setActiveGroup(null);
      setActiveQuickRun(null);
      const queuedRoster = queuedBotRosterRef.current;
      queuedBotRosterRef.current = undefined;
      launchMatch(onlineRoom.roundMapId, 'event', {
        themeOverride: matchedEv?.themeOverride,
        eventId: matchedEv?.id,
        playerCount: onlineRoom.playerCount,
        useBots: true,
        localUid: user?.uid,
        localSlotIndex: mySlot,
        roomPlayers: players,
        botRoster: queuedRoster,
        onLocalNetState: netCb,
      });
      return;
    }

    if (onlineRoom.code.startsWith('PUBT')) {
      const matchedTr =
        activeTournamentRef.current ||
        TOURNAMENTS.find((tr) => tr.maps.includes(onlineRoom.roundMapId as MapId)) ||
        TOURNAMENTS[0];
      const roundIdx = Math.max(0, (onlineRoom.roundNumber || 1) - 1);
      setActiveGroup(null);
      setActiveQuickRun(null);
      if (matchedTr) setActiveTournament({ def: matchedTr, roundIdx });
      const queuedRoster = roundIdx === 0 ? queuedBotRosterRef.current : undefined;
      queuedBotRosterRef.current = undefined;
      launchMatch(onlineRoom.roundMapId, 'tournament', {
        roundNumber: roundIdx + 1,
        totalRounds: onlineRoom.rounds || matchedTr?.maps.length || 3,
        tournamentId: matchedTr?.id,
        playerCount: onlineRoom.playerCount,
        useBots: true,
        localUid: user?.uid,
        localSlotIndex: mySlot,
        roomPlayers: players,
        botRoster: queuedRoster,
        onLocalNetState: netCb,
      });
      return;
    }

    setActiveTournament(null);
    setActiveQuickRun(null);
    setActiveGroup({
      config: {
        mode: onlineRoom.mode,
        rounds: onlineRoom.rounds,
        playerCount: onlineRoom.playerCount,
        useBots: onlineRoom.useBots,
        mapId: onlineRoom.mapId,
      },
      roundIdx: Math.max(0, onlineRoom.roundNumber - 1),
      points: 0,
    });

    launchMatch(onlineRoom.roundMapId, 'group', {
      groupMode: onlineRoom.mode,
      playerCount: onlineRoom.playerCount,
      useBots: onlineRoom.useBots,
      roundNumber: onlineRoom.roundNumber || 1,
      totalRounds: onlineRoom.rounds,
      localUid: user?.uid,
      localSlotIndex: mySlot,
      roomPlayers: players,
      onLocalNetState: netCb,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlineRoom?.status, onlineRoom?.startedAtMs, onlineRoom?.roundMapId, onlineRoom?.roundNumber]);

  // Clean up room membership on tab close
  useEffect(() => {
    const onUnload = () => {
      const curRoom = onlineRoomRef.current;
      const curUser = getActiveUser();
      if (curRoom) {
        void leaveOnlineRoom(curUser, curRoom.code);
        if (curRoom.hostUid === curUser.uid && curRoom.code.startsWith('PUB') && curRoom.status === 'waiting') {
          void deleteOnlineRoom(curRoom.code);
        }
      }
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, []);

  // Sync player account, unique global username, progress, and shared .glb skins (works with or without Google)
  useEffect(() => {
    let syncGen = 0;
    const syncCloudIdentity = async (user: CloudUser) => {
      const gen = ++syncGen;
      try {
        const remote = await ensureRemotePlayerAccount(user, profileRef.current);
        if (gen !== syncGen) return;
        remoteNameHashRef.current = remote.nameHash;
        const local = profileRef.current;
        claimNameLocally(remote.name, local.name);
        const hasRemoteProgress = typeof remote.level === 'number' && typeof remote.xp === 'number';
        const localScore = local.level * 1000 + local.xp;
        const remoteScore = hasRemoteProgress ? remote.level! * 1000 + remote.xp! : -1;
        const useRemote = hasRemoteProgress && remoteScore > localScore;
        const mergedLevel = useRemote ? remote.level! : local.level;
        const mergedXp = useRemote ? remote.xp! : local.xp;
        const nextProfile: PlayerProfile = {
          ...local,
          name: remote.name,
          level: mergedLevel,
          xp: mergedXp,
        };
        if (local.name !== remote.name || local.level !== mergedLevel || local.xp !== mergedXp) {
          setProfile((p) => ({
            ...p,
            name: remote.name,
            level: mergedLevel,
            xp: mergedXp,
          }));
        }
        if (!hasRemoteProgress || localScore > remoteScore) {
          void syncRemotePlayerStats(user, remote.nameHash, nextProfile);
        }

        const locals = await getAllLocalCustomGlbSkins();
        if (gen !== syncGen) return;
        const activeSkinId = nextProfile.equippedSkin;
        for (const loc of locals) {
          if (gen !== syncGen) return;
          if (!loc.syncedToCloud || loc.id === activeSkinId) {
            const res = await uploadSharedCustomSkin(user, nextProfile.name, loc);
            if (res.ok && !loc.syncedToCloud) {
              await markCustomGlbSkinSynced(loc.id, user.uid, nextProfile.name);
            } else if (isQuotaLimitMessage(res.error)) {
              break;
            }
          }
        }
        await refreshCustomSkins();
      } catch (err) {
        console.error('Failed to sync remote player account:', err);
        void refreshCustomSkins();
      }
    };

    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      const effective = user ?? getEffectiveUser(profileRef.current.name);
      void syncCloudIdentity(effective);
    });
    return unsub;
  }, []);

  // Subscribe to real-time friendships and incoming/outgoing game invites
  useEffect(() => {
    const uid = activeUser.uid;
    const unsubFriends = subscribeToFriendships(uid, setFriendships);
    const unsubInvites = subscribeToGameInvites(uid, setGameInvites);
    return () => {
      unsubFriends();
      unsubInvites();
    };
  }, [activeUser.uid]);

  // Mount Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new StumbleEngine(mountRef.current, profile, {
      onHudUpdate: (snap) => setMatchHud(snap),
      onRequestCustomGlbSkin: (skinId) => {
        void ensureCustomGlbLoadedForId(skinId);
      },
      onExitMatch: () => {
        setActiveTournament(null);
        setActiveGroup(null);
        setActiveQuickRun(null);
        setMatchResult(null);
        const curRoom = onlineRoomRef.current;
        const curUser = getActiveUser();
        if (curRoom) {
          void leaveOnlineRoom(curUser, curRoom.code).then(() => {
            if (curRoom.hostUid === curUser.uid && curRoom.code.startsWith('PUB')) {
              void deleteOnlineRoom(curRoom.code);
            }
          });
          setOnlineRoom(null);
          setRoomPlayers([]);
          lastStartedStampRef.current = 0;
        }
        setModal('none');
        setScreen('lobby');
      },
      onMatchFinish: (res) => {
        setMatchResult(res);
        // Unofficial creative maps never grant crowns, RP, tokens, gems, XP, pass XP, wins, or mission progress.
        if (res.context.type === 'creative') return;
        const mapName = MAPS.find((m) => m.id === res.mapId)?.name || res.mapId;
        const modeLabel =
          res.context.type === 'ranked'
            ? 'Ranked'
            : res.context.type === 'event'
              ? 'Evento'
              : res.context.type === 'tournament'
                ? 'Torneo'
                : res.context.type === 'group'
                  ? 'Grupo'
                  : 'Carrera';
        recordMatchReplay({
          mapId: res.mapId,
          mapName,
          modeLabel,
          qualified: res.qualified,
          isWinner: res.won,
          rank: res.rank,
          totalPlayers: res.totalPlayers,
          elapsedSec: Math.max(1, Math.round((Date.now() - matchStartMsRef.current) / 1000)),
        });
        setReplays(loadMatchReplays());
        setProfile((prev) => {
          const nextMissions = { ...prev.missionsProgress };
          nextMissions.m_play3 = (nextMissions.m_play3 || 0) + 1;
          if (res.won) nextMissions.m_win1 = (nextMissions.m_win1 || 0) + 1;
          nextMissions.m_ab5 = (nextMissions.m_ab5 || 0) + res.abilitiesUsed;
          nextMissions.m_jmp20 = (nextMissions.m_jmp20 || 0) + res.jumpsCount;
          if (res.context.type === 'ranked') nextMissions.m_rnk1 = (nextMissions.m_rnk1 || 0) + 1;

          const progress = applyXpGain(prev.level, prev.xp, res.xpEarned);

          const nextProfile: PlayerProfile = {
            ...prev,
            gems: prev.gems + res.gemsEarned,
            tokens: prev.tokens + res.tokensEarned,
            crowns: prev.crowns + res.crownsEarned,
            abilityTokens: prev.abilityTokens + res.abilityTokensEarned,
            rp: Math.max(0, prev.rp + res.rpDelta),
            xp: progress.xp,
            level: progress.level,
            passXp: prev.passXp + (res.won ? 55 : 28),
            totalWins: prev.totalWins + (res.won ? 1 : 0),
            totalMatches: prev.totalMatches + 1,
            missionsProgress: nextMissions,
          };
          if (progress.levelUps > 0) {
            window.setTimeout(() => {
              showToast(`¡Subiste al Nivel ${progress.level}!`);
            }, 350);
          }
          if (remoteNameHashRef.current) {
            void syncRemotePlayerStats(getActiveUser(), remoteNameHashRef.current, nextProfile);
          }
          return nextProfile;
        });
      },
    });
    engineRef.current = engine;
    for (const [sid, tpl] of loadedGlbTemplatesRef.current.entries()) {
      engine.registerCustomGlbTemplate(sid, tpl);
    }
    if (customGlbTemplateRef.current) {
      engine.setCustomGlbTemplate(customGlbTemplateRef.current);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (screen === 'match') return;
    if (modal === 'profile') {
      engineRef.current?.setMode('profile');
    } else if (screen === 'customize') {
      engineRef.current?.setMode('customize');
    } else {
      engineRef.current?.setMode('lobby');
    }
  }, [modal, screen]);

  useEffect(() => {
    const handleUnload = () => {
      const curRoom = onlineRoomRef.current;
      const user = getActiveUser();
      if (curRoom) {
        void leaveOnlineRoom(user, curRoom.code);
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, []);

  const navigate = (next: ScreenId) => {
    sfx.click();
    setModal('none');
    setMatchResult(null);
    setScreen(next);
    if (next === 'customize') {
      engineRef.current?.setMode('customize');
    } else if (next !== 'match') {
      engineRef.current?.setMode('lobby');
    }
  };

  const pickRandomPlayableMap = (): MapId => {
    const pool = MAPS.filter((m) => !m.id.endsWith('_respawn'));
    const source = pool.length > 0 ? pool : MAPS;
    return source[Math.floor(Math.random() * source.length)].id;
  };

  const launchMatch = (
    mapId: MapId,
    context: 'quick' | 'ranked' | 'event' | 'tournament' | 'group' | 'creative',
    opts?: {
      themeOverride?: 'sushi' | 'christmas' | 'infected' | 'newyear' | 'chess';
      roundNumber?: number;
      totalRounds?: number;
      eventId?: string;
      tournamentId?: string;
      groupMode?: GroupMode;
      playerCount?: number;
      qualifyCount?: number;
      elimTarget?: number;
      useBots?: boolean;
      localUid?: string;
      localSlotIndex?: number;
      roomPlayers?: RoomPlayerState[];
      botRoster?: BotRosterEntry[];
      onLocalNetState?: (state: LocalNetState) => void;
      customMap?: CustomMapDef;
    }
  ) => {
    setModal('none');
    setMatchResult(null);
    setActiveCustomMap(context === 'creative' && opts?.customMap ? opts.customMap : null);
    matchStartMsRef.current = Date.now();
    setScreen('match');
    engineRef.current?.startMatch(
      mapId,
      context === 'ranked'
        ? { type: 'ranked' }
        : context === 'event'
          ? { type: 'event', eventId: opts?.eventId || '' }
          : context === 'tournament'
            ? { type: 'tournament', tournamentId: opts?.tournamentId || '' }
            : context === 'group'
              ? { type: 'group', mode: opts?.groupMode || 'classic' }
              : context === 'creative' && opts?.customMap
                ? { type: 'creative', customMapId: opts.customMap.id, customMapName: opts.customMap.name }
                : { type: 'quick', mapId },
      opts
    );
  };

  const QUICK_ROUND_RULES = [
    { playerCount: 32, qualifyCount: 16, elimTarget: 16 },
    { playerCount: 16, qualifyCount: 8, elimTarget: 8 },
    { playerCount: 8, qualifyCount: 1, elimTarget: 3 },
  ] as const;

  const buildQuickMaps = (): MapId[] => {
    const pool = MAPS.filter((m) => !m.id.endsWith('_respawn')).map((m) => m.id);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return [
      shuffled[0] || 'humble',
      shuffled[1] || shuffled[0] || 'blockdash',
      shuffled[2] || shuffled[1] || shuffled[0] || 'lavaland',
    ];
  };

  const launchQuickRunRound = (roundIdx: number, maps: MapId[]) => {
    const rule = QUICK_ROUND_RULES[roundIdx] || QUICK_ROUND_RULES[0];
    quickRunMapsRef.current = maps;
    setActiveQuickRun({ roundIdx, maps });
    launchMatch(maps[roundIdx], 'quick', {
      roundNumber: roundIdx + 1,
      totalRounds: 3,
      playerCount: rule.playerCount,
      qualifyCount: rule.qualifyCount,
      elimTarget: rule.elimTarget,
    });
  };

  const startOnlinePublicQueue = async (intent: PendingPlayIntent) => {
    const user = getActiveUser();

    lastStartedStampRef.current = 0;
    setHoldQueueCountdown(false);
    void ensureActiveLocalGlbUploaded();
    if (intent.kind === 'quick') {
      const maps = buildQuickMaps();
      quickRunMapsRef.current = maps;
      setOnlineQueueLabel('Partida Pública Online');
      const res = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBQ', {
        mode: 'classic',
        rounds: 3,
        playerCount: 32,
        useBots: true,
        mapId: maps[0],
        roundMaps: maps,
      });
      if (!res.ok || !res.room) {
        showToast(res.error || 'Sin conexión online · Jugando en sala local');
        executeOfflineFallback(intent);
        return;
      }
      setOnlineRoom(res.room);
      return;
    }

    if (intent.kind === 'ranked') {
      const rankedMaps: MapId[] = [
        'midnight_arena_2027',
        'firework_dash_2027',
        'starlight_tiles_2027',
        'blockdash',
        'humble',
        'lasertracer',
        'lavaland',
        'honeydrop',
      ];
      const mapId = intent.mapId || rankedMaps[Math.floor(Math.random() * rankedMaps.length)];
      setOnlineQueueLabel('Ranked Online');
      const res = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBR', {
        mode: 'classic',
        rounds: 1,
        playerCount: 16,
        useBots: true,
        mapId,
      });
      if (!res.ok || !res.room) {
        showToast(res.error || 'Sin conexión online · Jugando Ranked local');
        executeOfflineFallback(intent);
        return;
      }
      setOnlineRoom(res.room);
      return;
    }

    if (intent.kind === 'event') {
      activeEventRef.current = intent.event;
      setOnlineQueueLabel(`Evento Online · ${intent.event.name}`);
      const res = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBE', {
        mode: 'classic',
        rounds: 1,
        playerCount: 16,
        useBots: true,
        mapId: intent.event.mapId,
      });
      if (!res.ok || !res.room) {
        showToast(res.error || 'Sin conexión online · Jugando Evento local');
        executeOfflineFallback(intent);
        return;
      }
      setOnlineRoom(res.room);
      return;
    }

    if (intent.kind === 'tournament') {
      activeTournamentRef.current = intent.tournament;
      setActiveTournament({ def: intent.tournament, roundIdx: 0 });
      setOnlineQueueLabel(`Torneo Online · ${intent.tournament.name}`);
      const res = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBT', {
        mode: 'classic',
        rounds: intent.tournament.maps.length,
        playerCount: 16,
        useBots: true,
        mapId: intent.tournament.maps[0],
        roundMaps: intent.tournament.maps,
      });
      if (!res.ok || !res.room) {
        showToast(res.error || 'Sin conexión online · Jugando Torneo local');
        executeOfflineFallback(intent);
        return;
      }
      setOnlineRoom(res.room);
    }
  };

  const executeOfflineFallback = (intent: PendingPlayIntent) => {
    setModal('none');
    if (intent.kind === 'quick') {
      setActiveTournament(null);
      setActiveGroup(null);
      launchQuickRunRound(0, buildQuickMaps());
    } else if (intent.kind === 'ranked') {
      setActiveTournament(null);
      setActiveGroup(null);
      setActiveQuickRun(null);
      const rankedMaps: MapId[] = [
        'midnight_arena_2027',
        'firework_dash_2027',
        'starlight_tiles_2027',
        'blockdash',
        'humble',
        'lasertracer',
        'lavaland',
        'honeydrop',
      ];
      const mapId = intent.mapId || rankedMaps[Math.floor(Math.random() * rankedMaps.length)];
      launchMatch(mapId, 'ranked');
    } else if (intent.kind === 'event') {
      setActiveTournament(null);
      setActiveGroup(null);
      setActiveQuickRun(null);
      launchMatch(intent.event.mapId, 'event', {
        themeOverride: intent.event.themeOverride,
        eventId: intent.event.id,
      });
    } else if (intent.kind === 'tournament') {
      setActiveGroup(null);
      setActiveQuickRun(null);
      setActiveTournament({ def: intent.tournament, roundIdx: 0 });
      launchMatch(intent.tournament.maps[0], 'tournament', {
        roundNumber: 1,
        totalRounds: intent.tournament.maps.length,
        tournamentId: intent.tournament.id,
      });
    }
  };

  const handleQuickPlay = () => {
    sfx.click();
    setActiveTournament(null);
    setActiveGroup(null);
    void startOnlinePublicQueue({ kind: 'quick' });
  };

  const handleNextQuickRound = () => {
    if (!activeQuickRun) return;
    const curUser = getActiveUser();
    const nextIdx = activeQuickRun.roundIdx + 1;
    if (nextIdx >= 3) {
      setActiveQuickRun(null);
      if (onlineRoom) {
        void leaveOnlineRoom(curUser, onlineRoom.code).then(() => {
          if (onlineRoom.hostUid === curUser.uid) {
            void deleteOnlineRoom(onlineRoom.code);
          }
        });
        setOnlineRoom(null);
        setRoomPlayers([]);
        lastStartedStampRef.current = 0;
      }
      navigate('lobby');
      return;
    }
    if (onlineRoom && onlineRoom.code.startsWith('PUBQ')) {
      if (onlineRoom.hostUid === curUser.uid) {
        const nextMap = activeQuickRun.maps[nextIdx] || pickRandomPlayableMap();
        void startOnlineRoomRound(curUser, onlineRoom.code, nextMap, nextIdx + 1);
      } else {
        showToast('Esperando al anfitrión para la siguiente ronda...');
      }
      return;
    }
    launchQuickRunRound(nextIdx, activeQuickRun.maps);
  };

  const handlePlayRanked = (chosenMapId?: MapId) => {
    sfx.click();
    setActiveTournament(null);
    setActiveGroup(null);
    setActiveQuickRun(null);
    void startOnlinePublicQueue({ kind: 'ranked', mapId: chosenMapId });
  };

  const handlePlayEvent = (ev: EventDef) => {
    setActiveTournament(null);
    setActiveGroup(null);
    setActiveQuickRun(null);
    void startOnlinePublicQueue({ kind: 'event', event: ev });
  };

  const handleStartGroup = async (
    config: GroupConfig,
    roomCode?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    sfx.click();
    setActiveTournament(null);
    setActiveQuickRun(null);
    const clampedRounds = Math.max(1, Math.min(10, config.rounds));
    const clampedPlayers = Math.max(1, Math.min(32, config.playerCount));
    const normalized: GroupConfig = {
      ...config,
      rounds: clampedRounds,
      playerCount: clampedPlayers,
    };

    // Real cross-device online room via Firestore (works with Google or Guest online ID)
    if (roomCode) {
      const curUser = getActiveUser();
      void ensureActiveLocalGlbUploaded();
      const res = await createOnlineRoom(curUser, roomCode, profileRef.current, normalized);
      if (res.ok && res.room) {
        saveLocalRoom(roomCode, profileRef.current.name, normalized);
        setActiveGroup({ config: normalized, roundIdx: 0, points: 0 });
        lastStartedStampRef.current = 0;
        setOnlineRoom(res.room);
        showToast(`Sala online ${res.room.code} creada`);
        return { ok: true };
      }
    }

    if (roomCode) {
      saveLocalRoom(roomCode, profileRef.current.name, normalized);
      showToast(`Sala local ${roomCode} creada`);
    }
    const r1Choice = normalized.roundMaps?.[0] ?? normalized.mapId;
    const firstMap = r1Choice === 'random' ? pickRandomPlayableMap() : r1Choice;
    setActiveGroup({ config: normalized, roundIdx: 0, points: 0 });
    launchMatch(firstMap, 'group', {
      groupMode: normalized.mode,
      playerCount: normalized.playerCount,
      useBots: normalized.useBots,
      roundNumber: 1,
      totalRounds: normalized.rounds,
    });
    return { ok: true };
  };

  const handleJoinRoomByCode = async (rawCode: string): Promise<{ ok: boolean; error?: string }> => {
    const clean = normalizeRoomCode(rawCode);
    if (clean.length < 4) {
      return { ok: false, error: 'Introduce un código válido (mínimo 4 caracteres).' };
    }

    const curUser = getActiveUser();
    void ensureActiveLocalGlbUploaded();
    const joined = await joinOnlineRoom(curUser, clean, profileRef.current);
    if (joined.ok && joined.room) {
      lastStartedStampRef.current = 0;
      setOnlineRoom(joined.room);
      showToast(`¡Emparejado en sala ${clean}!`);
      return { ok: true };
    }

    const room = findLocalRoom(clean);
    if (!room) {
      return {
        ok: false,
        error: joined.error || `No existe ninguna sala con el código ${clean}.`,
      };
    }

    showToast(`Entrando a sala ${clean}...`);
    void handleStartGroup({
      mode: room.mode,
      rounds: room.rounds,
      playerCount: room.playerCount,
      useBots: room.useBots,
      mapId: room.mapId,
    });
    return { ok: true };
  };

  const handleStartOnlineRoom = async () => {
    const curUser = getActiveUser();
    if (!onlineRoom || onlineRoom.hostUid !== curUser.uid) return;
    const r1Choice = activeGroup?.config.roundMaps?.[0] ?? onlineRoom.mapId;
    const firstMap = r1Choice === 'random' ? pickRandomPlayableMap() : r1Choice;
    await startOnlineRoomRound(curUser, onlineRoom.code, firstMap, 1);
  };

  const handleLeaveOnlineRoom = async () => {
    const curUser = getActiveUser();
    if (onlineRoom) {
      await leaveOnlineRoom(curUser, onlineRoom.code);
    }
    setOnlineRoom(null);
    setRoomPlayers([]);
    setActiveGroup(null);
    lastStartedStampRef.current = 0;
  };

  const handleNextGroupRound = () => {
    if (!activeGroup) return;
    const curUser = getActiveUser();
    const rank = matchResult?.rank || 32;
    const roundPts =
      activeGroup.config.mode === 'grandprix' ? Math.max(1, 33 - rank) : matchResult?.qualified ? 1 : 0;
    const nextPoints = activeGroup.points + roundPts;
    const nextIdx = activeGroup.roundIdx + 1;

    if (nextIdx >= activeGroup.config.rounds) {
      showToast(
        activeGroup.config.mode === 'grandprix'
          ? `¡Grupo finalizado! ${nextPoints} pts (Sin recompensas)`
          : '¡Partida personalizada completada!'
      );
      if (onlineRoom) {
        void leaveOnlineRoom(curUser, onlineRoom.code);
        setOnlineRoom(null);
        setRoomPlayers([]);
      }
      setActiveGroup(null);
      navigate('lobby');
      return;
    }

    const nextChoice = activeGroup.config.roundMaps?.[nextIdx] ?? activeGroup.config.mapId;
    const nextMap = nextChoice === 'random' ? pickRandomPlayableMap() : nextChoice;
    if (onlineRoom && onlineRoom.hostUid === curUser.uid) {
      void startOnlineRoomRound(curUser, onlineRoom.code, nextMap, nextIdx + 1);
      return;
    }
    setActiveGroup({ config: activeGroup.config, roundIdx: nextIdx, points: nextPoints });
    launchMatch(nextMap, 'group', {
      groupMode: activeGroup.config.mode,
      playerCount: activeGroup.config.playerCount,
      useBots: activeGroup.config.useBots,
      roundNumber: nextIdx + 1,
      totalRounds: activeGroup.config.rounds,
    });
  };

  const handleEnterTournament = (t: TournamentDef) => {
    if (profile.gems < t.entryGems) {
      showToast('Gemas insuficientes');
      return;
    }
    if (t.entryGems > 0) {
      setProfile((p) => ({ ...p, gems: p.gems - t.entryGems }));
    }
    setActiveGroup(null);
    setActiveQuickRun(null);
    void startOnlinePublicQueue({ kind: 'tournament', tournament: t });
  };

  const handleNextTournamentRound = () => {
    if (!activeTournament) return;
    const curUser = getActiveUser();
    const nextIdx = activeTournament.roundIdx + 1;
    if (nextIdx >= activeTournament.def.maps.length) {
      setProfile((p) => ({ ...p, gems: p.gems + activeTournament.def.prizeGems }));
      showToast(`¡Campeón! +${activeTournament.def.prizeGems} Gemas`);
      if (onlineRoom) {
        void leaveOnlineRoom(curUser, onlineRoom.code).then(() => {
          if (onlineRoom.hostUid === curUser.uid) {
            void deleteOnlineRoom(onlineRoom.code);
          }
        });
        setOnlineRoom(null);
        setRoomPlayers([]);
        lastStartedStampRef.current = 0;
      }
      setActiveTournament(null);
      navigate('tournaments');
      return;
    }
    if (onlineRoom && onlineRoom.code.startsWith('PUBT')) {
      if (onlineRoom.hostUid === curUser.uid) {
        const nextMap = activeTournament.def.maps[nextIdx] || pickRandomPlayableMap();
        void startOnlineRoomRound(curUser, onlineRoom.code, nextMap, nextIdx + 1);
      } else {
        showToast('Esperando al anfitrión para la siguiente ronda...');
      }
      return;
    }
    setActiveTournament({ def: activeTournament.def, roundIdx: nextIdx });
    launchMatch(activeTournament.def.maps[nextIdx], 'tournament', {
      roundNumber: nextIdx + 1,
      totalRounds: activeTournament.def.maps.length,
      tournamentId: activeTournament.def.id,
    });
  };

  const handleInviteFriend = async (
    friend: FriendRecord,
    inviteType: InviteType,
    targetId?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const user = getActiveUser();

    lastStartedStampRef.current = 0;

    if (inviteType === 'room') {
      let roomCode =
        onlineRoomRef.current && !onlineRoomRef.current.code.startsWith('PUB')
          ? onlineRoomRef.current.code
          : '';
      if (!roomCode) {
        const newCode = generateRoomCode();
        const created = await createOnlineRoom(user, newCode, profileRef.current, {
          mode: 'classic',
          rounds: 3,
          playerCount: 32,
          useBots: true,
          mapId: 'random',
        });
        if (!created.ok || !created.room) {
          return { ok: false, error: created.error || 'No se pudo crear la sala.' };
        }
        roomCode = created.room.code;
        setActiveGroup({
          config: {
            mode: 'classic',
            rounds: 3,
            playerCount: 32,
            useBots: true,
            mapId: 'random',
          },
          roundIdx: 0,
          points: 0,
        });
        setOnlineRoom(created.room);
      }
      const res = await sendGameInvite(
        user,
        profileRef.current,
        friend.friendUid,
        friend.friendName,
        'room',
        roomCode,
        '',
        'Grupo personalizado'
      );
      if (res.ok) {
        setModal('group');
        showToast(`Invitación de sala enviada a ${friend.friendName}`);
      }
      return res;
    }

    if (inviteType === 'match') {
      let roomCode =
        onlineRoomRef.current &&
        onlineRoomRef.current.code.startsWith('PUBQ') &&
        onlineRoomRef.current.status === 'waiting'
          ? onlineRoomRef.current.code
          : '';
      if (!roomCode) {
        const maps = buildQuickMaps();
        quickRunMapsRef.current = maps;
        setOnlineQueueLabel('Partida Pública Online');
        const created = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBQ', {
          mode: 'classic',
          rounds: 3,
          playerCount: 32,
          useBots: true,
          mapId: maps[0],
          roundMaps: maps,
        });
        if (!created.ok || !created.room) {
          return { ok: false, error: created.error || 'No se pudo abrir la partida online.' };
        }
        roomCode = created.room.code;
        setHoldQueueCountdown(true);
        setOnlineRoom(created.room);
      } else {
        setHoldQueueCountdown(true);
      }
      const res = await sendGameInvite(
        user,
        profileRef.current,
        friend.friendUid,
        friend.friendName,
        'match',
        roomCode,
        '',
        'Partida Pública (3 rondas)'
      );
      if (res.ok) {
        setModal('none');
        showToast(`Invitación a partida enviada a ${friend.friendName}`);
      }
      return res;
    }

    if (inviteType === 'event') {
      const ev = EVENTS.find((e) => e.id === targetId) || EVENTS[0];
      let roomCode =
        onlineRoomRef.current &&
        onlineRoomRef.current.code.startsWith('PUBE') &&
        onlineRoomRef.current.status === 'waiting'
          ? onlineRoomRef.current.code
          : '';
      if (!roomCode) {
        activeEventRef.current = ev;
        setOnlineQueueLabel(`Evento Online · ${ev.name}`);
        const created = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBE', {
          mode: 'classic',
          rounds: 1,
          playerCount: 16,
          useBots: true,
          mapId: ev.mapId,
        });
        if (!created.ok || !created.room) {
          return { ok: false, error: created.error || 'No se pudo crear la sala del evento.' };
        }
        roomCode = created.room.code;
        setHoldQueueCountdown(true);
        setOnlineRoom(created.room);
      } else {
        setHoldQueueCountdown(true);
      }
      const res = await sendGameInvite(
        user,
        profileRef.current,
        friend.friendUid,
        friend.friendName,
        'event',
        roomCode,
        ev.id,
        ev.name
      );
      if (res.ok) {
        setModal('none');
        showToast(`Invitación a ${ev.name} enviada a ${friend.friendName}`);
      }
      return res;
    }

    // inviteType === 'tournament'
    const tr = TOURNAMENTS.find((t) => t.id === targetId) || TOURNAMENTS[0];
    let roomCode =
      onlineRoomRef.current &&
      onlineRoomRef.current.code.startsWith('PUBT') &&
      onlineRoomRef.current.status === 'waiting'
        ? onlineRoomRef.current.code
        : '';
    if (!roomCode) {
      if (profileRef.current.gems < tr.entryGems) {
        return { ok: false, error: 'Gemas insuficientes para entrar a ese torneo.' };
      }
      if (tr.entryGems > 0) {
        setProfile((p) => ({ ...p, gems: p.gems - tr.entryGems }));
      }
      activeTournamentRef.current = tr;
      setActiveTournament({ def: tr, roundIdx: 0 });
      setOnlineQueueLabel(`Torneo Online · ${tr.name}`);
      const created = await joinOrCreatePublicMatch(user, profileRef.current, 'PUBT', {
        mode: 'classic',
        rounds: tr.maps.length,
        playerCount: 16,
        useBots: true,
        mapId: tr.maps[0],
        roundMaps: tr.maps,
      });
      if (!created.ok || !created.room) {
        return { ok: false, error: created.error || 'No se pudo abrir el torneo online.' };
      }
      roomCode = created.room.code;
      setHoldQueueCountdown(true);
      setOnlineRoom(created.room);
    } else {
      setHoldQueueCountdown(true);
    }
    const res = await sendGameInvite(
      user,
      profileRef.current,
      friend.friendUid,
      friend.friendName,
      'tournament',
      roomCode,
      tr.id,
      tr.name
    );
    if (res.ok) {
      setModal('none');
      showToast(`Invitación a ${tr.name} enviada a ${friend.friendName}`);
    }
    return res;
  };

  const handleAcceptGameInvite = async (invite: GameInviteRecord) => {
    const user = getActiveUser();

    if (invite.inviteType === 'event') {
      const ev = EVENTS.find((e) => e.id === invite.targetId) || EVENTS[0];
      activeEventRef.current = ev;
      setOnlineQueueLabel(`Evento Online · ${ev.name}`);
    } else if (invite.inviteType === 'tournament') {
      const tr = TOURNAMENTS.find((t) => t.id === invite.targetId) || TOURNAMENTS[0];
      if (profileRef.current.gems < tr.entryGems) {
        showToast('Gemas insuficientes para unirte a este torneo');
        return;
      }
      if (tr.entryGems > 0) {
        setProfile((p) => ({ ...p, gems: p.gems - tr.entryGems }));
      }
      activeTournamentRef.current = tr;
      setActiveTournament({ def: tr, roundIdx: 0 });
      setOnlineQueueLabel(`Torneo Online · ${tr.name}`);
    } else if (invite.inviteType === 'match') {
      setOnlineQueueLabel('Partida Pública Online');
    }

    const joined = await joinOnlineRoom(user, invite.roomCode, profileRef.current);
    if (!joined.ok || !joined.room) {
      showToast('La sala de esta invitación ya cerró o no está disponible.');
      await respondToGameInvite(invite.inviteId, 'declined');
      return;
    }

    await respondToGameInvite(invite.inviteId, 'accepted');
    lastStartedStampRef.current = 0;
    setHoldQueueCountdown(false);
    setOnlineRoom(joined.room);
    if (invite.inviteType === 'room') {
      setModal('group');
    } else {
      setModal('none');
    }
    showToast(`¡Te uniste con ${invite.fromName}!`);
  };

  const handleDeclineGameInvite = async (invite: GameInviteRecord) => {
    await respondToGameInvite(invite.inviteId, 'declined');
  };

  const unlockRandomEpicSkin = (): SkinDef | null => {
    const locked = SKINS.filter(
      (s) =>
        !profile.ownedSkins.includes(s.id) &&
        (s.rarity === 'epico' || s.rarity === 'legendario' || s.rarity === 'especial')
    );
    const pool = locked.length > 0 ? locked : SKINS.filter((s) => !profile.ownedSkins.includes(s.id));
    if (pool.length === 0) return null;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setProfile((p) => ({
      ...p,
      ownedSkins: [...p.ownedSkins, picked.id],
      equippedSkin: picked.id,
    }));
    return picked;
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1848a8]">
      {/* Isolated Persistent 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Active Screen Overlay */}
      {screen === 'lobby' && (
        <LobbyHud
          profile={profile}
          friendsBadgeCount={friendsBadgeCount}
          onNavigate={(s) => {
            if (s === 'customize') setCustomizeInitialTab('skins');
            navigate(s);
          }}
          onPlay={handleQuickPlay}
          onOpenModal={(m) => {
            sfx.click();
            setModal(m);
          }}
          onOpenEmotes={() => {
            setCustomizeInitialTab('emotes');
            navigate('customize');
          }}
          onOpenAbilities={() => {
            setCustomizeInitialTab('abilities');
            navigate('customize');
          }}
          onEditName={() => {
            sfx.click();
            setModal('profile');
          }}
          onUploadGlbSkins={handleUploadGlbSkins}
          loadingGlbSkin={loadingGlbSkin}
        />
      )}

      {screen === 'shop' && (
        <ShopScreen
          profile={profile}
          playerRefId={activeUser.uid}
          onBack={() => navigate('lobby')}
          onOpenSpin={() => setModal('spin')}
          onBuySkin={(skin) => {
            sfx.buy();
            setProfile((p) => ({
              ...p,
              ownedSkins: p.ownedSkins.includes(skin.id) ? p.ownedSkins : [...p.ownedSkins, skin.id],
              equippedSkin: skin.id,
            }));
            showToast(`¡Skin ${skin.name} equipada!`);
          }}
          onRollEpic={() => {
            const epicPool = SKINS.filter(
              (s) => s.rarity === 'epico' || s.rarity === 'legendario' || s.rarity === 'especial'
            );
            const pool = epicPool.length > 0 ? epicPool : SKINS;
            const picked = pool[Math.floor(Math.random() * pool.length)];
            if (!picked) {
              showToast('No hay aspectos disponibles ahora.');
              return;
            }
            sfx.win();
            setProfile((p) => ({
              ...p,
              equippedSkin: picked.id,
            }));
            showToast(`¡Te salió ${picked.name}! Equipada gratis`);
          }}
          onGrantVerifiedPack={handleGrantVerifiedPack}
          onRedeemCreatorCode={handleRedeemCreatorCode}
        />
      )}

      {screen === 'ranked' && (
        <RankedScreen
          profile={profile}
          onBack={() => navigate('lobby')}
          onNavigate={navigate}
          onPlayRanked={handlePlayRanked}
          onEditAbilities={() => {
            setCustomizeInitialTab('abilities');
            navigate('customize');
          }}
          onClaimRankReward={(claimedTier) => {
            if (profile.rp < claimedTier.minRp) return;
            if ((profile.claimedRankRewards || []).includes(claimedTier.id)) return;
            setProfile((p) => {
              if ((p.claimedRankRewards || []).includes(claimedTier.id)) return p;
              const xpRes = applyXpGain(p.level, p.xp, claimedTier.rewardXp);
              return {
                ...p,
                level: xpRes.level,
                xp: xpRes.xp,
                passXp: p.passXp + claimedTier.rewardStars,
                abilityTokens: p.abilityTokens + claimedTier.rewardAbilityTokens,
                claimedRankRewards: [...(p.claimedRankRewards || []), claimedTier.id],
              };
            });
            showToast(
              `¡Recompensa ${claimedTier.name}: +${claimedTier.rewardXp} XP, +${claimedTier.rewardStars} ★, +${claimedTier.rewardAbilityTokens} Ability Tokens!`
            );
          }}
        />
      )}

      {screen === 'customize' && (
        <CustomizeScreen
          profile={profile}
          initialTab={customizeInitialTab}
          onBack={() => navigate('lobby')}
          onSelectSkin={(skinId) => {
            if (activeCustomSkinId || customGlbTemplateRef.current) {
              void handleResetToBaseSkin(skinId, true);
            } else {
              setProfile((p) => ({ ...p, equippedSkin: skinId }));
            }
          }}
          onSelectColor={(color) => setProfile((p) => ({ ...p, equippedColor: color }))}
          onEquipEmote={(slotIdx, emoteId: EmoteId) => {
            setProfile((p) => {
              const next = [...p.equippedEmotes];
              next[slotIdx] = emoteId;
              return { ...p, equippedEmotes: next };
            });
            showToast(`${getEmoteById(emoteId).name} equipado en ranura #${slotIdx + 1}`);
          }}
          onEquipAbility={(slotIdx, abilityId: AbilityId) => {
            setProfile((p) => {
              const next = [...p.equippedAbilities];
              next[slotIdx] = abilityId;
              return { ...p, equippedAbilities: next };
            });
            showToast(`${getAbilityById(abilityId).name} equipado en ranura #${slotIdx + 1}`);
          }}
          onSelectAnim={(anim: AnimId) => setProfile((p) => ({ ...p, equippedAnim: anim }))}
          onSelectFootstep={(fs: FootstepId) => setProfile((p) => ({ ...p, equippedFootstep: fs }))}
          onPreviewShield={(active) => engineRef.current?.setPreviewShield(active)}
          onPreviewAnim={(anim) => engineRef.current?.setPreviewAnim(anim)}
          customSkins={customSkins}
          activeCustomSkinId={activeCustomSkinId}
          loadingCustomSkinId={loadingCustomSkinId}
          loadingGlbSkin={loadingGlbSkin}
          glbUploadProgress={glbUploadProgress}
          onSelectCustomSkin={handleSelectCustomSkin}
          onUploadGlbSkins={handleUploadGlbSkins}
          onRotateActiveCustomSkin={handleRotateActiveCustomSkin}
        />
      )}

      {screen === 'events' && (
        <EventsScreen
          profile={profile}
          onBack={() => navigate('lobby')}
          onNavigate={navigate}
          onPlayEvent={handlePlayEvent}
          onClaimEventReward={(ev) => {
            if (profile.claimedEvents.includes(ev.id)) return;
            setProfile((p) => ({
              ...p,
              gems: p.gems + ev.rewardGems,
              tokens: p.tokens + ev.rewardTokens,
              crowns: p.crowns + ev.rewardCrowns,
              claimedEvents: [...p.claimedEvents, ev.id],
            }));
            showToast(`¡Premio de ${ev.name} reclamado!`);
          }}
        />
      )}

      {screen === 'tournaments' && (
        <TournamentsScreen
          profile={profile}
          onBack={() => navigate('lobby')}
          onNavigate={navigate}
          onEnterTournament={handleEnterTournament}
        />
      )}

      {screen === 'match' && matchHud && (
        <MatchHud
          hud={matchHud}
          muted={profile.muted}
          onToggleMute={() => setProfile((p) => ({ ...p, muted: !p.muted }))}
          onExitToLobby={() => {
            const wasCreative = matchHud.contextType === 'creative';
            setActiveTournament(null);
            setActiveGroup(null);
            setActiveQuickRun(null);
            setActiveCustomMap(null);
            const curRoom = onlineRoomRef.current;
            const curUser = getActiveUser();
            if (curRoom) {
              void leaveOnlineRoom(curUser, curRoom.code).then(() => {
                if (curRoom.hostUid === curUser.uid && curRoom.code.startsWith('PUB')) {
                  void deleteOnlineRoom(curRoom.code);
                }
              });
              setOnlineRoom(null);
              setRoomPlayers([]);
              lastStartedStampRef.current = 0;
            }
            navigate('lobby');
            if (wasCreative) setModal('workshop');
          }}
          onEmote={(idx) => engineRef.current?.triggerEmote(idx)}
          onAbility={(idx) => engineRef.current?.triggerAbility(idx)}
          onJump={() => engineRef.current?.triggerJump()}
          onDive={() => engineRef.current?.triggerDive()}
          onPunch={() => engineRef.current?.triggerCombatPunch()}
          onKick={() => engineRef.current?.triggerCombatKick()}
          onTouchMove={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)}
          result={matchResult}
          onPlayAgain={() => {
            const targetMap = matchHud.mapId;
            if (matchHud.contextType === 'creative' && activeCustomMap) {
              launchMatch('humble', 'creative', {
                customMap: activeCustomMap,
                useBots: activeCustomMap.useBots,
                playerCount: activeCustomMap.useBots ? Math.max(2, activeCustomMap.botCount + 1) : 1,
                qualifyCount: activeCustomMap.useBots ? 1 : 1,
              });
            } else if (matchHud.contextType === 'ranked') handlePlayRanked();
            else if (matchHud.contextType === 'tournament' && activeTournament) {
              handleEnterTournament(TOURNAMENTS.find((t) => t.id === activeTournament.def.id) || activeTournament.def);
            } else if (matchHud.contextType === 'group' && activeGroup) {
              handleStartGroup(activeGroup.config);
            } else if (matchHud.contextType === 'quick' && activeQuickRun) {
              handleQuickPlay();
            } else launchMatch(targetMap, 'quick');
          }}
          onNextRound={
            activeTournament && matchResult?.qualified
              ? handleNextTournamentRound
              : activeGroup &&
                  activeGroup.roundIdx + 1 < activeGroup.config.rounds &&
                  (activeGroup.config.mode === 'grandprix' || matchResult?.qualified)
                ? handleNextGroupRound
                : activeQuickRun && activeQuickRun.roundIdx + 1 < 3 && matchResult?.qualified
                  ? handleNextQuickRound
                  : undefined
          }
        />
      )}

      {/* Lobby / Shop Modals */}
      {modal === 'workshop' && (
        <WorkshopModal
          authorName={profile.name}
          customMaps={customMaps}
          favoriteIds={workshopFavs}
          recentIds={workshopRecents}
          onSaveMaps={(next) => {
            setCustomMaps(next);
            saveCustomMaps(next);
          }}
          onToggleFavorite={(mapId) => {
            setWorkshopFavs((prev) => {
              const next = prev.includes(mapId)
                ? prev.filter((id) => id !== mapId)
                : [mapId, ...prev];
              saveWorkshopFavorites(next);
              return next;
            });
          }}
          onRecordRecent={(mapId) => {
            setWorkshopRecents((prev) => pushWorkshopRecent(prev, mapId));
          }}
          onPlayCustomMap={(map) => {
            setActiveTournament(null);
            setActiveGroup(null);
            setActiveQuickRun(null);
            launchMatch('humble', 'creative', {
              customMap: map,
              useBots: map.useBots,
              playerCount: map.useBots ? Math.max(2, map.botCount + 1) : 1,
              qualifyCount: 1,
            });
          }}
          onPickBetaMap={(mapId, newYearTheme) => {
            setActiveTournament(null);
            setActiveGroup(null);
            setActiveQuickRun(null);
            launchMatch(mapId, 'quick', {
              themeOverride: newYearTheme ? 'newyear' : undefined,
            });
          }}
          onClose={() => setModal('none')}
          onNotify={showToast}
        />
      )}

      {modal === 'skins_test' && (
        <BetaSkinsModal
          onClose={() => setModal('none')}
          customSkins={customSkins}
          activeCustomSkinId={activeCustomSkinId}
          loadingCustomSkinId={loadingCustomSkinId}
          loadingGlbSkin={loadingGlbSkin}
          glbUploadProgress={glbUploadProgress}
          equippedSkinId={profile.equippedSkin}
          onSelectCustomSkin={handleSelectCustomSkin}
          onResetBaseSkin={() => {
            void handleResetToBaseSkin();
          }}
          onSelectStandardSkin={(skinId) => {
            void handleResetToBaseSkin(skinId, true);
          }}
          onUploadGlbSkins={handleUploadGlbSkins}
          onRotateActiveCustomSkin={handleRotateActiveCustomSkin}
        />
      )}

      {modal === 'spin' && (
        <SpinWheelModal
          onClose={() => setModal('none')}
          onSpinWin={(prize) => {
            setProfile((p) => ({
              ...p,
              freeSpinReady: false,
              gems: prize.type === 'gems' ? p.gems + prize.amount : p.gems,
              tokens: prize.type === 'tokens' ? p.tokens + prize.amount : p.tokens,
            }));
            if (prize.type === 'skin') {
              const s = unlockRandomEpicSkin();
              if (s) showToast(`¡Skin ganada: ${s.name}!`);
              else showToast('No hay aspectos disponibles ahora.');
            }
          }}
        />
      )}

      {modal === 'missions' && (
        <MissionsModal
          profile={profile}
          onClose={() => setModal('none')}
          onClaim={(m: MissionDef) => {
            setProfile((p) => ({
              ...p,
              gems: p.gems + m.rewardGems,
              tokens: p.tokens + m.rewardTokens,
              missionsClaimed: [...p.missionsClaimed, m.id],
            }));
            showToast(`+${m.rewardGems} Gemas reclamadas`);
          }}
        />
      )}

      {modal === 'leaderboard' && (
        <LeaderboardModal
          profile={profile}
          authUid={activeUser.uid}
          authLoading={authLoading}
          onSignIn={async () => {
            setAuthLoading(true);
            try {
              await signInWithGoogle();
              showToast('Cuenta conectada · Clasificación global lista');
            } catch {
              showToast('No se pudo conectar con Google');
            } finally {
              setAuthLoading(false);
            }
          }}
          onSyncMyStats={async () => {
            await syncRemotePlayerStats(getActiveUser(), remoteNameHashRef.current, profileRef.current);
          }}
          onOpenPass={() => setModal('pass')}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'pass' && (
        <StumblePassModal
          profile={profile}
          onClose={() => setModal('none')}
          onClaimTier={(tier) => {
            setProfile((p) => ({
              ...p,
              passTierClaimed: Math.max(p.passTierClaimed, tier),
              gems: tier % 2 !== 0 ? p.gems + tier * 80 : p.gems,
              crowns: tier % 2 === 0 ? p.crowns + 1 : p.crowns,
            }));
            sfx.buy();
            showToast(`¡Recompensa Nivel ${tier} reclamada!`);
          }}
        />
      )}

      {modal === 'friends' && (
        <FriendsDirectoryModal
          authUid={activeUser.uid}
          authLoading={authLoading}
          myPlayerName={profile.name}
          friendships={friendships}
          invites={gameInvites}
          activeRoom={onlineRoom}
          onSignIn={async () => {
            setAuthLoading(true);
            try {
              await signInWithGoogle();
              showToast('Cuenta conectada · Amigos listos');
            } catch {
              showToast('No se pudo conectar con Google');
            } finally {
              setAuthLoading(false);
            }
          }}
          onClose={() => setModal('none')}
          onSearchPlayer={findPlayerByName}
          onSendFriendRequest={async (uid, name) => {
            const res = await sendFriendRequest(getActiveUser(), profileRef.current, uid, name);
            if (res.ok) showToast(`Solicitud enviada a ${name}`);
            return res;
          }}
          onAcceptFriendRequest={async (pairId) => {
            const res = await acceptFriendRequest(pairId);
            if (res.ok) showToast('¡Nuevo amigo agregado!');
            return res;
          }}
          onRemoveFriendship={async (pairId) => {
            await removeFriendship(pairId);
          }}
          onInviteFriend={handleInviteFriend}
          onAcceptInvite={handleAcceptGameInvite}
          onDeclineInvite={handleDeclineGameInvite}
          onDeleteInvite={deleteGameInvite}
        />
      )}

      {modal === 'group' && (!onlineRoom || !onlineRoom.code.startsWith('PUB')) && (
        <FriendsModal
          initialJoinCode={initialJoinCode}
          authUid={activeUser.uid}
          authLoading={authLoading}
          activeRoom={onlineRoom}
          roomPlayers={roomPlayers}
          acceptedFriends={acceptedFriends}
          friendships={friendships}
          onSignIn={async () => {
            setAuthLoading(true);
            try {
              await signInWithGoogle();
              showToast('Cuenta conectada · Salas online listas');
            } catch {
              showToast('No se pudo conectar con Google');
            } finally {
              setAuthLoading(false);
            }
          }}
          onClose={() => setModal('none')}
          onStartParty={handleStartGroup}
          onJoinByCode={handleJoinRoomByCode}
          onStartOnlineRoom={handleStartOnlineRoom}
          onLeaveOnlineRoom={handleLeaveOnlineRoom}
          onInviteFriendToRoom={(friend) => handleInviteFriend(friend, 'room')}
          onAddPlayerAsFriend={async (uid, name, skinId) => {
            const res = await sendFriendRequest(getActiveUser(), profileRef.current, uid, name, skinId);
            if (res.ok) showToast(`Solicitud enviada a ${name}`);
            return res;
          }}
        />
      )}

      {onlineRoom && onlineRoom.code.startsWith('PUB') && onlineRoom.status === 'waiting' && (
        <OnlineQueueModal
          room={onlineRoom}
          players={roomPlayers}
          authUid={activeUser.uid}
          modeLabel={onlineQueueLabel}
          acceptedFriends={acceptedFriends}
          holdCountdown={holdQueueCountdown}
          onInviteFriendToQueue={(friend) => {
            const type: InviteType = onlineRoom.code.startsWith('PUBE')
              ? 'event'
              : onlineRoom.code.startsWith('PUBT')
                ? 'tournament'
                : 'match';
            const targetId =
              type === 'event'
                ? activeEventRef.current?.id
                : type === 'tournament'
                  ? activeTournamentRef.current?.id
                  : undefined;
            return handleInviteFriend(friend, type, targetId);
          }}
          onStartNow={async (botRoster) => {
            queuedBotRosterRef.current = botRoster;
            const firstMap =
              onlineRoom.mapId === 'random' ? pickRandomPlayableMap() : onlineRoom.mapId;
            await startOnlineRoomRound(getActiveUser(), onlineRoom.code, firstMap, 1);
          }}
          onCancel={async () => {
            const curRoom = onlineRoomRef.current;
            const curUser = getActiveUser();
            if (curRoom) {
              await leaveOnlineRoom(curUser, curRoom.code);
              if (curRoom.hostUid === curUser.uid) {
                await deleteOnlineRoom(curRoom.code);
              }
            }
            queuedBotRosterRef.current = undefined;
            setHoldQueueCountdown(false);
            setOnlineRoom(null);
            setRoomPlayers([]);
            lastStartedStampRef.current = 0;
          }}
        />
      )}

      {modal === 'news' && <NewsModal onClose={() => setModal('none')} />}

      {modal === 'profile' && (
        <ProfileStatsModal
          profile={profile}
          onClose={() => setModal('none')}
          onOpenSettings={() => setModal('settings')}
          onUpdateName={async (rawName) => {
            const name = rawName.trim();
            if (!name) {
              return { ok: false, error: 'Escribe un nombre válido.' };
            }
            const curUser = getActiveUser();
            const candidateProfile = { ...profileRef.current, name };
            try {
              const res = await claimGlobalPlayerName(
                curUser,
                name,
                remoteNameHashRef.current,
                candidateProfile
              );
              if (!res.ok) {
                if (res.error && /otra persona/i.test(res.error)) {
                  return { ok: false, error: res.error };
                }
              } else if (res.nameHash) {
                remoteNameHashRef.current = res.nameHash;
              }
            } catch (e) {
              console.warn('Sync de nombre en la nube diferido / sin conexión:', e);
            }

            claimNameLocally(name, profile.name);
            const updatedProfile = { ...profile, name };
            saveProfile(updatedProfile);
            setProfile(updatedProfile);
            engineRef.current?.updateProfile(updatedProfile);

            showToast('Nombre guardado y sincronizado');
            return { ok: true };
          }}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          profile={profile}
          authEmail={authUser?.email || null}
          authLoading={authLoading}
          onSignIn={async () => {
            setAuthLoading(true);
            try {
              await signInWithGoogle();
              showToast('Cuenta conectada · Nombre único global');
            } catch {
              showToast('No se pudo conectar con Google');
            } finally {
              setAuthLoading(false);
            }
          }}
          onSignOut={async () => {
            setAuthLoading(true);
            try {
              await signOutUser();
              showToast('Sesión cerrada');
            } finally {
              setAuthLoading(false);
            }
          }}
          onClose={() => setModal('none')}
          onUpdateControls={(controls: ControlBindings) => setProfile((p) => ({ ...p, controls }))}
          onToggleMute={() => setProfile((p) => ({ ...p, muted: !p.muted }))}
          onToggleQuality={() => setProfile((p) => ({ ...p, highQuality: !p.highQuality }))}
          onResetProfile={() => {
            const def = createDefaultProfile();
            setProfile((prev) => ({
              ...def,
              // Keep global claimed unique name (Google or Guest online ID)
              name: prev.name,
            }));
            setModal('none');
            showToast('Progreso reiniciado');
          }}
        />
      )}

      {modal === 'music' && (
        <SpotifyMusicModal onClose={() => setModal('none')} embedSlotRef={setEmbedSlotEl} />
      )}

      {modal === 'replays' && (
        <ReplaysModal
          replays={replays}
          onClose={() => setModal('none')}
          onQuickPlay={handleQuickPlay}
          onReplayMap={(mapId) => {
            setActiveTournament(null);
            setActiveGroup(null);
            launchQuickRunRound(0, [mapId, pickRandomPlayableMap(), pickRandomPlayableMap()]);
          }}
        />
      )}

      {modal === 'season2027' && (
        <Season2027Modal
          rankName={getRankTier(profile.rp).name}
          rp={profile.rp}
          onClose={() => setModal('none')}
          onOpenEvents={() => navigate('events')}
          onOpenRanked={() => navigate('ranked')}
          onOpenTournaments={() => navigate('tournaments')}
        />
      )}

      {/* Persistent Spotify Embed iframe — only for albums/playlists or fallback when full-track player isn't used */}
      {musicPlayer.isUsingSpotifyCollectionEmbed(musicState.track) &&
        musicState.track.embedUrl?.startsWith('https://open.spotify.com/embed/') && (
        <div
          style={
            modal === 'music' && embedRect
              ? {
                  position: 'fixed',
                  top: embedRect.top,
                  left: embedRect.left,
                  width: embedRect.width,
                  height: embedRect.height,
                  zIndex: 45,
                }
              : undefined
          }
          className={
            modal === 'music' && embedRect
              ? 'overflow-hidden rounded-lg'
              : 'pointer-events-none fixed -left-[9999px] top-0 -z-10 h-[80px] w-[300px] opacity-0'
          }
        >
          <iframe
            key={musicState.track.id}
            title="Spotify Player"
            src={musicState.track.embedUrl}
            width="100%"
            height="80"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="h-[80px] w-full border-0"
          />
        </div>
      )}

      {/* Live Incoming Friend Invite Banner (outside active match) */}
      {incomingInvites.length > 0 && screen !== 'match' && modal !== 'friends' && !onlineRoom && (
        <div className="pointer-events-auto absolute right-3 top-20 z-50 flex w-72 flex-col gap-2 rounded-2xl border-[3px] border-[#facc15] bg-[#0e1e47]/95 p-3 shadow-[0_8px_0_#091431] sm:w-80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#fde047]">
              Invitación de {incomingInvites[0].fromName}
            </span>
            <span className="text-[10px] font-bold text-sky-300">
              {incomingInvites[0].roomCode}
            </span>
          </div>
          <p className="text-xs font-bold text-white">
            Te invita a: <span className="text-[#4ade80]">{incomingInvites[0].targetName}</span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                sfx.buy();
                void handleAcceptGameInvite(incomingInvites[0]);
              }}
              className="stumble-btn flex-1 rounded-lg border-2 border-[#14532d] bg-[#22c55e] py-1.5 text-xs font-black text-white"
            >
              Unirse
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                void handleDeclineGameInvite(incomingInvites[0]);
              }}
              className="stumble-btn rounded-lg border-2 border-[#7f1d1d] bg-[#ef4444] px-3 py-1.5 text-xs font-black text-white"
            >
              Rechazar
            </button>
          </div>
        </div>
      )}

      {/* Floating Arcade Toast */}
      {toast && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-50 -translate-x-1/2 rounded-xl border-2 border-[#facc15] bg-[#0e1e47]/95 px-5 py-2 shadow-[0_5px_0_#091431]">
          <span className="stumble-text-sm text-base text-[#fef08a]">{toast}</span>
        </div>
      )}

      <OfflineIndicator />

      {/* 30-Second Full-Screen Loading Splash */}
      {isLoading && <LoadingScreen onComplete={() => setIsLoading(false)} />}
    </div>
  );
}
