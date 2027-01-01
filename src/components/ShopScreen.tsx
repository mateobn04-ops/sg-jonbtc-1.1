import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  CreditCard,
  ExternalLink,
  Gift,
  Info,
  Loader2,
  Lock,
  Tv,
  X,
} from 'lucide-react';
import { sfx } from '../game/audio';
import { RARITY_META, SKINS } from '../game/catalog';
import {
  GEM_PACKS,
  GEMS_TAB_PACKS,
  type GemPackDef,
  type VerifiedPackGrant,
} from '../game/gemPacks';
import { PlayerProfile, ShopTab, SkinDef } from '../game/types';
import { GemIcon, SkinAvatar, TokenIcon } from './UiAtoms';

interface ShopScreenProps {
  profile: PlayerProfile;
  playerRefId?: string;
  onBack: () => void;
  onOpenSpin: () => void;
  onBuySkin: (skin: SkinDef, currency: 'gems' | 'tokens') => void;
  onRollEpic: () => void;
  onGrantVerifiedPack: (grant: VerifiedPackGrant) => boolean;
  onRedeemCreatorCode?: (code: string) => { ok: boolean; message: string };
}

type CheckoutPhase = 'idle' | 'creating' | 'ready' | 'verifying' | 'unconfigured' | 'error';

