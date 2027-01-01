import { DiagnosticJournal, LOOP_RESOLUTION_MS, loopDelayStats, metricsDue } from './services/diagnosticJournal';
import { monitorEventLoopDelay } from 'perf_hooks';
import { installRendererRecovery } from './services/rendererRecovery';
import { webContentsGone } from './services/webContentsGone';
import { isShortLink, protectContent, shortLinkTarget, sitePagePath } from './contentPolicy';
import { DISCORD_TEXT_KEYS, type SettingChange } from './settings/validateSetting';
import { applyPreferenceMigrations } from './settings/preferenceMigrations';
import { isTrustedLocalSender, trustLocalFile } from './trustedViews';
import { PlaybackController } from './services/playbackController';
import { COOKIE_BROWSERS, FullTrackService } from './services/fullTrack';
import { AdblockService } from './services/adblockService';
import { ViewStyles } from './services/viewStyles';
import { ARTIST_TOOLS_CSS, pageFeaturesScript } from './services/pageFeatures';
import { fullShuffleScript } from './services/fullShuffle';
import { HOME_SHELF_CSS, homeBlockDefaults, homeBlocksCss, homePageScript, isHomeBlockKey } from './services/homeBlocks';
import { waveQuietScript, waveScript } from './services/wave';
import { SOUND_REVERB, soundFxOf, soundFxScript } from './services/soundFx';
import { quietOptionsOf, type QuietOptions } from './services/wave/quiet';
import { pageMotionScript } from './services/pageMotion';
import { playerAreaScript } from './services/playerArea';
import { searchLinkScript } from './services/searchLink';
import { searchHistoryScript } from './services/searchHistory';
import { WaveJournal } from './services/waveJournal';
import { flushOnSessionEnd } from './services/sessionEnd';
import { PAGE_LIMIT, createQuitSequence, pageFarewellScript } from './services/quitSequence';
import { WaveExclusions } from './services/waveExclusions';
import { WaveShelf } from './services/waveShelf';
import { WaveSignals } from './services/waveSignals';
import { LibraryService } from './services/libraryService';
import { AUTO_BACKUP_DELAY } from './services/backupPolicy';
import { DEFAULT_RADAR_SCHEDULE, type RadarScheduler } from './services/radarSchedule';
import { HistoryManager } from './history/historyManager';
import { AwayTracker } from './services/awayTracker';
import { OPEN_PROTOCOL, parseOpenLink } from './services/openLink';
import { getSiteDictionary } from './services/siteDictionary';
import { guardGpuStartup, isGpuCompatibilityMode, shouldRunGpuInProcess, type GpuRuntimeState } from './services/gpuProcessMode';
import { detectNvidiaAdapter } from './services/gpuDetection';
import { TimeoutError, withTimeout } from './utils/withTimeout';
import { tintIcon } from './services/devIcon';
import { revealWindow } from './services/revealWindow';
import { BRAINROT_SCRIPT } from './services/brainrot';
import { SIDEBAR, WINDOW_MIN, contentLayout, fitWindowBounds, sidebarCollapsed, sidebarWidthFor } from './services/windowBounds';
import { SITE_ROUTES, activeItems, isSettingsSection, isSiteRoute, type HomeFocus } from './sidebar/sidebarModel';
import { registerSidebarIpc } from './ipc/sidebarIpc';
import { NARROW_CSS } from './services/narrowLayout';
import { addonDefaults, homeBlockShown, isAddonKey, normalizeUiMode, normalizeUiScene, readAddons, UI_SCENE_DEFAULT, uiModeAppearance, type Addons, type UiMode, type UiScene } from './services/uiMode';
import { defaultSkinCss, sceneCss, uiScenePageScript } from './services/uiSkins';
import { commandBarCss, commandBarScript } from './services/commandBar';
import { crateCss, crateScript } from './services/crate';
import { vinylDeckCss, vinylDeckScript } from './services/vinylDeck';
import { vinylMovesCss, vinylMovesScript } from './services/vinylMoves';
import { watchHiddenPage } from './services/hiddenPageWatchdog';
import { registerWindowIpc, type UiState } from './ipc/windowIpc';
import { registerUpdateIpc } from './ipc/updateIpc';
import { registerPageIpc, type PageCommand, type PlaybackState } from './ipc/pageIpc';
import { registerWaveIpc } from './ipc/waveIpc';
import { registerVibeIpc } from './ipc/vibeIpc';
import { ClipGrant, registerClipIpc } from './ipc/clipIpc';
import { jamServerOf, registerJamIpc } from './ipc/jamIpc';
import { JamClient, type JamSocket } from './services/jam/client';
import { TrayPopup } from './tray/trayPopup';
import { DynamicIsland } from './island/islandWindow';
import { ISLAND_KEY, normalizeIsland } from './island/islandSettings';
import { appearanceCss, auroraScript, normalizeAppearance } from './services/aurora';
import { effectiveAppearance, effectiveReduceMotion, effectsModeCss, normalizeEffectsMode, type EffectsMode } from './services/effectsMode';
import { WINTER_KEY, createWinterHeader, winterAwayScript, winterChoice, winterEnabled, winterHeaderCss, winterPageCss, winterPageScript, winterStill, winterStillScript } from './services/wave/winter';
import type { FetchLike } from './services/vibeSearch';
import { createRadarScheduler, registerRadarIpc } from './ipc/radarIpc';
import { registerLibraryIpc } from './ipc/libraryIpc';
import { registerDownloadIpc, type DownloadResponse } from './ipc/downloadIpc';
import { registerBackupIpc } from './ipc/backupIpc';
import { registerSettingsIpc } from './ipc/settingsIpc';
import { registerAccountsIpc, type PendingChanges } from './ipc/accountsIpc';
import {
    app,
    BrowserWindow,
    Menu,
    ipcMain,
    BrowserView,
    Tray,
    nativeImage,
    shell,
    components,
    dialog,
    clipboard,
    powerMonitor,
    net,
    safeStorage,
    Notification,
    screen,
    type IpcMainEvent,
    type NativeImage,
} from 'electron';
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, renameSync, promises as fsPromises } from 'fs';
import { setupDarwinMenu } from './macos/menu';
import { NotificationManager } from './notifications/notificationManager';
import { SettingsManager } from './settings/settingsManager';
import { ProxyService } from './services/proxyService';
import { PresenceService, TEMPLATE_DEFAULTS } from './services/presenceService';
import { TranslationService, type AppLanguage, type TranslationKeys } from './services/translationService';
import { ThumbarService } from './services/thumbarService';
import { ArtworkCache, IconicThumbnail, loadDwmBridge } from './services/iconicThumbnail';
import { taskbarCardScript, type TaskbarCard } from './services/taskbarCard';
import { formatClock, trackSeconds } from './utils/trackParser';
import { WebhookService } from './services/webhookService';
import { UpdateService, type UpdateMode, type UpdateStatus } from './services/updateService';
import { UpdateScreen, type UpdateScreenState } from './update/updateScreen';
import { IntroScreen } from './intro/introScreen';
import { findLyrics, type Lyrics } from './services/lyricsService';
import { autoUpdater } from 'electron-updater';
import { ShortcutService } from './services/shortcutService';
import { audioMonitorScript } from './services/audioMonitorService';
import path from 'path';
import { platform, release, totalmem } from 'os';
import { memoryVerdict } from './services/memoryGuard';
import { COOKIE_EDITOR_URL, importBrowserSession, runBrowserLogin } from './services/browserLogin';
import { parseYoutubeCookies, YOUTUBE_URL } from './services/youtubeCookies';

import Store from 'electron-store';
import windowStateManager from 'electron-window-state';

