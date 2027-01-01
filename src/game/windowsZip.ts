import JSZip from 'jszip';

export const GAME_SHARE_URL = 'https://ais-pre-h2nv4vtpy3qzwmpwjptl27-418130107285.us-west2.run.app';
const LOGO_ASSET_URL = '/assets/aistudio/image_1c168ce3.png';

export type ClientOs = 'windows' | 'mac' | 'linux' | 'other';

export function getClientOs(): ClientOs {
  if (typeof navigator === 'undefined') return 'other';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = String(nav.userAgentData?.platform || navigator.platform || '').toLowerCase();
  const ua = String(navigator.userAgent || '').toLowerCase();

  if (platform.includes('win') || ua.includes('windows')) return 'windows';
  if (platform.includes('mac') || ua.includes('macintosh') || ua.includes('mac os')) return 'mac';
  if (platform.includes('linux') || ua.includes('linux') || ua.includes('x11')) return 'linux';
  return 'other';
}

export function isWindowsClient(): boolean {
  return getClientOs() === 'windows';
}

function resolveAppUrl(): string {
  if (typeof window !== 'undefined') {
    const origin = window.location.origin || '';
    if (origin.startsWith('https://') && !origin.includes('ais-dev-')) {
      return origin;
    }
  }
  return GAME_SHARE_URL;
}

function buildIcoFromPng(pngBytes: Uint8Array, size = 128): Uint8Array {
  const ico = new Uint8Array(6 + 16 + pngBytes.byteLength);
  const view = new DataView(ico.buffer);
  // ICONDIR header
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: 1 = icon
  view.setUint16(4, 1, true); // count: 1 image
  // ICONDIRENTRY
  ico[6] = size >= 256 ? 0 : size; // width
  ico[7] = size >= 256 ? 0 : size; // height
  ico[8] = 0; // color palette
  ico[9] = 0; // reserved
  view.setUint16(10, 1, true); // planes
  view.setUint16(12, 32, true); // bpp
  view.setUint32(14, pngBytes.byteLength, true); // image size
  view.setUint32(18, 22, true); // offset
  ico.set(pngBytes, 22);
  return ico;
}

async function createIconBytes(): Promise<Uint8Array | null> {
  try {
    const res = await fetch(LOGO_ASSET_URL, { cache: 'force-cache' });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
      return null;
    }
    const bmp = await createImageBitmap(blob);
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, size, size);
    bmp.close?.();

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!pngBlob) return null;
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    return buildIcoFromPng(pngBytes, size);
  } catch {
    return null;
  }
}