export const ShopScreen: React.FC<ShopScreenProps> = ({
  profile,
  playerRefId,
  onBack,
  onOpenSpin,
  onBuySkin,
  onRollEpic,
  onGrantVerifiedPack,
  onRedeemCreatorCode,
}) => {
  const [tab, setTab] = useState<ShopTab>('offers');
  const [infoPopup, setInfoPopup] = useState<string | null>(null);
  const [creatorCode, setCreatorCode] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [paymentsConfigured, setPaymentsConfigured] = useState<boolean | null>(null);
  const [selectedPack, setSelectedPack] = useState<GemPackDef | null>(null);
  const [checkoutPhase, setCheckoutPhase] = useState<CheckoutPhase>('idle');
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [checkoutSessionId, setCheckoutSessionId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setPaymentsConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (active) setPaymentsConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitCreatorCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRedeemCreatorCode) return;
    const res = onRedeemCreatorCode(creatorCode);
    setCodeFeedback(res);
    if (res.ok) setCreatorCode('');
  };

  const closeCheckoutModal = () => {
    setSelectedPack(null);
    setCheckoutPhase('idle');
    setCheckoutUrl(null);
    setCheckoutSessionId(null);
    setCheckoutError(null);
  };

  const handleStartRealPurchase = async (pack: GemPackDef) => {
    if (pack.isStarter && profile.starterClaimed) return;
    sfx.click();
    setSelectedPack(pack);
    setCheckoutUrl(null);
    setCheckoutSessionId(null);
    setCheckoutError(null);

    if (paymentsConfigured === false) {
      setCheckoutPhase('unconfigured');
      return;
    }

    setCheckoutPhase('creating');
    try {
      const res = await fetch('/api/payments/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packId: pack.id,
          playerRef: playerRefId || 'local_player',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        configured?: boolean;
        checkoutUrl?: string;
        sessionId?: string;
        error?: string;
      };

      if (res.status === 503 && data.configured === false) {
        setPaymentsConfigured(false);
        setCheckoutPhase('unconfigured');
        return;
      }

      if (
        !res.ok ||
        typeof data.checkoutUrl !== 'string' ||
        !data.checkoutUrl.startsWith('https://checkout.stripe.com/') ||
        typeof data.sessionId !== 'string'
      ) {
        setCheckoutError(data.error || 'No se pudo iniciar la sesión de pago segura.');
        setCheckoutPhase('error');
        return;
      }

      setPaymentsConfigured(true);
      setCheckoutUrl(data.checkoutUrl);
      setCheckoutSessionId(data.sessionId);
      setCheckoutPhase('ready');
    } catch {
      setCheckoutError('No se pudo conectar con el servidor de pagos.');
      setCheckoutPhase('error');
    }
  };

  const handleVerifyPurchase = async () => {
    if (!checkoutSessionId) return;
    setCheckoutPhase('verifying');
    setCheckoutError(null);
    try {
      const res = await fetch('/api/payments/verify-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: checkoutSessionId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        alreadyClaimed?: boolean;
        sessionId?: string;
        packId?: GemPackDef['id'];
        name?: string;
        gems?: number;
        tokens?: number;
        isStarter?: boolean;
        error?: string;
      };

      if (!res.ok || !data.verified || !data.sessionId || !data.packId) {
        setCheckoutError(data.error || 'El pago aún no aparece completado.');
        setCheckoutPhase('ready');
        return;
      }

      const credited = onGrantVerifiedPack({
        sessionId: data.sessionId,
        packId: data.packId,
        name: data.name || selectedPack?.name || 'Oferta de gemas',
        gems: Number(data.gems) || 0,
        tokens: Number(data.tokens) || 0,
        isStarter: Boolean(data.isStarter),
      });
      if (credited) {
        sfx.buy();
      }
      closeCheckoutModal();
    } catch {
      setCheckoutError('Error al verificar el estado del pago.');
      setCheckoutPhase('ready');
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#38bdf8] via-[#0284c7] to-[#0369a1] select-none overflow-hidden">
      {/* Top Bar matching image_ddc013a5.png */}
      <div className="relative z-10 flex shrink-0 items-center justify-between px-3 py-2 sm:px-6 sm:py-3 bg-gradient-to-b from-[#0284c7]/40 to-transparent">
        {/* Red square back button with white chevron */}
        <button
          onClick={() => {
            sfx.click();
            onBack();
          }}
          aria-label="Volver"
          className="stumble-btn flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl border-[3px] border-[#7f1d1d] bg-[#ef4444] text-white shadow-[0_4px_0_#7f1d1d]"
        >
          <ChevronLeft size={28} strokeWidth={3.5} />
        </button>

        {/* Center Title */}
        <h1 className="stumble-text text-3xl sm:text-5xl text-white tracking-wide drop-shadow-[0_4px_0_#0f172a]">
          Tienda
        </h1>

        {/* Top Right Currency Pills matching image_ddc013a5.png */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Fichas pill */}
          <div className="flex items-center gap-1.5 rounded-full border-2 border-[#1e293b] bg-[#091431]/90 px-3 py-1 shadow-md">
            <TokenIcon size={22} />
            <span className="stumble-text text-sm sm:text-base text-white tabular-nums tracking-wide">
              {profile.tokens > 0 ? profile.tokens.toLocaleString('es-ES') : 'TUS_FICHAS'}
            </span>
          </div>

          {/* Gemas pill */}
          <div className="flex items-center gap-1.5 rounded-full border-2 border-[#1e293b] bg-[#091431]/90 px-3 py-1 shadow-md">
            <GemIcon size={22} />
            <span className="stumble-text text-sm sm:text-base text-white tabular-nums tracking-wide">
              {profile.gems > 0 ? profile.gems.toLocaleString('es-ES') : 'TUS_GEMAS'}
            </span>
          </div>
        </div>
      </div>

      {/* Secret Creator Code Bar */}
      {onRedeemCreatorCode && (
        <div className="relative z-10 mx-auto flex w-full max-w-2xl shrink-0 flex-col items-center px-3 pb-1">
          <form
            onSubmit={handleSubmitCreatorCode}
            className="flex w-full items-center gap-2 rounded-2xl border-2 border-[#facc15] bg-[#0e1e47]/95 px-3 py-1.5 shadow-[0_4px_0_#091431]"
          >
            <Gift size={18} className="shrink-0 text-[#fde047]" />
            <span className="hidden text-xs font-black uppercase tracking-wide text-[#fde047] sm:inline">
              Código de Creador:
            </span>
            <input
              type="text"
              value={creatorCode}
              onChange={(e) => {
                setCreatorCode(e.target.value);
                if (codeFeedback) setCodeFeedback(null);
              }}
              placeholder="Introduce código secreto..."
              className="min-w-0 flex-1 rounded-lg border border-[#38bdf8]/50 bg-[#050d26] px-2.5 py-1 text-xs font-black uppercase tracking-wider text-white outline-none placeholder:normal-case placeholder:text-sky-300/60"
            />
            <button
              type="submit"
              className="stumble-btn shrink-0 rounded-lg border-2 border-[#78350f] bg-gradient-to-b from-[#fde047] to-[#f59e0b] px-3 py-1 text-xs font-black uppercase text-[#0e1e47] shadow-[0_2px_0_#78350f]"
            >
              Canjear
            </button>
          </form>
          {codeFeedback && (
            <span
              className={`mt-1 text-xs font-black drop-shadow-[0_1px_1px_#000] ${
                codeFeedback.ok ? 'text-[#fde047]' : 'text-[#fecaca]'
              }`}
            >
              {codeFeedback.message}
            </span>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <div className="custom-scroll flex-1 overflow-x-auto overflow-y-auto px-3 py-2 sm:px-6 sm:py-4">
        {tab === 'offers' && (
          <div className="mx-auto flex min-w-max items-center justify-center gap-4 py-2 sm:gap-5">
            {/* CARD 1: ASPECTO ÉPICO (Purple/Magenta) */}
            <div className="relative flex h-[395px] sm:h-[425px] w-[250px] sm:w-[270px] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border-[4px] border-white bg-gradient-to-b from-[#f472b6] via-[#d946ef] to-[#c026d3] p-3 shadow-[0_8px_0_#091431]">
              {/* Header Banner */}
              <div className="rounded-xl bg-white py-1.5 text-center shadow">
                <span className="stumble-text text-base sm:text-lg uppercase tracking-wider text-[#d946ef]">
                  ASPECTO ÉPICO
                </span>
              </div>

              {/* Info Button */}
              <button
                onClick={() => {
                  sfx.click();
                  setInfoPopup('Consigue un aspecto aleatorio con una rareza de Épico o mejor (Épico, Legendario o Especial).');
                }}
                aria-label="Información aspecto épico"
                className="stumble-btn absolute left-4 top-14 flex h-6 w-6 items-center justify-center rounded border border-white bg-[#0284c7] text-white shadow"
              >
                <Info size={14} />
              </button>

              {/* Character Art & Floating Cards */}
              <div className="relative my-auto flex flex-col items-center justify-center">
                <div className="relative flex items-center justify-center">
                  <div className="flex h-32 w-24 items-center justify-center rounded-2xl border-[3px] border-white bg-gradient-to-tr from-[#7e22ce] to-[#c084fc] shadow-2xl">
                    <span className="stumble-text text-6xl text-white drop-shadow">?</span>
                  </div>
                  {/* Floating purple mystery cards */}
                  <div className="absolute -bottom-2 -right-4 flex h-14 w-11 -rotate-12 items-center justify-center rounded-lg border-2 border-white bg-gradient-to-tr from-[#9333ea] to-[#c084fc] shadow-lg">
                    <span className="stumble-text text-xl text-white">?</span>
                  </div>
                  <div className="absolute -bottom-4 -right-1 flex h-12 w-9 rotate-6 items-center justify-center rounded-lg border-2 border-white/80 bg-gradient-to-tr from-[#7e22ce] to-[#a855f7] opacity-80 shadow">
                    <span className="stumble-text text-base text-white">?</span>
                  </div>
                </div>

                <p className="mt-3 text-center text-xs font-black leading-tight text-white drop-shadow-[0_1px_2px_#000]">
                  Consigue un aspecto aleatorio con una rareza de Épico o mejor
                </p>
              </div>

              {/* Bottom Green Button: 35 (S) */}
              <button
                onClick={() => {
                  sfx.click();
                  onRollEpic();
                }}
                className="stumble-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 shadow-[0_4px_0_#14532d]"
              >
                <span className="stumble-text text-2xl text-white drop-shadow">35</span>
                <TokenIcon size={24} />
              </button>
            </div>

            {/* CARD 2: ¡PREMIOS GRATUITOS! (Orange) */}
            <div className="relative flex h-[395px] sm:h-[425px] w-[260px] sm:w-[280px] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border-[4px] border-[#ea580c] bg-gradient-to-b from-[#fb923c] via-[#f97316] to-[#ea580c] p-3 shadow-[0_8px_0_#091431]">
              {/* Top Countdown Pill with pointer notch matching image_ddc013a5.png */}
              <div className="relative mx-auto -mt-1 w-fit rounded-full bg-[#0f172a] px-3.5 py-0.5 text-[10px] font-black tracking-wide text-white shadow">
                Se reinicia en: 16h 56m
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-0 w-0 border-x-4 border-x-transparent border-t-4 border-t-[#0f172a]" />
              </div>

              {/* Header Banner */}
              <div className="mt-1 rounded-xl bg-white py-1.5 text-center shadow">
                <span className="stumble-text text-base sm:text-lg uppercase tracking-wider text-[#ea580c]">
                  ¡PREMIOS GRATUITOS!
                </span>
              </div>

              {/* Info Button */}
              <button
                onClick={() => {
                  sfx.click();
                  setInfoPopup('Gira la ruleta de premios gratis todos los días para ganar skins, gemas y fichas Stumble.');
                }}
                aria-label="Información premios gratuitos"
                className="stumble-btn absolute left-4 top-16 flex h-6 w-6 items-center justify-center rounded border border-white bg-[#0284c7] text-white shadow"
              >
                <Info size={14} />
              </button>

              {/* Wheel + Skeleton + Gems */}
              <div className="relative my-auto flex flex-col items-center justify-center">
                <div className="relative flex items-center justify-center">
                  {/* Wheel Background */}
                  <div className="flex h-32 w-32 items-center justify-center rounded-full border-4 border-white bg-[conic-gradient(#38bdf8_0_90deg,#facc15_90deg_180deg,#ef4444_180deg_270deg,#22c55e_270deg_360deg)] shadow-xl">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0f172a] bg-white shadow">
                      <span className="stumble-text text-base text-[#ea580c]">1x</span>
                    </div>
                  </div>
                  {/* Gems pile at bottom left */}
                  <div className="absolute -bottom-2 -left-2 flex items-center gap-0.5 rounded-lg bg-[#091431]/80 px-2 py-0.5 shadow">
                    <GemIcon size={18} />
                    <span className="text-[11px] font-black text-white">+50</span>
                  </div>
                </div>

                <div className="mt-2.5 text-center">
                  <p className="text-xs font-black text-[#fef08a] drop-shadow-[0_1px_2px_#000]">
                    TIRADA GRATIS: 1x todos los dias
                  </p>
                  <p className="text-[11px] font-bold text-white drop-shadow">
                    Más tiradas al ver videos
                  </p>
                </div>
              </div>

              {/* Bottom Green Button: GRATIS */}
              <button
                onClick={() => {
                  sfx.click();
                  onOpenSpin();
                }}
                className="stumble-btn flex w-full items-center justify-center rounded-2xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 shadow-[0_4px_0_#14532d]"
              >
                <span className="stumble-text text-2xl uppercase tracking-wider text-white drop-shadow">
                  GRATIS
                </span>
              </button>
            </div>

            {/* CARD 3: Paquete de inicio (Yellow/Gold) */}
            <div className="relative flex h-[395px] sm:h-[425px] w-[270px] sm:w-[290px] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border-[4px] border-[#ca8a04] bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#f59e0b] p-3 shadow-[0_8px_0_#091431]">
              {/* Top Countdown Pill with pointer notch */}
              <div className="relative mx-auto -mt-1 w-fit rounded-full bg-[#dc2626] px-3.5 py-0.5 text-[10px] font-black tracking-wide text-white shadow">
                Termina en: 56m 24s
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-0 w-0 border-x-4 border-x-transparent border-t-4 border-t-[#dc2626]" />
              </div>

              {/* Header Title with x3 VALOR badge */}
              <div className="mt-1 flex items-center justify-center gap-1.5">
                <span className="stumble-text text-lg sm:text-xl text-[#0f172a] drop-shadow-[0_1px_0_#fff]">
                  Paquete de inicio
                </span>
                <span className="rounded bg-[#0f172a] px-1.5 py-0.5 text-[10px] font-black text-[#fde047] shadow">
                  x3 VALOR
                </span>
              </div>

              {/* Big 1400 Gems text + Wooden Treasure Chest */}
              <div className="my-auto flex flex-col items-center">
                <div className="flex items-center gap-1 text-2xl font-black text-[#15803d] drop-shadow-[0_1px_0_#fff]">
                  <GemIcon size={26} />
                  <span className="stumble-text text-3xl text-[#15803d]">1400</span>
                </div>

                {/* Wooden Treasure Chest overflowing with emeralds */}
                <div className="relative my-1 flex h-20 w-32 items-center justify-center rounded-2xl border-2 border-[#78350f] bg-gradient-to-b from-[#b45309] to-[#78350f] shadow-lg">
                  <div className="absolute inset-x-2 -top-3 flex justify-center gap-1">
                    <GemIcon size={22} />
                    <GemIcon size={24} />
                    <GemIcon size={22} />
                  </div>
                  <span className="stumble-text text-sm text-[#fef08a]">STUMBLE</span>
                </div>

                {/* Sub Features: AD Remove + +1 Tirada Gratis */}
                <div className="mt-2 flex w-full items-center justify-around gap-2 px-1">
                  {/* Left: TV AD */}
                  <div className="flex flex-col items-center">
                    <div className="relative flex h-10 w-12 items-center justify-center rounded-lg border-2 border-[#1e293b] bg-[#38bdf8] text-white shadow">
                      <Tv size={20} />
                      <div className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#dc2626] border border-white text-[9px] font-black leading-none text-white">
                        ⊘
                      </div>
                    </div>
                    <span className="mt-1 rounded bg-[#dc2626] px-1.5 py-0.5 text-[8px] font-black uppercase text-white shadow">
                      ELIMINAR PUBLICIDAD
                    </span>
                  </div>

                  {/* Right: +1 Tirada Gratis */}
                  <div className="flex flex-col items-center">
                    <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[conic-gradient(#38bdf8_0_90deg,#facc15_90deg_180deg,#ef4444_180deg_270deg,#22c55e_270deg_360deg)] shadow">
                      <span className="rounded-full bg-[#0f172a]/85 px-1 text-[10px] font-black text-white">1x</span>
                    </div>
                    <div className="mt-1 flex flex-col items-center rounded bg-[#ea580c] px-1.5 py-0.5 text-[8px] font-black uppercase text-white shadow leading-tight">
                      <span>+1 ¡TIRADA GRATIS!</span>
                      <span className="text-[7px] text-[#fef08a]">todos los dias!</span>
                    </div>
                  </div>
                </div>

                <p className="mt-1.5 text-center text-[9px] font-bold text-[#713f12]">
                  No elimina los videos opcionales
                </p>
              </div>

              {/* Bottom Yellow/Orange Button: 3,99 € (Real Money) */}
              <button
                disabled={profile.starterClaimed}
                onClick={() => handleStartRealPurchase(GEM_PACKS.starter)}
                className={`stumble-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 py-2.5 shadow-[0_4px_0_#78350f] ${
                  profile.starterClaimed
                    ? 'cursor-not-allowed border-[#475569] bg-[#94a3b8] opacity-80'
                    : 'border-[#854d0e] bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308]'
                }`}
              >
                {!profile.starterClaimed && <Lock size={16} className="text-[#0f172a]" />}
                <span className="stumble-text text-2xl uppercase tracking-wider text-[#0f172a] drop-shadow">
                  {profile.starterClaimed ? 'COMPRADO' : GEM_PACKS.starter.priceLabel}
                </span>
              </button>
            </div>

            {/* CARDS 4 & 5: GEMS PACKS COLUMN (Cyan/Blue) */}
            <div className="flex h-[395px] sm:h-[425px] w-[200px] sm:w-[220px] shrink-0 flex-col justify-between gap-3">
              {/* Gem Pack 1: 250 gems for 1,99 € */}
              <div className="relative flex flex-1 flex-col items-center justify-between rounded-3xl border-[4px] border-[#0284c7] bg-gradient-to-b from-[#38bdf8] via-[#0ea5e9] to-[#0284c7] p-2.5 shadow-[0_6px_0_#091431]">
                <div className="absolute right-3 top-2 flex items-center">
                  <span className="stumble-text text-lg text-[#fef08a] drop-shadow">
                    {GEM_PACKS.gems_250.gems}
                  </span>
                </div>

                <div className="my-auto flex flex-col items-center justify-center pt-2">
                  <div className="flex items-center gap-1 drop-shadow">
                    <GemIcon size={32} />
                    <GemIcon size={38} />
                    <GemIcon size={30} />
                  </div>
                </div>

                <button
                  onClick={() => handleStartRealPurchase(GEM_PACKS.gems_250)}
                  className="stumble-btn flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#1e3a8a] bg-[#1d4ed8] py-2 text-white shadow-[0_3px_0_#0f172a]"
                >
                  <Lock size={14} className="opacity-90" />
                  <span className="stumble-text text-xl">{GEM_PACKS.gems_250.priceLabel}</span>
                </button>
              </div>

              {/* Gem Pack 2: 1000 gems for 7,99 € */}
              <div className="relative flex flex-1 flex-col items-center justify-between rounded-3xl border-[4px] border-[#0284c7] bg-gradient-to-b from-[#38bdf8] via-[#0ea5e9] to-[#0284c7] p-2.5 shadow-[0_6px_0_#091431]">
                <div className="absolute right-3 top-2 flex items-center">
                  <span className="stumble-text text-lg text-[#fef08a] drop-shadow">
                    {GEM_PACKS.gems_1000.gems}
                  </span>
                </div>

                <div className="my-auto flex flex-col items-center justify-center pt-2">
                  <div className="relative flex h-14 w-22 items-center justify-center rounded-xl border-2 border-[#78350f] bg-gradient-to-b from-[#b45309] to-[#78350f] shadow">
                    <div className="absolute -top-3 flex gap-0.5">
                      <GemIcon size={20} />
                      <GemIcon size={24} />
                      <GemIcon size={20} />
                    </div>
                    <span className="stumble-text text-xs text-[#fef08a]">STUMBLE</span>
                  </div>
                </div>

                <button
                  onClick={() => handleStartRealPurchase(GEM_PACKS.gems_1000)}
                  className="stumble-btn flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#1e3a8a] bg-[#1d4ed8] py-2 text-white shadow-[0_3px_0_#0f172a]"
                >
                  <Lock size={14} className="opacity-90" />
                  <span className="stumble-text text-xl">{GEM_PACKS.gems_1000.priceLabel}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SKINS CATALOG */}
        {tab === 'skins' && (
          SKINS.length === 0 ? (
            <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center rounded-3xl border-[3px] border-white/40 bg-[#0f2964]/75 p-8 text-center shadow-xl my-6">
              <span className="stumble-text text-2xl text-white">No hay aspectos disponibles</span>
              <span className="mt-2 text-sm font-bold text-sky-200">
                Todas las skins han sido eliminadas.
              </span>
            </div>
          ) : (
            <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 py-2">
              {SKINS.map((skin) => {
                const equipped = profile.equippedSkin === skin.id;
                const meta = RARITY_META[skin.rarity];
                return (
                  <div
                    key={skin.id}
                    style={{ borderColor: equipped ? '#facc15' : meta.border }}
                    className="flex flex-col items-center justify-between rounded-2xl border-2 bg-[#0f2964]/95 p-2.5 shadow-[0_4px_0_#091431]"
                  >
                    <span
                      style={{ backgroundColor: meta.bg }}
                      className="mb-1.5 flex w-full items-center justify-center gap-1 rounded py-0.5 text-center text-[10px] font-black uppercase text-white shadow"
                    >
                      {meta.label}
                    </span>
                    <SkinAvatar skinId={skin.id} size={84} />
                    <div className="stumble-text-sm mt-1.5 truncate text-sm text-white">{skin.name}</div>
                    {equipped ? (
                      <span className="mt-2 w-full rounded-lg bg-[#1d4ed8] py-1.5 text-center text-xs font-black uppercase text-[#fde047]">
                        EQUIPADA
                      </span>
                    ) : (
                      <button
                        onClick={() => onBuySkin(skin, 'gems')}
                        className="stumble-btn mt-2 flex w-full items-center justify-center rounded-lg border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-1.5 text-xs font-black uppercase text-white shadow-[0_3px_0_#14532d]"
                      >
                        GRATIS · EQUIPAR
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* TAB 3: GEMS PACKS (Real Money) */}
        {tab === 'gems' && (
          <div className="mx-auto flex max-w-4xl flex-col gap-3 py-4">
            <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#38bdf8]/50 bg-[#091431]/80 px-4 py-2 text-center text-xs font-black text-sky-100 shadow">
              <CreditCard size={16} className="shrink-0 text-[#fde047]" />
              <span>Todas las ofertas de gemas requieren pago real en euros (€) procesado por Stripe.</span>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {GEMS_TAB_PACKS.map((p) => (
                <div
                  key={p.id}
                  className={`flex flex-col items-center justify-between rounded-2xl border-[3px] border-[#0e1e47] bg-gradient-to-b ${p.colorClass || 'from-[#38bdf8] to-[#0369a1]'} p-4 shadow-[0_6px_0_#0e1e47]`}
                >
                  <span className="stumble-text-sm text-sm uppercase text-white drop-shadow">{p.name}</span>
                  <div className="my-5 flex flex-col items-center">
                    <GemIcon size={58} />
                    <span className="stumble-text-lg mt-2 text-3xl text-white drop-shadow">{p.gems}</span>
                  </div>
                  <button
                    onClick={() => handleStartRealPurchase(p)}
                    className="stumble-btn flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#0e1e47] bg-white py-2 text-sm font-black uppercase text-[#0e1e47] shadow-[0_3px_0_#0e1e47]"
                  >
                    <Lock size={14} />
                    <span>{p.priceLabel}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tabs matching image_ddc013a5.png: SKINS | OFFERS | GEMS */}
      <div className="relative z-10 flex shrink-0 items-center justify-around border-t-2 border-[#003b82] bg-[#002f6c] py-2.5 px-4 sm:px-16">
        <button
          onClick={() => {
            sfx.click();
            setTab('skins');
          }}
          className={`stumble-btn rounded-xl px-8 py-2 text-xl font-black uppercase tracking-wider transition ${
            tab === 'skins'
              ? 'bg-[#0284c7] text-white shadow-md'
              : 'text-white drop-shadow-[0_2px_0_#0f172a] hover:text-sky-200'
          }`}
        >
          SKINS
        </button>

        <button
          onClick={() => {
            sfx.click();
            setTab('offers');
          }}
          className={`stumble-btn rounded-xl px-12 py-2 text-xl font-black uppercase tracking-wider transition ${
            tab === 'offers'
              ? 'bg-[#0284c7] text-white shadow-md'
              : 'text-white drop-shadow-[0_2px_0_#0f172a] hover:text-sky-200'
          }`}
        >
          OFFERS
        </button>

        <button
          onClick={() => {
            sfx.click();
            setTab('gems');
          }}
          className={`stumble-btn rounded-xl px-8 py-2 text-xl font-black uppercase tracking-wider transition ${
            tab === 'gems'
              ? 'bg-[#0284c7] text-white shadow-md'
              : 'text-white drop-shadow-[0_2px_0_#0f172a] hover:text-sky-200'
          }`}
        >
          GEMS
        </button>
      </div>

      {/* Info Modal */}
      {infoPopup && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060f2a]/80 p-4">
          <div className="relative w-full max-w-sm rounded-2xl border-[3px] border-[#38bdf8] bg-[#0e2a66] p-5 text-center shadow-2xl">
            <button
              onClick={() => setInfoPopup(null)}
              className="stumble-btn absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg bg-[#ef4444] text-white"
            >
              <X size={18} />
            </button>
            <h3 className="stumble-text text-xl text-[#fde047]">Información</h3>
            <p className="mt-2 text-sm font-bold text-sky-100 leading-relaxed">{infoPopup}</p>
          </div>
        </div>
      )}

      {/* Real-Money Stripe Checkout Modal */}
      {selectedPack && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060f2a]/85 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border-[4px] border-[#38bdf8] bg-gradient-to-b from-[#13337a] to-[#0b1f4d] p-5 text-center shadow-[0_10px_0_#050d26]">
            <button
              onClick={closeCheckoutModal}
              aria-label="Cerrar pago"
              className="stumble-btn absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#7f1d1d] bg-[#ef4444] text-white"
            >
              <X size={18} strokeWidth={3} />
            </button>

            <div className="mx-auto flex w-fit items-center gap-1.5 rounded-full border border-[#38bdf8]/50 bg-[#091431] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#fde047]">
              <Lock size={12} />
              <span>Pago real seguro · Stripe</span>
            </div>

            <h3 className="stumble-text mt-3 text-2xl text-white">{selectedPack.name}</h3>

            <div className="my-4 flex items-center justify-center gap-4 rounded-2xl border-2 border-white/15 bg-[#091431]/80 px-4 py-3">
              <div className="flex items-center gap-2">
                <GemIcon size={36} />
                <span className="stumble-text text-3xl text-[#4ade80]">+{selectedPack.gems}</span>
              </div>
              {selectedPack.tokens > 0 && (
                <div className="flex items-center gap-1.5">
                  <TokenIcon size={28} />
                  <span className="stumble-text text-xl text-[#fde047]">+{selectedPack.tokens}</span>
                </div>
              )}
              <div className="ml-auto rounded-xl border-2 border-[#78350f] bg-gradient-to-b from-[#fef08a] to-[#facc15] px-3 py-1.5">
                <span className="stumble-text text-xl text-[#0f172a]">{selectedPack.priceLabel}</span>
              </div>
            </div>

            {checkoutPhase === 'creating' && (
              <div className="flex flex-col items-center gap-2 py-4 text-sky-100">
                <Loader2 size={32} className="animate-spin text-[#fde047]" />
                <span className="text-sm font-bold">Preparando pasarela de pago segura...</span>
              </div>
            )}

            {checkoutPhase === 'verifying' && (
              <div className="flex flex-col items-center gap-2 py-4 text-sky-100">
                <Loader2 size={32} className="animate-spin text-[#4ade80]" />
                <span className="text-sm font-bold">Verificando tu compra en Stripe...</span>
              </div>
            )}

            {checkoutPhase === 'ready' && checkoutUrl && (
              <div className="flex flex-col gap-3">
                <p className="text-xs font-bold leading-relaxed text-sky-100">
                  El pago se realiza exclusivamente en la página oficial de Stripe. Nunca pedimos los datos de tu tarjeta aquí.
                </p>
                <a
                  href={checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stumble-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-3 text-base font-black uppercase text-white shadow-[0_4px_0_#14532d]"
                >
                  <span>Pagar {selectedPack.priceLabel} en Stripe</span>
                  <ExternalLink size={18} />
                </a>
                <button
                  onClick={handleVerifyPurchase}
                  className="stumble-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1e3a8a] bg-[#1d4ed8] py-2.5 text-sm font-black uppercase text-white shadow-[0_3px_0_#0f172a]"
                >
                  <CheckCircle2 size={17} />
                  <span>Ya pagué · Verificar y recibir gemas</span>
                </button>
                {checkoutError && (
                  <p className="rounded-xl bg-[#7f1d1d]/60 px-3 py-2 text-xs font-bold text-[#fecaca]">
                    {checkoutError}
                  </p>
                )}
              </div>
            )}

            {checkoutPhase === 'unconfigured' && (
              <div className="flex flex-col gap-3">
                <div className="rounded-2xl border-2 border-[#facc15]/60 bg-[#091431]/90 p-3.5 text-left text-xs font-bold leading-relaxed text-sky-100">
                  <p className="text-sm font-black text-[#fde047]">
                    Pasarela de pago real no configurada
                  </p>
                  <p className="mt-1.5">
                    Esta oferta cuesta <strong>{selectedPack.priceLabel}</strong> de dinero real y ya no entrega gemas gratis.
                  </p>
                  <p className="mt-1.5 text-sky-200/90">
                    Para activar los cobros reales con tarjeta, añade tu clave <code className="rounded bg-[#1e293b] px-1 py-0.5 text-[#fde047]">STRIPE_SECRET_KEY</code> en <strong>Ajustes → Secrets</strong>.
                  </p>
                </div>
                <button
                  onClick={closeCheckoutModal}
                  className="stumble-btn w-full rounded-2xl border-2 border-[#1e3a8a] bg-[#0284c7] py-2.5 text-sm font-black uppercase text-white shadow-[0_3px_0_#091431]"
                >
                  Entendido
                </button>
              </div>
            )}

            {checkoutPhase === 'error' && (
              <div className="flex flex-col gap-3">
                <p className="rounded-xl border border-[#ef4444]/60 bg-[#7f1d1d]/60 p-3 text-xs font-bold text-[#fecaca]">
                  {checkoutError || 'No se pudo iniciar el pago.'}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleStartRealPurchase(selectedPack)}
                    className="stumble-btn flex-1 rounded-xl border-2 border-[#14532d] bg-[#16a34a] py-2.5 text-sm font-black uppercase text-white"
                  >
                    Reintentar
                  </button>
                  <button
                    onClick={closeCheckoutModal}
                    className="stumble-btn flex-1 rounded-xl border-2 border-[#1e3a8a] bg-[#0284c7] py-2.5 text-sm font-black uppercase text-white"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