let buildInfo: Record<string, unknown> = { build: 'development', dirty: true };
const buildInfoPath = path.join(__dirname, 'build-info.json');
try {
    if (existsSync(buildInfoPath)) {
        const parsed: unknown = JSON.parse(readFileSync(buildInfoPath, 'utf8'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) buildInfo = parsed as Record<string, unknown>;
    }
} catch (error) { console.warn('Не удалось прочитать версию сборки:', error); }
// Без упаковки app.getVersion() отдаёт версию Electron (43.8.3): в настройках и диагностике была не та версия.
// В dev версия приложения берётся из build-info.json (scripts/build-info.cjs кладёт её из package.json)
const appVersion = !app.isPackaged && typeof buildInfo.version === 'string' && /^\d+\.\d+\.\d+/.test(buildInfo.version) ? buildInfo.version : app.getVersion();

// Dev-запуск и тестовая сборка отличаются от установленного клиента названием, иконкой и кнопкой на панели задач
const buildLabel = !app.isPackaged ? 'Dev' : buildInfo.channel === 'test' ? 'Test' : '';
const appTitle = buildLabel ? `SoundCloud ${buildLabel}` : 'SoundCloud';

app.setName('SoundCloud');
const portableDirectory = app.isPackaged && process.platform === 'win32' ? process.env.PORTABLE_EXECUTABLE_DIR : undefined;
const profilePath = portableDirectory
    ? path.join(portableDirectory, 'soundcloud-desktop-data')
    : path.join(app.getPath('appData'), app.isPackaged ? 'soundcloud-desktop' : 'soundcloud-desktop-dev');
mkdirSync(profilePath, { recursive: true });
app.setPath('userData', profilePath);
if (process.platform === 'win32') {
    app.setAppUserModelId('io.github.zxczxczxczxczxczxc1111.soundcloud-desktop' + (buildLabel ? '.' + buildLabel.toLowerCase() : ''));
}

export const RESOURCES_PATH = app.isPackaged
    ? path.join(process.resourcesPath, 'assets')
    : path.join(__dirname, '../assets');
console.log(`Resources path: ${RESOURCES_PATH}`);

function loadAppIcon(file: string): NativeImage {
    const image = nativeImage.createFromPath(path.join(RESOURCES_PATH, 'icons', file));
    return buildLabel && !image.isEmpty() ? tintIcon(image) : image;
}

// Store configuration
const store = new Store<Record<string, unknown>>({
    name: 'preferences',
    defaults: {
        adBlocker: true,
        proxyEnabled: false,
        proxyHost: '',
        proxyPort: '',
        proxyUsername: '',
        proxyPasswordEncrypted: '',
        webhookEnabled: false,
        webhookUrl: '',
        jamServer: '',
        webhookTriggerPercentage: 50,
        displaySCSmallIcon: false,
        displayGithubLink: true,
        discordRichPresence: true,
        displayButtons: false,
        statusDisplayType: 1,
        discordIncognito: false,
        discordHiddenArtists: '',
        discordHiddenGenres: '',
        ...TEMPLATE_DEFAULTS,
        theme: 'dark',
        minimizeToTray: false,
        sidebarCollapsed: false,
        trackParserEnabled: true,
        autoUpdateEnabled: true,
        hidePromotions: true,
        hideEventsNearYou: true,
        hideArtistUpsells: true,
        fullShuffle: true,
        quietEdges: true,
        crossfade: true,
        crossfadeSeconds: 5,
        reduceMotion: false,
        effectsMode: 'full',
        siteLanguage: 'ru',
        ...homeBlockDefaults,
        // uiMode здесь нет нарочно: с умолчанием перенос настроек не отличил бы новую установку от прежнего профиля
        uiScene: UI_SCENE_DEFAULT,
        // «Режим покоя» пластинки: после минуты без ввода остаётся одна большая пластинка
        vinylIdle: true,
        ...addonDefaults,
        radarDay: DEFAULT_RADAR_SCHEDULE.day,
        radarTime: DEFAULT_RADAR_SCHEDULE.time,
        accounts: [{ id: 'default', name: 'Основной аккаунт' }],
        currentAccountId: 'default',
    },
    clearInvalidConfig: true,
});
applyPreferenceMigrations(store);

// Global variables
let mainWindow: BrowserWindow;
let notificationManager: NotificationManager;
let settingsManager: SettingsManager;
let proxyService: ProxyService;
let adblockService: AdblockService;
// Ждёт «Применить»: сеть и перезагрузка страницы (язык сайта встаёт только при загрузке)
const pending: PendingChanges = { network: false, reload: false };
let waveJournal: WaveJournal | null = null;
let waveExclusions: WaveExclusions | null = null;
let waveSignals: WaveSignals | null = null;
let historyManager: HistoryManager | null = null;
// Сводка прошлой недели ждёт просмотра: точка у «Итогов» в левой панели; проверка при загрузке сайта и раз в полчаса
let recapTimer: ReturnType<typeof setInterval> | undefined;
// Непрочитанные уведомления сайта для точки в левой панели
let chromeTimer: ReturnType<typeof setInterval> | undefined;
// Сколько раз подряд страница не назвала профиль: две попытки без ответа значит «не вошёл»
let profileMisses = 0;
let listeningLibrary: LibraryService | null = null;
let radarScheduler: RadarScheduler | null = null;
let presenceService: PresenceService;
let webhookService: WebhookService;
let updateService: UpdateService | null = null;
// Версия, найденная в первые секунды после запуска, ставится с перезапуском через экран обновления
const UPDATE_SCREEN_WINDOW_MS = 20_000;
const launchedAt = Date.now();
let updateScreen: UpdateScreen | null = null;
// Заставка запуска: стоит, пока сайт не загрузился, потом уходит взрывом
let introScreen: IntroScreen | null = null;
let updateScreenDismissed = false;
// Обновление проверили кнопкой в настройках: экран загрузки открывается в любой момент, а не только в первые секунды
let updateScreenRequested = false;
// Что делает главная кнопка окна обновления: повторить проверку или открыть страницу релиза (портативная версия)
let updateScreenAction: 'retry' | 'release' = 'retry';
// Язык всего приложения это настройка «Язык» в F1; трей строится раньше остальных служб
const appLanguage = (): AppLanguage => (store.get('siteLanguage', 'ru') === 'en' ? 'en' : 'ru');
const translationService = new TranslationService(appLanguage);
let thumbarService: ThumbarService;
let iconicThumbnail: IconicThumbnail | null = null;
let playbackController: PlaybackController;
let shortcutService: ShortcutService;
let tray: Tray | null = null;
// Меню трея SoundCloud 2 на Windows: своё стеклянное окошко вместо системного меню
let trayPopup: TrayPopup | null = null;
// «Остров»: плашка сейчас играющего сверху экрана, как Dynamic Island
let island: DynamicIsland | null = null;
let trayMenu: Menu | null = null;
let isQuitting = false;
const devMode = process.argv.includes('--dev');
const isMac = process.platform === 'darwin';
const globalUserAgent = isMac
    ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + process.versions.chrome + ' Safari/537.36'
    : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + process.versions.chrome + ' Safari/537.36';

app.userAgentFallback = globalUserAgent;

function applyMacMemoryOptimizations(): void {
    const existingDisableFeatures = app.commandLine.getSwitchValue('disable-features');
    const features = new Set(
        existingDisableFeatures
            .split(',')
            .map((feature) => feature.trim())
            .filter(Boolean),
    );
    // BackForwardCache держит в памяти целые прошлые страницы (клиент одностраничный, возврат из кэша ему не нужен): на всех ОС
    features.add('BackForwardCache');

    app.commandLine.appendSwitch('disable-features', Array.from(features).join(','));
    if (!isMac) return;
    app.commandLine.appendSwitch('renderer-process-limit', '1');
    app.commandLine.appendSwitch('disk-cache-size', '1');
    app.commandLine.appendSwitch('media-cache-size', '1');
    app.commandLine.appendSwitch('enable-low-end-device-mode');
}

applyMacMemoryOptimizations();
const gpuInterrupted = store.get('gpuCompatibilityRunning', false) === true;
const savedGpuMode = store.get('gpuCompatibilityMode');
const gpuMode = isGpuCompatibilityMode(savedGpuMode) ? savedGpuMode : 'auto';
const gpuDetection = detectNvidiaAdapter(process.platform);
const gpuInProcess = shouldRunGpuInProcess(process.platform, gpuMode, gpuDetection, process.argv, gpuInterrupted);
const gpuRuntime: GpuRuntimeState = { mode: gpuMode, detection: gpuDetection, active: gpuInProcess, interrupted: gpuInterrupted };

if (gpuInProcess) {
    app.commandLine.appendSwitch('in-process-gpu');
    // С DirectComposition GPU в главном процессе показывает пустое окно
    app.commandLine.appendSwitch('disable-direct-composition');
} else if (gpuInterrupted || process.argv.includes('--separate-gpu-process')) {
    app.commandLine.removeSwitch('in-process-gpu');
}
// Тонкая полоса с кнопками окна: поиск, профиль и разделы у самого сайта
const HEADER_HEIGHT = 32;
// macOS check
const isMas = process.mas === true;


// multiple startup check
if (!isMas) {
    const gotTheLock = app.requestSingleInstanceLock();
    if (!gotTheLock) {
        app.quit();
        process.exit(0);
    }
}

const diagnostics = new DiagnosticJournal(path.join(profilePath, 'diagnostics'), {
    build: buildInfo.build, dirty: buildInfo.dirty, version: appVersion, electron: process.versions.electron, chrome: process.versions.chrome,
    node: process.versions.node, os: release(), arch: process.arch,
});
diagnostics.captureConsole();
guardGpuStartup(gpuInProcess, running => store.set('gpuCompatibilityRunning', running));
diagnostics.record('gpu.status', { gpuInProcess, gpuAuto: gpuMode === 'auto', gpuNvidiaDetected: gpuDetection === 'nvidia', gpuFallback: gpuInterrupted });
app.on('gpu-info-update', () => {
    if (!app.isReady()) return;
    const status = app.getGPUFeatureStatus();
    diagnostics.record('gpu.status', { gpuCompositing: status.gpu_compositing, gpuRasterization: status.rasterization });
});
app.on('child-process-gone', (_event, details) => {
    diagnostics.record('process.gone', {
        component: details.type === 'GPU' ? 'gpu' : details.type === 'Utility' ? 'utility' : 'process',
        reason: details.reason, exitCode: details.exitCode,
    });
});
process.on('uncaughtExceptionMonitor', (error) => {
    // Файл и строка из стека (2.7.1): без них ошибку при запуске было не найти
    const frame = (error?.stack ?? '').match(/[\\/]([a-zA-Z]+)\.js:(\d+):\d+/);
    diagnostics.record('runtime.error', { errorType: error.name, component: frame?.[1], line: frame ? Number(frame[2]) : undefined });
    diagnostics.flush();
});
// Обращение к уже закрытому окну или виду (событие пришло после закрытия) не роняет клиент окном ошибки: оно ничего не
// ломает, а пользователь видел «A JavaScript error occurred» и открывал клиент со второго раза. Остальное как у Electron
process.on('uncaughtException', (error) => {
    if (/Object has been destroyed/.test(String(error?.message))) {
        console.warn('Событие пришло к закрытому окну:', error);
        return;
    }
    console.error(error);
    dialog.showErrorBox('A JavaScript error occurred in the main process', 'Uncaught Exception:\n' + (error?.stack ?? String(error)));
});
let diagnosticTimer: ReturnType<typeof setInterval> | undefined;
let memoryGuardTimer: ReturnType<typeof setInterval> | undefined;
// Пользователь не у компьютера (экран заблокирован, простой дольше 10 минут): журнал сигналов помечает такие прослушивания
const awayTracker = new AwayTracker(() => powerMonitor.getSystemIdleTime());
let awayTimer: ReturnType<typeof setInterval> | undefined;
let autoBackupTimer: ReturnType<typeof setTimeout> | undefined;
// Шаг 100 мс: при 20 мс замер будил главный процесс 50 раз в секунду всю жизнь клиента
const loopDelay = monitorEventLoopDelay({ resolution: LOOP_RESOLUTION_MS });
let lastMetricsAt = 0;

// extend app w custom property
Object.defineProperty(app, 'isQuitting', {
    value: false,
    writable: true,
    configurable: true,
});

// display settings
let displaySCSmallIcon = store.get('displaySCSmallIcon') as boolean;



// appimages don't install a desktop file, so wayland compositors can't match the window
// to an icon and you get the generic cog. write one to ~/.local/share on first run
function installDesktopFile() {
    if (process.platform !== 'linux' || !process.env.APPIMAGE) return;

    try {
        const dataHome = process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local', 'share');
        const desktopFilePath = path.join(dataHome, 'applications', 'soundcloud-rpc.desktop');
        const iconFilePath = path.join(dataHome, 'icons', 'hicolor', '1024x1024', 'apps', 'soundcloud-rpc.png');

        if (!existsSync(iconFilePath)) {
            mkdirSync(path.dirname(iconFilePath), { recursive: true });
            copyFileSync(path.join(RESOURCES_PATH, 'icons', 'soundcloud.png'), iconFilePath);
        }

        const entry = [
            '[Desktop Entry]',
            'Name=SoundCloud',
            'Comment=SoundCloud client with Discord Rich Presence',
            `Exec="${process.env.APPIMAGE}" %U`,
            'Icon=soundcloud-rpc',
            'Type=Application',
            'Categories=AudioVideo;Audio;Music;',
            'StartupWMClass=soundcloud-rpc',
            'Terminal=false',
            '',
        ].join('\n');

        // rewrite if missing or the appimage moved
        const existing = existsSync(desktopFilePath) ? readFileSync(desktopFilePath, 'utf8') : '';
        if (existing !== entry) {
            mkdirSync(path.dirname(desktopFilePath), { recursive: true });
            writeFileSync(desktopFilePath, entry);
            console.log(`Desktop file written to ${desktopFilePath}`);
        }
    } catch (error) {
        console.error('Failed to write desktop file:', error);
    }
}

// Два кадра анимации страницы после показа окна: к этому времени окно нарисовано и его можно проявлять
function pagePainted(): Promise<unknown> {
    if (!contentView || webContentsGone(contentView)) return Promise.resolve();
    return contentView.webContents.executeJavaScript('new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
}

// Клавиши клиента (F1, Ctrl+H) ловят только страницы окна. Окно показывается раньше, чем в нём появляется сайт,
// а уведомление при загрузке забирает фокус и, исчезнув, никому его не отдаёт. Без этого клавиши молчали
// до первого щелчка по сайту. Фокус уходит в верхний слой: настройки, история или сайт
function focusTopView(): void {
    if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isFocused()) return;
    const settings = settingsManager?.getView()?.webContents;
    const pages = [settings, headerView?.webContents, sidebarView?.webContents, contentView?.webContents];
    if (historyManager?.focused() || pages.some((contents) => contents && !contents.isDestroyed() && contents.isFocused())) return;
    if (settings && !settings.isDestroyed()) settings.focus();
    else if (!historyManager?.focus() && contentView && !webContentsGone(contentView)) contentView.webContents.focus();
}

// История под открытыми настройками не видна: оттуда Ctrl+H и кнопка показывают её, а не прячут
function toggleHistory(): void {
    if (!historyManager) return;
    if (settingsManager?.getView()) {
        settingsManager.toggle();
        if (!historyManager.isOpen()) historyManager.show();
        return;
    }
    historyManager.toggle();
}
// История лежит поверх сайта как ещё одна страница: «Назад» сначала закрывает её, а сайт остаётся где был
function navigateBack(): void {
    if (historyManager?.isOpen()) {
        historyManager.hide();
        return;
    }
    if (contentView && contentView.webContents.navigationHistory.canGoBack()) contentView.webContents.navigationHistory.goBack();
}
function closeQueueDialog(): void {
    if (contentView && !webContentsGone(contentView)) {
        void contentView.webContents.executeJavaScript('document.getElementById("sc-desktop-queue")?.close()').catch((error: unknown) => console.warn('Очередь не закрыта', error));
    }
}

// ---- Левая панель: блок по желанию, по умолчанию её нет ни в одном виде ----
const SIDEBAR_TEXT_KEYS = [
    'sidebarNav', 'sidebarCollapse', 'sidebarExpand', 'sidebarWave', 'sidebarHome', 'sidebarFeed', 'sidebarLibrary', 'sidebarLikes', 'sidebarSets', 'sidebarAlbums',
    'sidebarFollowing', 'sidebarSiteHistory', 'sidebarQueue', 'sidebarJam', 'sidebarLive', 'sidebarRecap', 'sidebarRecapReady', 'sidebarSettings', 'sidebarNotifications',
    'sidebarNotificationsNew', 'sidebarMessages', 'sidebarProfile', 'sidebarSignIn', 'sidebarProfileMenu', 'sidebarSwitchAccount', 'sidebarAddAccount', 'sidebarAccountsHint', 'sidebarLogout',
    'sidebarLogoutConfirm', 'sidebarSectionLook', 'sidebarSectionMusic', 'sidebarSectionGeneral', 'sidebarSectionSoundcloud', 'sidebarSectionIsland', 'sidebarSectionWave',
    'sidebarSectionDiscord',
] as const;
function sidebarTexts(): Record<string, string> {
    return { lang: appLanguage(), ...Object.fromEntries(SIDEBAR_TEXT_KEYS.map((key) => [key, translationService.translate(key)])) };
}
function sidebarState(): Record<string, unknown> {
    const width = mainWindow && !mainWindow.isDestroyed() ? mainWindow.getContentBounds().width : SIDEBAR.autoCollapseBelow;
    return {
        // В Default и на «Пластинке» панель чёрная, как страница
        black: currentUiMode() === 'default' || currentUiScene() === 'vinyl',
        // Временно раскрытая панель выглядит развёрнутой, хотя страница под ней не сдвинута
        collapsed: sidebarCollapsed(width, sidebarPreferCollapsed()) && !sidebarPeek,
        peek: sidebarPeek,
        forced: width < SIDEBAR.autoCollapseBelow,
        active: activeItems({
            url: contentView && !webContentsGone(contentView) ? contentView.webContents.getURL() : '',
            panel: settingsManager?.getView() ? 'settings' : historyManager?.isOpen() ? 'history' : 'none',
            section: settingsManager?.currentSection() ?? '',
            homeFocus,
        }),
        jamLive: sidebarFlags.jamLive,
        unread: sidebarFlags.unread,
        recap: sidebarFlags.recap,
        signedOut: sidebarFlags.signedOut,
        profile: sidebarFlags.profile,
    };
}
function pushSidebar(extra: Record<string, unknown> = {}): void {
    if (sidebarView && !webContentsGone(sidebarView)) sidebarView.webContents.send('sidebar-state', { ...sidebarState(), ...extra });
}
/** Панель это отдельная страница, поэтому создаётся, когда её добавили, и закрывается вместе с выключателем */
function syncSidebar(newWindow = false): void {
    if (newWindow) sidebarView = null;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!sidebarShown()) {
        const old = sidebarView;
        if (!old) return;
        sidebarView = null;
        sidebarPeek = false;
        mainWindow.removeBrowserView(old);
        if (!webContentsGone(old)) old.webContents.close();
        return;
    }
    if (sidebarView) return;
    const view = new BrowserView({
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false,
            nodeIntegrationInSubFrames: false,
            nodeIntegrationInWorker: false,
            preload: path.join(__dirname, 'sidebar', 'sidebarPreload.js'),
            devTools: devMode,
            spellcheck: false,
        },
    });
    sidebarView = view;
    trustLocalFile(view.webContents, path.join(__dirname, 'sidebar', 'sidebar.html'));
    view.setBackgroundColor(sidebarBackground());
    mainWindow.addBrowserView(view);
    view.setBounds(windowLayout().sidebar);
    view.webContents.on('did-finish-load', () => pushSidebar());
    // Панель, раскрытая поверх страницы, складывается, когда фокус ушёл из неё
    view.webContents.on('blur', endPeek);
    view.webContents.loadFile(path.join(__dirname, 'sidebar', 'sidebar.html')).catch((error: unknown) => {
        if (sidebarView === view) console.error('Не удалось открыть левую панель:', error);
    });
    // При запуске клавиши подключает createWindow: службы сочетаний ещё нет
    shortcutService?.attachToWebContents(view.webContents);
    // Ник с первого раза находится не всегда, а «Войти» панель показывает после двух промахов
    for (const delay of [1500, 8000, 30000]) setTimeout(() => probeSite(!sidebarFlags.profile), delay);
}
function endPeek(): void {
    if (!sidebarPeek) return;
    sidebarPeek = false;
    adjustContentViews();
    pushSidebar();
}
/** Панель раскрыта: сохранённый выбор переключается; в узком окне раскрыть насовсем нельзя, поэтому панель ложится поверх страницы */
function toggleSidebar(): void {
    if (!mainWindow || mainWindow.isDestroyed() || !sidebarView) return;
    const forced = mainWindow.getContentBounds().width < SIDEBAR.autoCollapseBelow;
    if (forced) {
        if (sidebarPeek) endPeek();
        else expandSidebar('');
        return;
    }
    sidebarPeek = false;
    store.set('sidebarCollapsed', !sidebarPreferCollapsed());
    adjustContentViews();
    pushSidebar();
}
function expandSidebar(open: string): void {
    if (!mainWindow || mainWindow.isDestroyed() || !sidebarView) return;
    const forced = mainWindow.getContentBounds().width < SIDEBAR.autoCollapseBelow;
    if (forced) {
        sidebarPeek = true;
        // Страницы, открытые позже панели (настройки, итоги), лежат выше неё: панель поднимается над ними
        try { mainWindow.setTopBrowserView(sidebarView); } catch (error) { console.warn('Панель не поднята над страницей:', error); }
        sidebarView.webContents.focus();
    } else store.set('sidebarCollapsed', false);
    adjustContentViews();
    pushSidebar(open ? { open } : {});
}
/** Курсор задержался на свёрнутой полоске: панель временно раскрывается поверх страницы, не сдвигая её и не забирая фокус.
 *  Ушёл курсор — панель сама просит sidebar-peek-end */
function peekSidebar(): void {
    if (!mainWindow || mainWindow.isDestroyed() || !sidebarView || sidebarPeek) return;
    if (!sidebarCollapsed(mainWindow.getContentBounds().width, sidebarPreferCollapsed())) return;
    sidebarPeek = true;
    try { mainWindow.setTopBrowserView(sidebarView); } catch (error) { console.warn('Панель не поднята над страницей:', error); }
    adjustContentViews();
    pushSidebar();
}
/** Настройки и итоги закрываются, прежде чем пункт панели откроет страницу сайта */
function closeOverlays(): void {
    historyManager?.hide();
    settingsManager?.close();
}
// Фокус возвращается сайту: клавиши плеера работают сразу после клика по панели
function focusSite(): void {
    if (contentView && !webContentsGone(contentView)) contentView.webContents.focus();
}
function openQueue(): void {
    closeOverlays();
    if (contentView && !webContentsGone(contentView)) void contentView.webContents.executeJavaScript('window.__scQueue?.()').catch(console.error);
    focusSite();
}
// Джем открывает ту же панель, что кнопка «С другом» в плеере сайта; кнопка переключает её
function openJam(): void {
    closeOverlays();
    if (contentView && !webContentsGone(contentView)) void contentView.webContents.executeJavaScript("document.querySelector('[data-sc2-jam=\"button\"]')?.click()").catch(console.error);
    focusSite();
}
// Блок волны встаёт на главной не сразу: ждём его до десяти секунд
function scrollToWave(): void {
    if (!contentView || webContentsGone(contentView)) return;
    const script = "(async()=>{for(let i=0;i<40;i++){const n=document.getElementById('sc-wave');if(n){n.scrollIntoView({block:'start',behavior:'smooth'});return true}await new Promise((r)=>setTimeout(r,250))}return false})()";
    void contentView.webContents.executeJavaScript(script).catch(() => undefined);
}
function runSidebarAction(id: string): void {
    endPeek();
    if (id.startsWith('settings:')) {
        const section = id.slice('settings:'.length);
        if (!isSettingsSection(section)) return;
        historyManager?.hide();
        settingsManager.open(section);
        return;
    }
    if (isSiteRoute(id)) {
        closeOverlays();
        if (id === 'wave' || id === 'home') homeFocus = id;
        navigateSite('https://soundcloud.com' + SITE_ROUTES[id]);
        if (id === 'wave') scrollToWave();
        focusSite();
        pushSidebar();
        return;
    }
    switch (id) {
        case 'recap':
            toggleHistory();
            return;
        case 'queue':
            openQueue();
            return;
        case 'jam':
            openJam();
            return;
        case 'profile':
            closeOverlays();
            navigateSite('https://soundcloud.com/' + (sidebarFlags.profile?.permalink || 'you'));
            focusSite();
            return;
        case 'signin':
            signIn();
            return;
    }
}
// Нажимается кнопка входа в шапке сайта, а если её нет, вход через обычный браузер
function signIn(): void {
    closeOverlays();
    if (!contentView || webContentsGone(contentView)) return;
    const script = "(() => { const b = document.querySelector('.header__signIn, .header__loginMenu a, .header .loginButton, .header [class*=\"ignIn\"]'); if (!b) return false; b.click(); return true })()";
    void contentView.webContents.executeJavaScript(script).then((clicked) => {
        if (clicked !== true) void startBrowserLogin();
    }).catch(() => void startBrowserLogin());
}
// Ник, аватарка и непрочитанное берутся со страницы сайта: из его шапки
const PROFILE_PROBE = `(async () => {
    let me = null;
    try { me = window.__scPeople ? (await Promise.race([window.__scPeople([]), new Promise((r) => setTimeout(() => r(null), 6000))]))?.me ?? null : null; } catch { me = null; }
    if (me && me.username) return { name: me.username, permalink: me.permalink || '', avatar: me.avatar || '' };
    const link = document.querySelector('.header__userNavUsernameButton, [data-menu-name="profile"]');
    let permalink = '';
    try { permalink = link && link.href ? new URL(link.href).pathname.split('/').filter(Boolean)[0] || '' : ''; } catch { permalink = ''; }
    if (!permalink) return null;
    const node = document.querySelector('.header__userNav [style*="background-image"], .header__userNavAvatar [style*="background-image"]');
    const found = node ? /url\\(["']?([^"')]+)/.exec(node.getAttribute('style') || '') : null;
    return { name: permalink, permalink, avatar: found ? found[1] : '' };
})()`;
const UNREAD_PROBE = `(() => {
    const nodes = document.querySelectorAll('.header [class*="otification"], .header a[href="/notifications"]');
    for (const node of nodes) {
        const badge = node.matches('[class*="adge"],[class*="ount"],[class*="nread"]') ? node : node.querySelector('[class*="adge"],[class*="ount"],[class*="nread"]');
        const text = badge ? (badge.textContent || '').trim() : '';
        if (text && text !== '0') return true;
        if (badge && !text && badge.getBoundingClientRect && badge.className && /nread|adge/.test(String(badge.className)) && !/hidden|empty/.test(String(badge.className))) return true;
    }
    return false;
})()`;
function probeSite(withProfile: boolean): void {
    // Всё это нужно только панели
    if (!sidebarView || !contentView || webContentsGone(contentView) || !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || mainWindow.isMinimized()) return;
    const page = contentView.webContents;
    void page.executeJavaScript(UNREAD_PROBE).then((value) => {
        const unread = value === true;
        if (unread !== sidebarFlags.unread) {
            sidebarFlags.unread = unread;
            pushSidebar();
        }
    }).catch(() => undefined);
    if (!withProfile) return;
    void withTimeout(page.executeJavaScript(PROFILE_PROBE) as Promise<unknown>, 8000, 'профиль для панели').then((value) => {
        const next = cleanProfile(value);
        // Профиля нет и со второй попытки: человек не вошёл, вместо карточки профиля панель зовёт войти
        if (!next) {
            profileMisses++;
            if (profileMisses >= 2 && !sidebarFlags.signedOut) {
                sidebarFlags.signedOut = true;
                pushSidebar();
            }
            return;
        }
        profileMisses = 0;
        if (sidebarFlags.signedOut) {
            sidebarFlags.signedOut = false;
            pushSidebar();
        }
        if ((sidebarFlags.profile?.name === next.name && sidebarFlags.profile.avatar === next.avatar && sidebarFlags.profile.permalink === next.permalink)) return;
        sidebarFlags.profile = next;
        pushSidebar();
    }).catch(() => undefined);
}
/** Профиль со страницы: имя, ссылка на страницу и аватарка по https; всё прочее отбрасывается */
function cleanProfile(value: unknown): { name: string; avatar: string; permalink: string } | null {
    if (!value || typeof value !== 'object') return null;
    const { name, permalink, avatar } = value as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim()) return null;
    return {
        name: name.replace(/\p{Cc}/gu, '').trim().slice(0, 100),
        permalink: typeof permalink === 'string' && /^[a-z0-9_-]{1,100}$/i.test(permalink) ? permalink : '',
        avatar: typeof avatar === 'string' && /^https:\/\/[^\s"')]{1,500}$/.test(avatar) ? avatar : '',
    };
}

