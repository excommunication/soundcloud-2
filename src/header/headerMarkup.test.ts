// @vitest-environment jsdom
import { readFileSync } from 'fs';
import { join, resolve } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const dir = resolve('src/header');
const html = readFileSync(join(dir, 'header.html'), 'utf8');
const main = readFileSync(join(__dirname, '..', 'main.ts'), 'utf8');
const wave = readFileSync(join(__dirname, '..', 'services', 'wave', 'jam.ts'), 'utf8');
const table = (lang: string): Record<string, string> => JSON.parse(readFileSync(join(__dirname, '..', 'i18n', lang + '.json'), 'utf8')) as Record<string, string>;

afterEach(() => {
    document.documentElement.innerHTML = '';
});

function open() {
    document.documentElement.innerHTML = html.replace(/<!doctype html>/i, '');
    const send = vi.fn();
    const listeners = new Map<string, (...args: unknown[]) => void>();
    Object.assign(window, { headerAPI: { platform: 'win32', send, invoke: vi.fn(async () => undefined), on: (channel: string, listener: (...args: unknown[]) => void) => void listeners.set(channel, listener) } });
    window.eval(readFileSync(join(dir, 'header.js'), 'utf8'));
    return { send, emit: (channel: string, ...args: unknown[]) => listeners.get(channel)?.(...args) };
}

describe('шапка', () => {
    it('все кнопки настоящие button с подписью, без дублей id; меню оформления нет', () => {
        expect(html).not.toMatch(/<div class="nav-button"/);
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
        expect(new Set(ids).size).toBe(ids.length);
        for (const match of html.matchAll(/<button[^>]*>/g)) expect(match[0]).toMatch(/aria-label="[^"]+"|role="radio"/);
        for (const gone of ['appearance-btn', 'crumbs', 'searchInput', '<form']) expect(html).not.toContain(gone);
        for (const present of ['back-btn', 'forward-btn', 'refresh-btn', 'settings-btn', 'minimize-btn', 'close-btn']) expect(html).toContain('id="' + present + '"');
    });

    it('подписи шапки есть в обоих словарях и приходят из main', () => {
        for (const key of ['headerBack', 'headerSettings', 'headerLook', 'headerAdd', 'headerLikes', 'headerQueue', 'headerHistory']) {
            expect(main).toContain("'" + key + "'");
            for (const lang of ['ru', 'en']) expect(table(lang)[key], lang + ' ' + key).toBeTruthy();
        }
        for (const key of ['headerHistoryRecap', 'headerAppearance']) expect(table('ru')[key]).toBeUndefined();
    });

    it('переключатель вида: две радиокнопки, «плюс» скрыт до Default, подписи на обоих языках', () => {
        expect(html).toMatch(/id="ui-switch" role="radiogroup"/);
        for (const id of ['ui-default', 'ui-custom']) expect(html).toMatch(new RegExp(`role="radio" id="${id}"[^>]*aria-checked`));
        expect(html).toMatch(/<button[^>]*id="add-btn"[^>]*hidden>/);
        expect(html.indexOf('id="ui-switch"')).toBeLessThan(html.indexOf('id="likes-btn"'));
        for (const lang of ['ru', 'en']) {
            const texts = JSON.parse(readFileSync(join(__dirname, '..', 'i18n', lang + '.json'), 'utf8')) as Record<string, string>;
            expect(texts.headerLook).toBeTruthy();
            expect(texts.headerAdd).toBeTruthy();
        }
    });

    it('Ctrl+J остаётся за «К дропу», джем на Ctrl+Shift+J, Ctrl+K за строкой команд', () => {
        expect(main).toContain("'CommandOrControl+J', 'Jump to the drop'");
        expect(main).toContain("'CommandOrControl+K', 'Command Bar'");
        expect(wave).toContain('event.ctrlKey && event.shiftKey');
    });

    it('вид из main: Default показывает «плюс», кнопки ведут туда же, что пункты левой панели', () => {
        const { emit, send } = open();
        emit('ui-mode-changed', { mode: 'default', scene: 'vinyl', addonHeader: true, addonIsland: false, sidebar: false });
        expect(document.body.dataset.ui).toBe('default');
        expect(document.getElementById('add-btn')?.hidden).toBe(false);
        for (const [id, action] of [['likes-btn', 'likes'], ['queue-btn', 'queue'], ['history-btn', 'recap']]) {
            document.getElementById(id)?.click();
            expect(send).toHaveBeenLastCalledWith('sidebar-action', action);
        }
        document.getElementById('ui-custom')?.click();
        expect(send).toHaveBeenLastCalledWith('set-ui-mode', 'custom');
        expect(document.getElementById('add-btn')?.hidden).toBe(true);
    });

    it('добавленные кнопки и настройки работают в обоих видах, цвет полосы идёт за сценой', () => {
        const { emit, send } = open();
        emit('ui-mode-changed', { mode: 'custom', scene: 'glass', addonHeader: false, addonIsland: false, sidebar: false });
        expect(document.body.dataset.scene).toBe('glass');
        expect(document.body.hasAttribute('data-addon-header')).toBe(false);
        document.getElementById('settings-btn')?.click();
        expect(send).toHaveBeenLastCalledWith('toggle-settings');
        emit('ui-mode-changed', { mode: 'custom', scene: 'vinyl', addonHeader: true, addonIsland: false, sidebar: true });
        expect(document.body.dataset.scene).toBe('vinyl');
        emit('history-state', true);
        expect(document.getElementById('history-btn')?.getAttribute('aria-pressed')).toBe('true');
        expect(document.body.hasAttribute('data-addon-header')).toBe(true);
    });
});
