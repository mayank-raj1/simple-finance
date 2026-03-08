const HEX_PATTERN = /^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const DEFAULT_ACCESSIBLE_NEUTRAL = "#9E9E9E";

export const DARK_CARD_SURFACE = "#171717";

type RgbColor = {
  r: number;
  g: number;
  b: number;
};

type HslColor = {
  h: number;
  s: number;
  l: number;
};

export type AccessibleAccentStyles = {
  color: string;
  borderColor: string;
  backgroundColor: string;
  dotColor: string;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizeHex(hex: string): string | null {
  if (!HEX_PATTERN.test(hex)) {
    return null;
  }

  const trimmed = hex.replace("#", "");
  const expanded = trimmed.length === 3
    ? trimmed
      .split("")
      .map((channel) => `${channel}${channel}`)
      .join("")
    : trimmed;

  return `#${expanded.toUpperCase()}`;
}

function hexToRgb(hex: string): RgbColor | null {
  const normalized = normalizeHex(hex);
  if (!normalized) {
    return null;
  }

  const value = Number.parseInt(normalized.slice(1), 16);

  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function rgbToHex({ r, g, b }: RgbColor) {
  const channels = [r, g, b].map((channel) =>
    clamp(Math.round(channel), 0, 255).toString(16).padStart(2, "0").toUpperCase()
  );

  return `#${channels.join("")}`;
}

function srgbToLinear(channel: number) {
  const normalized = channel / 255;

  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function getRelativeLuminance(color: RgbColor) {
  const red = srgbToLinear(color.r);
  const green = srgbToLinear(color.g);
  const blue = srgbToLinear(color.b);

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;

  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l: lightness * 100 };
  }

  const saturation = lightness > 0.5
    ? delta / (2 - max - min)
    : delta / (max + min);

  let hue = 0;

  switch (max) {
    case red:
      hue = (green - blue) / delta + (green < blue ? 6 : 0);
      break;
    case green:
      hue = (blue - red) / delta + 2;
      break;
    default:
      hue = (red - green) / delta + 4;
      break;
  }

  return {
    h: hue * 60,
    s: saturation * 100,
    l: lightness * 100,
  };
}

function hueToRgb(p: number, q: number, t: number) {
  let next = t;

  if (next < 0) next += 1;
  if (next > 1) next -= 1;
  if (next < 1 / 6) return p + (q - p) * 6 * next;
  if (next < 1 / 2) return q;
  if (next < 2 / 3) return p + (q - p) * (2 / 3 - next) * 6;
  return p;
}

function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hue = ((h % 360) + 360) % 360 / 360;
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;

  if (saturation === 0) {
    const value = Math.round(lightness * 255);
    return { r: value, g: value, b: value };
  }

  const q = lightness < 0.5
    ? lightness * (1 + saturation)
    : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;

  return {
    r: Math.round(hueToRgb(p, q, hue + 1 / 3) * 255),
    g: Math.round(hueToRgb(p, q, hue) * 255),
    b: Math.round(hueToRgb(p, q, hue - 1 / 3) * 255),
  };
}

function toRgba(hex: string, alpha: number) {
  const rgb = hexToRgb(hex);

  if (!rgb) {
    return `rgba(158, 158, 158, ${alpha})`;
  }

  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function getContrastRatio(fgHex: string, bgHex: string) {
  const foreground = hexToRgb(fgHex);
  const background = hexToRgb(bgHex);

  if (!foreground || !background) {
    return 1;
  }

  const lighter = Math.max(
    getRelativeLuminance(foreground),
    getRelativeLuminance(background)
  );
  const darker = Math.min(
    getRelativeLuminance(foreground),
    getRelativeLuminance(background)
  );

  return (lighter + 0.05) / (darker + 0.05);
}

export function adjustColorForContrast(
  fgHex: string,
  bgHex: string,
  minContrast = 4.5
) {
  const normalizedForeground = normalizeHex(fgHex);
  const normalizedBackground = normalizeHex(bgHex);

  if (!normalizedForeground || !normalizedBackground) {
    return DEFAULT_ACCESSIBLE_NEUTRAL;
  }

  if (getContrastRatio(normalizedForeground, normalizedBackground) >= minContrast) {
    return normalizedForeground;
  }

  const foreground = hexToRgb(normalizedForeground);
  const background = hexToRgb(normalizedBackground);

  if (!foreground || !background) {
    return DEFAULT_ACCESSIBLE_NEUTRAL;
  }

  const foregroundHsl = rgbToHsl(foreground);
  const shouldLighten =
    getRelativeLuminance(background) <= getRelativeLuminance(foreground);

  let low = shouldLighten ? foregroundHsl.l : 0;
  let high = shouldLighten ? 100 : foregroundHsl.l;
  let best = normalizedForeground;

  for (let index = 0; index < 24; index += 1) {
    const nextLightness = (low + high) / 2;
    const candidate = rgbToHex(
      hslToRgb({
        h: foregroundHsl.h,
        s: foregroundHsl.s,
        l: nextLightness,
      })
    );
    const contrast = getContrastRatio(candidate, normalizedBackground);

    if (contrast >= minContrast) {
      best = candidate;
      if (shouldLighten) {
        high = nextLightness;
      } else {
        low = nextLightness;
      }
    } else if (shouldLighten) {
      low = nextLightness;
    } else {
      high = nextLightness;
    }
  }

  if (getContrastRatio(best, normalizedBackground) < minContrast) {
    return getContrastRatio("#FFFFFF", normalizedBackground) >= minContrast
      ? "#FFFFFF"
      : "#000000";
  }

  return best;
}

export function getAccessibleAccentStyles(
  accentHex: string,
  bgHex: string,
  minContrast = 4.5
): AccessibleAccentStyles {
  const normalizedAccent = normalizeHex(accentHex) ?? DEFAULT_ACCESSIBLE_NEUTRAL;
  const normalizedBackground = normalizeHex(bgHex) ?? DARK_CARD_SURFACE;
  const color = adjustColorForContrast(
    normalizedAccent,
    normalizedBackground,
    minContrast
  );
  const dotColor = adjustColorForContrast(normalizedAccent, normalizedBackground, 3);

  return {
    color,
    borderColor: toRgba(color, 0.42),
    backgroundColor: toRgba(normalizedAccent, 0.14),
    dotColor,
  };
}