function showMainWindow(): void {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    revealWindow(mainWindow, pagePainted);
    adjustContentViews();
}

// Остров на Windows. В режиме совместимости NVIDIA нет DirectComposition и прозрачных окон: там окно острова
// непрозрачное и обрезано по форме плашки
const islandAvailable = (): boolean => process.platform === 'win32';
function islandSettings() {
    const stored = normalizeIsland(store.get(ISLAND_KEY));
    // В Default острова нет, пока его не добавили через «+»; сохранённый выбор Deluxe не меняется
    return currentUiMode() === 'default' ? { ...stored, enabled: currentAddons().addonIsland } : stored;
}
/** F1 открыт на разделе острова, или открыть его там */
function openIslandSettings(): void {
    showMainWindow();
    settingsManager?.open('island');
}
// Текст играющего трека для карточки волны (2.7.1) и острова: LRCLIB, запасной Genius. Наружу уходят название, артист и
// длительность; ответы помнятся до перезапуска (общий кэш: остров не ходит в сеть за тем, что уже нашла волна)
const lyricsCache = new Map<string, Lyrics | null>();
const lyricsAgent = 'SoundCloud2 (https://github.com/excommunication/soundcloud-2)';
async function lookupLyrics(title: string, uploader: string, durationMs: number): Promise<Lyrics | null> {
    const key = title + '|' + uploader + '|' + Math.round(durationMs / 1000);
    if (lyricsCache.has(key)) return lyricsCache.get(key) ?? null;
    const request = async (url: string): Promise<Response> => {
        const response = await net.fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': lyricsAgent } });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response;
    };
    const found = await findLyrics({ getJson: async (url) => (await request(url)).json(), getText: async (url) => (await request(url)).text() }, { title, uploader, durationMs }).catch(() => null);
    lyricsCache.set(key, found);
    if (lyricsCache.size > 300) lyricsCache.delete(lyricsCache.keys().next().value as string);
    return found;
}
function ensureIsland(): void {
    if (!islandAvailable()) return;
    if (island) {
        island.watchMain();
        return;
    }
    island = new DynamicIsland({
        track: () => playback.info,
        language: () => appLanguage(),
        reduceMotion: () => reduceMotionNow(),
        command: (name) => void playbackController?.execute(name).catch(console.error),
        volume: async (value) => {
            const page = contentView?.webContents;
            if (!page || page.isDestroyed()) return -1;
            const argument = value === undefined ? '' : JSON.stringify(value);
            const level: unknown = await page.executeJavaScript('window.__scVolume ? window.__scVolume(' + argument + ') : -1').catch(() => -1);
            return typeof level === 'number' && Number.isFinite(level) ? level : -1;
        },
        seek: (fraction) => {
            const page = contentView?.webContents;
            if (page && !page.isDestroyed() && Number.isFinite(fraction)) void page.executeJavaScript('window.__scSeek && window.__scSeek(' + JSON.stringify(Math.max(0, Math.min(1, fraction))) + ')').catch(() => undefined);
        },
        lyrics: async (track) => {
            const { duration } = trackSeconds(track.elapsed, track.duration);
            const found = await lookupLyrics(track.title, track.author, duration * 1000);
            return found?.synced?.map((line) => ({ at: line.at, text: line.text })) ?? null;
        },
        open: (section) => (section === 'island' ? openIslandSettings() : showMainWindow()),
        mainWindow: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : null),
        save: (next) => {
            // «Выключить» из меню острова в Default снимает добавку, а не выбор Deluxe
            const plain = currentUiMode() === 'default';
            if (plain) store.set('addonIsland', next.enabled);
            const saved = plain ? { ...next, enabled: normalizeIsland(store.get(ISLAND_KEY)).enabled } : next;
            store.set(ISLAND_KEY, saved);
            const view = settingsManager?.getView();
            if (view && !webContentsGone(view)) {
                view.webContents.send('island-changed', saved);
                view.webContents.send('ui-mode-changed', uiState());
            }
        },
        shaped: gpuInProcess,
    }, islandSettings());
}

// Вход через обычный браузер (services/browserLogin.ts): диалог живёт, пока человек не вошёл или не отменил
let browserLoginOpen = false;
/** Окна входа Google, оставшиеся после отказа: на странице отказа остаётся только «Повторить», толку от неё нет */
function closeGoogleWindows(): void {
    for (const window of BrowserWindow.getAllWindows()) {
        if (window === mainWindow || window.isDestroyed()) continue;
        let host = '';
        try { host = new URL(window.webContents.getURL()).hostname; } catch { /* пустое окно */ }
        if (/(^|\.)google\.com$/.test(host)) window.close();
    }
}
async function startBrowserLogin(): Promise<void> {
    if (browserLoginOpen || !mainWindow || mainWindow.isDestroyed()) return;
    browserLoginOpen = true;
    closeGoogleWindows();
    showMainWindow();
    const t = (key: TranslationKeys): string => translationService.translate(key);
    try {
        await runBrowserLogin({
            texts: {
                title: t('browserLoginTitle'), message: t('browserLoginMessage'), detail: t('browserLoginDetail'), open: t('browserLoginOpen'),
                extension: t('browserLoginExtension'), paste: t('browserLoginPaste'), cancel: t('browserLoginCancel'), badTitle: t('browserLoginBadTitle'),
                bad: { empty: t('browserLoginBadEmpty'), format: t('browserLoginBadFormat'), 'no-token': t('browserLoginBadNoToken'), 'bad-value': t('browserLoginBadValue') },
                noRefresh: t('browserLoginNoRefresh'),
            },
            openExternal: (url) => shell.openExternal(url),
            readClipboard: () => clipboard.readText(),
            ask: async ({ title, message, detail, buttons }) => {
                const options = { type: 'info' as const, title, message, detail, buttons, defaultId: 0, cancelId: buttons.length - 1, noLink: true };
                const result = mainWindow && !mainWindow.isDestroyed() ? await dialog.showMessageBox(mainWindow, options) : await dialog.showMessageBox(options);
                return result.response;
            },
            importSession: (text) => importBrowserSession(contentView.webContents.session, text),
            done: (result) => {
                closeGoogleWindows();
                queueToastNotification(t(result.ok && !result.refresh ? 'browserLoginNoRefresh' : 'browserLoginDone'));
                if (!webContentsGone(contentView)) contentView.webContents.reload();
            },
            record: (step, data) => diagnostics.record('auth.' + step, data),
        });
    } catch (error) {
        console.error('Вход через браузер:', error);
    } finally {
        browserLoginOpen = false;
    }
}

function setupTray() {
    if (tray) {
        tray.destroy();
        tray = null;
    }

    // create tray icon
    const icon = loadAppIcon(process.platform === 'win32' ? 'soundcloud-win.ico' : 'soundcloud.png');

    // resize icon
    const trayIcon = icon.resize({ width: 16, height: 16 });

    tray = new Tray(trayIcon);
    tray.setToolTip(appTitle);
    trayMenu = buildTrayMenu();
    // Своё окошко только без режима совместимости NVIDIA: в нём отдельные окна рядом с главным падают, поэтому клиент
    // всё строит видами внутри одного окна. В этом режиме и при сбое окна системное меню с треком и управлением
    if (process.platform === 'win32') {
        trayPopup?.dispose();
        trayPopup = gpuInProcess ? null : new TrayPopup({
            track: () => playback.info,
            incognito: () => store.get('discordIncognito', false) === true,
            language: () => appLanguage(),
            command: (name) => void playbackController?.execute(name).catch(console.error),
            open: (section) => {
                showMainWindow();
                if (section && settingsManager) settingsManager.open(section === 'appearance' ? 'look' : 'general');
            },
            setIncognito: (value) => setDiscordIncognito(value, false),
            quit: () => app.quit(),
        });
        tray.on('right-click', () => {
            if (!tray) return;
            if (trayPopup?.toggle(tray.getBounds())) return;
            trayMenu = buildTrayMenu();
            tray.popUpContextMenu(trayMenu);
        });
    } else tray.setContextMenu(trayMenu);

    tray.on('click', () => showMainWindow());
}

function headerTexts(): Record<string, string> {
    const keys = ['headerBack', 'headerForward', 'headerRefresh', 'headerStop', 'headerTitleBar', 'headerMinimize', 'headerMaximize', 'headerRestore', 'headerClose', 'headerLook', 'headerAdd', 'headerSettings', 'headerLikes', 'headerQueue', 'headerHistory'] as const;
    return Object.fromEntries(keys.map((key) => [key, translationService.translate(key)]));
}

// Смена языка в F1: всё, что main рисует сам, переводится сразу; сайт и его врезки ждут перезагрузки
function applyAppLanguage(): void {
    if (tray) {
        trayMenu = buildTrayMenu();
        if (process.platform !== 'win32') tray.setContextMenu(trayMenu);
    }
    if (headerView && !webContentsGone(headerView)) headerView.webContents.send('header-texts', headerTexts());
    if (sidebarView && !webContentsGone(sidebarView)) sidebarView.webContents.send('sidebar-texts', sidebarTexts());
    pushSidebar();
    historyManager?.setLanguage(appLanguage());
    if (mainWindow && !mainWindow.isDestroyed()) thumbarService?.restore(mainWindow);
    presenceService?.refresh();
}

// Меню трея пересобирается при смене языка, сам значок остаётся
function buildTrayMenu(): Menu {
    const t = (key: TranslationKeys): string => translationService.translate(key);
    const en = appLanguage() === 'en';
    const track = playback.info;
    const command = (name: 'toggle' | 'next' | 'previous' | 'like') => () => void playbackController?.execute(name).catch(console.error);
    // Сверху играющий трек и управление: меню перестраивается на каждый показ, поэтому подписи свежие
    const now: Electron.MenuItemConstructorOptions[] = track.title
        ? [
            { label: (track.author ? track.author + ' — ' : '') + track.title, enabled: false },
            { label: track.isPlaying ? (en ? 'Pause' : 'Пауза') : en ? 'Play' : 'Играть', click: command('toggle') },
            { label: en ? 'Next' : 'Следующий', click: command('next') },
            { label: en ? 'Previous' : 'Предыдущий', click: command('previous') },
            { label: track.isLiked ? (en ? 'Unlike' : 'Убрать лайк') : en ? 'Like' : 'Лайк', click: command('like') },
            { type: 'separator' },
        ]
        : [];
    return Menu.buildFromTemplate([
        ...now,
        {
            label: en ? 'Open SoundCloud 2' : 'Открыть SoundCloud 2',
            click: () => showMainWindow(),
        },
        {
            label: en ? 'Appearance' : 'Оформление',
            click: () => {
                showMainWindow();
                settingsManager?.open('look');
            },
        },
        {
            label: t('traySettings'),
            // Из трея настройки только открываются: окно могло быть спрятано, а панель уже открыта
            click: () => {
                showMainWindow();
                if (settingsManager && !settingsManager.getView()) settingsManager.toggle();
            },
        },
        {
            id: 'discordIncognito',
            label: t('trayDiscordIncognito'),
            type: 'checkbox',
            checked: store.get('discordIncognito', false) === true,
            click: (item) => setDiscordIncognito(item.checked, false),
        },
        { type: 'separator' },
        {
            label: t('trayQuit'),
            click: () => {
                app.quit();
            },
        },
    ]);
}

// Тихие края трека и плавный переход: из F1 в волну. Выключенный переход уходит длиной 0
function quietOptions(): QuietOptions {
    const seconds = store.get('crossfadeSeconds', 5);
    return quietOptionsOf({ edges: store.get('quietEdges', true) !== false, crossfade: store.get('crossfade', true) !== false ? seconds : 0 });
}

// Карточка Discord для предпросмотра в F1: трек и то, что из него собрала presenceService
function sendPresencePreview(): void {
    if (!presenceService) return;
    settingsManager?.getView()?.webContents.send('presence-preview-update', { track: playback.info, ...presenceService.preview() });
}

// Превью на панели задач Windows: карточка играющего трека вместо снимка окна. Рисует её страница шапки, она наша
// и живёт всё время; при подсмотре через превью Windows получает снимок сайта на его месте в окне
function startIconicThumbnail(): void {
    const artwork = new ArtworkCache(
        (url) => net.fetch(url, { signal: AbortSignal.timeout(8000) }),
        () => iconicThumbnail?.update(),
    );
    // На карточке название целиком, как на SoundCloud, и загрузчик: длинное едет бегущей строкой
    const card = (): TaskbarCard | null => {
        const track = playback.info;
        const title = track.title.split('\n')[0].trim();
        if (!title) return null;
        const { elapsed, duration } = trackSeconds(track.elapsed, track.duration);
        return {
            title,
            artist: track.author.trim(),
            artwork: track.artwork ? artwork.get(track.artwork) : '',
            progress: duration > 0 ? Math.min(1, elapsed / duration) : -1,
            time: duration > 0 ? formatClock(elapsed) + ' / ' + formatClock(duration) : '',
            playing: track.isPlaying,
            motion: !reduceMotionNow(),
        };
    };
    const render = async (value: TaskbarCard, width: number, height: number, phase: number): Promise<{ image: NativeImage; moving: boolean } | null> => {
        const page = headerView?.webContents;
        if (!page || page.isDestroyed()) return null;
        const frame: unknown = await page.executeJavaScript(taskbarCardScript(value, width, height, phase));
        if (typeof frame !== 'object' || frame === null) return null;
        const { image: url, moving } = frame as { image?: unknown; moving?: unknown };
        if (typeof url !== 'string' || !url.startsWith('data:image/png;base64,')) return null;
        const image = nativeImage.createFromDataURL(url);
        return image.isEmpty() ? null : { image, moving: moving === true };
    };
    const peek = async (): Promise<{ image: NativeImage; x: number; y: number } | null> => {
        if (webContentsGone(contentView) || mainWindow.isMinimized()) return null;
        const image = await contentView.webContents.capturePage();
        if (image.isEmpty()) return null;
        const bounds = contentView.getBounds();
        const scale = Math.max(1, ...image.getScaleFactors());
        return { image, x: Math.round(bounds.x * scale), y: Math.round(bounds.y * scale) };
    };
    loadDwmBridge()
        .then((dwm) => {
            if (mainWindow.isDestroyed()) return;
            iconicThumbnail = new IconicThumbnail(mainWindow, dwm, { card, render, peek });
            iconicThumbnail.update();
        })
        .catch((error: unknown) => console.error('Своя картинка превью недоступна', error));
}

