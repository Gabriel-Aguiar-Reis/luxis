'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  type LucideIcon,
  Palette,
  ShieldCheck,
  Sparkles,
  UserRound
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { AppearanceForm } from '@/components/settings/appearance-form'
import { ProfileForm } from '@/components/settings/profile-form'
import { SecurityForm } from '@/components/settings/security-form'
import { OnboardingSettings } from '@/components/onboarding/onboarding-settings'

type SectionId = 'profile' | 'security' | 'appearance' | 'tour'

type Section = {
  id: SectionId
  icon: LucideIcon
  content: ReactNode
}

const SECTIONS: Section[] = [
  { id: 'profile', icon: UserRound, content: <ProfileForm /> },
  { id: 'security', icon: ShieldCheck, content: <SecurityForm /> },
  { id: 'appearance', icon: Palette, content: <AppearanceForm /> },
  { id: 'tour', icon: Sparkles, content: <OnboardingSettings /> }
]

// Sobe na árvore até achar o contêiner que rola (o corpo do PageShell).
function getScrollParent(node: HTMLElement | null): HTMLElement | null {
  let current = node?.parentElement ?? null
  while (current) {
    const { overflowY } = getComputedStyle(current)
    if (overflowY === 'auto' || overflowY === 'scroll') return current
    current = current.parentElement
  }
  return null
}

export function SettingsPage() {
  const t = useTranslations('Settings')
  const rootRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<SectionId>('profile')

  useEffect(() => {
    const scroller = getScrollParent(rootRef.current)
    if (!scroller) return
    const update = () => {
      const top = scroller.getBoundingClientRect().top + 120
      const atBottom =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4
      let current: SectionId = SECTIONS[0].id
      for (const section of SECTIONS) {
        const el = document.getElementById(`settings-${section.id}`)
        if (el && el.getBoundingClientRect().top <= top) current = section.id
      }
      setActive(atBottom ? SECTIONS[SECTIONS.length - 1].id : current)
    }
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [])

  const goTo = (id: SectionId) => {
    setActive(id)
    document
      .getElementById(`settings-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div
      ref={rootRef}
      className="mx-auto w-full max-w-6xl px-4 pb-8 md:grid md:grid-cols-[200px_minmax(0,1fr)] md:gap-8 md:px-6 md:pt-6"
    >
      <nav
        aria-label={t('sectionsLabel')}
        className="bg-background/95 sticky top-0 z-10 -mx-4 mb-4 flex gap-1 overflow-x-auto border-b px-4 py-2 backdrop-blur [scrollbar-width:none] md:top-6 md:mx-0 md:mb-0 md:flex-col md:self-start md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none"
      >
        {SECTIONS.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => goTo(id)}
            aria-current={active === id ? 'true' : undefined}
            className={cn(
              'flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors',
              active === id
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
          >
            <Icon className="size-4" />
            {t(id)}
          </button>
        ))}
      </nav>

      <div className="min-w-0 space-y-10">
        {SECTIONS.map(({ id, icon: Icon, content }) => (
          <section
            key={id}
            id={`settings-${id}`}
            aria-labelledby={`settings-${id}-title`}
            className="scroll-mt-16 space-y-3 md:scroll-mt-6"
          >
            <div className="space-y-0.5">
              <h2
                id={`settings-${id}-title`}
                className="flex items-center gap-2 text-base font-semibold tracking-tight"
              >
                <Icon className="text-primary size-4" />
                {t(id)}
              </h2>
              <p className="text-muted-foreground text-sm">
                {t(`sections.${id}`)}
              </p>
            </div>
            {content}
          </section>
        ))}
      </div>
    </div>
  )
}
