import { expect, it } from 'vitest';
import { validateSettingChange } from './validateSetting';
it('режим NVIDIA принимает только три явных значения', () => {
    for (const value of ['auto', 'on', 'off']) expect(validateSettingChange({ key: 'gpuCompatibilityMode', value })).toBe(true);
    for (const value of [true, false, null, 'nvidia', 1]) expect(validateSettingChange({ key: 'gpuCompatibilityMode', value })).toBe(false);
    expect(validateSettingChange({ key: 'gpuCompatibility', value: true })).toBe(false);
});
it('разрешает обычные настройки и отклоняет неизвестные ключи и неверные типы', () => {
    for (const input of [{ key: 'proxyEnabled', value: true }, { key: 'webhookTriggerPercentage', value: 0 }, { key: 'proxyPassword', value: 'secret' }, { key: 'siteLanguage', value: 'en' }, { key: 'homeWave', value: false }, { key: 'homeMobile', value: true }, { key: 'reduceMotion', value: true }, { key: 'crossfade', value: false }, { key: 'crossfadeSeconds', value: 12 }, { key: 'sidebarCollapsed', value: true }]) expect(validateSettingChange(input)).toBe(true);
    for (const input of [{ key: 'discordIncognito', value: true }, { key: 'discordLine1', value: '{track} · {genre}' }, { key: 'discordCoverText', value: '' }, { key: 'discordHiddenArtists', value: 'A,\nB' }, { key: 'discordHiddenGenres', value: 'x'.repeat(4000) }]) expect(validateSettingChange(input)).toBe(true);
    for (const input of [{ key: 'discordIncognito', value: 1 }, { key: 'discordLine2', value: 'a\nb' }, { key: 'discordLine1', value: 'x'.repeat(257) }, { key: 'discordCoverText', value: null }, { key: 'discordHiddenArtists', value: 'a\u0000' }, { key: 'discordHiddenGenres', value: 'x'.repeat(4001) }]) expect(validateSettingChange(input)).toBe(false);
    for (const input of [{ key: 'radarDay', value: 5 }, { key: 'radarDay', value: 0 }, { key: 'radarTime', value: '09:00' }, { key: 'radarZone', value: 'Europe/Moscow' }]) expect(validateSettingChange(input)).toBe(true);
    for (const input of [{ key: 'radarDay', value: 7 }, { key: 'radarDay', value: '5' }, { key: 'radarTime', value: '9:00' }, { key: 'radarTime', value: '24:00' }, { key: 'radarZone', value: 'Nowhere/Here' }, { key: 'radarZone', value: 3 }]) expect(validateSettingChange(input)).toBe(false);
    for (const input of [null, [], { key: '__proto__', value: {} }, { key: 'currentAccountId', value: '../other' }, { key: 'proxyEnabled', value: 'false' }, { key: 'webhookTriggerPercentage', value: NaN }, { key: 'proxyPort', value: '65536' }, { key: 'webhookUrl', value: 'file:///C:/file' }, { key: 'siteLanguage', value: 'de' }, { key: 'homeWave', value: 'false' }, { key: 'homeUnknown', value: true }, { key: 'reduceMotion', value: 'true' }, { key: 'theme', value: 'light' }, { key: 'crossfadeSeconds', value: 0 }, { key: 'crossfadeSeconds', value: 2.5 }, { key: 'crossfadeSeconds', value: 13 }, { key: 'softEnd', value: true }, { key: 'sidebarCollapsed', value: 'true' }]) expect(validateSettingChange(input)).toBe(false);
});
it('сервер джемов: пусто или https-адрес, остальное нет', () => {
    for (const value of ['', 'https://sc2-jam.a.workers.dev', 'http://localhost:8787']) expect(validateSettingChange({ key: 'jamServer', value })).toBe(true);
    for (const value of ['http://evil.com', 'https://u:p@a.com', 'мусор', 5, null, 'https://a.com/?x=1']) expect(validateSettingChange({ key: 'jamServer', value })).toBe(false);
});
it('режим оформления принимает только известные значения', () => {
    for (const value of ['full', 'light', 'off']) expect(validateSettingChange({ key: 'effectsMode', value })).toBe(true);
    for (const value of ['on', '', 1, null]) expect(validateSettingChange({ key: 'effectsMode', value })).toBe(false);
});

it('вид клиента: только известные вид и сцена, добавки Default булевы', () => {
    expect(validateSettingChange({ key: 'uiMode', value: 'default' })).toBe(true);
    expect(validateSettingChange({ key: 'uiMode', value: 'fancy' })).toBe(false);
    expect(validateSettingChange({ key: 'uiScene', value: 'glass' })).toBe(true);
    expect(validateSettingChange({ key: 'uiScene', value: true })).toBe(false);
    expect(validateSettingChange({ key: 'vinylIdle', value: true })).toBe(true);
    for (const key of ['addonWave', 'addonPlayer', 'addonRows', 'addonHeader', 'addonIsland']) {
        expect(validateSettingChange({ key, value: true })).toBe(true);
        expect(validateSettingChange({ key, value: 'true' })).toBe(false);
    }
});
