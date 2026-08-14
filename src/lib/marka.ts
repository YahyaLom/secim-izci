/** Marka (parti kimliği) yardımcıları — sistemin hangi parti için çalıştığını belirler. */

export interface Marka {
  id: string;
  anahtar: string;
  ad: string;
  kisa_ad: string;
  renk: string;
  logo_url: string | null;
  kare_logo_url: string | null;
  sira: number;
}

/** #rrggbb → "H S% L%" (Tailwind HSL token formatı) */
export const hexToHslParts = (hex: string): { h: number; s: number; l: number } => {
  const m = hex.replace("#", "").trim();
  const full = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
};

const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n));
const hsl = (h: number, s: number, l: number) => `${h} ${clamp(s)}% ${clamp(l)}%`;

/** Seçili markanın rengine göre CSS değişkenlerini uygular. */
export const applyMarkaTheme = (renk: string) => {
  if (!/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(renk.replace("#", "").length === 3 ? renk : renk)) return;
  let parts: { h: number; s: number; l: number };
  try { parts = hexToHslParts(renk); } catch { return; }
  const { h, s, l } = parts;
  const root = document.documentElement;
  root.style.setProperty("--primary", hsl(h, s, l));
  root.style.setProperty("--primary-glow", hsl(h, s, clamp(l + 12)));
  root.style.setProperty("--ring", hsl(h, s, l));
  root.style.setProperty(
    "--gradient-hero",
    `linear-gradient(135deg, hsl(${hsl(h, s, clamp(l - 10))}) 0%, hsl(${hsl(h, s, clamp(l + 5))}) 100%)`,
  );
  root.style.setProperty("--shadow-elegant", `0 10px 30px -12px hsl(${hsl(h, s, clamp(l - 20))} / 0.28)`);
  root.style.setProperty("--sidebar-background", hsl(h, s, clamp(l - 15)));
  root.style.setProperty("--sidebar-primary-foreground", hsl(h, s, clamp(l - 20)));
  root.style.setProperty("--sidebar-accent", hsl(h, s, clamp(l - 22)));
  root.style.setProperty("--sidebar-border", hsl(h, s, clamp(l - 22)));
};
