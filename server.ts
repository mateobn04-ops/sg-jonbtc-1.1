/// <reference types="node" />
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GAME_PUBLIC_URL = 'https://ais-pre-h2nv4vtpy3qzwmpwjptl27-418130107285.us-west2.run.app';
const ELECTRON_WIN_URL =
  'https://github.com/electron/electron/releases/download/v35.0.0/electron-v35.0.0-win32-x64.zip';
const ELECTRON_CACHE_ZIP = '/tmp/electron-v35.0.0-win32-x64.zip';
const PACKED_OUT_ZIP = '/tmp/Stumble_JonBTC_Windows.zip';
const CLAIMED_SESSIONS_FILE = '/tmp/sj_claimed_payment_sessions.json';
const STRIPE_SESSION_ID_RE = /^cs_(test|live)_[a-zA-Z0-9]+$/;
const STRIPE_CHECKOUT_ORIGIN = 'https://checkout.stripe.com/';
const SAFE_HOST_RE = /^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$/;

interface AuthoritativeGemPack {
  id: string;
  name: string;
  description: string;
  gems: number;
  tokens: number;
  isStarter: boolean;
  priceCents: number;
  currency: 'eur';
}

const REAL_MONEY_PACKS: Record<string, AuthoritativeGemPack> = {
  starter: {
    id: 'starter',
    name: 'Paquete de inicio (Stumble JonBTC)',
    description: '1400 gemas + 35 fichas Stumble + sin anuncios + +1 tirada diaria',
    gems: 1400,
    tokens: 35,
    isStarter: true,
    priceCents: 399,
    currency: 'eur',
  },
  gems_250: {
    id: 'gems_250',
    name: '250 Gemas (Stumble JonBTC)',
    description: 'Bolsa pequeña de 250 gemas',
    gems: 250,
    tokens: 0,
    isStarter: false,
    priceCents: 199,
    currency: 'eur',
  },
  gems_1000: {
    id: 'gems_1000',
    name: '1000 Gemas (Stumble JonBTC)',
    description: 'Cofre de 1000 gemas',
    gems: 1000,
    tokens: 0,
    isStarter: false,
    priceCents: 799,
    currency: 'eur',
  },
  gems_150: {
    id: 'gems_150',
    name: '150 Gemas (Stumble JonBTC)',
    description: 'Puñado de 150 gemas',
    gems: 150,
    tokens: 0,
    isStarter: false,
    priceCents: 99,
    currency: 'eur',
  },
  gems_500: {
    id: 'gems_500',
    name: '500 Gemas (Stumble JonBTC)',
    description: 'Bolsa de 500 gemas',
    gems: 500,
    tokens: 0,
    isStarter: false,
    priceCents: 399,
    currency: 'eur',
  },
  gems_1400: {
    id: 'gems_1400',
    name: '1400 Gemas (Stumble JonBTC)',
    description: 'Caja Pro de 1400 gemas',
    gems: 1400,
    tokens: 0,
    isStarter: false,
    priceCents: 999,
    currency: 'eur',
  },
  gems_3000: {
    id: 'gems_3000',
    name: '3000 Gemas (Stumble JonBTC)',
    description: 'Tesoro JonBTC de 3000 gemas',
    gems: 3000,
    tokens: 0,
    isStarter: false,
    priceCents: 1999,
    currency: 'eur',
  },
};

function loadClaimedSessions(): Set<string> {
  try {
    if (!fs.existsSync(CLAIMED_SESSIONS_FILE)) return new Set();
    const raw = JSON.parse(fs.readFileSync(CLAIMED_SESSIONS_FILE, 'utf8'));
    if (Array.isArray(raw)) {
      return new Set(raw.filter((x): x is string => typeof x === 'string' && STRIPE_SESSION_ID_RE.test(x)));
    }
  } catch {
    // Ignore corrupt or unavailable cache file
  }
  return new Set();
}

function saveClaimedSessions(set: Set<string>): void {
  try {
    const tmp = `${CLAIMED_SESSIONS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Array.from(set)), 'utf8');
    fs.renameSync(tmp, CLAIMED_SESSIONS_FILE);
  } catch {
    // Non-fatal; in-memory Set still prevents replay during server lifetime
  }
}

const claimedPaymentSessions = loadClaimedSessions();

function getStripeSecretKey(): string | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key || key === 'MY_STRIPE_SECRET_KEY') return null;
  if (!/^sk_(test|live)_[a-zA-Z0-9]+$/.test(key) && !/^rk_(test|live)_[a-zA-Z0-9]+$/.test(key)) {
    return null;
  }
  return key;
}

function resolveSafeBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to validated host header
    }
  }

  const forwardedHost = req.headers['x-forwarded-host'];
  const rawHost = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) || req.headers.host || '';
  const trimmedHost = rawHost.split(',')[0].trim();
  if (trimmedHost && SAFE_HOST_RE.test(trimmedHost)) {
    const isLocal = trimmedHost.startsWith('localhost') || trimmedHost.startsWith('127.0.0.1');
    return `${isLocal ? 'http' : 'https'}://${trimmedHost}`;
  }

  return `http://localhost:${PORT}`;
}

let buildInFlight: Promise<string> | null = null;

function runExec(cmd: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, maxBuffer: 10 * 1024 * 1024 }, (err, _stdout, stderr) => {
      if (err) {
        reject(new Error(stderr || err.message));
        return;
      }
      resolve();
    });
  });
}

