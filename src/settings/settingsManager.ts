import { webContentsGone } from '../services/webContentsGone';
import { trustLocalFile } from '../trustedViews';
import { homeBlockDefaults } from '../services/homeBlocks';
import { DEFAULT_RADAR_SCHEDULE, systemTimeZone } from '../services/radarSchedule';
import { TEMPLATE_DEFAULTS } from '../services/presenceService';
import { WebContentsView, BrowserWindow, ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import type ElectronStore from 'electron-store';
import { join } from 'path';
import type { GpuRuntimeState } from '../services/gpuProcessMode';
import type { SiteState } from '../services/siteModules';
import { normalizeAppearance } from '../services/aurora';
import { WINTER_KEY, winterEnabled } from '../services/wave/winter';
import { soundFxOf } from '../services/soundFx';
import { ISLAND_KEY, normalizeIsland } from '../island/islandSettings';
import type { Box } from '../services/windowBounds';
import { isSettingsSection } from '../sidebar/sidebarModel';

type PageBox = Box & { x: number; y: number };
import { addonDefaults, UI_SCENE_DEFAULT } from '../services/uiMode';

const defaults: Record<string, string | number | boolean> = {
    minimizeToTray: false,
    sidebarCollapsed: false,
    trackParserEnabled: true,
    hidePromotions: true,
    hideEventsNearYou: true,
    hideArtistUpsells: true,
    fullShuffle: true,
    quietEdges: true,
    crossfade: true,
    crossfadeSeconds: 5,
    reduceMotion: false,
    effectsMode: 'full',
    waveNoRussian: false,
    vibeWeb: true,
    gpuCompatibilityMode: 'auto',
    siteLanguage: 'ru',
    ...homeBlockDefaults,
    radarDay: DEFAULT_RADAR_SCHEDULE.day,
    radarTime: DEFAULT_RADAR_SCHEDULE.time,
    adBlocker: true,
    proxyEnabled: false,
    proxyHost: '',
    proxyPort: '',
    proxyUsername: '',
    webhookEnabled: false,
    webhookUrl: '',
    jamServer: '',
    webhookTriggerPercentage: 50,
    discordRichPresence: true,
    displaySCSmallIcon: false,
    displayGithubLink: true,
    displayButtons: false,
    statusDisplayType: 1,
    discordIncognito: false,
    discordHiddenArtists: '',
    discordHiddenGenres: '',
    ...TEMPLATE_DEFAULTS,
    autoUpdateEnabled: true,
    // Вид клиента: настоящее значение всегда в хранилище, его пишет перенос настроек
    uiMode: 'default',
    uiScene: UI_SCENE_DEFAULT,
    vinylIdle: true,
    ...addonDefaults,
};

export class SettingsManager {
    private view: WebContentsView | null = null;
    private disposed = false;
    /** Раздел, который сейчас на экране; пусто, пока настройки закрыты */
    private shown = '';
    /** Настройки открылись, закрылись или сменили раздел: панель и шапка перерисовывают крошки и подсветку */
    public onChange: (() => void) | null = null;
    /** Чего страница не нашла у поменявшегося сайта; null, пока всё на месте */
    private siteState: SiteState | null = null;
    private resize = (): void => this.updateBounds();
    private ready = (event: IpcMainInvokeEvent): void => {
        if (!this.owns(event)) return;
        const view = this.view!;
        if (webContentsGone(view)) return;
        // Страница могла перезагрузиться (восстановление копии): раздел берётся тот, что на экране
        if (this.shown && this.shown !== 'look') view.webContents.send('settings-section', this.shown);
        view.setVisible(true);
        view.webContents.focus();
        void view.webContents.executeJavaScript("requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('visible')))").catch((error: unknown) => {
            if (this.view === view && !webContentsGone(view)) console.error('Не удалось показать настройки:', error);
        });
    };

    constructor(
        private parentWindow: BrowserWindow,
        private store: ElectronStore,
        private restoreFocus: () => void = () => parentWindow.webContents.focus(),
        /** Горячие клавиши клиента внутри панели: Ctrl+H и другие работают и при открытых настройках */
        private attach: (contents: WebContents) => void = () => undefined,
        private beforeOpen: () => void = () => undefined,
        private gpuRuntime?: GpuRuntimeState,
        /** Место страницы справа от панели и под шапкой: настройки закрывают ровно его */
        private pageBox: () => PageBox = () => {
            const { width, height } = parentWindow.getContentBounds();
            return { x: 0, y: 0, width, height };
        },
    ) {
        this.parentWindow.on('resize', this.resize);
        this.parentWindow.once('closed', () => this.dispose());
        ipcMain.handle('get-settings-state', (event) => {
            if (!this.owns(event)) throw new Error('Недопустимый отправитель настроек');
            return {
                ...Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, this.store.get(key, fallback)])),
                // Зону при первом запуске пишет перенос настроек; до него показывается зона системы
                radarZone: this.store.get('radarZone', systemTimeZone()),
                appearance: normalizeAppearance(this.store.get('appearance')),
                winterTheme: winterEnabled(this.store.get(WINTER_KEY), new Date()),
                island: normalizeIsland(this.store.get(ISLAND_KEY)),
                soundFx: soundFxOf(this.store.get('soundFx')),
                // Остров только на Windows
                islandAvailable: process.platform === 'win32',
                gpuRuntime: this.gpuRuntime,
                siteState: this.siteState,
            };
        });
        ipcMain.on('settings-ready', this.ready);
    }
    public setSiteState(state: SiteState | null): void {
        this.siteState = state;
        const contents = this.view?.webContents;
        if (contents && !contents.isDestroyed()) contents.send('site-state-changed', state);
    }
    private owns(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>): boolean {
        return (
            this.view !== null && event.sender === this.view.webContents && event.senderFrame === event.sender.mainFrame
        );
    }
    /** Раздел на экране: «look» по умолчанию; пусто, если настройки закрыты */
    public currentSection(): string {
        return this.view ? this.shown || 'look' : '';
    }
    /** Открыть на разделе или перейти на него; уже открытый раздел остаётся как есть, настройки не закрываются */
    public open(section = 'look'): void {
        const target = isSettingsSection(section) ? section : 'look';
        if (this.disposed) return;
        if (this.view) {
            if (target === (this.shown || 'look')) return;
            this.shown = target;
            if (!webContentsGone(this.view)) this.view.webContents.send('settings-section', target);
            this.onChange?.();
            return;
        }
        this.toggle(target);
    }
    /** Закрыть, если открыты */
    public close(): void {
        if (this.view) this.teardownView();
    }
    /** section: открыть сразу на разделе; уже открытая панель с разделом переключается на него, а не закрывается */
    public toggle(section = ''): void {
        if (this.disposed) return;
        if (this.view) {
            if (section && !webContentsGone(this.view)) {
                this.open(section);
                return;
            }
            this.teardownView();
            return;
        }
        this.shown = isSettingsSection(section) ? section : 'look';
        this.beforeOpen();
        this.view = new WebContentsView({
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                sandbox: true,
                webSecurity: true,
                preload: join(__dirname, 'settingsPreload.js'),
                devTools: process.argv.includes('--dev'),
                spellcheck: false,
            },
        });
        this.view.setVisible(false);
        this.view.setBackgroundColor('#0a0d17');
        trustLocalFile(this.view.webContents, join(__dirname, 'settings.html'));
        this.attach(this.view.webContents);
        this.parentWindow.contentView.addChildView(this.view);
        this.updateBounds();
        void this.view.webContents
            .loadFile(join(__dirname, 'settings.html'))
            .catch((error: unknown) => console.error('Не удалось открыть настройки:', error));
        this.onChange?.();
    }
    private teardownView(): void {
        const view = this.view;
        this.view = null;
        this.shown = '';
        if (!view) return;
        if (!this.parentWindow.isDestroyed()) this.parentWindow.contentView.removeChildView(view);
        if (!webContentsGone(view)) {
            view.webContents.once('destroyed', () => {
                if (!this.disposed && !this.view && !this.parentWindow.isDestroyed()) this.restoreFocus();
            });
            view.webContents.close();
        }
        if (!this.disposed) this.onChange?.();
    }
    // Настройки это страница справа от панели и под шапкой: накрывают её целиком, панель и шапка остаются видны
    private updateBounds(): void {
        if (!this.view || this.parentWindow.isDestroyed()) return;
        this.view.setBounds(this.pageBox());
    }
    /** Панель сменила ширину или окно перестроилось: место страницы изменилось */
    public relayout(): void {
        this.updateBounds();
    }
    public getView(): WebContentsView | null {
        return this.view;
    }
    public dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        this.teardownView();
        this.parentWindow.removeListener('resize', this.resize);
        ipcMain.removeHandler('get-settings-state');
        ipcMain.removeListener('settings-ready', this.ready);
    }
}
