export enum HeaderMode {
  TEXT = 'TEXT',
  BANNER = 'BANNER',
  HERO = 'HERO'
}

export enum HeroSide {
  LEFT = 'LEFT',
  RIGHT = 'RIGHT'
}

/** Estado calculado (nunca gravado): depende só da janela e de `now`. Arquivada é outro eixo. */
export enum CampaignStatus {
  SCHEDULED = 'SCHEDULED',
  ACTIVE = 'ACTIVE',
  ENDED = 'ENDED'
}

/** Campos editáveis de uma campanha (tudo menos id, slug, arquivamento e autoria). */
export interface CampaignWrite {
  name: string
  startsAt: Date
  endsAt: Date
  palette: string
  headerMode: HeaderMode
  title: string | null
  subtitle: string | null
  buttonLabel: string | null
  heroSide: HeroSide | null
  desktopImageUrl: string | null
  desktopFocusX: number
  desktopFocusY: number
  mobileImageUrl: string | null
  mobileFocusX: number
  mobileFocusY: number
  homeTitle: string | null
  homeText: string | null
  homeDesktopImageUrl: string | null
  homeMobileImageUrl: string | null
}
