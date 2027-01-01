/// <reference lib="es2021.weakref" />
// Эквалайзер и реверб. Сайт и хвост плавного перехода (wave/quiet.ts) оба выводят звук в выход одного контекста Web Audio,
// поэтому обработка одна на контекст и стоит прямо перед выходом: смена трека и переход через неё идут без стыка.
// Пока полосы ровные и реверб на нуле, звук идёт прежним путём: узлов обработки в цепочке нет.
// installSoundFx уходит на страницу текстом и ни на что снаружи не ссылается

/** Частоты полос, Гц */
export const SOUND_BANDS: readonly number[] = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const SOUND_GAIN_MAX = 12;
/** Реверб, который включают одной кнопкой, пока своей силы ещё не выбрали */
export const SOUND_REVERB = 35;

export interface SoundFx {
    /** Усиление полос, дБ, целые −12…12 */
    bands: number[];
    /** Сила реверба 0…100 */
    reverb: number;
}

export interface SoundFxBridge {
    set(value: SoundFx): void;
    state(): SoundFx;
    /** Включить реверб с прошлой силой или выключить; отвечает новым состоянием */
    toggleReverb(): boolean;
    /** Обработанный звук, каким его слышно; null, пока обработка выключена */
    output(): { context: AudioContext; gain: GainNode } | null;
}

export function isSoundFx(value: unknown): value is SoundFx {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const { bands, reverb, ...rest } = value as Record<string, unknown>;
    if (Object.keys(rest).length) return false;
    if (!Number.isInteger(reverb) || (reverb as number) < 0 || (reverb as number) > 100) return false;
    return Array.isArray(bands) && bands.length === SOUND_BANDS.length && bands.every((band) => Number.isInteger(band) && Math.abs(band as number) <= SOUND_GAIN_MAX);
}

/** Сохранённое значение или ровный звук, если его нет или оно испорчено */
export function soundFxOf(value: unknown): SoundFx {
    return isSoundFx(value) ? { bands: [...value.bands], reverb: value.reverb } : { bands: SOUND_BANDS.map(() => 0), reverb: 0 };
}

