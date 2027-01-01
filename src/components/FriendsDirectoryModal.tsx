import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, Copy, Search, Send, Trash2, UserPlus, Users, X } from 'lucide-react';
import { sfx } from '../game/audio';
import { EVENTS, TOURNAMENTS } from '../game/catalog';
import { RichNameText } from '../game/richText';
import { FriendRecord, GameInviteRecord, InviteType, OnlineRoomState } from '../game/types';
import { SkinAvatar } from './UiAtoms';

interface FriendsDirectoryModalProps {
  authUid: string | null;
  authLoading: boolean;
  myPlayerName: string;
  friendships: FriendRecord[];
  invites: GameInviteRecord[];
  activeRoom: OnlineRoomState | null;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onSearchPlayer: (name: string) => Promise<{ ok: boolean; uid?: string; name?: string; error?: string }>;
  onSendFriendRequest: (uid: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  onAcceptFriendRequest: (pairId: string) => Promise<{ ok: boolean; error?: string }>;
  onRemoveFriendship: (pairId: string) => Promise<void>;
  onInviteFriend: (
    friend: FriendRecord,
    inviteType: InviteType,
    targetId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onAcceptInvite: (invite: GameInviteRecord) => Promise<void>;
  onDeclineInvite: (invite: GameInviteRecord) => Promise<void>;
  onDeleteInvite: (inviteId: string) => Promise<void>;
}

type DirectoryTab = 'friends' | 'add' | 'invites';

const INVITE_TYPE_LABELS: Record<InviteType, string> = {
  room: 'Sala personalizada',
  match: 'Partida Online',
  event: 'Evento',
  tournament: 'Torneo',
};

export const FriendsDirectoryModal: React.FC<FriendsDirectoryModalProps> = ({
  authUid,
  authLoading,
  myPlayerName,
  friendships,
  invites,
  activeRoom,
  onSignIn,
  onClose,
  onSearchPlayer,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRemoveFriendship,
  onInviteFriend,
  onAcceptInvite,
  onDeclineInvite,
  onDeleteInvite,
}) => {
  const acceptedFriends = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships]
  );
  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && authUid && f.requesterUid !== authUid),
    [friendships, authUid]
  );
  const outgoingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && authUid && f.requesterUid === authUid),
    [friendships, authUid]
  );

  const incomingInvites = useMemo(
    () => invites.filter((inv) => authUid && inv.toUid === authUid && inv.status === 'pending'),
    [invites, authUid]
  );
  const outgoingInvites = useMemo(
    () => invites.filter((inv) => authUid && inv.fromUid === authUid),
    [invites, authUid]
  );

  const [tab, setTab] = useState<DirectoryTab>(() =>
    incomingInvites.length > 0 ? 'invites' : incomingRequests.length > 0 ? 'add' : 'friends'
  );
  const [searchInput, setSearchInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [foundPlayer, setFoundPlayer] = useState<{ uid: string; name: string } | null>(null);
  const [sendingReq, setSendingReq] = useState(false);
  const [copiedMyName, setCopiedMyName] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviteTargetFriend, setInviteTargetFriend] = useState<FriendRecord | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  const handleSearch = async () => {
    setSearchError(null);
    setFoundPlayer(null);
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSearchError('Escribe el nombre exacto del jugador que quieres agregar.');
      return;
    }
    setSearching(true);
    try {
      const res = await onSearchPlayer(trimmed);
      if (!res.ok || !res.uid || !res.name) {
        setSearchError(res.error || 'Jugador no encontrado.');
        return;
      }
      if (authUid && res.uid === authUid) {
        setSearchError('Ese eres tú mismo. Busca el nombre de otro jugador.');
        return;
      }
      setFoundPlayer({ uid: res.uid, name: res.name });
    } catch {
      setSearchError('No se pudo buscar el jugador en este momento.');
    } finally {
      setSearching(false);
    }
  };

  const triggerInvite = async (
    friend: FriendRecord,
    inviteType: InviteType,
    targetId?: string
  ) => {
    setBusyId(`${friend.friendUid}_${inviteType}_${targetId || 'def'}`);
    setInviteFeedback(null);
    sfx.click();
    try {
      const res = await onInviteFriend(friend, inviteType, targetId);
      if (!res.ok) {
        setInviteFeedback(res.error || 'No se pudo enviar la invitación.');
      } else {
        setInviteTargetFriend(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const relationForFound = foundPlayer
    ? friendships.find((f) => f.friendUid === foundPlayer.uid)
    : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060f2a]/82 p-3 sm:p-5 select-none">
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-[3px] border-[#38bdf8] bg-gradient-to-b from-[#1d4ed8] via-[#153693] to-[#0f224f] shadow-[0_12px_0_#091431]">
        {/* Header matching Stumble Guys image */}
        <header className="flex shrink-0 items-center justify-between border-b-2 border-[#38bdf8]/45 bg-[#0f2568]/90 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Cerrar amigos"
            className="stumble-btn flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#7f1d1d] bg-[#ef4444] text-white shadow-[0_4px_0_#7f1d1d]"
          >
            <ChevronLeft size={24} />
          </button>

          <h2 className="stumble-text text-xl sm:text-3xl text-white tracking-wider drop-shadow-[0_2px_0_#0f172a]">
            FRIENDS LIST
          </h2>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setTab('add');
            }}
            className="stumble-btn flex items-center gap-1.5 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-3.5 py-2 text-xs font-black text-white shadow-[0_3px_0_#14532d]"
          >
            <UserPlus size={16} />
            Add
          </button>
        </header>

        {/* Auth Gate when offline */}
        {!authUid ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <div className="max-w-md rounded-2xl border-2 border-[#38bdf8] bg-[#0a1d4d] p-5">
              <h3 className="stumble-text text-xl text-[#fde047]">Conecta tu cuenta Online</h3>
              <p className="mt-2 text-sm font-bold text-sky-100">
                Inicia sesión con Google para agregar jugadores reales por su nombre e invitarse en tiempo real a salas, partidas, eventos y torneos.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => {
                  sfx.click();
                  void onSignIn();
                }}
                className="stumble-btn mt-4 w-full rounded-xl border-2 border-[#854d0e] bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] py-3 shadow-[0_4px_0_#78350f] disabled:opacity-55"
              >
                <span className="stumble-text text-lg">
                  {authLoading ? 'Conectando...' : 'Conectar con Google'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Segmented Tab Bar matching Stumble Guys image */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b1b4a]/70 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setTab('friends');
                  }}
                  className={`stumble-btn rounded-xl border-2 px-4 py-2 text-xs font-black uppercase tracking-wider ${
                    tab === 'friends'
                      ? 'border-[#854d0e] bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#0f172a] shadow-[0_3px_0_#78350f]'
                      : 'border-[#334155] bg-[#334155] text-slate-200 hover:bg-[#475569]'
                  }`}
                >
                  Friends
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setTab('invites');
                  }}
                  className={`stumble-btn relative rounded-xl border-2 px-4 py-2 text-xs font-black uppercase tracking-wider ${
                    tab === 'invites'
                      ? 'border-[#854d0e] bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#0f172a] shadow-[0_3px_0_#78350f]'
                      : 'border-[#334155] bg-[#334155] text-slate-200 hover:bg-[#475569]'
                  }`}
                >
                  Pending Invites
                  {incomingInvites.length > 0 && (
                    <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#ef4444] text-[10px] font-black text-white shadow">
                      X{incomingInvites.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setTab('add');
                  }}
                  className={`stumble-btn rounded-xl border-2 px-4 py-2 text-xs font-black uppercase tracking-wider ${
                    tab === 'add'
                      ? 'border-[#854d0e] bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#0f172a] shadow-[0_3px_0_#78350f]'
                      : 'border-[#334155] bg-[#334155] text-slate-200 hover:bg-[#475569]'
                  }`}
                >
                  Recommended Friends
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-6">
              {inviteFeedback && (
                <div className="mb-3 rounded-xl border border-[#f87171] bg-[#7f1d1d]/80 px-3 py-2 text-xs font-bold text-[#fecaca]">
                  {inviteFeedback}
                </div>
              )}

              {/* TAB 1: ACCEPTED FRIENDS */}
              {tab === 'friends' && (
                <div className="flex flex-col gap-3">
                  <div className="text-right text-xs font-black text-sky-200">
                    Friends: {acceptedFriends.length}/300
                  </div>

                  {acceptedFriends.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#38bdf8]/40 bg-[#091431]/65 px-4 py-10 text-center">
                      <Users size={34} className="text-sky-300" />
                      <h3 className="mt-2.5 text-base font-black text-white">
                        Aún no tienes amigos agregados
                      </h3>
                      <p className="mt-1 max-w-sm text-xs font-bold text-sky-200">
                        Busca a otros jugadores por su nombre exacto en «Recommended Friends / Add» para jugar juntos.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          setTab('add');
                        }}
                        className="stumble-btn mt-4 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-5 py-2 text-xs font-black text-white shadow-[0_3px_0_#14532d]"
                      >
                        Agregar jugadores
                      </button>
                    </div>
                  ) : (
                    acceptedFriends.map((friend) => {
                      const hash = friend.friendUid.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
                      const trophies = 45000 + (hash % 150000);
                      const crowns = 250 + (hash % 2800);
                      return (
                        <div
                          key={friend.pairId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#14532d] bg-gradient-to-r from-[#115e59] via-[#0d9488] to-[#0f766e] p-3 shadow-lg"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#facc15] bg-[#1e3a8a] shadow">
                              <SkinAvatar skinId={friend.friendSkin} size={46} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-base font-black italic text-white drop-shadow-[0_2px_0_#000]">
                                <RichNameText text={friend.friendName} />
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-black">
                                <span className="flex items-center gap-1 text-[#fde047] bg-[#000000]/30 px-2 py-0.5 rounded-md">
                                  🏆 {trophies}
                                </span>
                                <span className="flex items-center gap-1 text-[#facc15] bg-[#000000]/30 px-2 py-0.5 rounded-md">
                                  👑 {crowns}
                                </span>
                                <span className="flex items-center gap-1 text-[#4ade80] ml-1">
                                  <span className="h-2.5 w-2.5 rounded-full bg-[#4ade80] animate-pulse"></span>
                                  ONLINE
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                sfx.click();
                                setInviteTargetFriend(friend);
                                setInviteFeedback(null);
                              }}
                              className="stumble-btn rounded-xl border-2 border-[#1d4ed8] bg-[#3b82f6] px-4 py-2 text-xs font-black text-white shadow-[0_3px_0_#1e40af] whitespace-nowrap"
                            >
                              View
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                sfx.click();
                                setInviteTargetFriend(friend);
                                setInviteFeedback(null);
                              }}
                              className="stumble-btn rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-4 py-2 text-xs font-black text-white shadow-[0_3px_0_#15803d] whitespace-nowrap"
                            >
                              Join Party
                            </button>

                            <button
                              type="button"
                              title="Eliminar amigo"
                              disabled={busyId === friend.pairId}
                              onClick={() => {
                                sfx.click();
                                setBusyId(friend.pairId);
                                void onRemoveFriendship(friend.pairId).finally(() => setBusyId(null));
                              }}
                              className="stumble-btn flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#7f1d1d] bg-[#dc2626] text-white shadow-[0_3px_0_#7f1d1d] disabled:opacity-50"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 2: ADD PLAYER + REQUESTS */}
              {tab === 'add' && (
                <div className="flex flex-col gap-4">
                  {/* Own name reminder */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#38bdf8]/40 bg-[#091431]/80 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-sky-300">
                        Comparte tu nombre para que te agreguen:
                      </div>
                      <div className="truncate text-sm font-black text-[#fde047]">
                        <RichNameText text={myPlayerName} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(myPlayerName).catch(() => {});
                        setCopiedMyName(true);
                        setTimeout(() => setCopiedMyName(false), 1800);
                        sfx.click();
                      }}
                      className="stumble-btn flex items-center gap-1.5 rounded-lg border border-[#38bdf8] bg-[#1d4ed8] px-3 py-1.5 text-xs font-black text-white whitespace-nowrap shrink-0"
                    >
                      {copiedMyName ? <Check size={14} className="text-[#4ade80]" /> : <Copy size={14} />}
                      {copiedMyName ? 'Copiado' : 'Copiar nombre'}
                    </button>
                  </div>

                  {/* Search player form */}
                  <div className="rounded-xl border-2 border-[#38bdf8] bg-[#0a1d4d] p-4">
                    <label className="text-xs font-black text-sky-200">
                      Buscar por nombre exacto del jugador
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={searchInput}
                        onChange={(e) => {
                          setSearchInput(e.target.value);
                          if (searchError) setSearchError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSearch();
                        }}
                        placeholder="Ej: JonBTC o StumblePro"
                        className="flex-1 rounded-xl border-2 border-[#2563eb] bg-[#091431] px-3.5 py-2 text-sm font-bold text-white outline-none placeholder:text-sky-400/50"
                      />
                      <button
                        type="button"
                        disabled={searching}
                        onClick={() => {
                          sfx.click();
                          void handleSearch();
                        }}
                        className="stumble-btn flex items-center gap-1.5 rounded-xl border-2 border-[#1e3a8a] bg-[#2563eb] px-4 py-2 text-xs font-black text-white shadow-[0_3px_0_#172554] disabled:opacity-55 whitespace-nowrap shrink-0"
                      >
                        <Search size={15} />
                        {searching ? 'Buscando...' : 'Buscar'}
                      </button>
                    </div>

                    {searchError && (
                      <p className="mt-2 text-xs font-bold text-[#fca5a5]">{searchError}</p>
                    )}

                    {foundPlayer && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#4ade80] bg-[#14532d]/45 p-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black text-white">
                            <RichNameText text={foundPlayer.name} />
                          </div>
                          <div className="text-[11px] font-bold text-[#bbf7d0]">
                            Jugador encontrado Online
                          </div>
                        </div>

                        {relationForFound ? (
                          <span className="text-xs font-black text-[#fde047]">
                            {relationForFound.status === 'accepted'
                              ? 'Ya son amigos'
                              : 'Solicitud pendiente'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={sendingReq}
                            onClick={() => {
                              sfx.click();
                              setSendingReq(true);
                              setSearchError(null);
                              void onSendFriendRequest(foundPlayer.uid, foundPlayer.name)
                                .then((res) => {
                                  if (!res.ok) {
                                    setSearchError(res.error || 'No se pudo enviar.');
                                  } else {
                                    setFoundPlayer(null);
                                    setSearchInput('');
                                  }
                                })
                                .finally(() => setSendingReq(false));
                            }}
                            className="stumble-btn flex items-center gap-1.5 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-4 py-2 text-xs font-black text-white shadow-[0_3px_0_#14532d] disabled:opacity-55 whitespace-nowrap shrink-0"
                          >
                            <UserPlus size={14} />
                            {sendingReq ? 'Enviando...' : 'Enviar solicitud'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Incoming friend requests */}
                  {incomingRequests.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-xs font-black text-[#fde047]">
                        Solicitudes recibidas ({incomingRequests.length})
                      </h3>
                      {incomingRequests.map((req) => (
                        <div
                          key={req.pairId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#facc15] bg-[#0a1d4d] p-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#38bdf8] bg-[#1e3a8a]">
                              <SkinAvatar skinId={req.friendSkin} size={38} />
                            </div>
                            <span className="truncate text-sm font-black text-white">
                              <RichNameText text={req.friendName} />
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === req.pairId}
                              onClick={() => {
                                sfx.buy();
                                setBusyId(req.pairId);
                                void onAcceptFriendRequest(req.pairId).finally(() => setBusyId(null));
                              }}
                              className="stumble-btn rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-3 py-1.5 text-xs font-black text-white"
                            >
                              Aceptar
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.pairId}
                              onClick={() => {
                                sfx.click();
                                setBusyId(req.pairId);
                                void onRemoveFriendship(req.pairId).finally(() => setBusyId(null));
                              }}
                              className="stumble-btn rounded-lg border-2 border-[#7f1d1d] bg-[#ef4444] px-3 py-1.5 text-xs font-black text-white"
                            >
                              Rechazar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Outgoing requests */}
                  {outgoingRequests.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-xs font-black text-sky-200">
                        Solicitudes enviadas ({outgoingRequests.length})
                      </h3>
                      {outgoingRequests.map((req) => (
                        <div
                          key={req.pairId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#3b82f6]/50 bg-[#091431]/80 px-3 py-2"
                        >
                          <span className="truncate text-xs font-black text-white">
                            <RichNameText text={req.friendName} />
                            <span className="ml-2 font-bold text-sky-300">· Pendiente</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              void onRemoveFriendship(req.pairId);
                            }}
                            className="text-xs font-black text-[#fca5a5] underline"
                          >
                            Cancelar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: INVITES */}
              {tab === 'invites' && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-black text-[#fde047]">
                      Invitaciones recibidas ({incomingInvites.length})
                    </h3>
                    {incomingInvites.length === 0 ? (
                      <div className="rounded-xl border border-[#3b82f6]/40 bg-[#091431]/70 px-4 py-6 text-center text-xs font-bold text-sky-200">
                        No tienes invitaciones pendientes en este momento.
                      </div>
                    ) : (
                      incomingInvites.map((inv) => (
                        <div
                          key={inv.inviteId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#facc15] bg-[#0a1d4d] p-3 shadow"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#38bdf8] bg-[#1e3a8a]">
                              <SkinAvatar skinId={inv.fromSkin} size={42} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-black text-white">
                                <RichNameText text={inv.fromName} />
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-bold text-sky-200">
                                <span className="text-[#fde047]">{INVITE_TYPE_LABELS[inv.inviteType]}</span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{inv.targetName}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums text-sky-300">Sala {inv.roomCode}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === inv.inviteId}
                              onClick={() => {
                                sfx.buy();
                                setBusyId(inv.inviteId);
                                void onAcceptInvite(inv).finally(() => setBusyId(null));
                              }}
                              className="stumble-btn rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-4 py-2 text-xs font-black text-white shadow-[0_3px_0_#14532d] whitespace-nowrap shrink-0"
                            >
                              {busyId === inv.inviteId ? 'Entrando...' : 'Unirse'}
                            </button>
                            <button
                              type="button"
                              disabled={busyId === inv.inviteId}
                              onClick={() => {
                                sfx.click();
                                void onDeclineInvite(inv);
                              }}
                              className="stumble-btn rounded-xl border-2 border-[#7f1d1d] bg-[#ef4444] px-3 py-2 text-xs font-black text-white shadow-[0_3px_0_#7f1d1d]"
                            >
                              Rechazar
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {outgoingInvites.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-xs font-black text-sky-200">
                        Invitaciones enviadas ({outgoingInvites.length})
                      </h3>
                      {outgoingInvites.map((inv) => (
                        <div
                          key={inv.inviteId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#3b82f6]/50 bg-[#091431]/80 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 font-bold text-white">
                            <span>Para </span>
                            <span className="font-black text-[#fde047]">
                              <RichNameText text={inv.toName} />
                            </span>
                            <span className="text-sky-300">
                              {' '}
                              · {INVITE_TYPE_LABELS[inv.inviteType]} · {inv.targetName}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <span
                              className={`font-black ${
                                inv.status === 'accepted'
                                  ? 'text-[#4ade80]'
                                  : inv.status === 'declined'
                                    ? 'text-[#fca5a5]'
                                    : 'text-[#fde047]'
                              }`}
                            >
                              {inv.status === 'accepted'
                                ? 'Aceptada'
                                : inv.status === 'declined'
                                  ? 'Rechazada'
                                  : 'Pendiente'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                sfx.click();
                                void onDeleteInvite(inv.inviteId);
                              }}
                              aria-label="Borrar invitación"
                              className="text-sky-300 hover:text-white"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Sub-modal: Pick Invite Mode (Sala, Partida, Evento, Torneo) */}
        {inviteTargetFriend && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060f2a]/85 p-4">
            <div className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-[3px] border-[#facc15] bg-gradient-to-b from-[#1e3a8a] to-[#0f172a] p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="stumble-text text-lg sm:text-xl">Invitar a amigo</h3>
                  <p className="truncate text-xs font-bold text-sky-200">
                    Elige a qué quieres invitar a <RichNameText text={inviteTargetFriend.friendName} />
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setInviteTargetFriend(null);
                  }}
                  className="stumble-btn flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#7f1d1d] bg-[#ef4444] text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="custom-scroll flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
                {/* Sala & Partida */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => {
                      void triggerInvite(inviteTargetFriend, 'room');
                    }}
                    className="stumble-btn flex flex-col items-start rounded-xl border-2 border-[#a855f7] bg-gradient-to-br from-[#6d28d9] to-[#3b0764] p-3 text-left shadow-[0_3px_0_#2e1065] disabled:opacity-55"
                  >
                    <span className="text-sm font-black text-white">
                      {activeRoom && !activeRoom.code.startsWith('PUB')
                        ? `Sala actual (${activeRoom.code})`
                        : 'Sala personalizada'}
                    </span>
                    <span className="mt-0.5 text-[11px] font-bold text-purple-200">
                      Grupo privado para jugar juntos
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => {
                      void triggerInvite(inviteTargetFriend, 'match');
                    }}
                    className="stumble-btn flex flex-col items-start rounded-xl border-2 border-[#854d0e] bg-gradient-to-br from-[#facc15] to-[#ca8a04] p-3 text-left shadow-[0_3px_0_#713f12] disabled:opacity-55"
                  >
                    <span className="text-sm font-black text-[#0f172a]">Partida Online</span>
                    <span className="mt-0.5 text-[11px] font-bold text-[#422006]">
                      Partida rápida pública (3 rondas)
                    </span>
                  </button>
                </div>

                {/* Eventos */}
                <div>
                  <h4 className="mb-1.5 text-xs font-black text-[#38bdf8]">Eventos en vivo</h4>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {EVENTS.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => {
                          void triggerInvite(inviteTargetFriend, 'event', ev.id);
                        }}
                        style={{ background: `linear-gradient(150deg, ${ev.bgFrom}, ${ev.bgTo})` }}
                        className="stumble-btn flex flex-col items-start rounded-xl border-2 border-white/60 p-2.5 text-left disabled:opacity-55"
                      >
                        <span className="text-xs font-black text-white">{ev.name}</span>
                        <span className="mt-0.5 text-[10px] font-bold text-sky-200">
                          +{ev.rewardGems} Gemas
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Torneos */}
                <div>
                  <h4 className="mb-1.5 text-xs font-black text-[#facc15]">Torneos</h4>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {TOURNAMENTS.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => {
                          void triggerInvite(inviteTargetFriend, 'tournament', tr.id);
                        }}
                        style={{
                          background: `linear-gradient(145deg, ${tr.accentFrom}, ${tr.accentTo})`,
                        }}
                        className="stumble-btn flex flex-col items-start rounded-xl border-2 border-white/70 p-2.5 text-left disabled:opacity-55"
                      >
                        <span className="text-xs font-black text-white">{tr.name}</span>
                        <span className="mt-0.5 text-[10px] font-bold text-white/90">
                          {tr.entryGems > 0 ? `Entrada ${tr.entryGems} gemas` : 'Entrada gratis'} · Premio {tr.prizeGems}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
