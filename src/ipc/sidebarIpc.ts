// Левая панель: действия пунктов, свёртывание, раскрытие из полоски, состояние и подписи. Панель только просит, что делать:
// что открыть и куда перейти, решает main, а id пунктов проверяются здесь по спискам из sidebarModel
import type { IpcRegistry, SenderCheck } from './ipcTypes';
import { isAppAction, isSettingsSection, isSiteRoute } from '../sidebar/sidebarModel';

export interface SidebarIpcDeps {
    trustedLocal: SenderCheck;
    /** Пункт панели: маршрут сайта, действие клиента или «settings:раздел» */
    action(id: string): void;
    /** Кнопка свёртывания: переключает сохранённый выбор */
    toggle(): void;
    /** Нажатие в узкой полоске: раскрыть панель и открыть группу или меню профиля (group: 'library' | 'settings' | 'profile') */
    expand(open: string): void;
    /** Esc в панели: закрыть временно раскрытую поверх страницы */
    peekEnd(): void;
    /** Курсор задержался на полоске: раскрыть поверх страницы, пока он там */
    peek(): void;
    state(): unknown;
    texts(): Record<string, string>;
}

/** Id пункта панели, который main готов выполнить */
export function isSidebarAction(id: unknown): id is string {
    if (typeof id !== 'string') return false;
    if (id.startsWith('settings:')) return isSettingsSection(id.slice('settings:'.length));
    return isSiteRoute(id) || isAppAction(id);
}

export function registerSidebarIpc(ipc: IpcRegistry, deps: SidebarIpcDeps): void {
    const { trustedLocal } = deps;
    ipc.on('sidebar-action', (event, id: unknown) => {
        if (trustedLocal(event) && isSidebarAction(id)) deps.action(id);
    });
    ipc.on('sidebar-toggle', (event) => {
        if (trustedLocal(event)) deps.toggle();
    });
    ipc.on('sidebar-expand', (event, open: unknown) => {
        if (trustedLocal(event) && (open === 'library' || open === 'settings' || open === 'profile')) deps.expand(open);
    });
    ipc.on('sidebar-peek-end', (event) => {
        if (trustedLocal(event)) deps.peekEnd();
    });
    ipc.on('sidebar-peek', (event) => {
        if (trustedLocal(event)) deps.peek();
    });
    ipc.handle('get-sidebar-state', (event) => {
        if (!trustedLocal(event)) throw new Error('Недопустимый отправитель IPC');
        return deps.state();
    });
    ipc.handle('get-sidebar-texts', (event) => {
        if (!trustedLocal(event)) throw new Error('Недопустимый отправитель IPC');
        return deps.texts();
    });
}