// Инкогнито прячет только карточку Discord: журнал и обучение волны работают как обычно
function setDiscordIncognito(value: boolean, announce: boolean): void {
    store.set('discordIncognito', value);
    const item = trayMenu?.getMenuItemById('discordIncognito');
    if (item) item.checked = value;
    presenceService?.refresh();
    sendPresencePreview();
    settingsManager?.getView()?.webContents.send('discord-incognito-changed', value);
    if (announce) notificationManager?.show(translationService.translate(value ? 'incognitoOn' : 'incognitoOff'));
}

// browser window config
function createBrowserWindow(windowState: ReturnType<typeof windowStateManager>): BrowserWindow {
    const work = screen.getDisplayMatching({ x: windowState.x ?? 0, y: windowState.y ?? 0, width: windowState.width, height: windowState.height }).workArea;
    const bounds = fitWindowBounds({ x: windowState.x, y: windowState.y, width: windowState.width, height: windowState.height }, work);
    const window = new BrowserWindow({
        ...bounds,
        minWidth: Math.min(WINDOW_MIN.width, work.width),
        minHeight: Math.min(WINDOW_MIN.height, work.height),
        resizable: true,
        maximizable: true,
        fullscreenable: true,
        title: appTitle,
        icon: loadAppIcon('soundcloud.png'),
        frame: process.platform === 'darwin',
        titleBarStyle: process.platform === 'darwin' ? 'hidden' : undefined,
        trafficLightPosition: process.platform === 'darwin' ? { x: 10, y: 10 } : undefined,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            javascript: true,
            images: true,
            plugins: true,
            experimentalFeatures: false,
            devTools: devMode,
            backgroundThrottling: true,
            spellcheck: false,
        },
        backgroundColor: viewBackground(),
    });

    window.webContents.setUserAgent(globalUserAgent);



    return window;
}

// Последний трек со страницы, «музыка в этом запуске уже звучала» и счётчики журнала: пишет обработчик страницы
const playback: PlaybackState = {
    info: {
        title: '',
        author: '',
        artwork: '',
        elapsed: '',
        duration: '',
        isPlaying: false,
        isLiked: false,
        url: '',
        artistUrl: '',
    },
    playedThisRun: false,
    updates: 0,
    changes: 0,
    lastUpdateAt: Date.now(),
    lastProgressAt: Date.now(),
};

function isTrustedSoundCloudSender(event: Pick<IpcMainEvent, 'sender' | 'senderFrame'>): boolean {
    if (!contentView || event.sender.id !== contentView.webContents.id || event.senderFrame !== event.sender.mainFrame) return false;

    const frameUrl = event.senderFrame?.url || event.sender.getURL();
    try {
        const url = new URL(frameUrl);
        return (
            url.protocol === 'https:' && (url.hostname === 'soundcloud.com' || url.hostname.endsWith('.soundcloud.com'))
        );
    } catch {
        return false;
    }
}

// defer bounds adjustments if window frame cannot process rendering dimensions
function adjustContentViews() {
    if (!mainWindow || mainWindow.isDestroyed() || !contentView || !headerView) return;
    // Свёрнутое окно отдаёт нулевой размер: виды остаются, где были, и встают на место при разворачивании
    if (mainWindow.isMinimized()) return;
    const layout = windowLayout();
    // Временно раскрытая панель ложится поверх страницы, не сдвигая её
    sidebarView?.setBounds(sidebarPeek ? { ...layout.sidebar, width: Math.max(layout.sidebar.width, SIDEBAR.expanded) } : layout.sidebar);
    headerView.setBounds(layout.header);
    contentView.setBounds(layout.page);
    settingsManager?.relayout();
    historyManager?.relayout();
    updateScreen?.layout();
    // Окно перешло порог ширины или панель сменила режим: она перерисовывается
    const rail = layout.sidebar.width > 0 && layout.sidebar.width <= SIDEBAR.collapsed;
    if (rail !== sidebarWasRail) {
        sidebarWasRail = rail;
        pushSidebar();
    }
}
// Места видов окна по его размеру. Полноэкранный режим «Для роликов» прячет шапку и панель: страница на всё окно
function windowLayout(): ReturnType<typeof contentLayout> {
    const full = mainWindow.isFullScreen();
    const bounds = mainWindow.getContentBounds();
    return contentLayout(bounds, full ? 0 : HEADER_HEIGHT, sidebarShown() ? sidebarWidthFor(bounds.width, sidebarPreferCollapsed(), full) : 0);
}
/** Левая панель стоит в окне, только если её добавили */
const sidebarShown = (): boolean => currentAddons().addonSidebar;
const sidebarPreferCollapsed = (): boolean => store.get('sidebarCollapsed', false) === true;
// Смена состояния окна (развернуть, восстановить, полный экран): на Windows событие resize при этом приходит не всегда
// или с прошлым размером. Виды и слои поверх страницы (настройки, история, заставка) пересчитываются сразу и ещё раз
// после того, как система закончила анимацию
function relayoutWindow(): void {
    adjustContentViews();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.emit('resize');
    setTimeout(() => {
        adjustContentViews();
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.emit('resize');
    }, 120);
}

function setupWindowControls() {
    if (!mainWindow) return;

    registerWindowIpc(ipcMain, {
        trustedLocal: isTrustedLocalSender,
        store,
        window: () => mainWindow ?? null,
        page: () => contentView?.webContents ?? null,
        header: () => headerView?.webContents ?? null,
        navigateBack,
        headerTexts,
        uiState,
        setUiMode,
        openLook: () => settingsManager?.toggle('look'),
    });

    const sendMaximizedState = (): void => {
        if (headerView && !webContentsGone(headerView)) headerView.webContents.send('window-maximized-changed', mainWindow.isMaximized());
    };

    mainWindow.on('maximize', () => {
        relayoutWindow();
        sendMaximizedState();
    });

    mainWindow.on('unmaximize', () => {
        relayoutWindow();
        sendMaximizedState();
    });

    mainWindow.on('restore', () => {
        relayoutWindow();
        sendMaximizedState();
    });
    mainWindow.on('show', adjustContentViews);
    mainWindow.on('enter-full-screen', relayoutWindow);
    mainWindow.on('leave-full-screen', relayoutWindow);

    mainWindow.on('resize', () => {
        adjustContentViews();
    });
    // Конец перетаскивания края: окончательный размер
    mainWindow.on('resized', adjustContentViews);

    adjustContentViews();
}

let headerView: BrowserView | null;
let contentView: BrowserView;
// Левая панель (src/sidebar): навигация, окна клиента, профиль. Состояние, которого нет в хранилище, живёт здесь
let sidebarView: BrowserView | null = null;
let sidebarWasRail = false;
/** Панель раскрыта поверх страницы: окно уже порога, а подпункты и меню нужны. Кончается, когда фокус уходит из панели */
let sidebarPeek = false;
/** Что подсвечено на главной: блок волны или просто главная; сбрасывается, когда человек уходит с этой страницы */
let homeFocus: HomeFocus = 'wave';
/** Джем идёт, есть непрочитанные уведомления, ник и аватарка: страница сайта и клиент комнаты сообщают, панель показывает */
const sidebarFlags: { jamLive: boolean; unread: boolean; recap: boolean; signedOut: boolean; profile: { name: string; avatar: string; permalink: string } | null } = { jamLive: false, unread: false, recap: false, signedOut: false, profile: null };
// Запись ролика (2.11.0): захват кадра страницы выдаётся один раз после нашего же clip:record-arm, сайту он недоступен
const clipGrant = new ClipGrant();

function closeUpdateScreen(): void {
    updateScreen?.close();
    updateScreen = null;
}

// Одно окно на всё обновление (2.9.0): «Проверить сейчас» открывает его сразу, и в нём же видно проверку, загрузку
// с процентами, установку, «Установлена последняя версия» и ошибку с «Повторить». Версия, найденная сама в первые
// секунды после запуска, тоже ставится через это окно. Позже и под играющую музыку окно само не открывается
function handleUpdateStatus(status: UpdateStatus): void {
    const t = (key: TranslationKeys): string => translationService.translate(key);
    const show = (state: Omit<UpdateScreenState, 'later'> & { later?: string }): void => {
        if (!updateScreen) {
            if (!mainWindow || mainWindow.isDestroyed()) return;
            updateScreen = new UpdateScreen(mainWindow, HEADER_HEIGHT);
        }
        updateScreen.show({ later: t('updateScreenLater'), ...state });
    };
    const version = status.version ?? '';
    switch (status.key) {
        case 'checking':
            if (updateScreenRequested) show({ title: t('updateScreenCheckingTitle'), status: t('updateScreenChecking'), percent: 0, installing: false, busy: true });
            return;
        case 'latest':
            if (updateScreenRequested) {
                updateScreenRequested = false;
                show({ title: t('updateScreenCheckingTitle'), status: t('updateScreenLatest').replace('{v}', appVersion), percent: 100, installing: false, done: true, later: t('updateScreenClose') });
            } else closeUpdateScreen();
            return;
        case 'released':
            if (updateScreenRequested) {
                updateScreenRequested = false;
                updateScreenAction = 'release';
                show({ title: t('updateScreenTitle').replace('{v}', version), status: t('updateScreenReleased').replace('{v}', version), percent: 100, installing: false, done: true, action: t('updateScreenOpenRelease'), later: t('updateScreenClose') });
            }
            return;
        case 'failedCheck':
        case 'failedUpdate':
        case 'failedDownload':
            if (updateScreen && updateScreenRequested) {
                updateScreenAction = 'retry';
                show({ title: t('updateScreenCheckingTitle'), status: t('updateScreenFailed'), percent: 0, installing: false, done: true, action: t('updateScreenRetry'), later: t('updateScreenClose') });
            } else closeUpdateScreen();
            return;
    }
    if (status.key !== 'downloading' && status.key !== 'progress' && status.key !== 'downloaded') return;
    // Позже первых секунд или под играющую музыку экран не открывается: версия поставится при выходе
    if (!updateScreen && !updateScreenRequested && (updateScreenDismissed || Date.now() - launchedAt > UPDATE_SCREEN_WINDOW_MS || playback.info.isPlaying)) return;
    const installing = status.key === 'downloaded';
    const percent = installing ? 100 : (status.percent ?? 0);
    show({
        title: t('updateScreenTitle').replace('{v}', version),
        status: installing ? t('updateScreenInstalling') : t('updateScreenDownloading').replace('{p}', String(percent)),
        percent,
        installing,
    });
    if (installing && !updateService?.installNow()) closeUpdateScreen();
}

