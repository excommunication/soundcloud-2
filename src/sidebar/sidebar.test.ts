// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { isSidebarAction } from '../ipc/sidebarIpc';

const dir = resolve('src/sidebar');
const html = readFileSync(join(dir, 'sidebar.html'), 'utf8');
const table = (lang: string): Record<string, string> => JSON.parse(readFileSync(resolve('src/i18n/' + lang + '.json'), 'utf8')) as Record<string, string>;

afterEach(() => {
    document.documentElement.innerHTML = '';
    window.localStorage.clear();
});

async function open(state: Record<string, unknown> = {}) {
    document.documentElement.innerHTML = html.replace(/<!doctype html>/i, '');
    const send = vi.fn();
    const listeners = new Map<string, (...args: unknown[]) => void>();
    const invoke = vi.fn(async (channel: string): Promise<unknown> => {
        if (channel === 'get-sidebar-state') return { collapsed: false, forced: false, active: [], jamLive: false, unread: false, profile: null, ...state };
        if (channel === 'get-sidebar-texts') return { lang: 'ru', sidebarExpand: 'Развернуть панель', sidebarCollapse: 'Свернуть панель', sidebarLikes: 'Лайки', sidebarSignIn: 'Войти' };
        if (channel === 'get-accounts') return { accounts: [{ id: 'default', name: 'Основной' }, { id: 'acc_1', name: 'второй' }], currentAccountId: 'default' };
        throw new Error(channel);
    });
    Object.assign(window, { sidebarAPI: { platform: 'win32', send, invoke, on: (channel: string, listener: (...args: unknown[]) => void) => void listeners.set(channel, listener) } });
    window.eval(readFileSync(join(dir, 'sidebar.js'), 'utf8'));
    await vi.waitFor(() => expect(document.querySelector('[data-id="likes"]')?.textContent).toBe('Лайки'));
    return { send, push: (patch: Record<string, unknown>) => listeners.get('sidebar-state')?.(patch) };
}
const q = (selector: string): HTMLElement => document.querySelector(selector) as HTMLElement;

