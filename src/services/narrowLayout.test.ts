import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NARROW_CSS, OVF_ALWAYS } from './narrowLayout';

function block(css: string, head: string): string {
    const start = css.indexOf(head);
    if (start < 0) return '';
    let depth = 0;
    for (let i = css.indexOf('{', start); i < css.length; i++) {
        if (css[i] === '{') depth++;
        else if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
    }
    return '';
}

describe('NARROW_CSS', () => {
    it('прячет правую колонку на ≤900px', () => {
        const b = block(NARROW_CSS, '@media (max-width:900px)');
        expect(b).toContain('.l-sidebar-right{display:none!important}');
        expect(b).toContain('html,body{overflow-x:clip}');
        expect(b).toContain('.playControls__volume{display:none!important}');
        expect(b).not.toContain('.playControls__repeat');
    });
    it('901..1100px: колонка 240px целиком в окне, резерв справа под неё сброшен', () => {
        const b = block(NARROW_CSS, '@media (max-width:1100px) and (min-width:901px)');
        expect(b).toContain('width:240px!important');
        expect(b).not.toContain('220px');
        expect(b).not.toContain('250px');
        expect(b).toContain(':has(.l-sidebar-right){padding-right:0!important;margin-right:0!important');
        expect(b).toContain(':has(>.l-sidebar-right){display:flex!important');
        expect(b).toContain('position:static!important;float:none!important');
        expect(b).toContain('html,body{overflow-x:clip}');
    });
    it('901..1100px: внутренняя часть колонки (position:fixed) не шире самой колонки', () => {
        expect(block(NARROW_CSS, '@media (max-width:1100px) and (min-width:901px)')).toContain('.l-sidebar-right>.l-fixed{width:inherit!important');
    });
    it('главная от 901px: текучий контейнер до 1440px, колонка 240..340px, шапка по той же кромке, колонка с 1040px', () => {
        const b = block(NARROW_CSS, '@media (min-width:901px)');
        expect(b).toContain('--sca-side:clamp(240px,calc(20vw + 40px),340px)');
        expect(b).toContain('html[data-sc-home] .header__inner.l-container{width:auto!important;max-width:1440px');
        expect(b).toContain('html[data-sc-home] .l-sidebar-right>.l-fixed{width:inherit!important');
        expect(block(NARROW_CSS, '@media (max-width:1039.98px)')).toContain('html[data-sc-home] .l-sidebar-right{display:none!important}');
    });
    it('ряд жанров не переносится, а листается без полосы', () => {
        expect(NARROW_CSS).toContain('#sc-wave .scw-moods{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none');
    });
    it('не задаёт width:250px колонке', () => {
        expect(NARROW_CSS).not.toMatch(/\.l-sidebar-right\{[^}]*250px/);
    });
    it('скобки сбалансированы', () => {
        expect(NARROW_CSS.split('{').length).toBe(NARROW_CSS.split('}').length);
    });
    it('правила уровня страницы ограничены плеером и меню «…», остальное в медиа-запросах', () => {
        expect(NARROW_CSS.trimEnd().endsWith('}')).toBe(true);
        let depth = 0;
        let top = '';
        let rule = '';
        for (const ch of NARROW_CSS) {
            if (ch === '{') depth++;
            if (depth === 0) rule += ch;
            if (ch === '}' && --depth === 0) {
                top += rule.trim() + '\n';
                rule = '';
            }
        }
        for (const selector of top.split('\n').filter((line) => line && !line.startsWith('@media'))) {
            expect(selector).toMatch(/\.playControls|\.sca-more/);
        }
    });
});

