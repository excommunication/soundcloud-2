// Левая панель: что в ней подсвечено. Чистые функции от адреса страницы сайта и от того, что открыто поверх неё
// (настройки, итоги). main считает это на каждый переход и шлёт готовое в панель

/** Вкладки страницы настроек в порядке панели; те же кнопки в settings.html */
export const SETTINGS_SECTIONS = ['look', 'music', 'wave', 'island', 'soundcloud', 'discord', 'general'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
/** Части вкладок: их просят по id прежние ссылки, трей и окно истории. Тот же id и data-tab у раздела в settings.html */
export const SETTINGS_PARTS: Readonly<Record<string, SettingsSection>> = {
    appearance: 'look', home: 'soundcloud', account: 'general', optimize: 'general', backup: 'general', proxy: 'general', jam: 'general', advanced: 'general',
};
/** Вкладка для id вкладки или её части; пусто, если такого нет */
export function settingsTab(id: unknown): SettingsSection | '' {
    if (typeof id !== 'string') return '';
    if ((SETTINGS_SECTIONS as readonly string[]).includes(id)) return id as SettingsSection;
    return Object.prototype.hasOwnProperty.call(SETTINGS_PARTS, id) ? SETTINGS_PARTS[id] : '';
}
export const isSettingsSection = (value: unknown): value is string => settingsTab(value) !== '';

/** Куда ведут пункты панели; «Моя волна» и «Главная» ведут на одну страницу, волна ещё и прокручивается к блоку */
export const SITE_ROUTES = {
    wave: '/discover', home: '/discover', feed: '/feed',
    likes: '/you/likes', sets: '/you/sets', albums: '/you/albums', following: '/you/following', siteHistory: '/you/history',
    notifications: '/notifications', messages: '/messages',
} as const;
export type SiteRoute = keyof typeof SITE_ROUTES;
export const isSiteRoute = (value: unknown): value is SiteRoute => typeof value === 'string' && Object.prototype.hasOwnProperty.call(SITE_ROUTES, value);

/** Остальные пункты, которые панель просит у main: окна и действия клиента */
export const APP_ACTIONS = ['queue', 'jam', 'recap', 'profile', 'signin'] as const;
export type AppAction = (typeof APP_ACTIONS)[number];
export const isAppAction = (value: unknown): value is AppAction => typeof value === 'string' && (APP_ACTIONS as readonly string[]).includes(value);

export type OpenPanel = 'none' | 'settings' | 'history';
/** Что на «Главной» подсвечено: блок волны или просто главная; выбор живёт, пока человек остаётся на этой странице */
export type HomeFocus = 'wave' | 'home';

export interface ViewInput {
    /** Адрес страницы сайта */
    url: string;
    panel: OpenPanel;
    section: string;
    homeFocus: HomeFocus;
}

function pathOf(url: string): string {
    try {
        return new URL(url).pathname.replace(/\/+$/, '') || '/';
    } catch {
        return '';
    }
}

const LIBRARY: Readonly<Record<string, SiteRoute>> = { likes: 'likes', sets: 'sets', albums: 'albums', following: 'following', history: 'siteHistory' };

/** Подсвеченные пункты и подпункты панели («likes», «settings:wave») */
export function activeItems(input: ViewInput): string[] {
    if (input.panel === 'settings') return ['settings:' + (settingsTab(input.section) || 'look')];
    if (input.panel === 'history') return ['recap'];
    const path = pathOf(input.url);
    if (path === '/' || path === '/discover') return [input.homeFocus];
    if (path.startsWith('/discover/')) return ['home'];
    if (path === '/messages' || path.startsWith('/messages/')) return ['messages'];
    if (path === '/feed' || path === '/notifications') return [path.slice(1)];
    if (!path.startsWith('/you/')) return [];
    const part = path.split('/')[2];
    return Object.prototype.hasOwnProperty.call(LIBRARY, part) ? [LIBRARY[part]] : [];
}
