// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateSettingChange } from '../settings/validateSetting';
import { cleanBackupSettings } from './backupPolicy';
import { installSoundFx, isSoundFx, SOUND_BANDS, SOUND_REVERB, soundFxOf, soundFxScript, type SoundFx, type SoundFxBridge } from './soundFx';

const flat = (): number[] => SOUND_BANDS.map(() => 0);
const BASS = [6, 6, 5, 2, 0, 0, 0, 0, 0, 0];

// Учебный Web Audio: только связи между узлами и значения ручек. disconnect несуществующей связи падает, как в браузере
class Param {
    value = 1;
    cancelScheduledValues(): void {}
    setTargetAtTime(value: number): void {
        this.value = value;
    }
}
class FakeNode {
    links = new Set<FakeNode>();
    gain = new Param();
    frequency = new Param();
    Q = new Param();
    threshold = new Param();
    knee = new Param();
    ratio = new Param();
    attack = new Param();
    release = new Param();
    type = '';
    buffer: unknown = null;
    constructor(readonly context: FakeContext, readonly kind: string) {}
    connect(target: FakeNode): FakeNode {
        this.links.add(target);
        return target;
    }
    disconnect(target?: FakeNode): void {
        if (!target) return this.links.clear();
        if (!this.links.delete(target)) throw new Error('InvalidAccessError');
    }
}
class FakeOutput extends FakeNode {}
class FakeSource extends FakeNode {}
class FakeContext {
    sampleRate = 8000;
    currentTime = 0;
    destination = new FakeOutput(this, 'выход');
    make = (kind: string) => (): FakeNode => new FakeNode(this, kind);
    createGain = this.make('регулятор');
    createBiquadFilter = this.make('полоса');
    createDynamicsCompressor = this.make('ограничитель');
    createConvolver = this.make('зал');
    createBuffer(_channels: number, size: number): unknown {
        return { getChannelData: () => new Float32Array(size) };
    }
}
const host = window as unknown as { __scSoundFx?: SoundFxBridge; __scAudioTap?: () => unknown };
const nativeConnect = FakeNode.prototype.connect;
const nativeDisconnect = FakeNode.prototype.disconnect;