describe('wave.ts узкое/низкое окно', () => {
    const src = readFileSync(join(__dirname, 'wave.ts'), 'utf8');
    it('обложка плашки плавно следует ширине блока и высоте окна, без ступеней', () => {
        expect(src).toContain('--scw-cover-size:clamp(112px,min(24cqi,26vh),208px)');
        expect(src).not.toContain('clamp(96px,24cqw,128px)');
        expect(src).not.toContain('--scw-cover-size:128px');
        expect(src).not.toContain('--scw-cover-size:150px');
        expect(src).toContain('@media (max-height:700px)');
        expect(src).toContain('container-type:inline-size;container-name:scw');
        expect(src).toContain('@container scw (max-width:620px)');
    });
    it('«Далее» никогда не становится колонкой сбоку от плашки', () => {
        expect(src).not.toContain("'@media (max-width:1100px) and (min-width:901px){#sc-wave");
        expect(src).not.toContain("'@media (max-width:1100px) and (min-width:940px){#sc-wave");
        expect(src).not.toContain('#sc-wave>.scw-tiles:not(.scw-shelf){grid-column:2');
    });
    it('в узком диапазоне .scw-body остаётся строкой, не столбцом', () => {
        expect(src).not.toMatch(/\.scw-body\{[^}]*flex-direction:column/);
        const rule = /'@container scw \(max-width:620px\)\{[^']*'/.exec(src)?.[0] ?? '';
        expect(rule).toContain('flex-direction:row');
        expect(rule).not.toContain('flex-direction:column');
        expect(rule).not.toContain('order:-1');
    });
});

describe('плеер: лишние кнопки уходят в меню «…», а не обрезаются', () => {
    const aurora = readFileSync(join(__dirname, 'aurora.ts'), 'utf8');
    it('CSS не прячет кнопки по ширине окна: только класс sca-ovf и одно правило под sca-tidy вне медиа-запросов', () => {
        expect(NARROW_CSS).toContain('.sca-ovf.sca-ovf{display:none!important}');
        const tidy = NARROW_CSS.split('\n').filter((line) => line.includes('[data-act="drop"]') || line.includes('.sc-button-follow'));
        expect(tidy).toHaveLength(1);
        expect(tidy[0]).toMatch(/^html\.sca-tidy body \.playControls \.playControls__elements :is\([^)]*\)\{display:none!important\}$/);
        for (const media of NARROW_CSS.split('@media').slice(1)) expect(media).not.toMatch(/data-act|sca-tidy|sc-button-follow/);
    });
    it('кнопка «…» и меню оформлены, бейдж трека сжимается', () => {
        expect(NARROW_CSS).toContain('button.sca-more');
        expect(NARROW_CSS).toContain('.sca-more-pop');
        expect(NARROW_CSS).toContain('.playControls__soundBadge{min-width:0!important}');
    });
    it('2.15.12: на виду лайк, «Не нравится», очередь, «…», ролики и громкость; второстепенное всегда в «…»', () => {
        expect(NARROW_CSS).not.toMatch(/sca-ovf[^}]*like/);
        const order = /const OVF_ORDER = \[([^\]]*)\]/.exec(aurora)?.[1] ?? '';
        for (const key of ['next', 'wave', 'more', 'drop', 'follow', 'jam', 'fx', 'queue']) expect(order).toContain(`'${key}'`);
        for (const key of ['like', 'dislike', 'clip', 'volume']) expect(order).not.toContain(`'${key}'`);
        // Очередь уходит только в тесном окне
        expect(/const OVF_TIGHT = \[([^\]]*)\]/.exec(aurora)?.[1]).toBe("'queue'");
        // Селекторы «всегда в …» те же, что ищет aurora (без очереди), и ни один не задевает видимые кнопки
        const selectors = /const OVF_SELECTOR: Record<string, string> = \{([^}]*)\}/.exec(aurora)?.[1] ?? '';
        const always = [...selectors.matchAll(/(\w+): '([^']+)'/g)].filter((match) => match[1] !== 'queue').map((match) => match[2]);
        expect(always).toEqual(OVF_ALWAYS);
        for (const selector of OVF_ALWAYS) expect(selector).not.toMatch(/dislike|like|scc-open|scv|showQueue|sca-more/);
        expect(aurora).toContain('function fitBar()');
        expect(aurora).toContain("classList.add('sca-tidy')");
        expect(aurora).toContain("classList.remove('sca-tidy')");
    });
    it('правая группа бара: за разделителем ролики и громкость, «С другом» и эффекты последними (без «…» видны)', () => {
        const order = (selector: string) => {
            const at = NARROW_CSS.indexOf(selector + '{order:');
            return at < 0 ? Number.NaN : parseInt(NARROW_CSS.slice(at + selector.length + 7), 10);
        };
        const seq = [order('.playControls__elements>.playControls__soundBadge'), order('.sca-bar-sep'), order('.scc-open'), order('.scv[data-kind="bar"]'), order('.scj-chip.bar'), order('button.sca-fx')];
        expect(seq.every(Number.isFinite)).toBe(true);
        expect([...seq].sort((x, y) => x - y)).toEqual(seq);
        expect(new Set(seq).size).toBe(seq.length);
        // 2.15.12: громкость за разделителем справа от названия, название трека правее прогресса
        expect(order('.playControls__elements>.playControls__timeline')).toBeLessThan(seq[0]);
        expect(NARROW_CSS).toContain('.playControls__volume{display:contents!important}');
        // Одинаковые круглые кнопки, ни одна не прячется по ширине окна
        expect(NARROW_CSS).toContain('html body .playControls .scj-chip.bar,html body .playControls .scc-open,html body .playControls button.sca-fx{display:inline-grid!important;flex:none!important;width:32px!important;height:32px!important');
    });
    it('«С другом» без подписи: ни в одном медиа-запросе нет текстовых правил для кнопки', () => {
        expect(NARROW_CSS).not.toContain('.scj-n');
        expect(NARROW_CSS).not.toContain('.scj-chip.bar .scj-n');
    });
    it('кнопка эффектов: меню по клику, без наведения, правой кнопки и цикла режимов', () => {
        expect(aurora).toContain("fxButton.setAttribute('aria-haspopup', 'menu')");
        expect(aurora).toContain('function openFxMenu()');
        expect(aurora).not.toContain('mouseenter');
        expect(aurora).not.toContain('contextmenu');
        expect(aurora).not.toContain('FX_ORDER');
        expect(aurora).not.toContain('sc2-fx');
        expect(aurora).toContain('setEffectsMode');
    });
});