export function buildWindowsInstallerScripts(appUrl: string) {
  const safeUrl = appUrl.trim() || GAME_SHARE_URL;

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
    'Dim objFSO, objShell, strSourceDir, strLocalAppData, strProgramsDir, strInstallDir, strDesktop, strStartMenu, strIcon, objLink',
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
    'strIcon = objFSO.BuildPath(strInstallDir, "Stumble_JonBTC.ico")',
    'strDesktop = objShell.SpecialFolders("Desktop")',
    'Set objLink = objShell.CreateShortcut(objFSO.BuildPath(strDesktop, "Stumble JonBTC.lnk"))',
    'objLink.TargetPath = "wscript.exe"',
    'objLink.Arguments = """" & objFSO.BuildPath(strInstallDir, "Lanzar_Stumble_JonBTC.vbs") & """"',
    'objLink.WorkingDirectory = strInstallDir',
    'objLink.Description = "Stumble JonBTC Oficial"',
    'If objFSO.FileExists(strIcon) Then objLink.IconLocation = strIcon & ",0"',
    'objLink.Save',
    'strStartMenu = objShell.SpecialFolders("Programs")',
    'Set objLink = objShell.CreateShortcut(objFSO.BuildPath(strStartMenu, "Stumble JonBTC.lnk"))',
    'objLink.TargetPath = "wscript.exe"',
    'objLink.Arguments = """" & objFSO.BuildPath(strInstallDir, "Lanzar_Stumble_JonBTC.vbs") & """"',
    'objLink.WorkingDirectory = strInstallDir',
    'objLink.Description = "Stumble JonBTC Oficial"',
    'If objFSO.FileExists(strIcon) Then objLink.IconLocation = strIcon & ",0"',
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
    'echo ========================================================',
    'echo         INSTALADOR OFICIAL DE STUMBLE JONBTC',
    'echo ========================================================',
    'echo.',
    'if not exist "%~dp0Lanzar_Stumble_JonBTC.vbs" (',
    '    echo [AVISO IMPORTANTE]:',
    '    echo Primero debes EXTRAER el archivo .ZIP:',
    '    echo 1. Clic derecho en Stumble_JonBTC_Windows.zip',
    '    echo 2. Elige "Extraer todo..." y abre la carpeta extraida.',
    '    echo 3. Vuelve a ejecutar este instalador.',
    '    echo.',
    '    pause',
    '    exit /b 1',
    ')',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\Programs\\Stumble_JonBTC"',
    'if not exist "%LOCALAPPDATA%\\Programs" mkdir "%LOCALAPPDATA%\\Programs"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    'echo Copiando archivos a %INSTALL_DIR%...',
    'xcopy /E /I /Y /Q "%~dp0*" "%INSTALL_DIR%\\" >nul 2>&1',
    'echo Creando accesos directos en Escritorio y Menu Inicio...',
    'set "TMP_VBS=%TEMP%\\stumble_jonbtc_shortcuts.vbs"',
    'echo Set oWS = WScript.CreateObject("WScript.Shell") > "%TMP_VBS%"',
    'echo sIcon = "%INSTALL_DIR%\\Stumble_JonBTC.ico" >> "%TMP_VBS%"',
    'echo Set fso = CreateObject("Scripting.FileSystemObject") >> "%TMP_VBS%"',
    'echo Set oDesk = oWS.CreateShortcut(oWS.SpecialFolders("Desktop") ^& "\\Stumble JonBTC.lnk") >> "%TMP_VBS%"',
    'echo oDesk.TargetPath = "wscript.exe" >> "%TMP_VBS%"',
    'echo oDesk.Arguments = """%INSTALL_DIR%\\Lanzar_Stumble_JonBTC.vbs""" >> "%TMP_VBS%"',
    'echo oDesk.WorkingDirectory = "%INSTALL_DIR%" >> "%TMP_VBS%"',
    'echo oDesk.Description = "Stumble JonBTC Oficial" >> "%TMP_VBS%"',
    'echo If fso.FileExists(sIcon) Then oDesk.IconLocation = sIcon ^& ",0" >> "%TMP_VBS%"',
    'echo oDesk.Save >> "%TMP_VBS%"',
    'echo Set oMenu = oWS.CreateShortcut(oWS.SpecialFolders("Programs") ^& "\\Stumble JonBTC.lnk") >> "%TMP_VBS%"',
    'echo oMenu.TargetPath = "wscript.exe" >> "%TMP_VBS%"',
    'echo oMenu.Arguments = """%INSTALL_DIR%\\Lanzar_Stumble_JonBTC.vbs""" >> "%TMP_VBS%"',
    'echo oMenu.WorkingDirectory = "%INSTALL_DIR%" >> "%TMP_VBS%"',
    'echo oMenu.Description = "Stumble JonBTC Oficial" >> "%TMP_VBS%"',
    'echo If fso.FileExists(sIcon) Then oMenu.IconLocation = sIcon ^& ",0" >> "%TMP_VBS%"',
    'echo oMenu.Save >> "%TMP_VBS%"',
    'cscript //nologo "%TMP_VBS%"',
    'del "%TMP_VBS%" 2>nul',
    'echo.',
    'echo ========================================================',
    'echo        INSTALACION COMPLETADA CON EXITO!',
    'echo ========================================================',
    'echo Instalado en: %INSTALL_DIR%',
    'echo Iniciando Stumble JonBTC...',
    'start "" wscript.exe "%INSTALL_DIR%\\Lanzar_Stumble_JonBTC.vbs"',
    'exit /b 0',
    '',
  ].join('\r\n');

  const uninstallerBat = [
    '@echo off',
    'chcp 65001 >nul',
    'title Desinstalar Stumble JonBTC',
    'del "%USERPROFILE%\\Desktop\\Stumble JonBTC.lnk" 2>nul',
    'del "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Stumble JonBTC.lnk" 2>nul',
    'echo Stumble JonBTC ha sido desinstalado.',
    'echo Borrando carpeta de programa...',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\Programs\\Stumble_JonBTC"',
    'start "" cmd /c "timeout /t 1 >nul & rmdir /S /Q ""%INSTALL_DIR%"""',
    'exit /b 0',
    '',
  ].join('\r\n');

  const readmeTxt = [
    'STUMBLE JONBTC - INSTALADOR OFICIAL PARA WINDOWS',
    '=================================================',
    '',
    'PASO 1: EXTRAER EL ARCHIVO .ZIP',
    '1. Haz clic derecho en "Stumble_JonBTC_Windows.zip".',
    '2. Elige "Extraer todo..." y pulsa "Extraer".',
    '3. Abre la carpeta extraida.',
    '',
    'PASO 2: INSTALAR (Elige una opcion):',
    '',
    'OPCION A - INSTALACION CON 1 CLIC (RECOMENDADO):',
    '- Haz doble clic en "Instalar.vbs" (o "Setup.vbs").',
    '- Se instalara en tu PC con icono en el Escritorio y Menu Inicio.',
    '',
    'OPCION B - INSTALADOR POR CONSOLA:',
    '- Haz doble clic en "Instalar_Stumble_JonBTC.bat" o "Setup.bat".',
    '',
    'OPCION C - ABRIR SIN INSTALAR:',
    '- Haz doble clic en "Jugar_Stumble_JonBTC.bat".',
    '',
    'DESINSTALAR:',
    '- Ejecuta "Desinstalar.bat" desde la carpeta de instalacion.',
    '',
  ].join('\r\n');

  return { launchVbs, launchBat, installerVbs, installerBat, uninstallerBat, readmeTxt, safeUrl };
}