// Ссылку из встроенных страниц новой вёрстки сайт иногда открывает полной загрузкой (window.location): музыка обрывается,
// волна сбрасывается. Такой переход ведёт роутер сайта; если сайт тут же снова просит полную загрузку того же адреса, она проходит
let softNavigation: { url: string; at: number } | null = null;
function openInSite(url: string, pagePath: string): void {
    const contents = contentView.webContents;
    const fullLoad = (): void => {
        if (!contents.isDestroyed()) contents.loadURL(url).catch((error: unknown) => console.warn('Страница сайта не открыта:', error));
    };
    // Зависшая страница не ответит никогда: без предела клик по ссылке ничего бы не делал
    withTimeout(contents.executeJavaScript('window.__scNavigate ? window.__scNavigate(' + JSON.stringify(pagePath) + ') : false') as Promise<unknown>, 3000, 'переход внутри сайта')
        .then((done) => { if (done !== true) fullLoad(); })
        .catch((error: unknown) => {
            console.warn('Переход внутри сайта не удался:', error);
            fullLoad();
        });
}
// Короткую ссылку on.soundcloud.com (мобильное «Поделиться», вставка в поиск) раскрывает клиент: страница не может,
// ответ on.soundcloud.com без разрешения CORS. Дальше переход, как у обычной ссылки
function openShortLink(url: string): void {
    const contents = contentView.webContents;
    void expandShortLink(url).then((target) => {
        if (contents.isDestroyed()) return;
        if (!target) {
            queueToastNotification(translationService.translate('shortLinkFailed'));
            return;
        }
        const pagePath = sitePagePath(target, contents.getURL());
        if (pagePath) openInSite(target, pagePath);
        else if (contents.getURL().split(/[?#]/)[0] !== target) contents.loadURL(target).catch((error: unknown) => console.warn('Страница сайта не открыта:', error));
    });
}
// Переход на страницу сайта из клиента (панель, поиск): внутри сайта без перезагрузки, чтобы музыка не обрывалась;
// та же страница не грузится заново
function navigateSite(url: string): void {
    if (!contentView || webContentsGone(contentView)) return;
    const contents = contentView.webContents;
    if (isShortLink(url)) {
        openShortLink(url);
        return;
    }
    const current = contents.getURL();
    const pagePath = sitePagePath(url, current);
    if (pagePath) {
        openInSite(url, pagePath);
        return;
    }
    try {
        const to = new URL(url);
        const from = new URL(current);
        if (to.origin === from.origin && to.pathname === from.pathname && to.search === from.search) return;
    } catch {
        // адрес не разобрался: пусть грузится как есть
    }
    contents.loadURL(url).catch((error: unknown) => console.warn('Страница сайта не открыта:', error));
}

// Main initialization
async function init() {
    loopDelay.enable();
    // Протокол ссылок «открыть в клиенте» регистрирует только установленная версия: dev, тестовая и portable не перехватывают его у неё.
    // -- перед адресом: остаток командной строки Chromium не разбирает как ключи
    if (process.platform === 'win32' && app.isPackaged && buildInfo.channel === 'release' && !portableDirectory) {
        if (!app.setAsDefaultProtocolClient(OPEN_PROTOCOL, process.execPath, ['--'])) console.warn('Протокол ссылок на треки не зарегистрирован');
    }
    diagnosticTimer = setInterval(() => {
        const shown = !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized();
        if (!metricsDue(Date.now(), lastMetricsAt, !playback.info.isPlaying && !shown)) return;
        lastMetricsAt = Date.now();
        const metrics = app.getAppMetrics();
        diagnostics.record('performance', {
            uptimeSeconds: process.uptime(), processes: metrics.length,
            cpuPercent: metrics.reduce((sum, item) => sum + item.cpu.percentCPUUsage, 0),
            workingSetMiB: metrics.reduce((sum, item) => sum + item.memory.workingSetSize, 0) / 1024,
            privateMiB: metrics.reduce((sum, item) => sum + (item.memory.privateBytes ?? 0), 0) / 1024,
            ...loopDelayStats(loopDelay),
            updates: playback.updates, trackChanges: playback.changes, sinceUpdateMs: Date.now() - playback.lastUpdateAt,
            sinceProgressMs: Date.now() - playback.lastProgressAt, playing: playback.info.isPlaying,
            hasTrack: !!playback.info.title, windowVisible: !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible(),
            windowMinimized: !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isMinimized(), settingsOpen: !!settingsManager?.getView(),
            adblock: store.get('adBlocker') === true, proxy: store.get('proxyEnabled') === true,
            discord: store.get('discordRichPresence') === true, githubBadge: store.get('displayGithubLink', true) === true,
            droppedEvents: diagnostics.droppedEvents,
        });
        loopDelay.reset();
    }, 30000);
    diagnosticTimer.unref();
    // Сторож памяти (2.10.1, services/memoryGuard.ts): плеер сайта копит ~2,5 МБ на каждый пропущенный трек, раздутую
    // страницу перезагружаем, когда это не мешает музыке. После перезагрузки волна сама восстанавливает очередь
    const guardStartedAt = Date.now();
    let lastGuardReloadAt = guardStartedAt;
    memoryGuardTimer = setInterval(() => {
        if (store.get('memoryGuard', true) === false || !contentView || webContentsGone(contentView) || contentView.webContents.isLoading()) return;
        const pid = contentView.webContents.getOSProcessId();
        const page = app.getAppMetrics().find((item) => item.pid === pid);
        if (!page) return;
        const pageMiB = page.memory.workingSetSize / 1024;
        const shown = !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized();
        const verdict = memoryVerdict({ pageMiB, totalMiB: totalmem() / 1048576, playing: playback.info.isPlaying, windowShown: shown, sinceReloadMs: Date.now() - lastGuardReloadAt });
        if (!verdict) return;
        lastGuardReloadAt = Date.now();
        diagnostics.record('memory.reload', { kind: verdict, pageMiB: Math.round(pageMiB), playing: playback.info.isPlaying, windowVisible: shown });
        contentView.webContents.reload();
    }, 60000);
    memoryGuardTimer.unref();
    powerMonitor.on('suspend', () => { diagnostics.record('system.suspend'); diagnostics.flush(); });
    powerMonitor.on('resume', () => {
        diagnostics.record('system.resume');
        if (contentView && !webContentsGone(contentView)) void contentView.webContents.executeJavaScript('window.__scResume?.()').catch(console.error);
        radarScheduler?.wake();
    });
    powerMonitor.on('lock-screen', () => { awayTracker.lock(); screenLocked = true; applyWinterStill(); });
    powerMonitor.on('unlock-screen', () => { awayTracker.unlock(); screenLocked = false; applyWinterStill(); });
    clearInterval(awayTimer);
    awayTimer = setInterval(() => { awayTracker.poll(); applyWinterStill(); }, 60000);
    awayTimer.unref();

    // Wait for Widevine CDM to be ready
    try {
        await components.whenReady();
        console.log('Components ready:', components.status());
    } catch (error) {
        console.error('Failed to initialize components:', error);
    }

    installDesktopFile();
    setupTray();

    if (process.platform === 'darwin') setupDarwinMenu();
    else Menu.setApplicationMenu(null);

    // Первое окно вмещает главную до второго ряда подборок, но не больше рабочей области экрана; дальше размер запоминается
    const work = screen.getPrimaryDisplay().workAreaSize;
    const windowState = windowStateManager({ defaultWidth: Math.min(1440, work.width), defaultHeight: Math.min(1240, work.height) });
    mainWindow = createBrowserWindow(windowState);
    ensureIsland();

    windowState.manage(mainWindow);
    // Смена масштаба Windows, разрешения или отключение монитора: окно, вылезшее за рабочую область, возвращается на экран
    const refitWindow = (): void => {
        if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized() || mainWindow.isFullScreen() || mainWindow.isMinimized()) return;
        const current = mainWindow.getBounds();
        const work = screen.getDisplayMatching(current).workArea;
        const fitted = fitWindowBounds(current, work);
        if (fitted.x === undefined || fitted.y === undefined) mainWindow.setBounds({ ...fitted, x: Math.round(work.x + (work.width - fitted.width) / 2), y: Math.round(work.y + (work.height - fitted.height) / 2) });
        else if (fitted.width !== current.width || fitted.height !== current.height) mainWindow.setBounds({ x: fitted.x, y: fitted.y, width: fitted.width, height: fitted.height });
        mainWindow.setMinimumSize(Math.min(WINDOW_MIN.width, work.width), Math.min(WINDOW_MIN.height, work.height));
    };
    screen.on('display-metrics-changed', refitWindow);
    screen.on('display-removed', refitWindow);
    mainWindow.on('focus', focusTopView);
    // Фон не должен падать до 8 к/с, когда фокус просто в шапке или настройках: простой считаем по окну приложения
    const setAppIdle = (idle: boolean): void => {
        if (contentView && !webContentsGone(contentView)) void contentView.webContents.executeJavaScript(`window.__scAppIdle=${idle};${winterAwayScript(idle)}`).catch(() => undefined);
        if (headerView && !webContentsGone(headerView)) void headerView.webContents.executeJavaScript(winterAwayScript(idle)).catch(() => undefined);
        applyWinterStill();
    };
    mainWindow.on('blur', () => setAppIdle(true));
    mainWindow.on('focus', () => setAppIdle(false));
    flushOnSessionEnd(mainWindow, () => [waveJournal, waveSignals, diagnostics]);

    // handle window close event for minimize to tray
    mainWindow.on('close', (event) => {
        const minimizeToTray = store.get('minimizeToTray', true);
        // На macOS закрытие окна не выход: приложение остаётся в доке, и окно с видами живо до «Выйти». Раньше окно
        // уничтожалось, а activate ждал mainWindow === null, которого не бывает: открыть его снова было нельзя
        if (isQuitting) return;
        event.preventDefault();
        mainWindow.hide();
        // Без трея крестик это выход. Окно живёт до конца сохранения: вместе с ним пропадает страница, а сессию и
        // последнее прослушивание отдаёт она
        if (!minimizeToTray && !isMac) app.quit();
    });

    // Handle window minimize event
    mainWindow.on('minimize', () => {
        const minimizeToTray = store.get('minimizeToTray', true);
        if (minimizeToTray) {
            mainWindow.hide();
        }
    });

    headerView = new BrowserView({
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false,
            nodeIntegrationInSubFrames: false,
            nodeIntegrationInWorker: false,
            preload: path.join(__dirname, 'header', 'headerPreload.js'),
            devTools: devMode,
            spellcheck: false,
        },
    });

    trustLocalFile(headerView.webContents, path.join(__dirname, 'header', 'header.html'));
    // Тёмный фон видов с первого кадра: до загрузки страниц они были белыми и мигали при запуске
    headerView.setBackgroundColor(viewBackground());
    mainWindow.addBrowserView(headerView);
    // Места видов считает adjustContentViews по размеру содержимого окна. setAutoResize больше не ставится: он двигал виды
    // вдобавок к нему, и после «развернуть» и «восстановить» страница уезжала под край или оставляла пустую полосу
    headerView.setBounds(windowLayout().header);
    headerView.webContents.loadFile(path.join(__dirname, 'header', 'header.html'));
    headerView.webContents.on('did-finish-load', () => {
        winterHeader.reset();
        applyWinterHeader();
    });

    syncSidebar(true);

    // get selected account and define partition
    const currentAccountId = store.get('currentAccountId', 'default');
    const sessionPartition = currentAccountId === 'default' ? undefined : `persist:sc_${currentAccountId}`;

    contentView = new BrowserView({
        webPreferences: {
            ...(sessionPartition ? { partition: sessionPartition } : {}),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false,
            nodeIntegrationInSubFrames: false,
            nodeIntegrationInWorker: false,
            devTools: devMode,
            preload: path.join(__dirname, 'preload.js'),
            spellcheck: false,
        },
    });

    contentView.setBackgroundColor(viewBackground());
    // getDisplayMedia главной рамки сайта: только пока взведено разрешение из clip:record-arm, и снимается только эта рамка
    // (её содержимое без шапки и рамки окна), без выбора окна и без звука системы
    contentView.webContents.session.setDisplayMediaRequestHandler((request, callback) => {
        const frame = request.frame;
        const page = contentView && !webContentsGone(contentView) ? contentView.webContents : null;
        if (!clipGrant.take() || !frame || !page || !request.videoRequested || request.audioRequested || frame !== page.mainFrame) {
            callback({});
            return;
        }
        callback({ video: frame });
    }, { useSystemPicker: false });
    mainWindow.addBrowserView(contentView);
    // Заставка только при обычном запуске: окно, спрятанное в трей, её не показывает
    if (mainWindow.isVisible() && !process.argv.includes('--hidden')) introScreen = new IntroScreen(mainWindow);
    // Каждый вызов executeJavaScript, пока сайт грузится, Electron держит одноразовым ожиданием did-stop-loading.
    // При запуске их набирается 10-11 (блокировщик рекламы на каждый фрейм, тема, скрипты страницы), это не утечка:
    // все снимаются с окончанием загрузки. Запас до 30, чтобы предупреждение осталось сигналом настоящей утечки
    contentView.webContents.setMaxListeners(30);
    watchHiddenPage(mainWindow, () =>
        webContentsGone(contentView) ? Promise.resolve('gone') : contentView.webContents.executeJavaScript('document.visibilityState'),
    );
    contentView.setBounds(windowLayout().page);

    protectContent(contentView.webContents, {
        openExternal: (url) => shell.openExternal(url),
        onAuthStep: (step, data) => diagnostics.record('auth.' + step, data),
        onAuthRejected: () => {
            diagnostics.record('auth.google-rejected');
            // Google не пускает во встроенные браузеры: предлагаем войти в обычном браузере и забрать оттуда сессию (2.10.2)
            void startBrowserLogin();
        },
    });
    contentView.webContents.on('will-navigate', (event, url) => {
        if (isShortLink(url)) {
            event.preventDefault();
            openShortLink(url);
            return;
        }
        const pagePath = sitePagePath(url, contentView.webContents.getURL());
        if (!pagePath) return;
        if (softNavigation?.url === url && Date.now() - softNavigation.at < 5000) {
            softNavigation = null;
            return;
        }
        event.preventDefault();
        softNavigation = { url, at: Date.now() };
        diagnostics.record('page.soft-navigation', { playing: playback.info.isPlaying });
        openInSite(url, pagePath);
    });
    contentView.webContents.setUserAgent(globalUserAgent);

    // Initialize services
    notificationManager = new NotificationManager(mainWindow, focusTopView);
    settingsManager = new SettingsManager(
        mainWindow,
        store,
        () => {
            // Настройки открывались поверх истории: фокус возвращается в неё
            if (historyManager?.focus()) return;
            if (!webContentsGone(contentView)) contentView.webContents.focus();
        },
        (contents) => shortcutService.attachToWebContents(contents),
        closeQueueDialog,
        gpuRuntime,
        () => windowLayout().page,
    );
    settingsManager.onChange = () => pushSidebar();
    proxyService = new ProxyService(contentView.webContents, store, queueToastNotification, (key) => translationService.translate(key));
    adblockService = new AdblockService(contentView.webContents.session, path.join(app.getPath('userData'), 'adblock-engine.bin'));
    presenceService = new PresenceService(store, translationService);
    webhookService = new WebhookService(store);
    const updateMode: UpdateMode = !app.isPackaged ? 'dev' : process.platform === 'win32' && !portableDirectory ? 'installer' : 'portable';
    updateService = new UpdateService({
        mode: updateMode,
        version: appVersion,
        store,
        notify: queueToastNotification,
        onState: (state) => settingsManager.getView()?.webContents.send('update-state', state),
        loadUpdater: () => autoUpdater,
        language: appLanguage,
        onStatus: handleUpdateStatus,
    });
    registerUpdateIpc(ipcMain, {
        trustedLocal: isTrustedLocalSender,
        updates: () => {
            const service = updateService;
            if (!service) return null;
            return {
                installNow: () => service.installNow(),
                getState: () => service.getState(),
                check: async () => {
                    updateScreenRequested = true;
                    updateScreenDismissed = false;
                    await service.check();
                },
            };
        },
        screenOwns: (sender) => updateScreen?.owns(sender) === true,
        later: () => {
            updateScreenDismissed = true;
            updateScreenRequested = false;
            closeUpdateScreen();
        },
        action: () => {
            const service = updateService;
            if (!service) return;
            if (updateScreenAction === 'release') {
                closeUpdateScreen();
                void shell.openExternal(service.getState().releaseUrl).catch(console.error);
                return;
            }
            updateScreenRequested = true;
            updateScreenDismissed = false;
            void service.check();
        },
        openExternal: (url) => shell.openExternal(url),
        openPath: (folder) => shell.openPath(folder),
        dataFolder: () => app.getPath('userData'),
    });
    updateService.start();
    shortcutService = new ShortcutService(mainWindow);
    shortcutService.attachToWebContents(contentView.webContents);
    shortcutService.attachToWebContents(headerView.webContents);
    if (sidebarView) shortcutService.attachToWebContents(sidebarView.webContents);
    playbackController = new PlaybackController(contentView.webContents);
    registerPageIpc(ipcMain, {
        trustedSite: isTrustedSoundCloudSender,
        store,
        diagnostics,
        playback,
        devMode,
        page: () => contentView.webContents,
        controller: () => playbackController,
        siteDictionary: getSiteDictionary,
        hiddenBlocksCss: hiddenBlocksCSS,
        settings: () => settingsManager,
        history: () => historyManager,
        presence: () => presenceService,
        webhooks: () => webhookService,
        previewPresence: sendPresencePreview,
        command: runPageCommand,
        setEffectsMode,
        setBeat: (value) => {
            const next = { ...normalizeAppearance(store.get('appearance')), beat: value };
            store.set('appearance', next);
            applyThemeToContent();
            const settings = settingsManager?.getView()?.webContents;
            if (settings && !settings.isDestroyed()) settings.send('appearance-beat-changed', value);
        },
        updateThumbar: (track) => {
            trayPopup?.push();
            island?.update();
            if (!thumbarService) return;
            thumbarService.updateThumbarButtons(mainWindow, track.isPlaying, track.isLiked);
            thumbarService.updateTrack(mainWindow, track, store.get('trackParserEnabled', true) === true, appTitle);
            iconicThumbnail?.update();
        },
    });
    waveJournal?.flush();
    waveJournal = new WaveJournal(path.join(app.getPath('userData'), 'wave'));
    // Журнал сигналов: как слушается каждый трек, из него потом учится подбор
    waveSignals?.flush();
    waveSignals = new WaveSignals(path.join(app.getPath('userData'), 'wave'), 3000, (from, to) => awayTracker.away(from, to), () => powerMonitor.getSystemIdleTime() * 1000);
    // Отметки волны («Не нравится», скрытые артисты, «Не сейчас», «Больше такого»): ставит страница, снимает и F1
    const exclusions = new WaveExclusions(path.join(app.getPath('userData'), 'wave'));
    waveExclusions = exclusions;
    // История прослушиваний: индекс поверх журнала сигналов, страница поверх сайта до его плеера
    historyManager?.dispose();
    // Перед чтением журнала и копией профиля буферы главного процесса ложатся на диск. Сигналы, ждущие метки простоя,
    // остаются в памяти до своей минуты и попадут в следующее чтение
    const library = new LibraryService(path.join(app.getPath('userData'), 'wave'), () => {
        waveSignals?.writeSettled();
        waveJournal?.flush();
    });
    listeningLibrary = library;
    // Подборки дня: снимок собирает страница, main хранит его до полуночи и подсказывает, что звучало за 30 дней
    const shelf = new WaveShelf(path.join(app.getPath('userData'), 'wave'));
    registerWaveIpc(ipcMain, {
        trustedSite: isTrustedSoundCloudSender,
        trustedLocal: isTrustedLocalSender,
        store,
        diagnostics,
        journal: () => waveJournal,
        signals: () => waveSignals,
        exclusions,
        library,
        shelf,
        settingsView: () => settingsManager?.getView()?.webContents,
        page: () => contentView.webContents,
        applySettingChange,
    });
    // Красная полоса на значке в панели задач: в самом ролике никаких меток записи нет
    let clipRecording = false;
    function setClipRecording(on: boolean): void {
        clipRecording = on;
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setProgressBar(on ? 1 : -1, on ? { mode: 'error' } : undefined);
        // Запись снимает экран: страница не должна замедляться, когда окно перекрыто или без фокуса
        // Не должно мешать записи: сбой здесь только значит, что страница может притормаживать
        try {
            if (contentView && !webContentsGone(contentView)) contentView.webContents.setBackgroundThrottling(!on);
        } catch (error) {
            console.warn('Фон страницы не переключён на время записи:', error instanceof Error ? error.name : 'Error');
        }
    }
    // Страница перезагрузилась или упала посреди записи: её 'off' уже не придёт, и без этого красная полоса на значке
    // и страница без замедления в фоне оставались до следующей записи
    const endClipRecording = (): void => {
        clipGrant.disarm();
        if (clipRecording) setClipRecording(false);
    };
    contentView.webContents.on('did-navigate', endClipRecording);
    contentView.webContents.on('render-process-gone', endClipRecording);
    registerClipIpc(ipcMain, {
        trustedSite: isTrustedSoundCloudSender,
        grant: clipGrant,
        videosDir: () => app.getPath('videos'),
        mkdir: async (dir) => void (await fsPromises.mkdir(dir, { recursive: true })),
        write: (file, data) => fsPromises.writeFile(file, data),
        reveal: (file) => shell.showItemInFolder(file),
        recording: setClipRecording,
        failed: (reason) => diagnostics.record('clip.record-failed', { reason }),
        now: () => Date.now(),
    });
    // «Джем» (2.12.0): клиент комнаты живёт в main, страница сайта получает события через webContents.send
    const jamClient = new JamClient({
        connect: (url) => new WebSocket(url) as unknown as JamSocket,
        post: async (url) => {
            const response = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(10000) });
            return { status: response.status, body: await response.json().catch(() => null) };
        },
        now: () => Date.now(),
        random: () => Math.random(),
        timers: { set: (fn, ms) => setTimeout(fn, ms), clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) },
        // Комната помнится на диске (в main: токен хозяина на страницу не отдаётся) и поднимается при запуске
        saved: { load: () => store.get('jamSession', null), save: (value) => (value ? store.set('jamSession', value) : store.delete('jamSession')) },
        reachable: async (httpBase) => (await fetch(httpBase + '/', { signal: AbortSignal.timeout(8000) })).ok,
        // Постоянный id установки: перезаход после выхода или перезапуска вытесняет прежнее соединение, а не множит слушателя
        identity: { load: () => store.get('jamClientId', ''), save: (cid) => store.set('jamClientId', cid) },
    }, (event) => {
        if (contentView && !webContentsGone(contentView)) contentView.webContents.send('jam:event', event);
        // Метка LIVE у «Джема» в левой панели горит, пока комната открыта
        if (event.type === 'status') {
            const live = event.status !== 'idle';
            if (live !== sidebarFlags.jamLive) {
                sidebarFlags.jamLive = live;
                pushSidebar();
            }
        }
    });
    // Закрытие приложения не выход из комнаты: запись остаётся, при запуске клиент вернётся
    app.once('before-quit', () => { try { jamClient.suspend(); } catch (error) { console.warn('Выход: комната не приостановлена', error); } });
    registerJamIpc(ipcMain, { trustedSite: isTrustedSoundCloudSender, client: jamClient, setting: () => store.get('jamServer', ''), clipboard });
    const jamBase = jamServerOf(store.get('jamServer', ''));
    if (jamBase) jamClient.restore(jamBase);
    // Полный трек вместо отрывка Go+: ищет YouTube через yt-dlp, работает только с yt-cookies.txt в папке данных
    const fullTracks = new FullTrackService({
        dataDir: app.getPath('userData'),
        nodePath: process.execPath,
        download: async (url) => {
            const response = await net.fetch(url, { signal: AbortSignal.timeout(120000) });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return Buffer.from(await response.arrayBuffer());
        },
    });
    const sendYoutubeStatus = (): void => {
        const view = settingsManager?.getView()?.webContents;
        if (view && !view.isDestroyed()) view.send('youtube-status-changed', fullTracks.status());
    };
    const saveYoutubeCookies = (raw: string): { ok: true; count: number } | { ok: false; reason: 'empty' | 'format' | 'no-login' } => {
        const parsed = parseYoutubeCookies(raw);
        if (!parsed.ok) {
            diagnostics.record('fullTrack.login-failed', { reason: parsed.reason });
            return { ok: false, reason: parsed.reason };
        }
        const file = path.join(app.getPath('userData'), 'yt-cookies.txt');
        writeFileSync(file + '.part', parsed.text, { mode: 0o600 });
        renameSync(file + '.part', file);
        fullTracks.unblock();
        diagnostics.record('fullTrack.login-done', { cookies: parsed.cookies.length });
        sendYoutubeStatus();
        return { ok: true, count: parsed.cookies.length };
    };
    // Подключение YouTube (services/youtubeCookies.ts): из браузера (yt-dlp), из файла cookies.txt/JSON или из буфера обмена
    let youtubeLoginOpen = false;
    const startYoutubeLogin = async (): Promise<void> => {
        if (youtubeLoginOpen) return;
        youtubeLoginOpen = true;
        const t = (key: TranslationKeys): string => translationService.translate(key);
        const ask = async (message: string, detail: string, buttons: string[]): Promise<number> => {
            const options = { type: 'info' as const, title: t('youtubeLoginTitle'), message, detail, buttons, defaultId: 0, cancelId: buttons.length - 1, noLink: true };
            const result = mainWindow && !mainWindow.isDestroyed() ? await dialog.showMessageBox(mainWindow, options) : await dialog.showMessageBox(options);
            return result.response;
        };
        try {
            showMainWindow();
            const buttons = [t('youtubeLoginOpen'), t('browserLoginExtension'), t('youtubeLoginPaste'), t('browserLoginCancel')];
            for (let round = 0; round < 12; round++) {
                const choice = await ask(t('youtubeLoginMessage'), t('youtubeLoginDetail'), buttons);
                if (choice === 0) await shell.openExternal(YOUTUBE_URL).catch(() => undefined);
                else if (choice === 1) await shell.openExternal(COOKIE_EDITOR_URL).catch(() => undefined);
                else if (choice === 2) {
                    const saved = saveYoutubeCookies(clipboard.readText());
                    if (!saved.ok) {
                        await ask(t(saved.reason === 'no-login' ? 'youtubeLoginNoLogin' : 'youtubeLoginBadFormat'), '', ['OK']);
                        continue;
                    }
                    queueToastNotification(t('youtubeLoginDone'));
                    return;
                } else return;
            }
        } catch (error) {
            console.error('Подключение YouTube:', error);
        } finally {
            youtubeLoginOpen = false;
        }
    };
    // YouTube попросил войти: системное уведомление, клик открывает настройки волны с кнопками подключения
    const askYoutubeLogin = (): void => {
        const t = (key: TranslationKeys): string => translationService.translate(key);
        sendYoutubeStatus();
        if (!Notification.isSupported()) {
            queueToastNotification(t('fullTrackBlocked'));
            return;
        }
        const note = new Notification({ title: t('youtubeLoginTitle'), body: t('youtubeLoginNotify') });
        note.on('click', () => {
            showMainWindow();
            settingsManager?.open('wave');
        });
        note.show();
    };
    ipcMain.removeHandler('youtube:status');
    ipcMain.handle('youtube:status', (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        return fullTracks.status();
    });
    ipcMain.removeHandler('youtube:import-browser');
    ipcMain.handle('youtube:import-browser', async (event, browser: unknown) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        const name = typeof browser === 'string' ? (COOKIE_BROWSERS.find((item) => item === browser) ?? null) : null;
        if (!name) return { ok: false, reason: 'invalid-browser' };
        const exported = await fullTracks.exportCookiesFromBrowser(name, { closeIfLocked: false });
        if (!exported.ok) return exported;
        const saved = saveYoutubeCookies(exported.text);
        if (!saved.ok) return saved;
        queueToastNotification(translationService.translate('youtubeLoginDone'));
        return { ok: true, count: saved.count, restarted: exported.restarted, status: fullTracks.status() };
    });
    ipcMain.removeHandler('youtube:import-file');
    ipcMain.handle('youtube:import-file', async (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        const options = {
            defaultPath: app.getPath('downloads'),
            properties: ['openFile' as const],
            filters: [{ name: 'Cookies (txt, json)', extensions: ['txt', 'json'] }],
        };
        const picked = mainWindow && !mainWindow.isDestroyed() ? await dialog.showOpenDialog(mainWindow, options) : await dialog.showOpenDialog(options);
        if (picked.canceled || !picked.filePaths[0]) return { ok: false, reason: 'canceled' };
        try {
            const raw = readFileSync(picked.filePaths[0], 'utf8');
            const saved = saveYoutubeCookies(raw);
            if (!saved.ok) return saved;
            queueToastNotification(translationService.translate('youtubeLoginDone'));
            return { ok: true, count: saved.count, status: fullTracks.status() };
        } catch {
            return { ok: false, reason: 'read-failed' };
        }
    });
    ipcMain.removeHandler('youtube:import-clipboard');
    ipcMain.handle('youtube:import-clipboard', (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        const saved = saveYoutubeCookies(clipboard.readText());
        if (!saved.ok) return saved;
        queueToastNotification(translationService.translate('youtubeLoginDone'));
        return { ok: true, count: saved.count, status: fullTracks.status() };
    });
    void startYoutubeLogin;
    let lastMissingYtNote = 0;
    ipcMain.removeHandler('soundcloud:full-track');
    ipcMain.handle('soundcloud:full-track', async (event, input: unknown) => {
        if (!isTrustedSoundCloudSender(event) || !input || typeof input !== 'object') return null;
        const value = input as Record<string, unknown>;
        const title = typeof value.title === 'string' ? value.title.slice(0, 300) : '';
        const uploader = typeof value.uploader === 'string' ? value.uploader.slice(0, 120) : '';
        const durationMs = typeof value.durationMs === 'number' && Number.isFinite(value.durationMs) ? Math.max(0, Math.min(value.durationMs, 3600000)) : 0;
        if (!fullTracks.enabled()) {
            if (process.platform === 'win32' && Date.now() - lastMissingYtNote > 30 * 60_000) {
                lastMissingYtNote = Date.now();
                diagnostics.record('fullTrack.missing-cookies');
                askYoutubeLogin();
            }
            return null;
        }
        const found = await fullTracks.resolve({ title, uploader, durationMs });
        if (fullTracks.takeBotWarning()) {
            diagnostics.record('fullTrack.blocked', { reason: 'youtube-bot-check' });
            askYoutubeLogin();
        }
        return found ? { url: found.url } : null;
    });
    ipcMain.removeHandler('soundcloud:lyrics');
    ipcMain.handle('soundcloud:lyrics', async (event, input: unknown) => {
        if (!isTrustedSoundCloudSender(event) || !input || typeof input !== 'object') return null;
        const value = input as Record<string, unknown>;
        const title = typeof value.title === 'string' ? value.title.slice(0, 300) : '';
        const uploader = typeof value.uploader === 'string' ? value.uploader.slice(0, 120) : '';
        const durationMs = typeof value.durationMs === 'number' && Number.isFinite(value.durationMs) ? Math.max(0, Math.min(value.durationMs, 3600000)) : 0;
        if (!title) return null;
        return lookupLyrics(title, uploader, durationMs);
    });
    // «Волна по описанию»: план запроса, настройки модели в F1 и «Без русского» из блока. Запрос к модели идёт через
    // сеть Electron: прокси клиента действует и на него
    registerVibeIpc(ipcMain, {
        trustedSite: isTrustedSoundCloudSender,
        trustedLocal: isTrustedLocalSender,
        store,
        secrets: safeStorage,
        fetcher: ((url, init) => net.fetch(url, init)) as FetchLike,
        getJson: async (url) => {
            const response = await net.fetch(url, { signal: AbortSignal.timeout(6000) });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response.json();
        },
        applySettingChange,
        notifyPage: () => {
            if (contentView && !webContentsGone(contentView))
                void contentView.webContents.executeJavaScript('window.__scVibeStatus && window.__scVibeStatus()').catch(console.error);
        },
    });
    // Пятничный радар: расписание здесь, сбор каталога на странице сайта, выпуск считает и пишет worker
    radarScheduler?.stop();
    const radarPage = async (script: string): Promise<unknown> =>
        contentView && !webContentsGone(contentView) ? contentView.webContents.executeJavaScript(script) as Promise<unknown> : null;
    radarScheduler = createRadarScheduler({ store, library, diagnostics, online: () => net.isOnline(), page: radarPage });
    radarScheduler.start();
    registerRadarIpc(ipcMain, { trustedSite: isTrustedSoundCloudSender, store, library, diagnostics, scheduler: () => radarScheduler });
    registerLibraryIpc(ipcMain, { trustedSite: isTrustedSoundCloudSender, library });
    // «Скачать» в меню правого клика: файл пишется после выбора места, ход на значке панели задач
    registerDownloadIpc(ipcMain, {
        trustedSite: isTrustedSoundCloudSender,
        fetch: (url, signal) => fetch(url, { redirect: 'follow', signal }) as unknown as Promise<DownloadResponse>,
        saveDialog: (options) => dialog.showSaveDialog(mainWindow, options),
        downloadsFolder: () => app.getPath('downloads'),
        mkdir: async (dir) => void (await fsPromises.mkdir(dir, { recursive: true })),
        exists: (file) => fsPromises.access(file).then(() => true, () => false),
        open: async (file) => {
            const handle = await fsPromises.open(file, 'w');
            return {
                write: async (chunk) => void (await handle.write(chunk)),
                close: () => handle.close(),
                discard: async () => {
                    await handle.close().catch(() => undefined);
                    await fsPromises.rm(file, { force: true });
                },
            };
        },
        progress: (value) => {
            if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setProgressBar(value === null ? -1 : value);
        },
        notify: queueToastNotification,
        reveal: (file) => shell.showItemInFolder(file),
        translate: (key) => translationService.translate(key),
    });
    historyManager = new HistoryManager(mainWindow, library, {
        site: () => (webContentsGone(contentView) ? null : contentView.webContents),
        fallbackUser: () => waveExclusions?.currentUser() ?? 0,
        language: appLanguage,
        reduceMotion: () => reduceMotionNow(),
        page: () => windowLayout().page,
        beforeOpen: () => {
            closeQueueDialog();
            if (settingsManager.getView()) settingsManager.toggle();
        },
        onState: (open) => {
            if (headerView && !webContentsGone(headerView)) headerView.webContents.send('history-state', open);
            pushSidebar();
        },
        restoreFocus: () => {
            if (!webContentsGone(contentView)) contentView.webContents.focus();
        },
        attach: (contents) => shortcutService.attachToWebContents(contents),
        recapSeen: () => {
            const seen = store.get('recapSeen');
            return typeof seen === 'string' ? seen : '';
        },
        setRecapSeen: (key) => store.set('recapSeen', key),
        onRecap: (pending) => {
            sidebarFlags.recap = pending;
            pushSidebar();
            pushUiState();
        },
    });
    clearInterval(recapTimer);
    recapTimer = setInterval(() => void historyManager?.checkRecap(), 30 * 60 * 1000);
    clearInterval(chromeTimer);
    chromeTimer = setInterval(() => probeSite(false), 30000);
    chromeTimer.unref();
    if (platform() === 'win32') {
        thumbarService = new ThumbarService(translationService, RESOURCES_PATH, playbackController, (fields) => diagnostics.record('thumbar.set', fields));
        mainWindow.on('show', () => {
            thumbarService.restore(mainWindow);
            iconicThumbnail?.restore();
        });
        startIconicThumbnail();
    }


    registerSettingsIpc(ipcMain, {
        trustedLocal: isTrustedLocalSender,
        settings: () => settingsManager,
        openExternal: (url) => shell.openExternal(url),
        saveDialog: (options) => dialog.showSaveDialog(mainWindow, options),
        downloadsFolder: () => app.getPath('downloads'),
        diagnostics,
        translate: (key) => translationService.translate(key),
        applySettingChange,
        playback,
        presence: () => presenceService,
    });

    registerSidebarIpc(ipcMain, {
        trustedLocal: isTrustedLocalSender,
        action: runSidebarAction,
        toggle: toggleSidebar,
        expand: expandSidebar,
        peekEnd: endPeek,
        peek: peekSidebar,
        state: sidebarState,
        texts: sidebarTexts,
    });

    setupWindowControls();

    initializeShortcuts();

    applyThemeToContent();

    // Резервная копия профиля: файл пишет и читает worker, диалоги и отметки ведёт backupIpc
    const backup = registerBackupIpc(ipcMain, {
        trustedLocal: isTrustedLocalSender,
        store,
        diagnostics,
        library,
        exclusions,
        journal: () => waveJournal,
        signals: () => waveSignals,
        history: () => historyManager,
        settingsView: () => settingsManager?.getView()?.webContents,
        page: () => contentView?.webContents ?? null,
        ask: radarPage,
        translate: (key) => translationService.translate(key),
        dialogs: {
            save: (options) => dialog.showSaveDialog(mainWindow, options),
            open: (options) => dialog.showOpenDialog(mainWindow, options),
        },
        documentsFolder: () => app.getPath('documents'),
        profilePath,
        about: { version: appVersion, build: String(buildInfo.build ?? '') },
        applySettingChange,
        reloadNeeded: () => pending.reload || pending.network,
    });
    clearTimeout(autoBackupTimer);
    autoBackupTimer = setTimeout(() => void backup.runAutoBackup().catch((error: unknown) => console.warn('Автокопия не выполнена', error)), AUTO_BACKUP_DELAY);
    autoBackupTimer.unref();


    // Configure session


    // Apply initial settings


    // Function to update navigation state in header
    function updateNavigationState() {
        if (headerView && headerView.webContents && contentView) {
            const state = {
                canGoBack: contentView.webContents.navigationHistory.canGoBack(),
                canGoForward: contentView.webContents.navigationHistory.canGoForward(),
            };
            headerView.webContents.send('navigation-state-changed', state);
        }
    }

    // Страница сменилась: кнопки «Назад» и «Вперёд», подсветка панели
    const onNavigated = (_event: unknown, url: string): void => {
        updateNavigationState();
        try {
            const path = new URL(url).pathname.replace(/\/+$/, '') || '/';
            if (path !== '/' && path !== '/discover') homeFocus = 'wave';
        } catch {
            homeFocus = 'wave';
        }
        pushSidebar();
        setTimeout(() => probeSite(false), 3000);
    };
    contentView.webContents.on('did-navigate', onNavigated);
    contentView.webContents.on('did-navigate-in-page', onNavigated);
    // Полный экран из режима «Для роликов» (requestFullscreen страницы): шапка прячется, страница на весь экран
    contentView.webContents.on('enter-html-full-screen', relayoutWindow);
    contentView.webContents.on('leave-html-full-screen', relayoutWindow);

    // Listen for page load events to manage refresh state
    contentView.webContents.on('did-start-loading', () => {
        if (headerView && headerView.webContents) {
            headerView.webContents.send('refresh-state-changed', true);
        }
    });

    contentView.webContents.on('did-stop-loading', () => {
        if (headerView && headerView.webContents) {
            headerView.webContents.send('refresh-state-changed', false);
        }
        updateNavigationState();
    });

    contentView.webContents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
        if (isMainFrame && code !== -3) diagnostics.record('page.load-failed', { errorCode: code });
        if (isMainFrame && code !== -3) queueToastNotification(translationService.translate('pageLoadFailed'));
        if (headerView && headerView.webContents) {
            headerView.webContents.send('refresh-state-changed', false);
        }
        updateNavigationState();
    });

    installRendererRecovery(contentView.webContents, {
        isQuitting: () => isQuitting,
        onCrash: () => {
            presenceService.clearActivity();
            playback.info = { title: '', author: '', artwork: '', elapsed: '', duration: '', isPlaying: false, isLiked: false, url: '', artistUrl: '' };
        },
        onRepeatedCrash: () => queueToastNotification(translationService.translate('playerCrashed')),
        online: () => net.isOnline(),
        pageHidden: () => !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || mainWindow.isMinimized(),
        // Окно в трее: сообщение внутри окна никто не увидит, поэтому одно системное уведомление
        onGaveUp: () => {
            const text = translationService.translate('pageGaveUp');
            queueToastNotification(text);
            const hidden = !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || mainWindow.isMinimized();
            if (hidden && Notification.isSupported()) new Notification({ title: appTitle, body: text }).show();
        },
    });

    // Track if this is initial load
    contentView.webContents.on('render-process-gone', (_event, details) => {
        diagnostics.record('renderer.gone', { reason: details.reason, exitCode: details.exitCode });
        diagnostics.flush();
    });
    contentView.webContents.on('unresponsive', () => diagnostics.record('renderer.unresponsive'));
    contentView.webContents.on('responsive', () => diagnostics.record('renderer.responsive'));
    let isInitialLoad = true;

    // Setup event handlers
    contentView.webContents.on('did-finish-load', async () => {
        // Волна и стили ставятся сразу после загрузки: заставке хватает полсекунды запаса
        if (introScreen) {
            const intro = introScreen;
            introScreen = null;
            setTimeout(() => intro.finish(), 500);
        }

        diagnostics.record('page.loaded');
        // Сайт знает пользователя не сразу после загрузки: сводка недели проверяется чуть позже
        setTimeout(() => void historyManager?.checkRecap(), 15000);
        // Новая страница проверит сайт заново через минуту: прежняя отметка в F1 могла устареть
        settingsManager?.setSiteState(null);

        // Show notification only on first load
        if (isInitialLoad) {
            notificationManager.show(translationService.translate('pressF1ToOpenSettings'));
            isInitialLoad = false;
        }

        // Update navigation state after page load
        updateNavigationState();

        // Ник, аватарка и непрочитанное берутся со страницы: сайт знает их не сразу после загрузки
        pushSidebar();
        for (const delay of [2500, 12000, 40000]) setTimeout(() => probeSite(!sidebarFlags.profile), delay);

        // Reinitialize after page load/refresh
        await reinitializeAfterPageLoad();
    });

    // Reinitialize everything after page load/refresh
    async function reinitializeAfterPageLoad() {
        try {
            // Reapply theme to content after page reload
            applyThemeToContent();

            // Inject audio monitoring script
            // Звук раньше всего остального: цепочка сайта собирается уже при нём
            await contentView.webContents.executeJavaScript(soundFxScript(soundFxOf(store.get('soundFx'))));
            await contentView.webContents.executeJavaScript(audioMonitorScript);
            await contentView.webContents.executeJavaScript(fullShuffleScript(store.get('fullShuffle', true) === true));
            // Плавность раньше волны: волна берёт у неё цвета обложек
            await contentView.webContents.executeJavaScript(pageMotionScript(reduceMotionNow()));
            await contentView.webContents.executeJavaScript(homePageScript());
            await contentView.webContents.executeJavaScript(waveScript(playback.playedThisRun, quietOptions(), store.get('waveNoRussian', false) === true));
            await contentView.webContents.executeJavaScript(playerAreaScript());
            // Поиск самого сайта виден только в Default: недавние запросы и вставленные ссылки. История раньше ссылок: стрелки и Enter
            // по пункту списка забирает она
            await contentView.webContents.executeJavaScript(searchHistoryScript(translationService.getLanguage()));
            await contentView.webContents.executeJavaScript(searchLinkScript());

            if (presenceService) {
                await presenceService.updatePresence(playback.info);
            }
        } catch (error) {
            console.error('Failed to reinitialize after page load:', error);
        }
    }

    // Смена из F1 и восстановление копии: запись в настройки и то, что должно поменяться сразу
    function applySettingChange(data: SettingChange): void {
        const key = data.key;
        if (key === 'proxyPassword') {
            try { proxyService.setPassword(data.value); pending.network = true; } catch (error) { queueToastNotification(error instanceof Error ? error.message : String(error)); }
            return;
        }
        store.set(key, data.value);
        if (key === WINTER_KEY) { store.set(WINTER_KEY, winterChoice(data.value === true, new Date())); applyThemeToContent(); } else if (key === 'reduceMotion') applyWinterHeader();
        if (key === ISLAND_KEY) {
            ensureIsland();
            island?.configure(islandSettings());
        }
        if (key === WINTER_KEY || key === 'reduceMotion' || key === 'effectsMode' || key === 'siteLanguage') island?.push();
        if (key.startsWith('proxy') || key === 'adBlocker') pending.network = true;
        // Новое расписание может сделать выпуск уже наступившим; повтор недели отсекает хранилище
        if (key === 'radarDay' || key === 'radarTime' || key === 'radarZone') radarScheduler?.wake(5000);
        if (key === 'siteLanguage') {
            pending.reload = true;
            applyAppLanguage();
            // F1 переключается сразу, статус обновлений тоже приходит на новом языке
            if (updateService) settingsManager.getView()?.webContents.send('update-state', updateService.getState());
        }

        console.log(key);

        if (key === 'displaySCSmallIcon') {
            displaySCSmallIcon = data.value;
            presenceService.updateDisplaySettings(displaySCSmallIcon);
        } else if (key === 'displayGithubLink') {
            presenceService.updateDisplaySettings(displaySCSmallIcon);
        } else if (key === 'displayButtons') {
            presenceService.updateDisplaySettings(displaySCSmallIcon, data.value);
        } else if (key === 'discordRichPresence') {
            // Статус включается и гаснет сразу, без кнопки применения
            if (data.value === true) void presenceService.updatePresence(playback.info).catch(console.error);
            else presenceService.clearActivity();
        } else if (key === 'autoUpdateEnabled') {
            updateService?.setEnabled(data.value);
        } else if (key === 'statusDisplayType') {
            presenceService.setStatusDisplayType(data.value as number);
        } else if (key === 'discordIncognito') {
            setDiscordIncognito(data.value === true, false);
        } else if (DISCORD_TEXT_KEYS.has(key)) {
            presenceService.refresh();
        } else if (key === 'minimizeToTray') {
            // Update tray behavior when setting changes
            if (data.value === false && tray) {
                // If minimize to tray is disabled, destroy the tray
                tray.destroy();
                tray = null;
                trayMenu = null;
            } else if (data.value === true && !tray) {
                // If minimize to tray is enabled, create the tray
                setupTray();
            }
        } else if (key === 'webhookEnabled') {
            webhookService.setEnabled(data.value);
        } else if (key === 'webhookUrl') {
            webhookService.setWebhookUrl(data.value);
        } else if (key === 'webhookTriggerPercentage') {
            webhookService.setTriggerPercentage(data.value);
        } else if (key === 'hidePromotions' || key === 'hideEventsNearYou' || key === 'hideArtistUpsells' || isHomeBlockKey(key)) {
            applyThemeToContent();
        } else if (key === 'fullShuffle') {
            void contentView.webContents.executeJavaScript(fullShuffleScript(data.value === true)).catch(console.error);
        } else if (key === 'reduceMotion') {
            void contentView.webContents.executeJavaScript(pageMotionScript(reduceMotionNow(data.value === true))).catch(console.error);
        } else if (key === 'effectsMode') {
            applyEffectsMode();
        } else if (key === 'appearance') {
            applyThemeToContent();
        } else if (key === 'uiMode' || key === 'uiScene' || key === 'vinylIdle' || isAddonKey(key)) {
            applyUiMode();
        } else if (key === 'waveNoRussian') {
            void contentView.webContents.executeJavaScript('window.__scWaveNoRussian && window.__scWaveNoRussian(' + (data.value === true) + ')').catch(console.error);
        } else if (key === 'quietEdges' || key === 'crossfade' || key === 'crossfadeSeconds') {
            void contentView.webContents.executeJavaScript(waveQuietScript(quietOptions())).catch(console.error);
        } else if (key === 'soundFx') {
            if (data.value.reverb) lastReverb = data.value.reverb;
            void contentView.webContents.executeJavaScript(soundFxScript(data.value)).catch(console.error);
        }
        // Предпросмотр карточки в F1 собирает main: шаблоны, стоп-листы, строка под ником, язык чисел
        if (key.startsWith('discord') || key.startsWith('display') || key === 'statusDisplayType' || key === 'trackParserEnabled' || key === 'siteLanguage') sendPresencePreview();
    }

    registerAccountsIpc(ipcMain, {
        trustedLocal: isTrustedLocalSender,
        trustedSite: isTrustedSoundCloudSender,
        store,
        app,
        page: () => contentView?.webContents ?? null,
        proxy: () => proxyService,
        adblock: () => adblockService,
        presence: () => presenceService,
        playback,
        pending,
        toast: queueToastNotification,
        settingsView: () => settingsManager?.getView()?.webContents,
    });
    try { await proxyService.apply(); } catch (error) {
        queueToastNotification(error instanceof Error ? error.message : String(error));
        settingsManager.toggle();
        return;
    }
    await adblockService.setEnabled(store.get('adBlocker') === true).catch((error: unknown) => {
        console.error('Блокировщик рекламы не загрузился:', error);
        queueToastNotification(translationService.translate('adBlockFailed'));
    });
    await contentView.webContents.loadURL('https://soundcloud.com/discover').catch((error: unknown) => console.error('Не удалось загрузить SoundCloud:', error));
    focusTopView();
    // Клиент запущен ссылкой из Discord: трек откроется, когда сайт будет готов
    const startLink = parseOpenLink(process.argv);
    if (startLink) openTrackLink(startLink);
}



