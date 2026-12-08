/**
 * Catálogo fechado de paletas de campanha: a administradora escolhe uma chave,
 * nunca uma cor livre. Só tema claro. `padrao` espelha o `@theme` de
 * site/src/app/globals.css; o teste de contraste (palettes.spec.ts) garante
 * WCAG AA em todos os pares de TEXT_PAIRS para toda paleta.
 */
export const THEME_TOKENS = [
  'primary',
  'primaryHover',
  'secondary',
  'secondaryHover',
  'accent',
  'accentHover',
  'accentStrong',
  'background',
  'surface',
  'text',
  'muted',
  'border',
  'borderStrong'
] as const

export type ThemeToken = (typeof THEME_TOKENS)[number]

export const PALETTE_KEYS = [
  'padrao',
  'natal',
  'dia-das-maes',
  'pascoa',
  'namorados',
  'black-friday',
  'verao',
  'outono'
] as const

export type PaletteKey = (typeof PALETTE_KEYS)[number]

export interface Palette {
  label: string
  tokens: Record<ThemeToken, string>
}

export const PALETTES: Record<PaletteKey, Palette> = {
  padrao: {
    label: 'Padrão',
    tokens: {
      primary: '#3c7170',
      primaryHover: '#2d5857',
      secondary: '#cfe8e7',
      secondaryHover: '#bcdddb',
      accent: '#b8893b',
      accentHover: '#c99a4a',
      accentStrong: '#8a6224',
      background: '#faf6f0',
      surface: '#ffffff',
      text: '#2b2118',
      muted: '#5f5347',
      border: '#d9cfc0',
      borderStrong: '#8c7f70'
    }
  },
  natal: {
    label: 'Natal',
    tokens: {
      primary: '#8a1c2b',
      primaryHover: '#6e1522',
      secondary: '#f4dcd9',
      secondaryHover: '#ecc9c5',
      accent: '#c9a24a',
      accentHover: '#d8b35c',
      accentStrong: '#8a6420',
      background: '#fbf5ef',
      surface: '#ffffff',
      text: '#2a1a1a',
      muted: '#5e4a48',
      border: '#e0d0c6',
      borderStrong: '#8a7468'
    }
  },
  'dia-das-maes': {
    label: 'Dia das Mães',
    tokens: {
      primary: '#a03a5c',
      primaryHover: '#842c4a',
      secondary: '#f8dfe6',
      secondaryHover: '#f1cdd8',
      accent: '#c98a6a',
      accentHover: '#d89a7b',
      accentStrong: '#8a4f31',
      background: '#fdf6f6',
      surface: '#ffffff',
      text: '#2d1d22',
      muted: '#5f4a50',
      border: '#e8d3d8',
      borderStrong: '#8c6f78'
    }
  },
  pascoa: {
    label: 'Páscoa',
    tokens: {
      primary: '#5f4a9e',
      primaryHover: '#4b3a82',
      secondary: '#e6e0f5',
      secondaryHover: '#d7cff0',
      accent: '#d2a24c',
      accentHover: '#e0b35f',
      accentStrong: '#8a6420',
      background: '#faf8fd',
      surface: '#ffffff',
      text: '#251f33',
      muted: '#554c6b',
      border: '#dcd5ea',
      borderStrong: '#7d7494'
    }
  },
  namorados: {
    label: 'Namorados',
    tokens: {
      primary: '#b3202f',
      primaryHover: '#921a27',
      secondary: '#fadadb',
      secondaryHover: '#f4c6c8',
      accent: '#d28a8a',
      accentHover: '#e09c9c',
      accentStrong: '#8f3a3a',
      background: '#fff7f5',
      surface: '#ffffff',
      text: '#2e1a1a',
      muted: '#614848',
      border: '#ecd2d0',
      borderStrong: '#8f6f6c'
    }
  },
  'black-friday': {
    label: 'Black Friday',
    tokens: {
      primary: '#26262b',
      primaryHover: '#111114',
      secondary: '#ecebe6',
      secondaryHover: '#dedcd4',
      accent: '#d4a93c',
      accentHover: '#e2b94d',
      accentStrong: '#7d5c0f',
      background: '#f6f5f1',
      surface: '#ffffff',
      text: '#18181b',
      muted: '#4f4f55',
      border: '#d6d4cc',
      borderStrong: '#7a7870'
    }
  },
  verao: {
    label: 'Verão',
    tokens: {
      primary: '#0f6f78',
      primaryHover: '#0b5760',
      secondary: '#d4f0ee',
      secondaryHover: '#bfe7e4',
      accent: '#ee7a63',
      accentHover: '#f58b75',
      accentStrong: '#b04a35',
      background: '#fffaf3',
      surface: '#ffffff',
      text: '#1f2a2c',
      muted: '#485558',
      border: '#d8e3de',
      borderStrong: '#6f8386'
    }
  },
  outono: {
    label: 'Outono',
    tokens: {
      primary: '#9a4a24',
      primaryHover: '#7c3a1b',
      secondary: '#f3e2d0',
      secondaryHover: '#ead2b9',
      accent: '#c98b3a',
      accentHover: '#d89c4b',
      accentStrong: '#8a5a14',
      background: '#fbf4ea',
      surface: '#ffffff',
      text: '#2b1f16',
      muted: '#5d4a3a',
      border: '#e1d0bb',
      borderStrong: '#8a7358'
    }
  }
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)

/** Tokens da paleta como variáveis CSS (`--color-primary-hover` etc.). */
export function paletteTokensToCssVars(
  key: PaletteKey
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const token of THEME_TOKENS) {
    out[`--color-${kebab(token)}`] = PALETTES[key].tokens[token]
  }
  return out
}
