import { describe, expect, it } from 'vitest';
import { normalizeAppearance } from './aurora';
import { addonDefaults, homeBlockShown, normalizeUiMode, normalizeUiScene, uiModeAppearance } from './uiMode';

describe('вид клиента', () => {
    it('испорченное значение читается как Default и «Пластинка»', () => {
        expect(normalizeUiMode('custom')).toBe('custom');
        for (const value of [undefined, null, 'x', 1]) expect(normalizeUiMode(value)).toBe('default');
        expect(normalizeUiScene('glass')).toBe('glass');
        expect(normalizeUiScene('x')).toBe('vinyl');
    });

    it('Default показывает полки сайта, волну только добавкой, сохранённое не трогает; Deluxe идёт за выбором', () => {
        const stored: Record<string, boolean> = { homeWave: true, homeRecent: false, homeMobile: false };
        const before = { ...stored };
        const read = (key: string) => stored[key];
        expect(homeBlockShown('homeRecent', 'default', addonDefaults, read)).toBe(true);
        expect(homeBlockShown('homeWave', 'default', addonDefaults, read)).toBe(false);
        expect(homeBlockShown('homeWave', 'default', { ...addonDefaults, addonWave: true }, read)).toBe(true);
        expect(homeBlockShown('homeMobile', 'default', addonDefaults, read)).toBe(false);
        expect(homeBlockShown('homeRecent', 'custom', addonDefaults, read)).toBe(false);
        expect(homeBlockShown('homeWave', 'custom', addonDefaults, read)).toBe(true);
        expect(stored).toEqual(before);
    });

    it('оформление в Default без фона и звуков, исходный объект не меняется', () => {
        const source = normalizeAppearance(undefined);
        const before = { ...source };
        expect(uiModeAppearance(source, 'default')).toMatchObject({ effect: 'off', beat: 0, likeSound: false });
        expect(source).toEqual(before);
        expect(uiModeAppearance(source, 'custom')).toBe(source);
    });
});
