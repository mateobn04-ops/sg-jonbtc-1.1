import React, { useState } from 'react';
import { Check, Copy, Download, Monitor, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { sfx } from '../game/audio';
import { downloadWindowsExeZip, downloadWindowsZip } from '../game/windowsZip';
import { InstallPlatform, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-lg border-2 border-[#78350f] bg-amber-500 px-3 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#78350f]">
      <WifiOff size={14} className="shrink-0" />
      <span>Sin conexión — Jugando con datos en caché</span>
    </div>
  );
};

export const InstallPlatformsModal: React.FC<{
  onClose: () => void;
  initialPlatform?: InstallPlatform;
}> = ({ onClose, initialPlatform }) => {
  const { isInstallable, isInstalled, platform, install, appUrl } = usePWAInstall();
  const [selectedTab, setSelectedTab] = useState<InstallPlatform>(initialPlatform || platform);
  const [zipStatus, setZipStatus] = useState<string | null>(null);
  const [busyExe, setBusyExe] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleCopyUrl = () => {
    sfx.click();
    navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2200);
  };

  const handleDownloadWinZip = async () => {
    sfx.click();
    setZipStatus('Generando Stumble_JonBTC_Windows.zip...');
    const res = await downloadWindowsZip();
    setZipStatus(
      res.ok
        ? '¡Descargado! Extrae el .ZIP y ejecuta Instalar.vbs (o Setup.bat).'
        : res.error || 'No se pudo generar el paquete .ZIP.'
    );
  };

  const handleDownloadWinExeZip = async () => {
    sfx.click();
    setBusyExe(true);
    setZipStatus('Empaquetando Stumble_JonBTC_Windows_EXE.zip (puede tardar unos segundos)...');
    const res = await downloadWindowsExeZip();
    setBusyExe(false);
    setZipStatus(
      res.ok
        ? res.hasExe
          ? '¡Listo! Extrae el .ZIP y abre Stumble_JonBTC.exe.'
          : 'Se descargó el paquete instalador Windows .ZIP.'
        : res.error || 'Error al descargar.'
    );
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px]">
      <div className="relative flex max-h-[92vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border-[3px] border-[#03184a] bg-gradient-to-b from-[#1a6de8] via-[#0e4cb3] to-[#082c70] shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-[#03184a] bg-gradient-to-b from-[#0b73f5] to-[#043d99] px-4 py-3">
          <div className="flex items-center gap-2">
            <img
              src="/pwa-192x192.png"
              alt="Stumble JonBTC"
              className="h-9 w-9 rounded-lg border-2 border-[#facc15] object-cover shadow"
            />
            <div>
              <h3 className="stumble-text text-lg leading-none text-white [paint-order:stroke_fill] sm:text-xl">
                Instalar Stumble JonBTC
              </h3>
              <p className="mt-0.5 text-[11px] font-extrabold text-[#bae6fd]">
                iOS · Android · Windows (.ZIP / App)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Cerrar"
            className="stumble-btn flex h-9 w-9 items-center justify-center rounded-lg border-2 border-[#4f0d0d] bg-gradient-to-b from-[#ff6955] to-[#b91c1c] text-white shadow-[0_2px_0_#4f0d0d]"
          >
            <X size={20} strokeWidth={3} />
          </button>
        </div>

        {/* Platform Selector Tabs */}
        <div className="grid grid-cols-3 gap-2 border-b border-white/15 bg-[#061d4a]/70 p-2.5">
          {(
            [
              { id: 'ios', label: 'iOS (.ipa / App)', icon: Smartphone },
              { id: 'android', label: 'Android (.apk / App)', icon: Smartphone },
              { id: 'windows', label: 'Windows (.zip)', icon: Monitor },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = selectedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setSelectedTab(tab.id);
                }}
                className={`stumble-btn flex items-center justify-center gap-1.5 rounded-lg border-2 px-2 py-2 text-xs font-black transition sm:text-sm ${
                  active
                    ? 'border-[#713f12] bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#422006] shadow-[0_3px_0_#713f12]'
                    : 'border-[#0c3c74] bg-[#0a2f6e] text-sky-100 hover:bg-[#104194]'
                }`}
              >
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="custom-scroll flex-1 space-y-3 overflow-y-auto p-4 text-white">
          {selectedTab === 'ios' && (
            <div className="space-y-3">
              <div className="rounded-xl border-2 border-[#0e6b9c] bg-[#082459]/90 p-3.5">
                <div className="stumble-text-sm text-base text-[#fde047] [paint-order:stroke_fill]">
                  Instalar en iPhone / iPad (iOS)
                </div>
                <p className="mt-1 text-xs font-bold leading-relaxed text-sky-100">
                  iOS permite instalar el juego en tu pantalla de inicio en pantalla completa sin App Store ni cables:
                </p>
                <ol className="mt-2.5 space-y-2 text-xs font-extrabold text-white">
                  <li className="flex items-start gap-2 rounded-lg bg-[#0d357a] px-3 py-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#38bdf8] text-[11px] font-black text-[#041838]">
                      1
                    </span>
                    <span>
                      Abre el juego en <strong>Safari</strong> (iPhone o iPad).
                    </span>
                  </li>
                  <li className="flex items-start gap-2 rounded-lg bg-[#0d357a] px-3 py-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#38bdf8] text-[11px] font-black text-[#041838]">
                      2
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      Toca el botón <strong>Compartir</strong> <Share size={13} className="inline text-[#fde047]" /> en la barra de Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2 rounded-lg bg-[#0d357a] px-3 py-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#38bdf8] text-[11px] font-black text-[#041838]">
                      3
                    </span>
                    <span>
                      Baja y toca <strong>“Agregar a pantalla de inicio”</strong> y pulsa <strong>Agregar</strong>.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="rounded-xl border border-amber-300/40 bg-amber-950/45 p-3 text-xs font-bold text-amber-100">
                <div className="font-black text-[#fde047]">Sobre archivos .IPA firmados:</div>
                <p className="mt-1 leading-relaxed">
                  Un archivo binario <strong>.ipa</strong> solo puede compilarse y firmarse desde macOS con Xcode y cuenta Apple Developer (por ejemplo envolviendo el proyecto con Capacitor: <code className="rounded bg-black/40 px-1">npx cap add ios</code>). Para jugar instalado hoy mismo en iPhone/iPad, usa la instalación directa de Safari arriba.
                </p>
              </div>
            </div>
          )}

          {selectedTab === 'android' && (
            <div className="space-y-3">
              <div className="rounded-xl border-2 border-[#0e6b9c] bg-[#082459]/90 p-3.5">
                <div className="stumble-text-sm text-base text-[#fde047] [paint-order:stroke_fill]">
                  Instalar en Android (App WebAPK)
                </div>
                <p className="mt-1 text-xs font-bold leading-relaxed text-sky-100">
                  Instala Stumble JonBTC como app nativa en Android con icono propio, pantalla completa y caché offline.
                </p>

                {isInstallable && !isInstalled ? (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.buy();
                      void install();
                    }}
                    className="stumble-btn mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 text-sm font-black text-white shadow-[0_4px_0_#14532d]"
                  >
                    <Download size={18} />
                    Instalar en Android ahora (1 clic)
                  </button>
                ) : isInstalled ? (
                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-3 py-2 text-xs font-black text-emerald-200">
                    <Check size={16} /> ¡La app ya está instalada en este dispositivo!
                  </div>
                ) : (
                  <ol className="mt-2.5 space-y-2 text-xs font-extrabold text-white">
                    <li className="flex items-start gap-2 rounded-lg bg-[#0d357a] px-3 py-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#4ade80] text-[11px] font-black text-[#042411]">
                        1
                      </span>
                      <span>
                        Abre el juego en <strong>Google Chrome</strong> o <strong>Edge</strong> en tu Android.
                      </span>
                    </li>
                    <li className="flex items-start gap-2 rounded-lg bg-[#0d357a] px-3 py-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#4ade80] text-[11px] font-black text-[#042411]">
                        2
                      </span>
                      <span>
                        Pulsa el menú <strong>⋮</strong> (arriba a la derecha) y elige <strong>“Instalar aplicación”</strong> o <strong>“Añadir a pantalla de inicio”</strong>.
                      </span>
                    </li>
                  </ol>
                )}
              </div>

              <div className="rounded-xl border border-amber-300/40 bg-amber-950/45 p-3 text-xs font-bold text-amber-100">
                <div className="font-black text-[#fde047]">¿Necesitas generar un paquete .APK?</div>
                <p className="mt-1 leading-relaxed">
                  Un archivo binario <strong>.apk</strong> firmado requiere Android SDK/Gradle (no se puede compilar dentro del navegador). Como esta web ya cumple el estándar PWA completo, puedes empaquetarla gratis a <strong>.apk</strong> en <strong>PWABuilder.com</strong> pegando esta URL o con Capacitor (<code className="rounded bg-black/40 px-1">npx cap add android</code>):
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={appUrl}
                    className="min-w-0 flex-1 rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-[11px] font-bold text-sky-100"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="stumble-btn flex shrink-0 items-center gap-1 rounded-lg border-2 border-[#713f12] bg-[#facc15] px-2.5 py-1.5 text-[11px] font-black text-[#422006]"
                  >
                    {copiedUrl ? <Check size={13} /> : <Copy size={13} />}
                    {copiedUrl ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedTab === 'windows' && (
            <div className="space-y-3">
              {isInstallable && !isInstalled && (
                <div className="rounded-xl border-2 border-[#166534] bg-[#08305a] p-3.5">
                  <div className="stumble-text-sm text-base text-[#4ade80] [paint-order:stroke_fill]">
                    Opción 1: Instalar directo desde Edge / Chrome
                  </div>
                  <p className="mt-1 text-xs font-bold text-sky-100">
                    Crea un acceso directo instantáneo en Windows sin descargar instaladores.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      sfx.buy();
                      void install();
                    }}
                    className="stumble-btn mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2 text-sm font-black text-white shadow-[0_3px_0_#14532d]"
                  >
                    <Download size={17} />
                    Instalar App en Windows (1 clic)
                  </button>
                </div>
              )}

              <div className="rounded-xl border-2 border-[#0e6b9c] bg-[#082459]/90 p-3.5">
                <div className="stumble-text-sm text-base text-[#fde047] [paint-order:stroke_fill]">
                  Paquete Windows (.ZIP)
                </div>
                <p className="mt-1 text-xs font-bold leading-relaxed text-sky-100">
                  Descarga el archivo <strong>Stumble_JonBTC_Windows.zip</strong>. Extrae la carpeta y ejecuta <strong>Instalar.vbs</strong> (o <strong>Setup.bat</strong>) para instalar con icono en el Escritorio y Menú Inicio.
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      void handleDownloadWinZip();
                    }}
                    className="stumble-btn flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#713f12] bg-gradient-to-b from-[#fde047] to-[#eab308] px-3 py-2.5 text-xs font-black text-[#422006] shadow-[0_3px_0_#713f12] sm:text-sm"
                  >
                    <Download size={16} />
                    Descargar .ZIP Rápido
                  </button>

                  <button
                    type="button"
                    disabled={busyExe}
                    onClick={() => {
                      void handleDownloadWinExeZip();
                    }}
                    className="stumble-btn flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#075985] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] px-3 py-2.5 text-xs font-black text-white shadow-[0_3px_0_#075985] disabled:opacity-60 sm:text-sm"
                  >
                    <Monitor size={16} />
                    {busyExe ? 'Empaquetando...' : 'Descargar .ZIP (.EXE)'}
                  </button>
                </div>

                {zipStatus && (
                  <div className="mt-2.5 rounded-lg border border-sky-400/35 bg-black/35 px-3 py-2 text-xs font-extrabold text-[#fef08a]">
                    {zipStatus}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  // If already running as an installed standalone PWA, hide the install prompt button
  if (isInstalled) {
    return null;
  }

  return (
    <>
      <div className="flex items-center gap-1">
        {isInstallable ? (
          <button
            type="button"
            onClick={() => {
              sfx.buy();
              void install();
            }}
            className="stumble-btn flex items-center gap-1 rounded-md border border-[#fde047]/80 bg-gradient-to-b from-[#22c55e] to-[#15803d] px-2 py-0.5 text-[9px] font-black text-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px]"
          >
            <Download size={11} className="shrink-0" />
            <span className="whitespace-nowrap">Instalar App</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => {
            sfx.click();
            setShowModal(true);
          }}
          className="stumble-btn flex items-center gap-1 rounded-md border border-white/25 bg-[#091f52]/85 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 shadow-[0_2px_6px_rgba(0,0,0,0.4)] hover:border-amber-300/70 hover:bg-[#0d2d73]/95 hover:text-white sm:gap-1.5 sm:px-2 sm:py-1 sm:text-[11px]"
        >
          <Download size={11} className="shrink-0 text-[#fde047]" />
          <span className="whitespace-nowrap">
            {isIOS ? 'Instalar iOS' : isInstallable ? 'iOS / Win .ZIP' : 'Instalar · .ZIP'}
          </span>
        </button>
      </div>

      {showModal && (
        <InstallPlatformsModal
          initialPlatform={platform}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
};