const viewStyles = new ViewStyles();
function hiddenBlocksCSS(): string {
    return [
        homeBlocksCss((key) => homeBlockShown(key, currentUiMode(), currentAddons(), (k) => store.get(k))),
        HOME_SHELF_CSS,
        store.get('hideArtistUpsells', true) ? ARTIST_TOOLS_CSS : '',
        // Шапка сайта на месте, но без Go+, входа для артистов и загрузки
        '.header .header__fanUpsell,.header .header__forArtistsButton,.header .header__soundInput{display:none!important}',
        store.get('hidePromotions', true) ? '.banner.m-promotion,.banner.m-get_heard,.announcementBanner,[class*="nnouncementBanner"],[class*="nnouncement_banner"]{display:none!important}' : '',
        store.get('hideEventsNearYou', true) ? '.velvetCakeModule{display:none!important}' : '',
        store.get('hideArtistUpsells', true) ? '.creatorSubscriptionsButton.header__creatorUpsell,.artistConnectItem.m-upsellNextPro,.dropdownMenu [href*="checkout.soundcloud.com"],.spotlight:has(.spotlight__upsellBanner),.spotlight__upsellBanner,.spotlight__upsellCTA,.sidebarContent:has(.velvetCakeIframe),.artistConnectContainer .tileGallery__sliderPeekForward,.artistConnectContainer .tileGallery__sliderPeekBackward,.MuiBox-root:has(a[href*="getstarted/fan-support"]){display:none!important}' : '',
    ].join('\n');
}
function currentUiMode(): UiMode {
    return normalizeUiMode(store.get('uiMode'));
}
function currentUiScene(): UiScene {
    return normalizeUiScene(store.get('uiScene'));
}
function currentAddons(): Addons {
    return readAddons((key) => store.get(key));
}
// Фон окна и видов до первого кадра: в Default чистый чёрный
function viewBackground(): string {
    if (currentUiMode() === 'default') return '#000000';
    return currentUiScene() === 'vinyl' ? '#050505' : '#070a12';
}
const sidebarBackground = (): string => (currentUiMode() === 'default' || currentUiScene() === 'vinyl' ? viewBackground() : '#0b1020');
function uiState(): UiState {
    const addons = currentAddons();
    return { mode: currentUiMode(), scene: currentUiScene(), addonHeader: addons.addonHeader, addonIsland: addons.addonIsland, sidebar: sidebarShown(), recap: sidebarFlags.recap };
}
function pushUiState(): void {
    for (const page of [headerView?.webContents, settingsManager?.getView()?.webContents]) {
        if (page && !page.isDestroyed()) page.send('ui-mode-changed', uiState());
    }
}
// Вид, сцена и добавки Default применяются сразу, без перезагрузки
function applyUiMode(): void {
    const background = viewBackground();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setBackgroundColor(background);
    if (headerView && !webContentsGone(headerView)) headerView.setBackgroundColor(background);
    if (contentView && !webContentsGone(contentView)) contentView.setBackgroundColor(background);
    sidebarPeek = false;
    syncSidebar();
    if (sidebarView && !webContentsGone(sidebarView)) sidebarView.setBackgroundColor(sidebarBackground());
    relayoutWindow();
    pushSidebar();
    applyThemeToContent();
    // Зимнее убранство шапки гаснет и тогда, когда страницы сайта ещё нет
    applyWinterHeader();
    if (contentView && !webContentsGone(contentView)) {
        void contentView.webContents.executeJavaScript(pageMotionScript(reduceMotionNow())).catch(console.error);
    }
    ensureIsland();
    island?.configure(islandSettings());
    pushUiState();
}
function setUiMode(mode: UiMode): void {
    if (currentUiMode() === mode) return;
    store.set('uiMode', mode);
    applyUiMode();
}
function toggleCommandBar(): void {
    if (!contentView || webContentsGone(contentView)) return;
    closeOverlays();
    contentView.webContents.focus();
    void contentView.webContents.executeJavaScript('window.__scCommandBar?.toggle()').catch(console.error);
}
/** Сила реверба, к которой вернёт кнопка: до перезапуска помнится последняя */
let lastReverb = SOUND_REVERB;
/** Команды из строки Ctrl+K: то же, что кнопки шапки, F1 и меню */
function runPageCommand(name: PageCommand): void {
    switch (name) {
        case 'settings': settingsManager?.toggle(); return;
        case 'history': toggleHistory(); return;
        case 'jam': openJam(); return;
        case 'kolkhoz':
            void contentView.webContents.executeJavaScript(BRAINROT_SCRIPT).catch((error: unknown) => console.warn('Пасхалка не запустилась:', error));
            return;
        case 'sound': settingsManager?.open('music'); return;
        // Страница уже переключила звук сама, здесь он запоминается. Прошлая сила реверба у неё и у нас одна
        case 'reverb-on':
        case 'reverb-off': {
            const saved = soundFxOf(store.get('soundFx'));
            if (saved.reverb) lastReverb = saved.reverb;
            store.set('soundFx', { ...saved, reverb: name === 'reverb-on' ? lastReverb : 0 });
            return;
        }
        case 'look-default': setUiMode('default'); return;
        case 'look-custom': setUiMode('custom'); return;
        case 'island': {
            // В Default остров это добавка, в Deluxe свой выключатель
            if (currentUiMode() === 'default') store.set('addonIsland', !currentAddons().addonIsland);
            else {
                const saved = normalizeIsland(store.get(ISLAND_KEY));
                store.set(ISLAND_KEY, { ...saved, enabled: !saved.enabled });
            }
            ensureIsland();
            island?.configure(islandSettings());
            const view = settingsManager?.getView();
            if (view && !webContentsGone(view)) view.webContents.send('island-changed', normalizeIsland(store.get(ISLAND_KEY)));
            pushUiState();
            return;
        }
        case 'updates': {
            // Проверка выключена или это версия разработчика: причина написана в настройках
            const state = updateService?.getState();
            if (!state || state.mode === 'dev' || !state.enabled) {
                settingsManager?.open('general');
                return;
            }
            updateScreenRequested = true;
            updateScreenDismissed = false;
            void updateService?.check().catch(console.error);
            return;
        }
    }
}
function currentEffectsMode() {
    return normalizeEffectsMode(store.get('effectsMode'));
}
// Новогодняя тема: сама с 15 декабря по 14 января, выбор из F1 запоминается
const winterHeader = createWinterHeader();
// Снег без фокуса идёт редкими кадрами, а на заблокированном экране и в долгом простое системы стоит совсем
let screenLocked = false;
function applyWinterStill(): void {
    if (!contentView || webContentsGone(contentView)) return;
    let idle: number;
    try {
        idle = powerMonitor.getSystemIdleTime();
    } catch {
        idle = 0;
    }
    const focused = !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused();
    void contentView.webContents.executeJavaScript(winterStillScript(winterStill(screenLocked, idle, focused))).catch(() => undefined);
}
function winterOn(): boolean {
    // В Default зимы нет ни на странице, ни в шапке; сохранённый выбор не меняется
    return currentUiMode() === 'custom' && winterEnabled(store.get(WINTER_KEY), new Date());
}
function applyWinterHeader(): void {
    const animated = currentEffectsMode() === 'full' && store.get('reduceMotion', false) !== true;
    // «Пластинка» без гирлянды в шапке: от зимы там остаётся тихий снег на странице
    void winterHeader.apply(headerView?.webContents, winterOn() && currentUiScene() !== 'vinyl' ? winterHeaderCss(animated) : '');
}
function currentAppearance() {
    return uiModeAppearance(effectiveAppearance(store.get('appearance'), currentEffectsMode()), currentUiMode());
}
function reduceMotionNow(flag: boolean = store.get('reduceMotion', false) === true): boolean {
    // Режим эффектов относится к Deluxe: в Default решает только «Меньше анимаций»
    return currentUiMode() === 'default' ? flag : effectiveReduceMotion(flag, currentEffectsMode());
}
// Режим применяется сразу, без перезагрузки: фон, стекло и анимации сайта
function applyEffectsMode(): void {
    applyThemeToContent();
    if (contentView && !webContentsGone(contentView)) {
        void contentView.webContents.executeJavaScript(pageMotionScript(reduceMotionNow())).catch(console.error);
    }
}
// Смена режима эффектов из кнопки эффектов в плеере страницы
function setEffectsMode(mode: EffectsMode): void {
    if (currentEffectsMode() === mode) return;
    store.set('effectsMode', mode);
    applyEffectsMode();
    const settings = settingsManager?.getView()?.webContents;
    if (settings && !settings.isDestroyed()) settings.send('effects-mode-changed', mode);
}
function applyThemeToContent() {
    if (!contentView || webContentsGone(contentView)) return;
    const mode = currentUiMode();
    const plain = mode === 'default';
    const vinyl = !plain && currentUiScene() === 'vinyl';
    // Стандартные свойства: ::-webkit-scrollbar рисуется главным потоком и отстаёт от прокрутки.
    const scrollbar = 'html{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) rgba(255,255,255,.05)}';
    const css = (plain ? [
        // Default: обычный SoundCloud на чистом чёрном и только добавленные блоки
        ':root{--background-base:#000;--background-surface:#0f0f0f;--text-base:#ffffff;}',
        scrollbar,
        hiddenBlocksCSS(),
        NARROW_CSS,
        defaultSkinCss(currentAddons()),
        commandBarCss(),
        crateCss(),
    ] : [
        ':root{--background-base:#121212;--background-surface:#212121;--text-base:#ffffff;}',
        scrollbar,
        hiddenBlocksCSS(),
        NARROW_CSS,
        // Оформление: стекло, скругления и прозрачный фон сайта под переливами
        appearanceCss(currentAppearance()),
        // Сцена раньше режима эффектов: «облегчённо» и «без эффектов» гасят и её
        sceneCss(currentUiScene()),
        vinyl ? vinylDeckCss() : '',
        vinyl ? vinylMovesCss() : '',
        effectsModeCss(currentEffectsMode()),
        winterPageCss(winterOn(), { mode: currentEffectsMode(), keepFramesUnfocused: currentAppearance().keepFramesUnfocused }),
        commandBarCss(),
        crateCss(),
    ]).join('\n');
    applyWinterHeader();
    // До первой загрузки сайта страницы нет: стили и скрипты всё равно пропали бы, их ставит did-finish-load
    if (contentView.webContents.getURL()) {
        contentView.webContents.send('soundcloud:early-blocks', hiddenBlocksCSS());
        void viewStyles.apply(contentView.webContents, css).catch(console.error);
        void contentView.webContents.executeJavaScript('for(const n of [document.documentElement,document.body]){n.classList.remove("theme-light");n.classList.add("theme-dark")}').catch(console.error);
        void contentView.webContents.executeJavaScript(pageFeaturesScript(store.get('hideArtistUpsells', true) === true)).catch(console.error);
        // Переливы WebGL за сайтом: ставятся или обновляются без перезагрузки
        void contentView.webContents.executeJavaScript(auroraScript(currentAppearance(), plain ? 'off' : currentEffectsMode())).catch(console.error);
        void contentView.webContents.executeJavaScript(uiScenePageScript(mode, currentUiScene())).catch(console.error);
        void contentView.webContents.executeJavaScript(vinylDeckScript(vinyl, { idle: store.get('vinylIdle', true) === true })).catch(console.error);
        void contentView.webContents.executeJavaScript(vinylMovesScript(vinyl)).catch(console.error);
        void contentView.webContents.executeJavaScript(winterPageScript(winterOn())).catch(console.error);
        void contentView.webContents.executeJavaScript(commandBarScript(homeBlockShown('homeWave', mode, currentAddons(), (key) => store.get(key)))).catch(console.error);
        void contentView.webContents.executeJavaScript(crateScript()).catch(console.error);
    }
}

