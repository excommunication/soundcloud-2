// Окно и шапка: свернуть, развернуть, закрыть, «Назад», «Вперёд», обновление страницы, подсказки шапки и вид клиента
import type { BrowserWindow } from 'electron';
import type { IpcRegistry, MessageTarget, SenderCheck, Settings } from './ipcTypes';
import { isUiMode, type UiMode, type UiScene } from '../services/uiMode';

export interface UiState {
    mode: UiMode;
    scene: UiScene;
    addonHeader: boolean;
    addonIsland: boolean;
    /** Левая панель на экране: без неё разделы показывает сама страница настроек */
    sidebar: boolean;
    /** Итоги недели готовы, а их ещё не открывали: точка на кнопке истории */
    recap: boolean;
}

export interface WindowIpcDeps {
    trustedLocal: SenderCheck;
    store: Settings;
    window(): Pick<BrowserWindow, 'hide' | 'minimize' | 'maximize' | 'unmaximize' | 'isMaximized' | 'close'> | null;
    /** Страница сайта; до создания окна её нет */
    page(): { reload(): void; stop(): void; navigationHistory: { canGoForward(): boolean; goForward(): void } } | null;
    header(): MessageTarget | null;
    navigateBack(): void;
    headerTexts(): Record<string, string>;
    /** Вид клиента для переключателя в шапке */
    uiState(): UiState;
    setUiMode(mode: UiMode): void;
    /** Настройки сразу на разделе «Вид» */
    openLook(): void;
}

export function registerWindowIpc(ipc: IpcRegistry, deps: WindowIpcDeps): void {
    const { trustedLocal: isTrustedLocalSender, store } = deps;
    ipc.on('minimize-window', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const mainWindow = deps.window();
        if (!mainWindow) return;
        const minimizeToTray = store.get('minimizeToTray', true);
        if (minimizeToTray) {
            mainWindow.hide();
        } else {
            mainWindow.minimize();
        }
    });

    ipc.on('maximize-window', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const mainWindow = deps.window();
        if (mainWindow) {
            if (mainWindow.isMaximized()) {
                mainWindow.unmaximize();
            } else {
                mainWindow.maximize();
            }
        }
    });

    ipc.on('title-bar-double-click', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const mainWindow = deps.window();
        if (mainWindow) {
            if (mainWindow.isMaximized()) {
                mainWindow.unmaximize();
            } else {
                mainWindow.maximize();
            }
        }
    });

    ipc.on('close-window', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const mainWindow = deps.window();
        if (mainWindow) {
            const minimizeToTray = store.get('minimizeToTray', true);
            if (minimizeToTray) {
                mainWindow.hide();
            } else {
                mainWindow.close();
            }
        }
    });

    // nav handlers
    ipc.on('navigate-back', (event) => {
        if (!isTrustedLocalSender(event)) return;
        deps.navigateBack();
    });

    ipc.on('navigate-forward', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const page = deps.page();
        if (page && page.navigationHistory.canGoForward()) {
            page.navigationHistory.goForward();
        }
    });

    ipc.on('refresh-page', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const page = deps.page();
        if (page) {
            deps.header()?.send('refresh-state-changed', true);
            console.log('Manual refresh triggered - reloading page');
            page.reload();
        }
    });

    ipc.on('cancel-refresh', (event) => {
        if (!isTrustedLocalSender(event)) return;
        const page = deps.page();
        if (page) {
            page.stop();
            deps.header()?.send('refresh-state-changed', false);
        }
    });

    // Переключатель «Default | Deluxe» и кнопка «плюс»
    ipc.on('set-ui-mode', (event, mode: unknown) => {
        if (!isTrustedLocalSender(event) || !isUiMode(mode)) return;
        deps.setUiMode(mode);
    });

    ipc.on('open-look', (event) => {
        if (!isTrustedLocalSender(event)) return;
        deps.openLook();
    });

    ipc.handle('get-ui-state', (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        return deps.uiState();
    });

    // Подсказки кнопок шапки на языке приложения
    ipc.handle('get-header-texts', (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        return deps.headerTexts();
    });

    // Handle is-maximized requests
    ipc.handle('is-maximized', (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        const mainWindow = deps.window();
        return mainWindow ? mainWindow.isMaximized() : false;
    });
}
