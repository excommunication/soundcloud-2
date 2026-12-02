import { describe, expect, it } from 'vitest';
import { SIDEBAR, WINDOW_MIN, contentLayout, fitWindowBounds, sidebarCollapsed, sidebarWidthFor } from './windowBounds';

const work = { x: 0, y: 0, width: 1920, height: 1040 };
describe('размер окна', () => {
    it('сохранённый размер меньше минимума растёт до минимума', () => {
        expect(fitWindowBounds({ x: 10, y: 10, width: 300, height: 120 }, work)).toEqual({ x: 10, y: 10, width: WINDOW_MIN.width, height: WINDOW_MIN.height });
    });
    it('окно больше экрана ужимается до рабочей области', () => {
        expect(fitWindowBounds({ width: 4000, height: 3000 }, work)).toEqual({ width: 1920, height: 1040 });
    });
    it('окно за краем экрана теряет позицию и встаёт по центру', () => {
        expect(fitWindowBounds({ x: 3000, y: 200, width: 1200, height: 800 }, work)).toEqual({ width: 1200, height: 800 });
    });
    it('маленький экран: минимум не больше экрана', () => {
        expect(fitWindowBounds({ width: 1200, height: 900 }, { x: 0, y: 0, width: 800, height: 560 })).toEqual({ width: 800, height: 560 });
    });
    it('кривые числа из файла состояния не ломают окно', () => {
        expect(fitWindowBounds({ x: NaN, y: 0, width: NaN, height: Infinity }, work)).toEqual({ width: 1920, height: 1040 });
    });
});
describe('виды вокруг левой панели', () => {
    it('панель слева во всю высоту, шапка и страница правее неё', () => {
        expect(contentLayout({ width: 1200, height: 800 }, 44, 248)).toEqual({
            sidebar: { x: 0, y: 0, width: 248, height: 800 },
            header: { x: 248, y: 0, width: 952, height: 44 },
            page: { x: 248, y: 44, width: 952, height: 756 },
        });
    });
    it('узкая полоска сдвигает страницу на свою ширину', () => {
        const layout = contentLayout({ width: 1000, height: 700 }, 44, SIDEBAR.collapsed);
        expect(layout.page).toEqual({ x: 64, y: 44, width: 936, height: 656 });
        expect(layout.header.x).toBe(64);
    });
    it('в полноэкранном режиме ни панели, ни шапки: страница на всё окно', () => {
        const layout = contentLayout({ width: 1920, height: 1080 }, 0, sidebarWidthFor(1920, false, true));
        expect(layout.sidebar.width).toBe(0);
        expect(layout.page).toEqual({ x: 0, y: 0, width: 1920, height: 1080 });
    });
    it('размеры не уходят в минус в крошечном окне', () => {
        const layout = contentLayout({ width: 100, height: 10 }, 44, 248);
        expect(layout.page.height).toBe(0);
        expect(layout.page.width).toBe(0);
        expect(layout.sidebar.width).toBe(100);
    });
    it('окно уже 1100 принудительно сворачивает панель, выбор человека остаётся при нём', () => {
        expect(sidebarCollapsed(1099, false)).toBe(true);
        expect(sidebarCollapsed(1100, false)).toBe(false);
        expect(sidebarCollapsed(1600, true)).toBe(true);
        expect(sidebarWidthFor(1000, false, false)).toBe(64);
        expect(sidebarWidthFor(1400, false, false)).toBe(248);
        expect(sidebarWidthFor(1400, true, false)).toBe(64);
    });
});
