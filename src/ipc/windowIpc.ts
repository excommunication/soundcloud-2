// Окно и шапка: свернуть, развернуть, закрыть, «Назад», «Вперёд», обновление страницы, подсказки шапки и общий поиск
import type { BrowserWindow } from 'electron';
import type { IpcRegistry, MessageTarget, SenderCheck, Settings } from './ipcTypes';

export interface WindowIpcDeps {
    trustedLocal: SenderCheck;
    store: Settings;
    window(): Pick<BrowserWindow, 'hide' | 'minimize' | 'maximize' | 'unmaximize' | 'isMaximized' | 'close'> | null;
    /** Страница сайта; до создания окна её нет */
    page(): { reload(): void; stop(): void; navigationHistory: { canGoForward(): boolean; goForward(): void } } | null;
    header(): MessageTarget | null;
    navigateBack(): void;
    headerTexts(): Record<string, string>;
    /** Общее поле шапки: поиск по сайту или волна по описанию */
    search(text: string, mode: 'search' | 'wave'): void;
    /** Esc в поле шапки: фокус возвращается странице сайта */
    releaseFocus(): void;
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

    // Enter в общем поле шапки: текст и режим приходят со страницы, поэтому проверяются
    ipc.on('header-search', (event, payload: unknown) => {
        if (!isTrustedLocalSender(event)) return;
        const { text, mode } = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
        if (typeof text !== 'string' || (mode !== 'search' && mode !== 'wave')) return;
        const clean = text.replace(/\s+/g, ' ').trim().slice(0, 300);
        if (clean) deps.search(clean, mode);
    });

    ipc.on('header-release', (event) => {
        if (isTrustedLocalSender(event)) deps.releaseFocus();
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

    // Handle minimize to tray setting
    ipc.handle('get-minimize-to-tray', (event) => {
        if (!isTrustedLocalSender(event)) throw new Error('Недопустимый отправитель IPC');
        return store.get('minimizeToTray', true);
    });
}
