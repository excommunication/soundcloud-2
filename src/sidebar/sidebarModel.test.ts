import { describe, expect, it } from 'vitest';
import { activeItems, isAppAction, isSettingsSection, isSiteRoute, type ViewInput } from './sidebarModel';

const view = (patch: Partial<ViewInput>): string[] => activeItems({ url: 'https://soundcloud.com/discover', panel: 'none', section: '', homeFocus: 'wave', ...patch });

describe('подсветка левой панели', () => {
    it('главная: по умолчанию «Моя волна», после «Главная» только главная', () => {
        expect(view({})).toEqual(['wave']);
        expect(view({ homeFocus: 'home' })).toEqual(['home']);
        expect(view({ url: 'https://soundcloud.com/' })).toEqual(['wave']);
        expect(view({ url: 'https://soundcloud.com/discover/sets/x' })).toEqual(['home']);
    });
    it('страницы сайта горят своим пунктом, чужие ничем', () => {
        for (const [path, id] of [['you/likes', 'likes'], ['you/sets', 'sets'], ['you/albums', 'albums'], ['you/following', 'following'], ['you/history/', 'siteHistory'], ['feed', 'feed'], ['notifications', 'notifications'], ['messages', 'messages'], ['messages/1:2', 'messages']])
            expect(view({ url: 'https://soundcloud.com/' + path }), path).toEqual([id]);
        for (const path of ['artist/track', 'search?q=x', 'you/library', 'you', 'you/constructor']) expect(view({ url: 'https://soundcloud.com/' + path }), path).toEqual([]);
        expect(view({ url: 'не адрес' })).toEqual([]);
    });
    it('открытые настройки и итоги важнее страницы под ними', () => {
        expect(view({ panel: 'settings', section: 'wave' })).toEqual(['settings:wave']);
        // Часть вкладки горит своей вкладкой
        expect(view({ panel: 'settings', section: 'appearance' })).toEqual(['settings:look']);
        expect(view({ panel: 'settings', section: 'нет такого' })).toEqual(['settings:look']);
        expect(view({ panel: 'history', url: 'https://soundcloud.com/you/likes' })).toEqual(['recap']);
    });
    it('ложные id отбрасываются', () => {
        expect(isSettingsSection('wave')).toBe(true);
        expect(isSettingsSection('constructor')).toBe(false);
        expect(isSiteRoute('likes')).toBe(true);
        expect(isSiteRoute('toString')).toBe(false);
        expect(isAppAction('queue')).toBe(true);
        expect(isAppAction('signin')).toBe(true);
        expect(isAppAction('wave')).toBe(false);
    });
});
