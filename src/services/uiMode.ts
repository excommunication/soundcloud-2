// Вид клиента: «Default» и «Deluxe» (в настройках и коде его значение custom). Default это обычный SoundCloud на чистом чёрном, где блоки клиента добавляют по одному;
// Deluxe это своя сцена поверх сайта. Вид накладывается поверх настроек «Оформление» и «Главная» и ничего в них не пишет:
// вернулся в Deluxe и получил свои эффект, палитру и блоки такими, какими оставил
import type { Appearance } from './aurora';
import { homeBlockDefaults, type HomeBlockKey } from './homeBlocks';

export const UI_MODES = ['default', 'custom'] as const;
export type UiMode = (typeof UI_MODES)[number];

/** Сцены Deluxe: «Пластинка» и «Стекло» (вид клиента до 2.16) */
export const UI_SCENES = ['vinyl', 'glass'] as const;
export type UiScene = (typeof UI_SCENES)[number];
export const UI_SCENE_DEFAULT: UiScene = 'vinyl';

/** Что можно добавить в Default. Всё выключено, пока человек сам не включит */
export const ADDON_KEYS = ['addonWave', 'addonPlayer', 'addonRows', 'addonSidebar', 'addonHeader', 'addonIsland'] as const;
export type AddonKey = (typeof ADDON_KEYS)[number];
export type Addons = Record<AddonKey, boolean>;
export const addonDefaults: Addons = { addonWave: false, addonPlayer: false, addonRows: false, addonSidebar: false, addonHeader: false, addonIsland: false };

export function isUiMode(value: unknown): value is UiMode {
    return typeof value === 'string' && (UI_MODES as readonly string[]).includes(value);
}

export function isUiScene(value: unknown): value is UiScene {
    return typeof value === 'string' && (UI_SCENES as readonly string[]).includes(value);
}

export function isAddonKey(key: unknown): key is AddonKey {
    return typeof key === 'string' && (ADDON_KEYS as readonly string[]).includes(key);
}

/** Испорченное значение читается как Default: лучше пустой экран, чем перегруженный */
export function normalizeUiMode(value: unknown): UiMode {
    return isUiMode(value) ? value : 'default';
}

export function normalizeUiScene(value: unknown): UiScene {
    return isUiScene(value) ? value : UI_SCENE_DEFAULT;
}

export function readAddons(get: (key: AddonKey) => unknown): Addons {
    return Object.fromEntries(ADDON_KEYS.map((key) => [key, get(key) === true])) as Addons;
}

/** Виден ли блок главной. В Default полки сайта на месте, как у самого SoundCloud, а волна только по желанию.
 *  Реклама мобильных приложений скрыта в обоих видах, если человек не включил её сам */
export function homeBlockShown(key: HomeBlockKey, mode: UiMode, addons: Addons, stored: (key: HomeBlockKey) => unknown): boolean {
    if (mode === 'default') {
        if (key === 'homeWave') return addons.addonWave;
        if (key !== 'homeMobile') return true;
    }
    const value = stored(key);
    return typeof value === 'boolean' ? value : homeBlockDefaults[key];
}

/** Оформление, которое видит страница: в Default нет ни фона, ни бита, ни звуков, сохранённые ползунки не меняются */
export function uiModeAppearance(appearance: Appearance, mode: UiMode): Appearance {
    if (mode === 'custom') return appearance;
    return { ...appearance, effect: 'off', blur: 0, grain: 0, parallax: false, hoverMotion: false, beat: 0, likeSound: false };
}
