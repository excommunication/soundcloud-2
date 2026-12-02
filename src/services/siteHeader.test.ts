import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HIDE_SITE_HEADER_CSS, SITE_HEADER_SELECTOR } from './siteHeader';

describe('скрытая шапка сайта', () => {
    it('узел скрывается, но остаётся в разметке: display:none, а не удаление', () => {
        expect(HIDE_SITE_HEADER_CSS).toContain(SITE_HEADER_SELECTOR + '{display:none!important}');
        expect(HIDE_SITE_HEADER_CSS).not.toMatch(/visibility|remove/);
    });
    it('отступ сверху под ней снят и переменная высоты обнулена', () => {
        expect(HIDE_SITE_HEADER_CSS).toContain('padding-top:0!important');
        expect(HIDE_SITE_HEADER_CSS).toContain('--header-height:0px');
    });
    it('правило идёт и в ранние стили до загрузки сайта, и в обычные: оно часть hiddenBlocksCSS, не зависит от настройки', () => {
        const main = readFileSync(join(__dirname, '..', 'main.ts'), 'utf8');
        const body = main.slice(main.indexOf('function hiddenBlocksCSS()'), main.indexOf('function currentEffectsMode()'));
        expect(body).toContain('HIDE_SITE_HEADER_CSS');
        expect(body).not.toContain('hideHeaderExtras');
    });
});
