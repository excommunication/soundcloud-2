import { beforeEach, expect, it, vi } from 'vitest';
import type { BrowserWindow } from 'electron';
import type ElectronStore from 'electron-store';

const mocks = vi.hoisted(() => ({
    created: vi.fn(),
    closed: vi.fn(),
    load: vi.fn().mockResolvedValue(undefined),
    handle: vi.fn(),
    on: vi.fn(),
    removeHandler: vi.fn(),
    removeListener: vi.fn(),
    send: vi.fn(),
    bounds: vi.fn(),
}));
vi.mock('electron', async () => {
    const { EventEmitter } = await import('node:events');
    return ({
    WebContentsView: class {
        webContents = Object.assign(new EventEmitter(), { send: mocks.send, loadFile: mocks.load, close: () => { mocks.closed(); this.webContents.emit('destroyed'); }, isDestroyed: () => false, setWindowOpenHandler() {} });
        constructor() {
            mocks.created();
        }
        setBounds(box: unknown) { mocks.bounds(box); }
        setVisible() {}
        setBackgroundColor() {}
    },
    ipcMain: {
        handle: mocks.handle,
        on: mocks.on,
        removeHandler: mocks.removeHandler,
        removeListener: mocks.removeListener,
    },
}); });
import { SettingsManager } from './settingsManager';

beforeEach(() => vi.clearAllMocks());
it('создаёт панель только при открытии и освобождает каждый экземпляр', () => {
    const parent = {
        on: vi.fn(),
        once: vi.fn(),
        removeListener: vi.fn(),
        contentView: { addChildView: vi.fn(), removeChildView: vi.fn() },
        isDestroyed: () => false,
        getContentBounds: () => ({ width: 1000, height: 800 }),
    };
    const restoreFocus = vi.fn();
    const manager = new SettingsManager(
        parent as unknown as BrowserWindow,
        { get: (_key: string, fallback: unknown) => fallback } as unknown as ElectronStore,
        restoreFocus,
    );
    expect(mocks.created).not.toHaveBeenCalled();
    for (let i = 0; i < 30; i++) {
        manager.toggle();
        expect(manager.getView()).not.toBeNull();
        manager.toggle();
        expect(manager.getView()).toBeNull();
    }
    expect(mocks.created).toHaveBeenCalledTimes(30);
    expect(mocks.closed).toHaveBeenCalledTimes(30);
    expect(restoreFocus).toHaveBeenCalledTimes(30);
    expect(parent.contentView.addChildView).toHaveBeenCalledTimes(30);
    expect(parent.contentView.removeChildView).toHaveBeenCalledTimes(30);
    manager.dispose();
    expect(mocks.removeHandler).toHaveBeenCalledWith('get-settings-state');
});

it('открыть раздел: с нуля открывает, на другом разделе переключает без закрытия, на том же ничего не делает; место страницы из раскладки', () => {
    const parent = {
        on: vi.fn(), once: vi.fn(), removeListener: vi.fn(),
        contentView: { addChildView: vi.fn(), removeChildView: vi.fn() },
        isDestroyed: () => false,
        getContentBounds: () => ({ width: 1000, height: 800 }),
    };
    const page = { x: 248, y: 44, width: 752, height: 756 };
    const manager = new SettingsManager(parent as unknown as BrowserWindow, { get: (_key: string, fallback: unknown) => fallback } as unknown as ElectronStore, vi.fn(), undefined, undefined, undefined, () => page);
    const changed = vi.fn();
    manager.onChange = changed;
    expect(manager.currentSection()).toBe('');
    manager.open('wave');
    expect(manager.currentSection()).toBe('wave');
    expect(mocks.bounds).toHaveBeenLastCalledWith(page);
    expect(changed).toHaveBeenCalledTimes(1);
    manager.open('wave');
    expect(mocks.send).not.toHaveBeenCalled();
    expect(changed).toHaveBeenCalledTimes(1);
    manager.open('proxy');
    expect(mocks.send).toHaveBeenCalledWith('settings-section', 'proxy');
    expect(manager.getView()).not.toBeNull();
    expect(manager.currentSection()).toBe('proxy');
    manager.open('нет такого');
    expect(manager.currentSection()).toBe('general');
    manager.toggle();
    expect(manager.getView()).toBeNull();
    expect(manager.currentSection()).toBe('');
    manager.open('appearance');
    manager.close();
    expect(manager.getView()).toBeNull();
    manager.dispose();
});
