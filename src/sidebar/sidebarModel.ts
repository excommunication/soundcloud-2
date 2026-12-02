// Левая панель: что в ней подсвечено и что написано в хлебных крошках шапки. Чистые функции от адреса страницы сайта и от того,
// что открыто поверх неё (настройки, итоги). main считает это на каждый переход и шлёт готовое в панель и шапку

/** Разделы страницы настроек в порядке панели; тот же список id в settings.html */
export const SETTINGS_SECTIONS = ['general', 'appearance', 'soundcloud', 'home', 'island', 'wave', 'jam', 'optimize', 'discord', 'account', 'backup', 'proxy', 'advanced'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export const isSettingsSection = (value: unknown): value is SettingsSection => typeof value === 'string' && (SETTINGS_SECTIONS as readonly string[]).includes(value);

/** Подписи панели и крошек: ключи словарей i18n */
export type SidebarLabel =
    | 'sidebarWave' | 'sidebarHome' | 'sidebarFeed' | 'sidebarLibrary' | 'sidebarLikes' | 'sidebarSets' | 'sidebarAlbums' | 'sidebarFollowing'
    | 'sidebarSiteHistory' | 'sidebarQueue' | 'sidebarJam' | 'sidebarRecap' | 'sidebarAppearance' | 'sidebarSettings' | 'sidebarNotifications'
    | 'sidebarMessages' | 'sidebarSearch'
    | 'sidebarSectionGeneral' | 'sidebarSectionAppearance' | 'sidebarSectionSoundcloud' | 'sidebarSectionHome' | 'sidebarSectionIsland' | 'sidebarSectionWave'
    | 'sidebarSectionJam' | 'sidebarSectionOptimize' | 'sidebarSectionDiscord' | 'sidebarSectionAccount' | 'sidebarSectionBackup' | 'sidebarSectionProxy' | 'sidebarSectionAdvanced';

export const SECTION_LABEL: Record<SettingsSection, SidebarLabel> = {
    general: 'sidebarSectionGeneral', appearance: 'sidebarSectionAppearance', soundcloud: 'sidebarSectionSoundcloud', home: 'sidebarSectionHome',
    island: 'sidebarSectionIsland', wave: 'sidebarSectionWave', jam: 'sidebarSectionJam', optimize: 'sidebarSectionOptimize', discord: 'sidebarSectionDiscord',
    account: 'sidebarSectionAccount', backup: 'sidebarSectionBackup', proxy: 'sidebarSectionProxy', advanced: 'sidebarSectionAdvanced',
};

/** Куда ведут пункты панели; «Моя волна» и «Главная» ведут на одну страницу, волна ещё и прокручивается к блоку */
export const SITE_ROUTES = {
    wave: '/discover', home: '/discover', feed: '/feed',
    likes: '/you/likes', sets: '/you/sets', albums: '/you/albums', following: '/you/following', siteHistory: '/you/history',
    notifications: '/notifications', messages: '/messages',
} as const;
export type SiteRoute = keyof typeof SITE_ROUTES;
export const isSiteRoute = (value: unknown): value is SiteRoute => typeof value === 'string' && Object.prototype.hasOwnProperty.call(SITE_ROUTES, value);

/** Остальные пункты, которые панель просит у main: окна и действия клиента */
export const APP_ACTIONS = ['queue', 'jam', 'recap', 'appearance', 'profile', 'signin'] as const;
export type AppAction = (typeof APP_ACTIONS)[number];
export const isAppAction = (value: unknown): value is AppAction => typeof value === 'string' && (APP_ACTIONS as readonly string[]).includes(value);

export type OpenPanel = 'none' | 'settings' | 'history';
/** Что на «Главной» подсвечено: блок волны или просто главная; выбор живёт, пока человек остаётся на этой странице */
export type HomeFocus = 'wave' | 'home';

export interface ViewInput {
    /** Адрес страницы сайта */
    url: string;
    /** Заголовок страницы сайта */
    title: string;
    panel: OpenPanel;
    section: string;
    homeFocus: HomeFocus;
}

export interface SidebarView {
    /** Подсвеченные пункты: id пунктов и подпунктов панели («likes», «settings:wave») */
    active: string[];
    /** Хлебные крошки: «Раздел», «Подраздел» */
    crumbs: string[];
}

function pathOf(url: string): { path: string; query: URLSearchParams } {
    try {
        const parsed = new URL(url);
        return { path: parsed.pathname.replace(/\/+$/, '') || '/', query: parsed.searchParams };
    } catch {
        return { path: '', query: new URLSearchParams() };
    }
}

/** Название страницы из её заголовка: без «Stream», без хвоста «| Listen … on SoundCloud», не длиннее 60 знаков */
export function pageName(title: string): string {
    let name = title.replace(/\s+/g, ' ').trim().split(/\s[|—–]\s/)[0] ?? '';
    name = name.replace(/^(Stream|Listen to|Слушать|Слушайте)\s+/i, '').replace(/\s+(on|в)\s+SoundCloud\s*$/i, '').trim();
    if (/^(SoundCloud|Soundcloud)$/.test(name)) return '';
    return name.length > 60 ? name.slice(0, 59).trimEnd() + '…' : name;
}

const LIBRARY: Record<string, SiteRoute> = { likes: 'likes', sets: 'sets', albums: 'albums', following: 'following', history: 'siteHistory' };

/** Подсветка пунктов и крошки для адреса и открытых окон поверх страницы */
export function sidebarView(input: ViewInput, label: (key: SidebarLabel) => string): SidebarView {
    if (input.panel === 'settings') {
        const section = isSettingsSection(input.section) ? input.section : 'general';
        // Оформление открывается и отдельным пунктом: он горит вместе с подпунктом, чтобы в узкой полоске было видно, где человек
        return {
            active: section === 'appearance' ? ['appearance', 'settings:appearance'] : ['settings:' + section],
            crumbs: [label('sidebarSettings'), label(SECTION_LABEL[section])],
        };
    }
    if (input.panel === 'history') return { active: ['recap'], crumbs: [label('sidebarRecap')] };
    const { path, query } = pathOf(input.url);
    const name = pageName(input.title);
    if (path === '/' || path === '/discover') {
        return input.homeFocus === 'home'
            ? { active: ['home'], crumbs: [label('sidebarHome')] }
            : { active: ['wave'], crumbs: [label('sidebarHome'), label('sidebarWave')] };
    }
    if (path.startsWith('/discover/')) return { active: ['home'], crumbs: name ? [label('sidebarHome'), name] : [label('sidebarHome')] };
    if (path === '/feed') return { active: ['feed'], crumbs: [label('sidebarFeed')] };
    if (path === '/notifications') return { active: ['notifications'], crumbs: [label('sidebarNotifications')] };
    if (path === '/messages' || path.startsWith('/messages/')) return { active: ['messages'], crumbs: [label('sidebarMessages')] };
    if (path === '/search' || path.startsWith('/search/')) {
        const q = (query.get('q') ?? '').trim();
        return { active: [], crumbs: q ? [label('sidebarSearch'), '«' + (q.length > 40 ? q.slice(0, 39) + '…' : q) + '»'] : [label('sidebarSearch')] };
    }
    if (path === '/you' || path.startsWith('/you/')) {
        const sub = LIBRARY[path.split('/')[2] ?? ''];
        const crumbs = [label('sidebarLibrary')];
        if (!sub) return { active: [], crumbs };
        const names: Record<SiteRoute, SidebarLabel | undefined> = {
            likes: 'sidebarLikes', sets: 'sidebarSets', albums: 'sidebarAlbums', following: 'sidebarFollowing', siteHistory: 'sidebarSiteHistory',
            wave: undefined, home: undefined, feed: undefined, notifications: undefined, messages: undefined,
        };
        const key = names[sub];
        return { active: [sub], crumbs: key ? [...crumbs, label(key)] : crumbs };
    }
    return { active: [], crumbs: name ? ['SoundCloud', name] : ['SoundCloud'] };
}