async function ensureElectronBaseZip(): Promise<void> {
  if (fs.existsSync(ELECTRON_CACHE_ZIP) && fs.statSync(ELECTRON_CACHE_ZIP).size > 50_000_000) {
    return;
  }
  const tmpPath = `${ELECTRON_CACHE_ZIP}.tmp`;
  const res = await fetch(ELECTRON_WIN_URL, { redirect: 'follow' });
  if (!res.ok || !res.body) {
    throw new Error(`No se pudo descargar el runtime Electron (${res.status}).`);
  }
  const nodeStream = Readable.fromWeb(res.body as unknown as import('node:stream/web').ReadableStream);
  await pipeline(nodeStream, fs.createWriteStream(tmpPath));
  fs.renameSync(tmpPath, ELECTRON_CACHE_ZIP);
}

async function buildCompactInstallerZipBuffer(appUrl: string): Promise<Buffer> {
  const safeUrl = appUrl.trim() || GAME_PUBLIC_URL;
  const zip = new JSZip();

  const launchVbs = [
    'Option Explicit',
    'Dim objFSO, objShell, strDir, strUrl, strEdge1, strEdge2, strChrome1, strChrome2',
    'Set objFSO = CreateObject("Scripting.FileSystemObject")',
    'Set objShell = CreateObject("WScript.Shell")',
    'strDir = objFSO.GetParentFolderName(WScript.ScriptFullName)',
    `strUrl = "${safeUrl}"`,
    'If objFSO.FileExists(objFSO.BuildPath(strDir, "app_url.txt")) Then',
    '    Dim f, line',
    '    Set f = objFSO.OpenTextFile(objFSO.BuildPath(strDir, "app_url.txt"), 1)',
    '    If Not f.AtEndOfStream Then',
    '        line = Trim(f.ReadLine)',
    '        If Len(line) > 8 Then strUrl = line',
    '    End If',
    '    f.Close',
    'End If',
    'strEdge1 = objShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\\Microsoft\\Edge\\Application\\msedge.exe"',
    'strEdge2 = objShell.ExpandEnvironmentStrings("%ProgramFiles%") & "\\Microsoft\\Edge\\Application\\msedge.exe"',
    'strChrome1 = objShell.ExpandEnvironmentStrings("%ProgramFiles%") & "\\Google\\Chrome\\Application\\chrome.exe"',
    'strChrome2 = objShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\\Google\\Chrome\\Application\\chrome.exe"',
    'If objFSO.FileExists(strEdge1) Then',
    '    objShell.Run """" & strEdge1 & """ --app=" & strUrl & " --start-maximized", 1, False',
    'ElseIf objFSO.FileExists(strEdge2) Then',
    '    objShell.Run """" & strEdge2 & """ --app=" & strUrl & " --start-maximized", 1, False',
    'ElseIf objFSO.FileExists(strChrome1) Then',
    '    objShell.Run """" & strChrome1 & """ --app=" & strUrl & " --start-maximized", 1, False',
    'ElseIf objFSO.FileExists(strChrome2) Then',
    '    objShell.Run """" & strChrome2 & """ --app=" & strUrl & " --start-maximized", 1, False',
    'Else',
    '    objShell.Run strUrl, 1, False',
    'End If',
    '',
  ].join('\r\n');

  const launchBat = [
    '@echo off',
    'title Stumble JonBTC',
    `set "APP_URL=${safeUrl}"`,
    'if exist "%~dp0app_url.txt" set /p APP_URL=<"%~dp0app_url.txt"',
    'set "EDGE1=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'set "EDGE2=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'set "CHROME1=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'set "CHROME2=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if exist "%EDGE1%" (start "" "%EDGE1%" --app=%APP_URL% --start-maximized & exit /b 0)',
    'if exist "%EDGE2%" (start "" "%EDGE2%" --app=%APP_URL% --start-maximized & exit /b 0)',
    'if exist "%CHROME1%" (start "" "%CHROME1%" --app=%APP_URL% --start-maximized & exit /b 0)',
    'if exist "%CHROME2%" (start "" "%CHROME2%" --app=%APP_URL% --start-maximized & exit /b 0)',
    'start "" "%APP_URL%"',
    'exit /b 0',
    '',
  ].join('\r\n');

  const installerVbs = [
    'Option Explicit',
    'Dim objFSO, objShell, strSourceDir, strLocalAppData, strProgramsDir, strInstallDir, strDesktop, strStartMenu, objLink',
    'Set objFSO = CreateObject("Scripting.FileSystemObject")',
    'Set objShell = CreateObject("WScript.Shell")',
    'strSourceDir = objFSO.GetParentFolderName(WScript.ScriptFullName)',
    'If Not objFSO.FileExists(objFSO.BuildPath(strSourceDir, "Lanzar_Stumble_JonBTC.vbs")) Then',
    '    MsgBox "Para instalar correctamente, primero debes EXTRAER todo el archivo .ZIP en una carpeta." & vbCrLf & vbCrLf & "1. Clic derecho en Stumble_JonBTC_Windows.zip -> Extraer todo..." & vbCrLf & "2. Abre la carpeta extraida y ejecuta Instalar.vbs.", vbExclamation, "Stumble JonBTC - Instalador"',
    '    WScript.Quit',
    'End If',
    'strLocalAppData = objShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")',
    'strProgramsDir = objFSO.BuildPath(strLocalAppData, "Programs")',
    'If Not objFSO.FolderExists(strProgramsDir) Then objFSO.CreateFolder(strProgramsDir)',
    'strInstallDir = objFSO.BuildPath(strProgramsDir, "Stumble_JonBTC")',
    'If Not objFSO.FolderExists(strInstallDir) Then objFSO.CreateFolder(strInstallDir)',
    'objFSO.CopyFolder strSourceDir, strInstallDir, True',
    'strDesktop = objShell.SpecialFolders("Desktop")',
    'Set objLink = objShell.CreateShortcut(objFSO.BuildPath(strDesktop, "Stumble JonBTC.lnk"))',
    'objLink.TargetPath = "wscript.exe"',
    'objLink.Arguments = """" & objFSO.BuildPath(strInstallDir, "Lanzar_Stumble_JonBTC.vbs") & """"',
    'objLink.WorkingDirectory = strInstallDir',
    'objLink.Description = "Stumble JonBTC Oficial"',
    'objLink.Save',
    'strStartMenu = objShell.SpecialFolders("Programs")',
    'Set objLink = objShell.CreateShortcut(objFSO.BuildPath(strStartMenu, "Stumble JonBTC.lnk"))',
    'objLink.TargetPath = "wscript.exe"',
    'objLink.Arguments = """" & objFSO.BuildPath(strInstallDir, "Lanzar_Stumble_JonBTC.vbs") & """"',
    'objLink.WorkingDirectory = strInstallDir',
    'objLink.Description = "Stumble JonBTC Oficial"',
    'objLink.Save',
    'MsgBox "¡Stumble JonBTC se ha instalado con exito!" & vbCrLf & vbCrLf & "Se ha creado un acceso directo en tu Escritorio y en el Menu Inicio.", vbInformation, "Stumble JonBTC - Instalacion completada"',
    'objShell.Run "wscript.exe """ & objFSO.BuildPath(strInstallDir, "Lanzar_Stumble_JonBTC.vbs") & """", 1, False',
    '',
  ].join('\r\n');

  const installerBat = [
    '@echo off',
    'chcp 65001 >nul',
    'title Instalador de Stumble JonBTC',
    'color 0b',
    'if not exist "%~dp0Lanzar_Stumble_JonBTC.vbs" (',
    '    echo Primero extrae el archivo .ZIP ("Extraer todo...") y vuelve a ejecutar este instalador.',
    '    pause',
    '    exit /b 1',
    ')',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\Programs\\Stumble_JonBTC"',
    'if not exist "%LOCALAPPDATA%\\Programs" mkdir "%LOCALAPPDATA%\\Programs"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    'xcopy /E /I /Y /Q "%~dp0*" "%INSTALL_DIR%\\" >nul 2>&1',
    'set "TMP_VBS=%TEMP%\\stumble_jonbtc_shortcuts.vbs"',
    'echo Set oWS = WScript.CreateObject("WScript.Shell") > "%TMP_VBS%"',
    'echo Set oDesk = oWS.CreateShortcut(oWS.SpecialFolders("Desktop") ^& "\\Stumble JonBTC.lnk") >> "%TMP_VBS%"',
    'echo oDesk.TargetPath = "wscript.exe" >> "%TMP_VBS%"',
    'echo oDesk.Arguments = """%INSTALL_DIR%\\Lanzar_Stumble_JonBTC.vbs""" >> "%TMP_VBS%"',
    'echo oDesk.WorkingDirectory = "%INSTALL_DIR%" >> "%TMP_VBS%"',
    'echo oDesk.Save >> "%TMP_VBS%"',
    'echo Set oMenu = oWS.CreateShortcut(oWS.SpecialFolders("Programs") ^& "\\Stumble JonBTC.lnk") >> "%TMP_VBS%"',
    'echo oMenu.TargetPath = "wscript.exe" >> "%TMP_VBS%"',
    'echo oMenu.Arguments = """%INSTALL_DIR%\\Lanzar_Stumble_JonBTC.vbs""" >> "%TMP_VBS%"',
    'echo oMenu.WorkingDirectory = "%INSTALL_DIR%" >> "%TMP_VBS%"',
    'echo oMenu.Save >> "%TMP_VBS%"',
    'cscript //nologo "%TMP_VBS%"',
    'del "%TMP_VBS%" 2>nul',
    'start "" wscript.exe "%INSTALL_DIR%\\Lanzar_Stumble_JonBTC.vbs"',
    'exit /b 0',
    '',
  ].join('\r\n');

  const uninstallerBat = [
    '@echo off',
    'del "%USERPROFILE%\\Desktop\\Stumble JonBTC.lnk" 2>nul',
    'del "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Stumble JonBTC.lnk" 2>nul',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\Programs\\Stumble_JonBTC"',
    'start "" cmd /c "timeout /t 1 >nul & rmdir /S /Q ""%INSTALL_DIR%"""',
    'exit /b 0',
    '',
  ].join('\r\n');

  const readmeTxt = [
    'STUMBLE JONBTC - INSTALADOR OFICIAL PARA WINDOWS',
    '=================================================',
    '',
    '1. Haz clic derecho en "Stumble_JonBTC_Windows.zip" -> "Extraer todo...".',
    '2. Abre la carpeta extraida y ejecuta "Instalar.vbs" (o "Instalar_Stumble_JonBTC.bat").',
    '3. Listo! Tendras el acceso directo en tu Escritorio y Menu Inicio.',
    '',
  ].join('\r\n');

  zip.file('app_url.txt', safeUrl);
  zip.file('Lanzar_Stumble_JonBTC.vbs', launchVbs);
  zip.file('Jugar_Stumble_JonBTC.bat', launchBat);
  zip.file('Instalar.vbs', installerVbs);
  zip.file('Setup.vbs', installerVbs);
  zip.file('Instalar_Stumble_JonBTC.bat', installerBat);
  zip.file('Setup.bat', installerBat);
  zip.file('Instalar.bat', installerBat);
  zip.file('Instalar.cmd', installerBat);
  zip.file('Desinstalar.bat', uninstallerBat);
  zip.file('LEEME_INSTALACION.txt', readmeTxt);
  zip.file('LEEME.txt', readmeTxt);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

async function buildWindowsExeZip(): Promise<string> {
  const distDir = path.join(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  if (!fs.existsSync(distIndex)) {
    await runExec('npm', ['run', 'build'], __dirname);
  }

  const distMtime = fs.statSync(distIndex).mtimeMs;
  if (fs.existsSync(PACKED_OUT_ZIP) && fs.statSync(PACKED_OUT_ZIP).mtimeMs >= distMtime) {
    return PACKED_OUT_ZIP;
  }

  await ensureElectronBaseZip();

  const pyScript = `
import json, os, sys, zipfile

base_zip, out_zip, root_dir = sys.argv[1], sys.argv[2], sys.argv[3]
tmp_zip = out_zip + '.tmp'
dist_dir = os.path.join(root_dir, 'dist')
electron_dir = os.path.join(root_dir, 'electron')

app_pkg = json.dumps({
    'name': 'stumble-jonbtc',
    'productName': 'Stumble JonBTC',
    'version': '1.0.0',
    'main': 'electron/main.cjs',
    'author': 'JonBTC'
}, indent=2)

with zipfile.ZipFile(base_zip, 'r') as zin, zipfile.ZipFile(tmp_zip, 'w', zipfile.ZIP_DEFLATED) as zout:
    for info in zin.infolist():
        name = info.filename
        if name == 'resources/default_app.asar':
            continue
        target_name = 'Stumble_JonBTC.exe' if name == 'electron.exe' else name
        data = zin.read(name)
        new_info = zipfile.ZipInfo(target_name, date_time=info.date_time)
        new_info.external_attr = info.external_attr
        new_info.compress_type = zipfile.ZIP_DEFLATED
        zout.writestr(new_info, data)

    zout.writestr('resources/app/package.json', app_pkg.encode('utf-8'))
    for fname in ('main.cjs', 'preload.cjs'):
        fpath = os.path.join(electron_dir, fname)
        if os.path.isfile(fpath):
            zout.write(fpath, f'resources/app/electron/{fname}')

    for walk_root, _, files in os.walk(dist_dir):
        for fname in files:
            full = os.path.join(walk_root, fname)
            rel = os.path.relpath(full, dist_dir).replace('\\\\', '/')
            zout.write(full, f'resources/app/dist/{rel}')

os.replace(tmp_zip, out_zip)
`;

  await runExec('python3', ['-c', pyScript, ELECTRON_CACHE_ZIP, PACKED_OUT_ZIP, __dirname], __dirname);
  return PACKED_OUT_ZIP;
}

async function getOrBuildWindowsZip(): Promise<string> {
  if (!buildInFlight) {
    buildInFlight = buildWindowsExeZip().finally(() => {
      buildInFlight = null;
    });
  }
  return buildInFlight;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use('/api/payments', express.json({ limit: '16kb' }));

  app.get('/api/payments/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: Boolean(getStripeSecretKey()),
      currency: 'EUR',
      provider: 'stripe',
    });
  });

  app.post('/api/payments/create-checkout-session', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | null;
      const packId = typeof body?.packId === 'string' ? body.packId.trim() : '';
      const pack = Object.prototype.hasOwnProperty.call(REAL_MONEY_PACKS, packId)
        ? REAL_MONEY_PACKS[packId]
        : undefined;
      if (!pack) {
        res.status(400).json({ error: 'Oferta de gemas no válida.' });
        return;
      }

      const stripeKey = getStripeSecretKey();
      if (!stripeKey) {
        res.status(503).json({
          configured: false,
          error:
            'Los pagos reales aún no están activos porque falta configurar STRIPE_SECRET_KEY en el servidor.',
        });
        return;
      }

      const rawRef = typeof body?.playerRef === 'string' ? body.playerRef.trim() : '';
      const safePlayerRef = /^[a-zA-Z0-9_-]{1,64}$/.test(rawRef) ? rawRef : 'local_player';

      const baseUrl = resolveSafeBaseUrl(req);
      const params = new URLSearchParams();
      params.set('mode', 'payment');
      params.set('success_url', `${baseUrl}/?payment=success&session_id={CHECKOUT_SESSION_ID}`);
      params.set('cancel_url', `${baseUrl}/?payment=cancel`);
      params.set('client_reference_id', safePlayerRef);
      params.set('line_items[0][quantity]', '1');
      params.set('line_items[0][price_data][currency]', pack.currency);
      params.set('line_items[0][price_data][unit_amount]', String(pack.priceCents));
      params.set('line_items[0][price_data][product_data][name]', pack.name);
      params.set('line_items[0][price_data][product_data][description]', pack.description);
      params.set('metadata[packId]', pack.id);
      params.set('metadata[gems]', String(pack.gems));
      params.set('metadata[tokens]', String(pack.tokens));

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!stripeRes.ok) {
        console.error('Stripe checkout session creation failed with status:', stripeRes.status);
        res.status(502).json({ error: 'No se pudo iniciar la pasarela de pago. Inténtalo de nuevo.' });
        return;
      }

      const session = (await stripeRes.json()) as { id?: unknown; url?: unknown };
      const sessionId = typeof session.id === 'string' ? session.id : '';
      const checkoutUrl = typeof session.url === 'string' ? session.url : '';

      if (
        !STRIPE_SESSION_ID_RE.test(sessionId) ||
        !checkoutUrl.startsWith(STRIPE_CHECKOUT_ORIGIN)
      ) {
        res.status(502).json({ error: 'Respuesta inválida de la pasarela de pago.' });
        return;
      }

      res.json({ sessionId, checkoutUrl });
    } catch {
      console.error('Unexpected error creating payment session.');
      res.status(500).json({ error: 'Error interno al preparar el pago.' });
    }
  });

  app.post('/api/payments/verify-session', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | null;
      const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
      if (!STRIPE_SESSION_ID_RE.test(sessionId)) {
        res.status(400).json({ error: 'Identificador de pago no válido.' });
        return;
      }

      if (claimedPaymentSessions.has(sessionId)) {
        res.status(409).json({
          alreadyClaimed: true,
          error: 'Esta compra ya ha sido verificada y acreditada anteriormente.',
        });
        return;
      }

      const stripeKey = getStripeSecretKey();
      if (!stripeKey) {
        res.status(503).json({
          configured: false,
          error: 'Pasarela de pago no configurada en el servidor.',
        });
        return;
      }

      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
          },
        }
      );

      if (!stripeRes.ok) {
        res.status(402).json({ error: 'No se pudo confirmar el pago en Stripe.' });
        return;
      }

      const session = (await stripeRes.json()) as {
        id?: unknown;
        payment_status?: unknown;
        currency?: unknown;
        amount_total?: unknown;
        metadata?: Record<string, unknown>;
      };

      const packId = typeof session.metadata?.packId === 'string' ? session.metadata.packId : '';
      const pack = Object.prototype.hasOwnProperty.call(REAL_MONEY_PACKS, packId)
        ? REAL_MONEY_PACKS[packId]
        : undefined;

      if (
        session.id !== sessionId ||
        session.payment_status !== 'paid' ||
        !pack ||
        session.currency !== pack.currency ||
        session.amount_total !== pack.priceCents
      ) {
        res.status(402).json({
          verified: false,
          error: 'El pago aún no está completado o no coincide con la oferta seleccionada.',
        });
        return;
      }

      // Guard again right before crediting
      if (claimedPaymentSessions.has(sessionId)) {
        res.status(409).json({
          alreadyClaimed: true,
          error: 'Esta compra ya fue acreditada.',
        });
        return;
      }

      claimedPaymentSessions.add(sessionId);
      saveClaimedSessions(claimedPaymentSessions);

      res.json({
        verified: true,
        sessionId,
        packId: pack.id,
        name: pack.name,
        gems: pack.gems,
        tokens: pack.tokens,
        isStarter: pack.isStarter,
      });
    } catch {
      console.error('Unexpected error verifying payment session.');
      res.status(500).json({ error: 'Error interno al verificar el pago.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Spotify & Live Music Search / Embed Resolution API
  // ---------------------------------------------------------------------------
  interface NormalizedMusicTrack {
    id: string;
    source: 'spotify' | 'catalog';
    spotifyType?: 'track' | 'album' | 'playlist' | 'episode';
    spotifyId?: string;
    title: string;
    artist: string;
    album?: string;
    coverUrl?: string;
    previewUrl?: string;
    fullVideoId?: string;
    fullVideoIds?: string[];
    spotifyUrl?: string;
    embedUrl?: string;
    durationMs?: number;
  }

  function parseYtDurationMs(raw?: string): number {
    if (!raw) return 0;
    const parts = raw.trim().split(':').map((n) => Number(n));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
    if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
    if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
    return 0;
  }

  interface YtCandidate {
    id: string;
    title: string;
    channel: string;
    durationMs: number;
    coverUrl: string;
    score: number;
  }

  async function searchYouTubeFullTracks(
    queryStr: string,
    expectedDurationMs?: number,
    rawTitle?: string
  ): Promise<YtCandidate[]> {
    const cleanQ = queryStr.trim();
    if (!cleanQ) return [];
    try {
      const res = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQ)}&hl=en`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          },
          signal: AbortSignal.timeout(5500),
        }
      );
      if (!res.ok) return [];
      const html = await res.text();
      const marker = 'var ytInitialData = ';
      const idx = html.indexOf(marker);
      if (idx === -1) return [];
      const start = idx + marker.length;
      const end = html.indexOf(';</script>', start);
      if (end === -1) return [];
      const data = JSON.parse(html.slice(start, end)) as unknown;

      const maxDur = expectedDurationMs && expectedDurationMs > 900_000 ? expectedDurationMs + 180_000 : 900_000;
      const rawTitleLower = (rawTitle || cleanQ).toLowerCase();
      const penaltyWords = [
        'slowed',
        'sped up',
        'nightcore',
        '8d audio',
        'karaoke',
        'instrumental',
        'cover',
        'reaction',
        'tutorial',
        'remix',
        'live at',
        '1 hour',
      ];

      const collected: YtCandidate[] = [];
      const seenIds = new Set<string>();

      const walk = (node: unknown) => {
        if (!node || typeof node !== 'object' || collected.length >= 16) return;
        const rec = node as Record<string, unknown>;
        if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
          const vr = rec.videoRenderer as {
            videoId?: string;
            title?: { runs?: Array<{ text?: string }> };
            lengthText?: { simpleText?: string };
            ownerText?: { runs?: Array<{ text?: string }> };
          };
          const vid = vr.videoId;
          if (vid && /^[a-zA-Z0-9_-]{11}$/.test(vid) && !seenIds.has(vid)) {
            const durMs = parseYtDurationMs(vr.lengthText?.simpleText);
            if (durMs >= 35_000 && durMs <= maxDur) {
              seenIds.add(vid);
              const title = (vr.title?.runs || []).map((r) => r.text || '').join('').trim();
              const channel = (vr.ownerText?.runs || []).map((r) => r.text || '').join('').trim();
              const lower = title.toLowerCase();
              let score = 0;
              if (/official\s*audio|\(audio\)|\[audio\]/.test(lower)) score += 45;
              else if (/\baudio\b|lyrics|letra|visualizer|topic/.test(lower) || channel.toLowerCase().endsWith('- topic')) score += 25;
              if (/official\s*(music\s*)?video/.test(lower)) score += 6;
              for (const w of penaltyWords) {
                if (lower.includes(w) && !rawTitleLower.includes(w)) {
                  score -= 30;
                }
              }
              if (expectedDurationMs && expectedDurationMs > 30_000) {
                const diffSec = Math.abs(durMs - expectedDurationMs) / 1000;
                score += Math.max(-25, 45 - diffSec * 1.4);
              }
              collected.push({
                id: vid,
                title: title || cleanQ,
                channel: channel || 'Audio',
                durationMs: durMs,
                coverUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
                score,
              });
            }
          }
          return;
        }
        for (const val of Object.values(rec)) {
          walk(val);
        }
      };

      walk(data);
      collected.sort((a, b) => b.score - a.score);
      const top = collected.slice(0, 5);
      if (top.length === 0) return [];

      // Verify embeddability quickly via YouTube oEmbed
      const verified = await Promise.all(
        top.map(async (cand) => {
          try {
            const oe = await fetch(
              `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${cand.id}`)}&format=json`,
              { signal: AbortSignal.timeout(3000) }
            );
            return oe.ok ? cand : null;
          } catch {
            return null;
          }
        })
      );
      const embeddable = verified.filter((c): c is YtCandidate => c !== null);
      return embeddable.length > 0 ? embeddable : top;
    } catch {
      return [];
    }
  }

  const SPOTIFY_URL_RE =
    /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([a-zA-Z0-9]{10,32})(?:[/?#].*)?$/i;
  const SPOTIFY_URI_RE = /^spotify:(track|album|playlist|episode):([a-zA-Z0-9]{10,32})$/i;

  let spotifyAppTokenCache: { token: string; expiresAt: number } | null = null;

  function parseSpotifyInput(
    raw: string
  ): { type: 'track' | 'album' | 'playlist' | 'episode'; id: string } | null {
    const trimmed = raw.trim();
    const urlMatch = SPOTIFY_URL_RE.exec(trimmed);
    if (urlMatch) {
      return {
        type: urlMatch[1].toLowerCase() as 'track' | 'album' | 'playlist' | 'episode',
        id: urlMatch[2],
      };
    }
    const uriMatch = SPOTIFY_URI_RE.exec(trimmed);
    if (uriMatch) {
      return {
        type: uriMatch[1].toLowerCase() as 'track' | 'album' | 'playlist' | 'episode',
        id: uriMatch[2],
      };
    }
    return null;
  }

  async function getSpotifyAppToken(): Promise<string | null> {
    const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return null;

    if (spotifyAppTokenCache && Date.now() < spotifyAppTokenCache.expiresAt - 15_000) {
      return spotifyAppTokenCache.token;
    }

    try {
      const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { access_token?: unknown; expires_in?: unknown };
      if (typeof data.access_token !== 'string' || !data.access_token) return null;
      const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 3600;
      spotifyAppTokenCache = {
        token: data.access_token,
        expiresAt: Date.now() + expiresInSec * 1000,
      };
      return spotifyAppTokenCache.token;
    } catch {
      return null;
    }
  }

  async function resolveSpotifyEntity(
    type: 'track' | 'album' | 'playlist' | 'episode',
    id: string
  ): Promise<NormalizedMusicTrack | null> {
    const canonicalUrl = `https://open.spotify.com/${type}/${id}`;
    const embedUrl = `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`;

    let title = `Spotify ${type}`;
    let artist = 'Spotify';
    let coverUrl: string | undefined;
    let previewUrl: string | undefined;
    let durationMs: number | undefined;

    if (type === 'track') {
      const token = await getSpotifyAppToken();
      if (token) {
        try {
          const trackRes = await fetch(`https://api.spotify.com/v1/tracks/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (trackRes.ok) {
            const td = (await trackRes.json()) as {
              name?: string;
              duration_ms?: number;
              preview_url?: string | null;
              artists?: Array<{ name?: string }>;
              album?: { images?: Array<{ url?: string }> };
            };
            if (td.name) title = td.name;
            const artistNames = (td.artists || []).map((a) => a.name).filter(Boolean).join(', ');
            if (artistNames) artist = artistNames;
            if (typeof td.duration_ms === 'number' && td.duration_ms > 0) durationMs = td.duration_ms;
            if (td.preview_url) previewUrl = td.preview_url;
            coverUrl = td.album?.images?.[1]?.url || td.album?.images?.[0]?.url || coverUrl;
          }
        } catch {
          // Fall through to oEmbed / embed HTML
        }
      }
    }

    if (title.startsWith('Spotify ') || !coverUrl) {
      try {
        const oembedRes = await fetch(
          `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`
        );
        if (oembedRes.ok) {
          const meta = (await oembedRes.json()) as {
            title?: unknown;
            thumbnail_url?: unknown;
          };
          if (typeof meta.title === 'string' && meta.title.trim() && title.startsWith('Spotify ')) {
            title = meta.title.trim();
          }
          if (!coverUrl && typeof meta.thumbnail_url === 'string' && meta.thumbnail_url.startsWith('https://')) {
            coverUrl = meta.thumbnail_url;
          }
        }
      } catch {
        // Continue to embed metadata probe
      }
    }

    if (artist === 'Spotify' || !previewUrl || !durationMs) {
      try {
        const embedPage = await fetch(`https://open.spotify.com/embed/${type}/${id}`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });
        if (embedPage.ok) {
          const html = await embedPage.text();
          const previewMatch = /"audioPreview":\{"url":"(https:\/\/p\.scdn\.co\/[^"]+)"\}/.exec(html);
          if (previewMatch && !previewUrl) {
            previewUrl = previewMatch[1];
          }
          const subtitleMatch = /"subtitle":"([^"]{1,120})"/.exec(html);
          if (subtitleMatch && subtitleMatch[1] && artist === 'Spotify') {
            artist = subtitleMatch[1].replace(/\\u0026/g, '&');
          }
          const titleMatch = /"title":"([^"]{1,140})"/.exec(html);
          if (titleMatch && titleMatch[1] && title.startsWith('Spotify ')) {
            title = titleMatch[1].replace(/\\u0026/g, '&');
          }
          const durMatch = /"duration":(\d{4,7})/.exec(html);
          if (durMatch && !durationMs) {
            const parsedDur = Number(durMatch[1]);
            if (Number.isFinite(parsedDur) && parsedDur > 10_000) {
              durationMs = parsedDur;
            }
          }
        }
      } catch {
        // Embed iframe itself remains playable even if metadata probe fails
      }
    }

    let fullVideoId: string | undefined;
    let fullVideoIds: string[] | undefined;
    if ((type === 'track' || type === 'episode') && !title.startsWith('Spotify ')) {
      const q = `${title} ${artist === 'Spotify' ? '' : artist} official audio`.trim();
      let ytMatches = await searchYouTubeFullTracks(q, durationMs, title);
      if (ytMatches.length === 0) {
        ytMatches = await searchYouTubeFullTracks(`${title} ${artist === 'Spotify' ? '' : artist}`.trim(), durationMs, title);
      }
      if (ytMatches.length > 0) {
        fullVideoId = ytMatches[0].id;
        fullVideoIds = ytMatches.map((m) => m.id);
        if (!durationMs && ytMatches[0].durationMs) {
          durationMs = ytMatches[0].durationMs;
        }
      }
    }

    return {
      id: `spotify_${type}_${id}`,
      source: 'spotify',
      spotifyType: type,
      spotifyId: id,
      title,
      artist,
      coverUrl,
      previewUrl,
      fullVideoId,
      fullVideoIds,
      spotifyUrl: canonicalUrl,
      embedUrl,
      durationMs,
    };
  }

  app.get('/api/spotify/resolve', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim().slice(0, 300) : '';
    const parsed = parseSpotifyInput(rawUrl);
    if (!parsed) {
      res.status(400).json({
        error: 'Enlace de Spotify no válido. Pega un enlace de canción, álbum o playlist de open.spotify.com.',
      });
      return;
    }

    const track = await resolveSpotifyEntity(parsed.type, parsed.id);
    if (!track) {
      res.status(404).json({ error: 'No se pudo cargar esa canción de Spotify.' });
      return;
    }
    res.json({ track });
  });

  app.get('/api/spotify/full-audio', async (req: Request, res: Response) => {
    const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 140) : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 120) : '';
    const durationMsRaw = Number(req.query.durationMs);
    const durationMs = Number.isFinite(durationMsRaw) && durationMsRaw > 0 ? durationMsRaw : undefined;

    if (!title) {
      res.status(400).json({ error: 'Falta el título de la canción.' });
      return;
    }

    const artistPart = artist && artist !== 'Spotify' && artist !== 'Artista' ? artist : '';
    let matches = await searchYouTubeFullTracks(
      `${title} ${artistPart} official audio`.trim(),
      durationMs,
      title
    );
    if (matches.length === 0) {
      matches = await searchYouTubeFullTracks(`${title} ${artistPart}`.trim(), durationMs, title);
    }

    res.json({
      fullVideoId: matches[0]?.id,
      fullVideoIds: matches.map((m) => m.id),
      durationMs: matches[0]?.durationMs || durationMs,
    });
  });

  app.get('/api/spotify/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 140) : '';
    if (!rawQuery) {
      res.json({ spotifyApiConfigured: Boolean(await getSpotifyAppToken()), tracks: [] });
      return;
    }

    // If the user pasted a Spotify link/URI directly into search, resolve it right away
    const parsedLink = parseSpotifyInput(rawQuery);
    if (parsedLink) {
      const resolved = await resolveSpotifyEntity(parsedLink.type, parsedLink.id);
      res.json({
        spotifyApiConfigured: Boolean(process.env.SPOTIFY_CLIENT_ID?.trim()),
        tracks: resolved ? [resolved] : [],
      });
      return;
    }

    const dedupeTracks = (list: NormalizedMusicTrack[]): NormalizedMusicTrack[] => {
      const seen = new Set<string>();
      const out: NormalizedMusicTrack[] = [];
      for (const t of list) {
        const key = `${t.title.toLowerCase().replace(/\s+/g, ' ').trim()}::${t.artist
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .trim()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(t);
      }
      return out;
    };

    // 1. Official Spotify Web API search when SPOTIFY_CLIENT_ID + SPOTIFY_CLIENT_SECRET are configured
    const token = await getSpotifyAppToken();
    if (token) {
      try {
        const spRes = await fetch(
          `https://api.spotify.com/v1/search?q=${encodeURIComponent(rawQuery)}&type=track&limit=16&market=ES`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (spRes.ok) {
          const spData = (await spRes.json()) as {
            tracks?: {
              items?: Array<{
                id?: string;
                name?: string;
                duration_ms?: number;
                preview_url?: string | null;
                external_urls?: { spotify?: string };
                artists?: Array<{ name?: string }>;
                album?: { name?: string; images?: Array<{ url?: string }> };
              }>;
            };
          };
          const items = spData.tracks?.items || [];
          const mapped: NormalizedMusicTrack[] = items
            .filter((it) => typeof it.id === 'string' && typeof it.name === 'string')
            .map((it) => ({
              id: `spotify_track_${it.id}`,
              source: 'spotify',
              spotifyType: 'track',
              spotifyId: it.id,
              title: it.name || 'Sin título',
              artist: (it.artists || []).map((a) => a.name).filter(Boolean).join(', ') || 'Artista',
              album: it.album?.name,
              coverUrl: it.album?.images?.[1]?.url || it.album?.images?.[0]?.url,
              previewUrl: it.preview_url || undefined,
              spotifyUrl: it.external_urls?.spotify || `https://open.spotify.com/track/${it.id}`,
              embedUrl: `https://open.spotify.com/embed/track/${it.id}?utm_source=generator&theme=0`,
              durationMs: it.duration_ms,
            }));
          res.json({ spotifyApiConfigured: true, tracks: dedupeTracks(mapped).slice(0, 12) });
          return;
        }
      } catch {
        // Fall back to live public catalog search below
      }
    }

    // 2. Live public music catalog fallback (Deezer + iTunes + YouTube full-track fallback)
    const tracks: NormalizedMusicTrack[] = [];
    try {
      const dzRes = await fetch(
        `https://api.deezer.com/search?q=${encodeURIComponent(rawQuery)}&limit=18`
      );
      if (dzRes.ok) {
        const dzData = (await dzRes.json()) as {
          data?: Array<{
            id?: number;
            title?: string;
            duration?: number;
            preview?: string;
            artist?: { name?: string };
            album?: { title?: string; cover_medium?: string; cover?: string };
          }>;
        };
        for (const item of dzData.data || []) {
          if (!item.id || !item.title) continue;
          tracks.push({
            id: `catalog_dz_${item.id}`,
            source: 'catalog',
            title: item.title,
            artist: item.artist?.name || 'Artista',
            album: item.album?.title,
            coverUrl: item.album?.cover_medium || item.album?.cover,
            previewUrl: item.preview || undefined,
            spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(
              `${item.title} ${item.artist?.name || ''}`.trim()
            )}`,
            durationMs: item.duration ? item.duration * 1000 : undefined,
          });
        }
      }
    } catch {
      // Try iTunes fallback
    }

    if (tracks.length === 0) {
      try {
        const itRes = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(rawQuery)}&entity=song&limit=18`
        );
        if (itRes.ok) {
          const itData = (await itRes.json()) as {
            results?: Array<{
              trackId?: number;
              trackName?: string;
              artistName?: string;
              collectionName?: string;
              artworkUrl100?: string;
              previewUrl?: string;
              trackTimeMillis?: number;
            }>;
          };
          for (const item of itData.results || []) {
            if (!item.trackId || !item.trackName) continue;
            tracks.push({
              id: `catalog_it_${item.trackId}`,
              source: 'catalog',
              title: item.trackName,
              artist: item.artistName || 'Artista',
              album: item.collectionName,
              coverUrl: item.artworkUrl100,
              previewUrl: item.previewUrl || undefined,
              spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(
                `${item.trackName} ${item.artistName || ''}`.trim()
              )}`,
              durationMs: item.trackTimeMillis,
            });
          }
        }
      } catch {
        // Ignore
      }
    }

    if (tracks.length === 0) {
      const ytDirect = await searchYouTubeFullTracks(rawQuery);
      for (const item of ytDirect) {
        tracks.push({
          id: `catalog_yt_${item.id}`,
          source: 'catalog',
          title: item.title,
          artist: item.channel,
          coverUrl: item.coverUrl,
          fullVideoId: item.id,
          fullVideoIds: [item.id],
          spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(item.title)}`,
          durationMs: item.durationMs,
        });
      }
    }

    res.json({ spotifyApiConfigured: false, tracks: dedupeTracks(tracks).slice(0, 12) });
  });

  app.get('/api/windows-zip', async (_req: Request, res: Response) => {
    try {
      const buf = await buildCompactInstallerZipBuffer(GAME_PUBLIC_URL);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Stumble_JonBTC_Windows.zip"');
      res.setHeader('Content-Length', String(buf.length));
      res.end(buf);
    } catch (err) {
      console.error('Error building compact Windows ZIP:', err);
      res.status(500).json({ error: 'No se pudo generar el instalador.' });
    }
  });

  app.get('/api/windows-zip-exe', async (_req: Request, res: Response) => {
    try {
      const zipPath = await getOrBuildWindowsZip();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="Stumble_JonBTC_Windows.zip"');
      const stat = fs.statSync(zipPath);
      res.setHeader('Content-Length', String(stat.size));
      fs.createReadStream(zipPath).pipe(res);
    } catch (err) {
      console.error('Error building Windows EXE ZIP:', err);
      res.status(500).json({ error: 'No se pudo empaquetar Stumble_JonBTC.exe.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-client-ws',
              transform(code: string, id: string) {
                if (id.replace(/[?#].*$/, '').endsWith('/vite/dist/client/client.mjs')) {
                  return code.replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR disabled: WebSocket connection skipped */'
                  );
                }
              },
            },
          ]
        : [],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Stumble JonBTC server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