async function generateClientSideZipBlob(): Promise<Blob> {
  const zip = new JSZip();
  const scripts = buildWindowsInstallerScripts(resolveAppUrl());

  zip.file('app_url.txt', scripts.safeUrl);
  zip.file('Lanzar_Stumble_JonBTC.vbs', scripts.launchVbs);
  zip.file('Jugar_Stumble_JonBTC.bat', scripts.launchBat);
  zip.file('Instalar.vbs', scripts.installerVbs);
  zip.file('Setup.vbs', scripts.installerVbs);
  zip.file('Instalar_Stumble_JonBTC.bat', scripts.installerBat);
  zip.file('Setup.bat', scripts.installerBat);
  zip.file('Instalar.bat', scripts.installerBat);
  zip.file('Instalar.cmd', scripts.installerBat);
  zip.file('Desinstalar.bat', scripts.uninstallerBat);
  zip.file('LEEME_INSTALACION.txt', scripts.readmeTxt);
  zip.file('LEEME.txt', scripts.readmeTxt);

  const icoBytes = await createIconBytes();
  if (icoBytes) {
    zip.file('Stumble_JonBTC.ico', icoBytes);
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 2500);
}

async function isValidZipBlob(blob: Blob): Promise<boolean> {
  if (blob.size < 22) return false;
  const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  return header.byteLength >= 2 && header[0] === 0x50 && header[1] === 0x4b;
}

export async function downloadWindowsZip(): Promise<{ ok: boolean; error?: string; hasExe?: boolean }> {
  // 1) Instant in-browser ZIP generation (includes real 128x128 Stumble_JonBTC.ico, works everywhere)
  try {
    const blob = await generateClientSideZipBlob();
    if (await isValidZipBlob(blob)) {
      triggerBlobDownload(blob, 'Stumble_JonBTC_Windows.zip');
      return { ok: true, hasExe: false };
    }
  } catch {
    // Fall through to server endpoint
  }

  // 2) Server endpoint fallback
  try {
    const res = await fetch('/api/windows-zip', { cache: 'no-store' });
    if (res.ok) {
      const blob = await res.blob();
      if (await isValidZipBlob(blob)) {
        triggerBlobDownload(blob, 'Stumble_JonBTC_Windows.zip');
        return { ok: true, hasExe: false };
      }
    }
  } catch {
    // Handled below
  }

  return { ok: false, error: 'Error descargando Stumble_JonBTC_Windows.zip.' };
}

export async function downloadWindowsExeZip(): Promise<{ ok: boolean; error?: string; hasExe?: boolean }> {
  try {
    const res = await fetch('/api/windows-zip-exe', { cache: 'no-store' });
    if (res.ok) {
      const blob = await res.blob();
      if (await isValidZipBlob(blob)) {
        triggerBlobDownload(blob, 'Stumble_JonBTC_Windows_EXE.zip');
        return { ok: true, hasExe: true };
      }
    }
  } catch {
    // Fall back to instant ZIP
  }

  return downloadWindowsZip();
}
