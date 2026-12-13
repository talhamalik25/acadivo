// Derives portal theme CSS variables from a school-chosen hex color.
// The raw hex is stored on the school; hover/tint shades and a WCAG-AA-safe
// variant are computed here so components never hard-code the brand red.

const DEFAULT_PRIMARY = "#d60811";
const DEFAULT_HOVER = "#b9050e";
const DEFAULT_TINT = "#fff5f5";

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function mix(hex: string, target: [number, number, number], amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (target[0] - r) * amount, g + (target[1] - g) * amount, b + (target[2] - b) * amount);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export interface PortalThemeVars {
  "--acadivo-action": string;
  "--acadivo-action-hover": string;
  "--acadivo-tint": string;
}

// Returns CSS custom properties for the portal shell, or null for the default theme.
// Ensures the primary color keeps >= 4.5:1 contrast against white text by
// progressively darkening light colors until it passes WCAG AA.
export function portalThemeVars(color?: string | null): PortalThemeVars | null {
  if (!color || !/^#[0-9a-fA-F]{6}$/.test(color)) return null;
  let primary = color.toLowerCase();
  for (let i = 0; i < 12 && contrastRatio(primary, "#ffffff") < 4.5; i++) {
    primary = mix(primary, [0, 0, 0], 0.12);
  }
  return {
    "--acadivo-action": primary,
    "--acadivo-action-hover": mix(primary, [0, 0, 0], 0.15),
    "--acadivo-tint": mix(primary, [255, 255, 255], 0.92),
  };
}

export const PORTAL_THEME_PRESETS = [
  { name: "Acadivo Red", value: DEFAULT_PRIMARY },
  { name: "Navy", value: "#1e3a8a" },
  { name: "Forest", value: "#166534" },
  { name: "Teal", value: "#0f766e" },
  { name: "Indigo", value: "#4338ca" },
  { name: "Burgundy", value: "#9f1239" },
  { name: "Slate", value: "#334155" },
  { name: "Orange", value: "#c2410c" },
] as const;

export { DEFAULT_PRIMARY, DEFAULT_HOVER, DEFAULT_TINT };