describe('«Далее» и полка: одинаковые квадратные обложки, сетка по ширине блока', () => {
    const wave = readFileSync(join(__dirname, 'wave.ts'), 'utf8');
    const aurora = readFileSync(join(__dirname, 'aurora.ts'), 'utf8');
    it('у обложки есть aspect-ratio:1 и object-fit:cover', () => {
        expect(wave).toContain('.scw-art{position:relative;aspect-ratio:1;');
        expect(wave).toContain('object-fit:cover');
        expect(aurora).toContain('.scw-tile>.scw-art{grid-row:1/4;width:100%;aspect-ratio:1;');
        expect(aurora).toContain('.scw-tile>.scw-art img{width:100%;height:100%;object-fit:cover}');
        expect(aurora).toContain('background-size:cover');
    });
    it('подписи плитки в одну строку с многоточием', () => {
        expect(aurora).toMatch(/.scw-tile>.scw-t3{[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
    });
    it('число плиток «Далее» только по ширине блока: 5 / 4 / 3 / 2, лишние скрыты, развилка не скрывается', () => {
        expect(wave).toContain('@container scw (max-width:867.98px){#sc-wave .scw-tiles:not(.scw-shelf){grid-template-columns:repeat(4');
        expect(wave).toContain('@container scw (max-width:691.98px){#sc-wave .scw-tiles:not(.scw-shelf){grid-template-columns:repeat(3');
        expect(wave).toContain('@container scw (max-width:515.98px){#sc-wave .scw-tiles:not(.scw-shelf){grid-template-columns:repeat(2');
        expect(wave).toContain('.scw-tile:not([data-fork]):nth-child(n+5){display:none}');
        expect(wave).toContain('@container scw (max-width:899px){#sc-wave .scw-tiles.scw-shelf{grid-template-columns:repeat(4');
        expect(wave).toContain('@container scw (max-width:899px){#sc-wave .scw-shelf>.scw-mix{grid-row:var(--scw-row4)}');
        expect(wave).not.toContain("'@media(max-width:1200px){#sc-wave .scw-tiles");
    });
    it('плитки не зависят от высоты окна и одной формы на любой ширине', () => {
        expect(NARROW_CSS).not.toContain('max-height');
        expect(NARROW_CSS).not.toContain('.scw-tile');
        expect(wave).toContain("'.scw-tile{min-width:0;cursor:pointer;display:grid;grid-template-columns:clamp(44px,30%,64px) minmax(0,1fr)");
        expect(aurora).not.toContain('.scw-tile{display:flex;flex-direction:column');
        expect(aurora).not.toMatch(/.scw-tile{[^}]*backdrop-filter/);
    });
    it('полки ниже первого экрана не рисуются, пока далеко (content-visibility с запасным размером)', () => {
        expect(wave).toContain('#sc-wave .scw-tiles.scw-shelf{content-visibility:auto;contain-intrinsic-size:auto none auto 420px');
    });
});