it('разметка: настоящие кнопки с подписью, id пунктов известны main, ключи подписей есть в обоих словарях', () => {
    document.documentElement.innerHTML = html.replace(/<!doctype html>/i, '');
    expect(document.querySelectorAll('script:not([src])')).toHaveLength(0);
    for (const button of document.querySelectorAll('button')) expect(button.getAttribute('aria-label') ?? button.textContent?.trim()).toBeTruthy();
    const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    const actions = [...document.querySelectorAll('[data-id]')].map((node) => (node as HTMLElement).dataset.id);
    expect(actions.length).toBeGreaterThanOrEqual(26);
    for (const id of actions) expect(isSidebarAction(id)).toBe(true);
    for (const lang of ['ru', 'en']) {
        const words = table(lang);
        for (const node of document.querySelectorAll('[data-t]')) expect(words[(node as HTMLElement).dataset.t!], lang + ' ' + (node as HTMLElement).dataset.t).toBeTruthy();
    }
    // Порядок пунктов верхней части и подпункты настроек по списку страницы настроек
    const order = [...document.querySelectorAll('.nav > [data-id], .nav > .grp > [data-toggle]')].map((node) => (node as HTMLElement).dataset.id ?? (node as HTMLElement).dataset.toggle);
    expect(order).toEqual(['wave', 'home', 'feed', 'library', 'queue', 'jam', 'recap', 'appearance', 'settings']);
    const sections = [...document.querySelectorAll('#sub-settings [data-id]')].map((node) => (node as HTMLElement).dataset.id!.slice(9));
    const page = readFileSync(resolve('src/settings/settings.html'), 'utf8');
    expect(sections).toEqual([...page.matchAll(/<section class="section[^"]*" id="([a-z]+)"/g)].map((match) => match[1]));
});

it('подсветка пунктов и подпунктов по active, у группы с подсвеченным подпунктом — has-active и раскрытие', async () => {
    const { push } = await open({ active: ['likes'] });
    expect(q('[data-id="likes"]').classList.contains('on')).toBe(true);
    expect(q('[data-group="library"]').classList.contains('has-active')).toBe(true);
    expect(q('#sub-library').hidden).toBe(false);
    push({ active: ['settings:wave'] });
    expect(q('[data-id="likes"]').classList.contains('on')).toBe(false);
    expect(q('[data-id="settings:wave"]').classList.contains('on')).toBe(true);
    expect(q('#sub-settings').hidden).toBe(false);
    push({ active: ['wave'] });
    expect(q('[data-id="wave"]').classList.contains('on')).toBe(true);
});

it('клик по пункту просит действие у main, свёртывание и группа работают', async () => {
    const { send } = await open();
    q('[data-id="feed"]').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-action', 'feed');
    q('[data-id="settings:proxy"]').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-action', 'settings:proxy');
    q('#collapse').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-toggle');
    expect(q('#sub-settings').hidden).toBe(true);
    q('[data-toggle="settings"]').click();
    expect(q('#sub-settings').hidden).toBe(false);
    expect(q('[data-toggle="settings"]').getAttribute('aria-expanded')).toBe('true');
    q('[data-toggle="settings"]').click();
    expect(q('#sub-settings').hidden).toBe(true);
});

it('узкая полоска: подписи в title, подпункты не открываются сами, клик по группе просит раскрыть панель', async () => {
    const { send, push } = await open({ collapsed: true });
    expect(document.body.classList.contains('collapsed')).toBe(true);
    expect(q('[data-id="wave"]').title).toBe('Моя волна');
    expect(q('#collapse').title).toBe('Развернуть панель');
    q('[data-toggle="settings"]').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-expand', 'settings');
    q('#me').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-expand', 'profile');
    push({ collapsed: false });
    expect(document.body.classList.contains('collapsed')).toBe(false);
    expect(q('[data-id="wave"]').title).toBe('');
});

it('LIVE у «Джема» и точка у уведомлений по состоянию, профиль с аватаркой', async () => {
    const { push } = await open();
    expect(q('[data-id="jam"] .tag').hidden).toBe(true);
    expect(q('.dot.unread').hidden).toBe(true);
    push({ jamLive: true, unread: true, profile: { name: 'excommunication', avatar: 'https://i1.sndcdn.com/a.jpg', permalink: 'excommunication' } });
    expect(q('[data-id="jam"] .tag').hidden).toBe(false);
    expect(q('.dot.unread').hidden).toBe(false);
    expect(q('#userName').textContent).toBe('excommunication');
    expect(q('#avatar').style.backgroundImage).toContain('i1.sndcdn.com');
    push({ profile: { name: 'x', avatar: 'javascript:alert(1)', permalink: '' } });
    expect(q('#avatar').style.backgroundImage).toBe('');
});

it('меню профиля: профиль, аккаунты с переключением, выход после подтверждения', async () => {
    const { send } = await open();
    q('#me').click();
    expect(q('#profileMenu').hidden).toBe(false);
    q('[data-act="profile"]').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-action', 'profile');
    expect(q('#profileMenu').hidden).toBe(true);
    q('#me').click();
    q('[data-act="accounts"]').click();
    await vi.waitFor(() => expect(document.querySelectorAll('#accounts [data-account]')).toHaveLength(2));
    (document.querySelector('[data-account="acc_1"]') as HTMLElement).click();
    expect(send).toHaveBeenLastCalledWith('switch-account', 'acc_1');
    (document.querySelector('[data-account="default"]') as HTMLElement).click();
    expect(send).not.toHaveBeenLastCalledWith('switch-account', 'default');
    (document.querySelector('[data-add]') as HTMLElement).click();
    expect(send).toHaveBeenLastCalledWith('add-account');
    send.mockClear();
    q('[data-act="logout"]').click();
    expect(send).not.toHaveBeenCalled();
    expect(q('[data-act="logout"]').classList.contains('confirm')).toBe(true);
    q('[data-act="logout"]').click();
    expect(send).toHaveBeenCalledWith('logout-account');
    q('#me').click();
    document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q('#profileMenu').hidden).toBe(true);
});

it('не вошёл: вместо профиля «Войти», клик просит вход и не открывает меню', async () => {
    const { send, push } = await open({ signedOut: true });
    expect(q('#userName').textContent).toBe('Войти');
    q('#me').click();
    expect(send).toHaveBeenLastCalledWith('sidebar-action', 'signin');
    expect(q('#profileMenu').hidden).toBe(true);
    push({ signedOut: false, profile: { name: 'excommunication', avatar: '', permalink: 'excommunication' } });
    expect(q('#userName').textContent).toBe('excommunication');
    q('#me').click();
    expect(q('#profileMenu').hidden).toBe(false);
});
