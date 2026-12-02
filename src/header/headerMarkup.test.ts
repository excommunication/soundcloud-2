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
    const input = document.getElementById('searchInput') as HTMLInputElement;
    const key = (name: string, init: KeyboardEventInit = {}): KeyboardEvent => {
        const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
        input.dispatchEvent(event);
        return event;
    };
    return { send, input, key, emit: (channel: string, ...args: unknown[]) => listeners.get(channel)?.(...args), form: document.getElementById('searchForm') as HTMLFormElement };
}

describe('шапка', () => {
    it('все кнопки настоящие button с подписью, без дублей id; старых кнопок клиента нет', () => {
        expect(html).not.toMatch(/<div class="nav-button"/);
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
        expect(new Set(ids).size).toBe(ids.length);
        for (const match of html.matchAll(/<button[^>]*>/g)) expect(match[0]).toMatch(/aria-label="[^"]+"|role="radio"/);
        for (const gone of ['likes-btn', 'queue-btn', 'history-btn', 'appearance-btn', 'settings-btn', 'app-actions']) expect(html).not.toContain(gone);
        for (const present of ['back-btn', 'forward-btn', 'refresh-btn', 'crumbs', 'searchInput', 'minimize-btn', 'close-btn']) expect(html).toContain('id="' + present + '"');
    });

    it('подписи шапки есть в обоих словарях и приходят из main', () => {
        for (const key of ['headerSearchPlaceholder', 'headerSearchLabel', 'headerModeSearch', 'headerModeWave', 'headerModeHint', 'headerCrumbs']) {
            expect(main).toContain("'" + key + "'");
            for (const lang of ['ru', 'en']) expect(table(lang)[key], lang + ' ' + key).toBeTruthy();
        }
        // Кнопок клиента в шапке больше нет, их подписи не держатся в словарях
        for (const key of ['headerHistory', 'headerHistoryRecap', 'headerQueue', 'headerLikes', 'headerSettings', 'headerAppearance']) expect(table('ru')[key]).toBeUndefined();
    });

    it('Ctrl+J остаётся за «К дропу», джем на Ctrl+Shift+J, Ctrl+K за полем шапки', () => {
        expect(main).toContain("'CommandOrControl+J', 'Jump to the drop'");
        expect(main).toContain("'CommandOrControl+K', 'Focus search'");
        expect(wave).toContain('event.ctrlKey && event.shiftKey');
    });

    it('навигация всегда на месте, крошки рисуются из того, что прислал main', () => {
        const { emit } = open();
        expect(document.querySelector('.navigation-controls')?.classList.contains('hidden')).toBe(false);
        emit('header-crumbs', ['Библиотека', 'Лайки']);
        expect(document.getElementById('crumbs')?.textContent).toBe('Библиотека /Лайки');
        expect(document.querySelector('#crumbs b')?.textContent).toBe('Лайки');
        emit('header-crumbs', ['SoundCloud']);
        expect(document.querySelectorAll('#crumbs span')).toHaveLength(0);
        emit('header-crumbs', 'мусор');
        expect(document.querySelector('#crumbs b')?.textContent).toBe('SoundCloud');
    });

    it('общее поле: Tab переключает режим, Enter отправляет текст с режимом, пустое не уходит, Esc отпускает фокус', () => {
        const { send, input, key, form, emit } = open();
        expect(form.dataset.mode).toBe('search');
        const tab = key('Tab');
        expect(tab.defaultPrevented).toBe(true);
        expect(form.dataset.mode).toBe('wave');
        expect(document.querySelector('.mode-btn[data-mode="wave"]')?.getAttribute('aria-checked')).toBe('true');
        key('Tab');
        expect(form.dataset.mode).toBe('search');
        form.dispatchEvent(new window.Event('submit', { cancelable: true }));
        expect(send).not.toHaveBeenCalledWith('header-search', expect.anything());
        input.value = '  фонк   в зал ';
        key('Tab');
        form.dispatchEvent(new window.Event('submit', { cancelable: true }));
        expect(send).toHaveBeenCalledWith('header-search', { text: 'фонк в зал', mode: 'wave' });
        key('Escape');
        expect(send).toHaveBeenCalledWith('header-release');
        input.blur();
        emit('focus-search');
        expect(document.activeElement).toBe(input);
        (document.querySelector('.mode-btn[data-mode="search"]') as HTMLElement).click();
        expect(form.dataset.mode).toBe('search');
        expect(document.activeElement).toBe(input);
    });
});