function initializeShortcuts() {
    if (!mainWindow || !contentView || !settingsManager) return;

    shortcutService.register('openSettings', 'F1', 'Open Settings', () => settingsManager.toggle());
    shortcutService.register('commandBar', 'CommandOrControl+K', 'Command Bar', toggleCommandBar);
    shortcutService.register('openHistory', 'CommandOrControl+H', 'Listening History', () => toggleHistory());
    // Как окно инкогнито в Chrome
    shortcutService.register('discordIncognito', 'CommandOrControl+Shift+N', 'Discord Incognito', () =>
        setDiscordIncognito(store.get('discordIncognito', false) !== true, true),
    );
    // Волна: лайк, «Не сейчас», «Больше такого», «Встряхнуть» для играющего трека. Ctrl+F, N, B и P заняты переходами
    const waveKey = (action: string) => () => {
        if (contentView && !webContentsGone(contentView))
            void contentView.webContents.executeJavaScript('window.__scWaveKey ? window.__scWaveKey(' + JSON.stringify(action) + ') : false').catch(console.error);
    };
    shortcutService.register('waveLike', 'CommandOrControl+L', 'Like', waveKey('like'));
    shortcutService.register('waveLater', 'CommandOrControl+D', 'Not now', waveKey('later'));
    shortcutService.register('waveMore', 'CommandOrControl+M', 'More like this', waveKey('more'));
    shortcutService.register('waveShake', 'CommandOrControl+S', 'Shake up', waveKey('shake'));
    shortcutService.register('waveDrop', 'CommandOrControl+J', 'Jump to the drop', waveKey('drop'));

    if (devMode) {
        shortcutService.register('devTools', 'F12', 'Open Developer Tools', () => {
            if (contentView) contentView.webContents.openDevTools();
        });
    }

    shortcutService.register('zoomIn', 'CommandOrControl+=', 'Zoom In', () => {
        if (!contentView) return;
        const zoomLevel = contentView.webContents.getZoomLevel();
        contentView.webContents.setZoomLevel(Math.min(zoomLevel + 1, 9));
    });

    shortcutService.register('zoomOut', 'CommandOrControl+-', 'Zoom Out', () => {
        if (!contentView) return;
        const zoomLevel = contentView.webContents.getZoomLevel();
        contentView.webContents.setZoomLevel(Math.max(zoomLevel - 1, -9));
    });

    shortcutService.register('zoomReset', 'CommandOrControl+0', 'Reset Zoom', () => {
        if (contentView) contentView.webContents.setZoomLevel(0);
    });

    shortcutService.register('goBack', 'CommandOrControl+B', 'Go Back', navigateBack);

    shortcutService.register('goBackAlt', 'CommandOrControl+P', 'Go Back (Alternative)', navigateBack);

    shortcutService.register('goForward', 'CommandOrControl+F', 'Go Forward', () => {
        if (contentView && contentView.webContents.navigationHistory.canGoForward()) {
            contentView.webContents.navigationHistory.goForward();
        }
    });

    shortcutService.register('goForwardAlt', 'CommandOrControl+N', 'Go Forward (Alternative)', () => {
        if (contentView && contentView.webContents.navigationHistory.canGoForward()) {
            contentView.webContents.navigationHistory.goForward();
        }
    });

    shortcutService.register('browserLogin', 'CommandOrControl+Shift+L', 'Sign in via browser', () => void startBrowserLogin());

    shortcutService.register('refresh', 'CommandOrControl+R', 'Refresh Page', () => {
        if (contentView) {
            if (headerView && headerView.webContents) {
                headerView.webContents.send('refresh-state-changed', true);
            }
            contentView.webContents.reload();
        }
    });

    console.log(`Initialized ${shortcutService.count} keyboard shortcuts`);
}

