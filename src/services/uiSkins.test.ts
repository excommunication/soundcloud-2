// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { addonDefaults } from './uiMode';
import { defaultSkinCss, sceneCss, uiScenePageScript } from './uiSkins';

const root = document.documentElement;
const run = (mode: 'default' | 'custom', scene: 'vinyl' | 'glass'): void => {
    window.eval(uiScenePageScript(mode, scene));
};
const pointer = (type: string, target: EventTarget, x = 0, button = 0): void => {
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, button }));
};
const page = (total = '138'): { wave: Element; line: Element } => {
    document.body.innerHTML = `<div id="sc-wave"><canvas class="scw-wf live"></canvas></div><div class="playControls"><div class="playbackTimeline__progressWrapper" aria-valuemax="${total}"></div></div>`;
    const wave = document.querySelector('canvas')!;
    const line = document.querySelector('.playbackTimeline__progressWrapper')!;
    for (const node of [wave, line]) node.getBoundingClientRect = () => ({ left: 100, top: 300, width: 200, height: 40, right: 300, bottom: 340, x: 100, y: 300 }) as DOMRect;
    return { wave, line };
};

afterEach(() => {
    run('default', 'vinyl');
    document.body.innerHTML = '';
});

/** Селекторы, которые спрятаны через display:none */
const hidden = (css: string): string => css.split('\n').filter((row) => row.includes('{display:none!important}')).join('\n');

describe('Default', () => {
    it('без добавок прячет всё своё и возвращает громкость сайта', () => {
        const css = defaultSkinCss(addonDefaults);
        for (const block of ['#sc-vibe', '#sc-foryou', '.scd-quick', '.scd-dock', '.scc-open', '#scx-snow', '#sca-bg']) expect(hidden(css)).toContain(block);
        expect(css).toContain('.volume{display:block!important}');
        expect(css).toContain('background-color:#000!important');
    });
    it('каждая добавка открывает только свой блок', () => {
        const wave = hidden(defaultSkinCss({ ...addonDefaults, addonWave: true }));
        expect(wave).not.toContain('#sc-vibe');
        expect(wave).toContain('.scd-quick');
        // Текст песни включён по умолчанию: без своих стилей он вываливался из обложки на страницу
        expect(defaultSkinCss({ ...addonDefaults, addonWave: true })).toContain('.scw-lyrics{position:absolute');
        expect(defaultSkinCss(addonDefaults)).toContain('.sca-ovf.sca-ovf{display:inline-block!important}');
        const player = defaultSkinCss({ ...addonDefaults, addonPlayer: true });
        expect(hidden(player)).not.toContain('.scd-dock');
        // Со своим столбиком громкости ползунок сайта не возвращается: иначе их было бы два
        expect(player).not.toContain('.volume{display:block!important}');
        expect(hidden(player)).toContain('#sc-vibe');
        expect(hidden(defaultSkinCss({ ...addonDefaults, addonRows: true }))).not.toContain('.scd-quick');
    });
});

describe('сцены Deluxe', () => {
    it('линия трека стоит в ряду капсулы, а не у её кромки', () => {
        const css = sceneCss('vinyl');
        expect(css).toMatch(/progressWrapper\{position:relative!important;inset:auto!important/);
        expect(css).not.toContain('bottom:-7px');
    });
    it('«Стекло» ничего не добавляет к прежнему виду', () => {
        expect(sceneCss('glass')).toBe('');
    });
    it('у «Пластинки» скобки сходятся и движение выключается', () => {
        const css = sceneCss('vinyl');
        expect(css.split('{').length).toBe(css.split('}').length);
        // Кнопки прячутся только там, где есть мышь: на сенсорном экране навести нечем
        expect(css).toMatch(/@media \(hover:hover\)\{[^\n]*opacity:0/);
        expect(css).toContain('prefers-reduced-motion:reduce');
        expect(css).toContain('html.scm-reduce body #sc-wave .scw-body::after');
    });
});

describe('перемотка в «Пластинке»', () => {
    it('на нажатии включает режим и показывает время под курсором, на отпускании снимает', () => {
        const { wave } = page();
        run('custom', 'vinyl');
        pointer('pointerdown', wave, 200);
        expect(root.classList.contains('sc-scrub')).toBe(true);
        expect(root.dataset.scScrub).toBe('wave');
        expect(document.getElementById('sc-scrub-time')?.textContent).toBe('1:09');
        pointer('pointermove', document, 9999);
        expect(document.getElementById('sc-scrub-time')?.textContent).toBe('2:18');
        pointer('pointerup', document);
        expect(root.classList.contains('sc-scrub')).toBe(false);
        expect(root.dataset.scScrub).toBeUndefined();
    });
    it('часовой сет показывает часы, полоса плеера работает так же, правая кнопка ничего не включает', () => {
        const { line } = page('7200');
        run('custom', 'vinyl');
        pointer('pointerdown', line, 200, 2);
        expect(root.classList.contains('sc-scrub')).toBe(false);
        pointer('pointerdown', line, 200);
        expect(root.dataset.scScrub).toBe('bar');
        expect(document.getElementById('sc-scrub-time')?.textContent).toBe('1:00:00');
    });
    it('повторная установка не копит узлы, а смена вида посреди перемотки всё убирает', () => {
        const { wave } = page();
        run('custom', 'vinyl');
        run('custom', 'vinyl');
        expect(document.querySelectorAll('#sc-scrub-time')).toHaveLength(1);
        pointer('pointerdown', wave, 150);
        run('default', 'vinyl');
        expect(root.classList.contains('sc-scrub')).toBe(false);
        expect(root.dataset.scUi).toBe('default');
        expect(document.getElementById('sc-scrub-time')).toBeNull();
        pointer('pointerdown', wave, 150);
        expect(root.classList.contains('sc-scrub')).toBe(false);
    });
});