export function installSoundFx(first: SoundFx, freqs: readonly number[], usual: number): void {
    interface Bus {
        context: AudioContext; input: GainNode; filters: BiquadFilterNode[]; sum: GainNode; dry: GainNode; wet: GainNode;
        limiter: DynamicsCompressorNode; out: GainNode; hall: ConvolverNode | null; off: ReturnType<typeof setTimeout> | undefined; on: boolean;
    }
    interface Link { node: WeakRef<AudioNode>; context: BaseAudioContext; output: number; routed: boolean }
    const host = window as Window & {
        __scSoundFx?: SoundFxBridge;
        __scAudioTap?: () => { context: AudioContext; gain: GainNode } | null;
    };
    if (host.__scSoundFx) {
        host.__scSoundFx.set(first);
        return;
    }
    if (typeof AudioNode !== 'function' || typeof AudioDestinationNode !== 'function') return;
    // Ручки двигаются плавно: скачок усиления слышен щелчком
    const GLIDE = 0.03;
    // Столько эффект возвращается к ровному звуку, прежде чем уйти из цепочки, мс
    const LEAVE = 400;
    const HALL = 2.6;
    const proto = AudioNode.prototype;
    const nativeConnect = proto.connect as (this: AudioNode, target: AudioNode | AudioParam, output?: number, input?: number) => AudioNode;
    const nativeDisconnect = proto.disconnect as (this: AudioNode, ...args: unknown[]) => void;
    let now: SoundFx = first;
    let last = first.reverb || usual;
    // Узлы, выведенные прямо в выход, по контекстам. Звук песен идёт только в тех, где есть источник-элемент: у звуков
    // интерфейса и пластинки под рукой контексты свои, их не трогаем
    let links: Link[] = [];
    const songs = new WeakSet<BaseAudioContext>();
    const buses: Bus[] = [];
    let seen = false;
    let watcher: ReturnType<typeof setInterval> | undefined;

    const active = (): boolean => now.reverb > 0 || now.bands.some((band) => band !== 0);

    // Зал: затухающий шум, верхние частоты гаснут раньше нижних, каналы разные. Шум с постоянным зерном, звучит всегда одинаково
    function hallOf(context: AudioContext): AudioBuffer {
        const rate = context.sampleRate;
        const size = Math.floor(rate * HALL);
        const buffer = context.createBuffer(2, size, rate);
        const lag = Math.floor(rate * 0.018);
        for (let side = 0; side < 2; side++) {
            const data = buffer.getChannelData(side);
            let seed = 7919 * (side + 1);
            let soft = 0;
            for (let i = lag; i < size; i++) {
                seed = (seed * 16807) % 2147483647;
                const age = (i - lag) / (size - lag);
                soft += ((seed / 1073741823.5 - 1) - soft) * (0.55 - 0.45 * age);
                data[i] = soft * Math.exp(-6.2 * age) * Math.min(1, (i - lag) / (rate * 0.006));
            }
        }
        return buffer;
    }
    function build(context: AudioContext): Bus {
        const input = context.createGain();
        const filters = freqs.map((freq) => {
            const filter = context.createBiquadFilter();
            filter.type = 'peaking';
            filter.frequency.value = Math.min(freq, context.sampleRate / 2.1);
            filter.Q.value = 1.41;
            filter.gain.value = 0;
            return filter;
        });
        const sum = context.createGain();
        const dry = context.createGain();
        const wet = context.createGain();
        wet.gain.value = 0;
        // Ограничитель: поднятые басы не хрипят. Chromium сам добавляет к нему усиление, выходной регулятор его снимает
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -2;
        limiter.knee.value = 0;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;
        const out = context.createGain();
        out.gain.value = Math.pow(10, (-2 * (1 - 1 / 20) * 0.6) / 20);
        let tail: AudioNode = input;
        for (const filter of filters) {
            nativeConnect.call(tail, filter);
            tail = filter;
        }
        nativeConnect.call(tail, dry);
        nativeConnect.call(dry, sum);
        nativeConnect.call(wet, sum);
        nativeConnect.call(sum, limiter);
        nativeConnect.call(limiter, out);
        const bus: Bus = { context, input, filters, sum, dry, wet, limiter, out, hall: null, off: undefined, on: false };
        buses.push(bus);
        return bus;
    }
    const busOf = (context: BaseAudioContext): Bus => buses.find((bus) => bus.context === context) ?? build(context as AudioContext);

    function glide(param: AudioParam, value: number, context: AudioContext): void {
        param.cancelScheduledValues(context.currentTime);
        param.setTargetAtTime(value, context.currentTime, GLIDE);
    }
    function paint(bus: Bus): void {
        const { context } = bus;
        const space = now.reverb / 100;
        // Запас под подъём: половину забирает общий уровень, остальное ограничитель, и громкость не проваливается
        glide(bus.input.gain, Math.pow(10, -Math.max(0, ...now.bands) * 0.5 / 20), context);
        bus.filters.forEach((filter, index) => glide(filter.gain, now.bands[index] ?? 0, context));
        if (space > 0 && !bus.hall) {
            bus.hall = context.createConvolver();
            bus.hall.buffer = hallOf(context);
            nativeConnect.call(bus.filters[bus.filters.length - 1], bus.hall);
            nativeConnect.call(bus.hall, bus.wet);
        }
        glide(bus.wet.gain, space * 1.6, context);
        glide(bus.dry.gain, 1 - 0.35 * space, context);
    }
    function turnOn(bus: Bus): void {
        if (bus.off !== undefined) clearTimeout(bus.off);
        bus.off = undefined;
        if (!bus.on) {
            bus.on = true;
            nativeConnect.call(bus.out, bus.context.destination);
        }
        paint(bus);
    }
    function turnOff(bus: Bus): void {
        if (!bus.on || bus.off !== undefined) return;
        paint(bus);
        bus.off = setTimeout(() => {
            bus.off = undefined;
            for (const link of links) if (link.context === bus.context) route(link, false);
            bus.on = false;
            nativeDisconnect.call(bus.out, bus.context.destination);
            if (!bus.hall) return;
            nativeDisconnect.call(bus.filters[bus.filters.length - 1], bus.hall);
            nativeDisconnect.call(bus.hall);
            bus.hall = null;
        }, LEAVE);
    }
    // Узел переезжает с прямого выхода на обработку и обратно. Оба действия попадают в один шаг звука, разрыва нет
    function route(link: Link, on: boolean): boolean {
        const node = link.node.deref();
        if (!node) return false;
        if (link.routed === on) return true;
        const { input, context } = busOf(link.context);
        try {
            nativeDisconnect.call(node, on ? context.destination : input, link.output);
        } catch {
            // Узел уже отключён сайтом: подключать его заново нельзя
            return false;
        }
        nativeConnect.call(node, on ? input : context.destination, link.output);
        link.routed = on;
        return true;
    }
    function apply(): void {
        const on = active();
        if (on) {
            links = links.filter((link) => {
                if (!songs.has(link.context)) return link.node.deref() !== undefined;
                turnOn(busOf(link.context));
                return route(link, true);
            });
        } else buses.forEach(turnOff);
        // Цепочка собрана раньше нас: регулятор играющего трека отдаёт волна, пока сайт не соберёт при нас новую
        if (on && !seen && watcher === undefined) watcher = setInterval(adopt, 1000);
        if ((!on || seen) && watcher !== undefined) {
            clearInterval(watcher);
            watcher = undefined;
        }
    }
    function adopt(): void {
        const tap = host.__scAudioTap?.() ?? null;
        if (!tap || seen) return;
        if (links.some((link) => link.node.deref() === tap.gain)) return;
        songs.add(tap.context);
        links.push({ node: new WeakRef<AudioNode>(tap.gain), context: tap.context, output: 0, routed: false });
        apply();
    }

    proto.connect = function (this: AudioNode, target: AudioNode | AudioParam, ...rest: number[]): AudioNode {
        // Источник-элемент подключают первым: с этого места контекст считается музыкальным
        if (typeof MediaElementAudioSourceNode === 'function' && this instanceof MediaElementAudioSourceNode && !songs.has(this.context)) {
            songs.add(this.context);
            seen = true;
            if (active()) apply();
        }
        if (!(target instanceof AudioDestinationNode)) return nativeConnect.call(this, target, ...rest);
        const output = rest[0] ?? 0;
        let link = links.find((item) => item.node.deref() === this && item.output === output);
        if (!link) {
            link = { node: new WeakRef<AudioNode>(this), context: this.context, output, routed: false };
            links = links.filter((item) => item.node.deref() !== undefined);
            links.push(link);
        }
        if (active() && songs.has(this.context)) {
            const bus = busOf(this.context);
            turnOn(bus);
            nativeConnect.call(this, bus.input, output);
            link.routed = true;
        } else if (!link.routed) nativeConnect.call(this, target, ...rest);
        return target;
    } as typeof proto.connect;
    proto.disconnect = function (this: AudioNode, ...args: unknown[]): void {
        const whole = args.length === 0;
        const aside = args[0] instanceof AudioDestinationNode || typeof args[0] === 'number';
        const mine = whole || aside ? links.filter((link) => link.node.deref() === this && (typeof args[0] !== 'number' || link.output === args[0])) : [];
        const routed = args[0] instanceof AudioDestinationNode ? mine.find((link) => link.routed) : undefined;
        if (routed) nativeDisconnect.call(this, busOf(this.context).input, ...args.slice(1, 2));
        else nativeDisconnect.apply(this, args);
        if (mine.length) links = links.filter((link) => !mine.includes(link));
    } as typeof proto.disconnect;

    const bridge: SoundFxBridge = {
        set: (value) => {
            now = { bands: [...value.bands], reverb: value.reverb };
            if (now.reverb) last = now.reverb;
            apply();
        },
        state: () => ({ bands: [...now.bands], reverb: now.reverb }),
        toggleReverb: () => {
            bridge.set({ bands: now.bands, reverb: now.reverb ? 0 : last });
            return now.reverb > 0;
        },
        output: () => {
            const bus = buses.find((item) => item.on && item.off === undefined);
            return bus ? { context: bus.context, gain: bus.out } : null;
        },
    };
    host.__scSoundFx = bridge;
    apply();
}

export function soundFxScript(value: SoundFx): string {
    return '(' + installSoundFx.toString() + ')(' + [soundFxOf(value), SOUND_BANDS, SOUND_REVERB].map((item) => JSON.stringify(item)).join(',') + ');';
}
