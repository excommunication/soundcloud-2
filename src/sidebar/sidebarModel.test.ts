import { describe, expect, it } from 'vitest';
import { isAppAction, isSettingsSection, isSiteRoute, pageName, SECTION_LABEL, SETTINGS_SECTIONS, sidebarView, type ViewInput } from './sidebarModel';

const label = (key: string): string => key;
const view = (patch: Partial<ViewInput>) => sidebarView({ url: 'https://soundcloud.com/discover', title: '', panel: 'none', section: '', homeFocus: 'wave', ...patch }, label);

describe('подсветка и крошки левой панели', () => {
    it('главная: по умолчанию «Моя волна», после «Главная» только главная', () => {
        expect(view({})).toEqual({ active: ['wave'], crumbs: ['sidebarHome', 'sidebarWave'] });
        expect(view({ homeFocus: 'home' })).toEqual({ active: ['home'], crumbs: ['sidebarHome'] });
        expect(view({ url: 'https://soundcloud.com/' }).active).toEqual(['wave']);
    });
    it('библиотека: подпункт и крошки «Библиотека / Лайки»', () => {
        expect(view({ url: 'https://soundcloud.com/you/likes' })).toEqual({ active: ['likes'], crumbs: ['sidebarLibrary', 'sidebarLikes'] });
        expect(view({ url: 'https://soundcloud.com/you/sets' }).active).toEqual(['sets']);
        expect(view({ url: 'https://soundcloud.com/you/albums' }).active).toEqual(['albums']);
        expect(view({ url: 'https://soundcloud.com/you/following' }).active).toEqual(['following']);
        expect(view({ url: 'https://soundcloud.com/you/history/' }).active).toEqual(['siteHistory']);
        expect(view({ url: 'https://soundcloud.com/you/library' })).toEqual({ active: [], crumbs: ['sidebarLibrary'] });
    });
    it('лента, уведомления, сообщения', () => {
        expect(view({ url: 'https://soundcloud.com/feed' }).active).toEqual(['feed']);
        expect(view({ url: 'https://soundcloud.com/notifications' }).active).toEqual(['notifications']);
        expect(view({ url: 'https://soundcloud.com/messages' }).active).toEqual(['messages']);
    });
    it('страница артиста или трека: «SoundCloud / название из заголовка», без подсветки', () => {
        const page = view({ url: 'https://soundcloud.com/artist/track', title: 'Stream Track by Artist | Listen online for free on SoundCloud' });
        expect(page).toEqual({ active: [], crumbs: ['SoundCloud', 'Track by Artist'] });
        expect(view({ url: 'https://soundcloud.com/artist', title: '' }).crumbs).toEqual(['SoundCloud']);
        expect(view({ url: 'не адрес', title: 'x' }).crumbs).toEqual(['SoundCloud', 'x']);
    });
    it('поиск показывает запрос, длинный запрос укорачивается', () => {
        expect(view({ url: 'https://soundcloud.com/search?q=%D1%84%D0%BE%D0%BD%D0%BA' }).crumbs).toEqual(['sidebarSearch', '«фонк»']);
        expect(view({ url: 'https://soundcloud.com/search?q=' + 'a'.repeat(80) }).crumbs[1]).toHaveLength(42);
    });
    it('открытые настройки подсвечивают свой подпункт вместо маршрута страницы', () => {
        expect(view({ panel: 'settings', section: 'wave' })).toEqual({ active: ['settings:wave'], crumbs: ['sidebarSettings', 'sidebarSectionWave'] });
        expect(view({ panel: 'settings', section: 'appearance' }).active).toEqual(['appearance', 'settings:appearance']);
        expect(view({ panel: 'settings', section: 'нет такого' }).active).toEqual(['settings:general']);
    });
    it('итоги открыты: горят «Итоги»', () => {
        expect(view({ panel: 'history', url: 'https://soundcloud.com/you/likes' })).toEqual({ active: ['recap'], crumbs: ['sidebarRecap'] });
    });
});

describe('названия страниц и списки', () => {
    it('заголовок чистится от «Stream» и хвоста сайта', () => {
        expect(pageName('Stream Название by Артист | Слушайте онлайн на SoundCloud')).toBe('Название by Артист');
        expect(pageName('Artist | Free Listening on SoundCloud')).toBe('Artist');
        expect(pageName('SoundCloud')).toBe('');
        expect(pageName('x'.repeat(100))).toHaveLength(60);
    });
    it('у каждого раздела настроек есть подпись, ложные id отбрасываются', () => {
        for (const section of SETTINGS_SECTIONS) expect(SECTION_LABEL[section]).toBeTruthy();
        expect(isSettingsSection('wave')).toBe(true);
        expect(isSettingsSection('constructor')).toBe(false);
        expect(isSiteRoute('likes')).toBe(true);
        expect(isSiteRoute('toString')).toBe(false);
        expect(isAppAction('queue')).toBe(true);
        expect(isAppAction('signin')).toBe(true);
        expect(isAppAction('wave')).toBe(false);
    });
});
