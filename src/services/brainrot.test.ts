// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { BRAINROT_SCRIPT } from './brainrot';

afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

it('скрипт включает сплит-скрин и вторым запуском выключает его', () => {
    // jsdom без canvas: контекст-заглушка, кадры не идут
    const context = new Proxy({}, { get: (_t, key) => (key === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : () => undefined), set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    expect(window.eval(BRAINROT_SCRIPT)).toBe(true);
    expect(document.querySelectorAll('#sc2-brainrot canvas')).toHaveLength(2);
    expect(window.eval(BRAINROT_SCRIPT)).toBe(false);
    expect(document.getElementById('sc2-brainrot')).toBeNull();
});
