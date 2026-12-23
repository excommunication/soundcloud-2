import { HOME_BLOCK_KEYS, homeBlockDefaults } from '../services/homeBlocks';
import { isGpuCompatibilityMode } from '../services/gpuProcessMode';
import { isEffectsMode, EFFECTS_MODE_DEFAULT } from '../services/effectsMode';
import { DEFAULT_RADAR_SCHEDULE, isTimeZone, systemTimeZone } from '../services/radarSchedule';
import { isUiMode, isUiScene, UI_SCENE_DEFAULT } from '../services/uiMode';

interface PreferenceStore {
    get(key: string): unknown;
    set(key: string, value: unknown): void;
}

// В 0.2.1 и раньше блокировка была выключена по умолчанию и попадала в файл при первом запуске,
// поэтому выбор от умолчания не отличить. Блокировка включается один раз, дальше выбор за человеком.
// Раскладка главной из 0.6.0 (волна и лайки справа) применяется так же, один раз
export function applyPreferenceMigrations(store: PreferenceStore): void {
    // Вид клиента. Проверяется первым, пока перенос раскладки ниже не поставил homeLayoutApplied: по этой отметке
    // прежний профиль (остаётся в выразительном Deluxe) отличается от новой установки (чистый Default)
    if (!isUiMode(store.get('uiMode'))) store.set('uiMode', store.get('homeLayoutApplied') === true ? 'custom' : 'default');
    if (!isUiScene(store.get('uiScene'))) store.set('uiScene', UI_SCENE_DEFAULT);
    if (!isGpuCompatibilityMode(store.get('gpuCompatibilityMode'))) {
        // В тестовой версии false записывалось как умолчание. Новый явный выбор off больше не меняется.
        store.set('gpuCompatibilityMode', store.get('gpuCompatibility') === true ? 'on' : 'auto');
    }
    // Режим оформления появился позже: у старых профилей его нет, а испорченное значение читается как «Полные»
    if (!isEffectsMode(store.get('effectsMode'))) store.set('effectsMode', EFFECTS_MODE_DEFAULT);
    if (store.get('adBlockerDefaultApplied') !== true) {
        store.set('adBlocker', true);
        store.set('adBlockerDefaultApplied', true);
    }
    if (store.get('homeLayoutApplied') !== true) {
        for (const key of HOME_BLOCK_KEYS) store.set(key, homeBlockDefaults[key]);
        store.set('homeLayoutApplied', true);
    }
    // Радар живёт по сохранённой зоне: смена системной зоны в поездке не сдвигает день выпуска сам собой
    if (!isTimeZone(store.get('radarZone'))) store.set('radarZone', systemTimeZone());
    // Радар выходит в субботу ночью (решение владельца 28.10.2026): пятничный выпуск прежних версий переезжает один раз,
    // другой выбранный день и всё, что выбрано после переезда, не трогается
    if (store.get('radarSaturdayApplied') !== true) {
        if (store.get('radarDay') === 5) {
            store.set('radarDay', DEFAULT_RADAR_SCHEDULE.day);
            store.set('radarTime', DEFAULT_RADAR_SCHEDULE.time);
        }
        store.set('radarSaturdayApplied', true);
    }
}
