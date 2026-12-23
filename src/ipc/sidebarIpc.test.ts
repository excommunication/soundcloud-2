import { describe, expect, it, vi } from 'vitest';
import { FakeIpc, fakeEvent, trusting } from './fakeIpc.helper.test';
import { isSidebarAction, registerSidebarIpc, type SidebarIpcDeps } from './sidebarIpc';

function setup() {
    const ipc = new FakeIpc();
    const own = fakeEvent();
    const deps: SidebarIpcDeps = { trustedLocal: trusting(own), action: vi.fn(), toggle: vi.fn(), expand: vi.fn(), peekEnd: vi.fn(), peek: vi.fn(), state: () => ({ collapsed: false }), texts: () => ({ sidebarWave: 'Моя волна' }) };
    registerSidebarIpc(ipc, deps);
    return { ipc, own, deps };
}

describe('обработчики левой панели', () => {
    it('чужой отправитель ничего не запускает, запросы отклоняются', async () => {
        const { ipc, deps } = setup();
        const stranger = fakeEvent();
        await ipc.send('sidebar-action', stranger, 'wave');
        await ipc.send('sidebar-toggle', stranger);
        await ipc.send('sidebar-expand', stranger, 'library');
        await ipc.send('sidebar-peek-end', stranger);
        await ipc.send('sidebar-peek', stranger);
        expect([deps.action, deps.toggle, deps.expand, deps.peekEnd, deps.peek].every((fn) => vi.mocked(fn).mock.calls.length === 0)).toBe(true);
        for (const channel of ['get-sidebar-state', 'get-sidebar-texts']) await expect(ipc.invoke(channel, stranger)).rejects.toThrow('Недопустимый отправитель IPC');
    });
    it('действие проходит только по известному id', async () => {
        const { ipc, own, deps } = setup();
        for (const id of ['wave', 'likes', 'queue', 'jam', 'recap', 'settings:appearance', 'profile', 'notifications', 'settings:wave']) expect(isSidebarAction(id)).toBe(true);
        for (const id of ['settings:', 'settings:нет', '__proto__', 'constructor', 'https://evil.example', 42, null]) expect(isSidebarAction(id)).toBe(false);
        await ipc.send('sidebar-action', own, 'https://evil.example');
        await ipc.send('sidebar-action', own, { id: 'wave' });
        expect(deps.action).not.toHaveBeenCalled();
        await ipc.send('sidebar-action', own, 'settings:proxy');
        expect(deps.action).toHaveBeenCalledWith('settings:proxy');
    });
    it('раскрытие из полоски принимает только группы и профиль', async () => {
        const { ipc, own, deps } = setup();
        await ipc.send('sidebar-expand', own, 'что-то');
        expect(deps.expand).not.toHaveBeenCalled();
        await ipc.send('sidebar-expand', own, 'library');
        await ipc.send('sidebar-expand', own, 'profile');
        expect(vi.mocked(deps.expand).mock.calls).toEqual([['library'], ['profile']]);
        await ipc.send('sidebar-toggle', own);
        expect(deps.toggle).toHaveBeenCalledOnce();
        await expect(ipc.invoke('get-sidebar-state', own)).resolves.toEqual({ collapsed: false });
        await expect(ipc.invoke('get-sidebar-texts', own)).resolves.toEqual({ sidebarWave: 'Моя волна' });
    });
});
