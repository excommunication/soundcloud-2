import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

const SEND_CHANNELS = new Set([
    'sidebar-action',
    'sidebar-toggle',
    'sidebar-expand',
    'sidebar-peek-end',
    'sidebar-peek',
    'switch-account',
    'add-account',
    'logout-account',
]);

const INVOKE_CHANNELS = new Set(['get-sidebar-state', 'get-sidebar-texts', 'get-accounts']);

const ON_CHANNELS = new Set(['sidebar-state', 'sidebar-texts']);

contextBridge.exposeInMainWorld('sidebarAPI', {
    platform: process.platform,
    send: (channel: string, ...args: unknown[]) => {
        if (!SEND_CHANNELS.has(channel)) return;
        ipcRenderer.send(channel, ...args);
    },
    invoke: (channel: string, ...args: unknown[]) => {
        if (!INVOKE_CHANNELS.has(channel)) {
            return Promise.reject(new Error(`Blocked IPC invoke channel: ${channel}`));
        }
        return ipcRenderer.invoke(channel, ...args);
    },
    on: (channel: string, listener: (...args: unknown[]) => void) => {
        if (!ON_CHANNELS.has(channel) || typeof listener !== 'function') return;

        const wrapped = (_event: IpcRendererEvent, ...args: unknown[]) => listener(...args);
        ipcRenderer.on(channel, wrapped);
    },
});
