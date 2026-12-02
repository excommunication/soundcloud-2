import { describe, expect, it } from 'vitest';
import { appearanceCss, APPEARANCE_DEFAULTS } from './aurora';
import { GRID, HERO_QUIET, polishCss } from './polish';

describe('полировка «Сцена»', () => {
    const css = polishCss();
    it('идёт последней в оформлении', () => {
        const all = appearanceCss(APPEARANCE_DEFAULTS);
        expect(all.endsWith(polishCss({ hoverMotion: APPEARANCE_DEFAULTS.hoverMotion }))).toBe(true);
    });
    it('линия прогресса бара тонкая, градиентом обложки, ручка на наведении', () => {
        expect(css).toContain('.playbackTimeline__progressBar{background:linear-gradient(90deg,var(--sca-c1,#ff5500),var(--sca-c3,#ff9a52))!important');
        expect(css).toMatch(/progressHandle\{[^}]*scale:0;/);
        expect(css).toMatch(/:is\(:hover,:focus-visible,:active\) \.playbackTimeline__progressHandle[^{]*\{scale:1\}/);
        // Холст с точками снят
        expect(appearanceCss(APPEARANCE_DEFAULTS)).not.toContain('#sca-line{');
    });
    it('линия прогресса лежит на верхней кромке бара и не заходит на кнопку паузы', () => {
        const rule = (selector: RegExp): string => [...css.matchAll(new RegExp(selector.source + '\\{([^}]*)\\}', 'g'))].map((match) => match[1]).pop() ?? '';
        // Последнее правило обёртки (оно и действует): 13 px от -11 px, то есть низ на +2 px внутри бара
        const wrapper = rule(/\.playbackTimeline__progressWrapper/);
        expect(wrapper).toContain('top:-11px!important');
        expect(wrapper).toContain('height:13px!important');
        // Линия прижата к низу обёртки, 3 px: от линии рамки (-1 px) до +2 px; толстеет вверх
        const line = rule(/\.playbackTimeline__progressBackground,html body \.playControls \.playbackTimeline__progressBar/);
        expect(line).toContain('bottom:0!important');
        expect(line).toContain('height:3px!important');
        expect(line).toContain('transform-origin:50% 100%');
        // Ручка стоит на линии над баром, без ореола вниз
        const handle = rule(/\.playControls__inner \.playbackTimeline__progressHandle/);
        expect(handle).toContain('bottom:0!important');
        expect(handle).not.toMatch(/0 0 0 [2-9]px/);
    });
    it('сетки библиотеки на одной шкале отступов', () => {
        expect(css).toContain(`--scg-gap:${GRID.gap}px`);
        expect(css).toContain(`minmax(${GRID.min}px,1fr)`);
        expect(css).toMatch(/\.scl-recent\{grid-template-columns:repeat\(auto-fill,minmax\(160px,1fr\)\);gap:var\(--scg-gap\)/);
        expect(css).toMatch(/\.scl-rc\{[^}]*padding:var\(--scg-pad\) var\(--scg-pad\) var\(--scg-pad-b\)/);
        expect(css).toMatch(/\.collectionSection__top\{display:flex!important;align-items:center/);
    });
    it('у значков бара и карточки нет колец', () => {
        expect(css).toMatch(/\.playbackSoundBadge__actions \.sc-button,[^{]*\{background:transparent!important;box-shadow:none!important/);
        expect(css).toMatch(/\.scw-meta \.scw-like,[^{]*\{background:transparent!important;box-shadow:none!important/);
        expect(css).toMatch(/scw-lyrics-toggle\[aria-pressed="true"\]\{[^}]*box-shadow:none!important/);
    });
    it('второстепенные кнопки карточки проявляются при наведении и фокусе, в покое не занимают места, на сенсоре видны всегда', () => {
        for (const item of HERO_QUIET) {
            expect(css).toContain('.scw-body:is(:hover,:focus-within) .scw-meta>' + item);
            expect(css).toContain('.scw-body:not(:hover):not(:focus-within) .scw-meta>' + item);
        }
        // Прячутся только там, где есть наведение: на сенсоре правило не действует
        expect(css).toMatch(/@media \(hover:hover\)\{[^}]*display:none!important\}/);
    });
    it('движение уважает «меньше движения» и настройку анимации наведения', () => {
        expect(css).toContain('html.scm-reduce body #sc-wave .scw-tile[data-track]');
        expect(css).toContain('@media (prefers-reduced-motion:reduce)');
        expect(polishCss({ hoverMotion: false })).not.toContain('translateY(-2px)');
        expect(css).toContain('translateY(-2px)');
        // Ни одного нового размытия подложки
        expect(css).not.toContain('backdrop-filter');
    });
});