// app lifecycle handlers
app.on('ready', init);

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Клик по значку в доке macOS: закрытое (спрятанное) окно возвращается. Второй init не нужен и опасен: обработчики IPC
// уже зарегистрированы, а повторный ipcMain.handle бросает исключение
app.on('activate', function () {
    if (mainWindow && !mainWindow.isDestroyed()) showMainWindow();
});

// До закрытия окон: страница отдаёт сессию и последнее прослушивание (её pagehide приходит уже после записи журнала),
// затем закрывается база. Повторные запросы на выход ждут вместе с первым
const quitSequence = createQuitSequence([
    {
        name: 'последнее прослушивание',
        needed: () => !!waveSignals && !!contentView && !webContentsGone(contentView),
        run: async () => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            const late = new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('Страница не ответила')), PAGE_LIMIT); });
            try {
                const out = await Promise.race([contentView.webContents.executeJavaScript(pageFarewellScript()) as Promise<unknown>, late]) as
                    { failed?: unknown; taken?: { userId?: unknown; signals?: unknown } | null } | null;
                if (out?.failed) console.warn('Выход: сессия плеера не сохранена:', out.failed);
                if (out?.taken) waveSignals?.add(out.taken.userId, out.taken.signals);
            } finally {
                clearTimeout(timer);
            }
        },
    },
    {
        name: 'библиотека',
        needed: () => !!listeningLibrary,
        run: async () => {
            try { waveSignals?.flush(); } catch (error) { console.warn('Выход: сигналы волны не записаны', error); }
            await listeningLibrary?.close();
        },
    },
], () => app.quit());
app.on('before-quit', (event) => {
    try {
        radarScheduler?.stop();
        clearInterval(recapTimer);
        clearInterval(chromeTimer);
        clearTimeout(autoBackupTimer);
    } catch (error) {
        console.warn('Выход: таймеры не остановлены', error);
    }
    if (!quitSequence(event)) return;
    isQuitting = true;
    // Каждый шаг в своей защите: сбой одного (например, вид уже снят после падения отрисовки) не должен ни показать окно
    // ошибки при выходе, ни оставить остальные службы незакрытыми
    const steps: Array<[string, () => unknown]> = [
        ['таймеры', () => { clearInterval(diagnosticTimer); clearInterval(memoryGuardTimer); clearInterval(awayTimer); }],
        ['присутствие', () => presenceService?.dispose()],
        ['прокси', () => proxyService?.dispose()],
        ['блокировщик', () => adblockService?.dispose()],
        ['вебхуки', () => webhookService?.dispose()],
        ['журнал волны', () => waveJournal?.flush()],
        ['сигналы волны', () => waveSignals?.flush()],
        ['обновления', () => updateService?.dispose()],
        ['настройки', () => settingsManager?.dispose()],
        ['остров', () => { const closing = island; island = null; closing?.dispose(); }],
        ['история', () => historyManager?.dispose()],
        ['уведомления', () => notificationManager?.dispose()],
        ['горячие клавиши', () => shortcutService?.destroy()],
        ['трей', () => { const closing = tray; tray = null; if (closing && !closing.isDestroyed()) closing.destroy(); }],
    ];
    for (const [name, step] of steps) {
        try {
            const result = step();
            if (result instanceof Promise) result.catch((error: unknown) => console.warn(`Выход: «${name}» не закрыто`, error));
        } catch (error) {
            console.warn(`Выход: «${name}» не закрыто`, error);
        }
    }
});

app.on('will-quit', () => {
    const steps: Array<[string, () => unknown]> = [
        ['флаг GPU', () => store.set('gpuCompatibilityRunning', false)],
        ['таймеры', () => { clearInterval(diagnosticTimer); clearInterval(memoryGuardTimer); }],
        ['замер цикла', () => loopDelay.disable()],
        ['журнал', () => diagnostics.close()],
        // Сигналы, которые страница успела дослать после before-quit
        ['сигналы волны', () => waveSignals?.flush()],
        ['трей', () => { const closing = tray; tray = null; if (closing && !closing.isDestroyed()) closing.destroy(); }],
    ];
    for (const [name, step] of steps) {
        try { step(); } catch (error) { console.warn(`Выход: «${name}» не закрыто`, error); }
    }
});

// Куда ведёт короткая ссылка: заголовок перенаправления без самого перехода. fetch Electron при ручном перенаправлении падает
// с «Redirect was cancelled», поэтому net.request с событием redirect. Сессия сайта: запрос идёт через тот же прокси
function expandShortLink(url: string): Promise<string | null> {
    return new Promise((resolve) => {
        let done = false;
        const finish = (target: string | null): void => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve(target);
        };
        const request = net.request({ url, session: contentView.webContents.session, redirect: 'manual' });
        const timer = setTimeout(() => {
            finish(null);
            request.abort();
        }, 10000);
        request.on('redirect', (_status, _method, location) => {
            finish(shortLinkTarget(location));
            request.abort();
        });
        // Ответ без перенаправления: ссылки нет (404) или она ведёт не туда; тело не нужно
        request.on('response', () => {
            finish(null);
            request.abort();
        });
        request.on('error', (error) => {
            if (!done) console.warn('Короткая ссылка не раскрыта:', error);
            finish(null);
        });
        request.end();
    });
}

// Ссылка «открыть в клиенте» из карточки Discord: страница сайта включает трек, когда её модули найдены.
// До этого __scOpenTrack отвечает false или его ещё нет, тогда повтор раз в секунду, не дольше 30 секунд
let openLinkTimer: ReturnType<typeof setTimeout> | undefined;
let openLinkRequest = 0;
function openTrackLink(trackPath: string, attempt = 0, request = ++openLinkRequest): void {
    if (request !== openLinkRequest) return;
    clearTimeout(openLinkTimer);
    const retry = (): void => {
        if (request !== openLinkRequest) return;
        if (attempt < 30) openLinkTimer = setTimeout(() => openTrackLink(trackPath, attempt + 1, request), 1000);
        else console.warn('Ссылка на трек: сайт не готов за 30 секунд');
    };
    const view = contentView as BrowserView | undefined;
    if (!view || webContentsGone(view) || view.webContents.isLoading()) {
        retry();
        return;
    }
    // userGesture: воспроизведение по ссылке запускает пользователь, политика автовоспроизведения его не держит
    const script = 'window.__scOpenTrack ? window.__scOpenTrack(' + JSON.stringify(trackPath) + ') : "not-ready"';
    // Страница ищет трек у сайта сама, с пределом 15 с на запрос; зависшая страница без предела держала бы ссылку вечно.
    // Истёкший предел не повторяется: трек мог уже начать играть
    withTimeout(view.webContents.executeJavaScript(script, true) as Promise<unknown>, 30000, 'ссылка на трек').then(
        (done) => { if (done === 'not-ready') retry(); else if (done === 'failed' || done === 'unavailable') queueToastNotification(translationService.translate('pageLoadFailed')); },
        (error: unknown) => {
            console.warn('Ссылка на трек не открыта:', error);
            if (!(error instanceof TimeoutError)) retry();
        },
    );
}

// focus window when second instance opened
app.on('second-instance', (_event, argv) => {
    const trackPath = parseOpenLink(argv);
    if (trackPath) openTrackLink(trackPath);
    if (!mainWindow) {
        return;
    }

    // when minimize to tray active, window is hidden
    if (!mainWindow.isVisible()) {
        mainWindow.show();
    }
    if (mainWindow.isMinimized()) {
        mainWindow.restore();
    }

    mainWindow.focus();
});

export function queueToastNotification(message: string) {
    if (mainWindow && notificationManager) {
        notificationManager.show(message);
    }
}