/** Какие виды узлов проходит звук от узла до выхода */
function path(from: FakeNode): string[] {
    const seen = new Set<FakeNode>();
    const walk = (node: FakeNode): void => node.links.forEach((next) => {
        if (!seen.has(next)) {
            seen.add(next);
            walk(next);
        }
    });
    walk(from);
    return [...new Set([...seen].map((node) => node.kind))].sort();
}
const install = (value: Partial<SoundFx> = {}): SoundFxBridge => {
    installSoundFx({ bands: flat(), reverb: 0, ...value }, SOUND_BANDS, SOUND_REVERB);
    return host.__scSoundFx!;
};
/** Цепочка трека, как её собирает сайт */
function track(context: FakeContext): FakeNode {
    const gain = context.createGain();
    new FakeSource(context, 'источник').connect(gain);
    gain.connect(context.destination);
    return gain;
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('AudioNode', FakeNode);
    vi.stubGlobal('AudioDestinationNode', FakeOutput);
    vi.stubGlobal('MediaElementAudioSourceNode', FakeSource);
});
afterEach(() => {
    FakeNode.prototype.connect = nativeConnect;
    FakeNode.prototype.disconnect = nativeDisconnect;
    delete host.__scSoundFx;
    delete host.__scAudioTap;
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('значение', () => {
    it('десять целых полос −12…12 и реверб 0…100, испорченное становится ровным звуком', () => {
        expect(isSoundFx({ bands: BASS, reverb: 35 })).toBe(true);
        for (const bad of [null, [], {}, { bands: BASS }, { bands: [1], reverb: 0 }, { bands: [...BASS.slice(1), 13], reverb: 0 }, { bands: [...BASS.slice(1), 0.5], reverb: 0 }, { bands: BASS, reverb: 101 }, { bands: BASS, reverb: 0, extra: 1 }]) {
            expect(isSoundFx(bad)).toBe(false);
            expect(soundFxOf(bad)).toEqual({ bands: flat(), reverb: 0 });
        }
    });
    it('проходит проверку настроек и резервной копии', () => {
        const value = { bands: BASS, reverb: 35 };
        expect(validateSettingChange({ key: 'soundFx', value })).toBe(true);
        expect(validateSettingChange({ key: 'soundFx', value: { ...value, reverb: -1 } })).toBe(false);
        expect(cleanBackupSettings({ soundFx: value })).toEqual({ soundFx: value });
        expect(cleanBackupSettings({ soundFx: 'громко' })).toEqual({});
    });
    it('в скрипт страницы попадает только проверенное значение', () => {
        expect(soundFxScript({ bands: ['</script>'], reverb: 0 } as unknown as SoundFx)).toContain(JSON.stringify({ bands: flat(), reverb: 0 }));
    });
});

describe('цепочка звука', () => {
    it('ровный звук без реверба идёт прежним путём', () => {
        const fx = install();
        const gain = track(new FakeContext());
        expect(path(gain)).toEqual(['выход']);
        expect(fx.output()).toBeNull();
    });
    it('новый трек и хвост перехода сразу идут через одну обработку', () => {
        const fx = install({ bands: BASS });
        const context = new FakeContext();
        const first = track(context);
        const second = track(context);
        expect(path(first)).toEqual(['выход', 'ограничитель', 'полоса', 'регулятор']);
        expect([...first.links]).toEqual([...second.links]);
        expect(first.links.has(context.destination)).toBe(false);
        expect(fx.output()?.context).toBe(context);
    });
    it('включается и выключается посреди трека; реверб подключает зал и убирает его', () => {
        const fx = install();
        const gain = track(new FakeContext());
        fx.set({ bands: flat(), reverb: 40 });
        expect(path(gain)).toContain('зал');
        fx.set({ bands: flat(), reverb: 0 });
        // Сначала эффект плавно уходит, потом узлы покидают цепочку
        expect(path(gain)).toContain('полоса');
        vi.advanceTimersByTime(500);
        expect(path(gain)).toEqual(['выход']);
        fx.set({ bands: BASS, reverb: 0 });
        expect(path(gain)).toEqual(['выход', 'ограничитель', 'полоса', 'регулятор']);
    });
    it('передумал за полсекунды: звук остаётся на обработке', () => {
        const fx = install({ bands: BASS });
        const gain = track(new FakeContext());
        fx.set({ bands: flat(), reverb: 0 });
        vi.advanceTimersByTime(200);
        fx.set({ bands: BASS, reverb: 0 });
        vi.advanceTimersByTime(1000);
        expect(path(gain)).toContain('полоса');
    });
    it('сайт отключает свой узел от выхода как обычно, и обратно он не возвращается', () => {
        const fx = install({ bands: BASS });
        const context = new FakeContext();
        const gain = track(context);
        expect(() => gain.disconnect(context.destination)).not.toThrow();
        expect(path(gain)).toEqual([]);
        fx.set({ bands: flat(), reverb: 0 });
        vi.advanceTimersByTime(500);
        expect(path(gain)).toEqual([]);
    });
    it('звуки интерфейса и пластинка под рукой в своих контекстах не трогаются', () => {
        install({ bands: BASS, reverb: 50 });
        const context = new FakeContext();
        const click = context.createGain();
        click.connect(context.destination);
        expect(path(click)).toEqual(['выход']);
    });
    it('цепочка собрана раньше нас: подхватывается по регулятору от волны', () => {
        const context = new FakeContext();
        const gain = track(context);
        install({ bands: BASS });
        expect(path(gain)).toEqual(['выход']);
        host.__scAudioTap = () => ({ context, gain });
        vi.advanceTimersByTime(1000);
        expect(path(gain)).toContain('полоса');
    });
    it('повторная установка меняет звук, а не ставит вторую обработку', () => {
        const fx = install({ bands: BASS });
        const gain = track(new FakeContext());
        const before = [...gain.links];
        expect(install({ bands: BASS, reverb: 20 })).toBe(fx);
        expect([...gain.links]).toEqual(before);
        expect(fx.state().reverb).toBe(20);
    });
    it('кнопка реверба помнит прошлую силу', () => {
        const fx = install();
        expect([fx.toggleReverb(), fx.state().reverb]).toEqual([true, SOUND_REVERB]);
        fx.set({ bands: BASS, reverb: 60 });
        expect(fx.toggleReverb()).toBe(false);
        fx.toggleReverb();
        expect(fx.state()).toEqual({ bands: BASS, reverb: 60 });
    });
});
