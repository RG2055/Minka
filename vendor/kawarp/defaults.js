// Size for blur operations (small = fast)
export const BLUR_SIZE = 128;
export const DEFAULTS = Object.freeze({
    warpIntensity: 1.0,
    blurPasses: 8,
    saturation: 1.5,
    tintColor: Object.freeze([0.157, 0.157, 0.235]),
    tintIntensity: 0.15,
    dithering: 0.008,
});
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const LIMITS = {
    warpIntensity: (value) => clamp(value, 0, 1),
    blurPasses: (value) => clamp(Math.floor(value), 0, 40),
    saturation: (value) => clamp(value, 0, 3),
    tintColor: (value) => [
        clamp(value[0], 0, 1),
        clamp(value[1], 0, 1),
        clamp(value[2], 0, 1),
    ],
    tintIntensity: (value) => clamp(value, 0, 1),
    dithering: (value) => clamp(value, 0, 0.1),
};
