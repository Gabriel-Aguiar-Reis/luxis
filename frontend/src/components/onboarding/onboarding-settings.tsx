'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { useOnboarding } from './onboarding-provider'
import { useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from '@/lib/i18n/navigation'

export function OnboardingSettings() {
  const { startOnboarding, isOnboardingComplete, role } = useOnboarding()
  const t = useTranslations('Onboarding')
  const router = useRouter()

  if (!role) return null

  // O tour aponta para o painel (indicadores, busca, menu): começa por lá.
  const handleStartOnboarding = () => {
    startOnboarding()
    toast.success(t('restarted'))
    router.push(role === 'RESELLER' ? '/my-space' : '/home')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          {t('settingsTitle')}
        </CardTitle>
        <CardDescription>{t('settingsDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-sm">
            {isOnboardingComplete ? t('settingsDone') : t('settingsActive')}
          </p>
          <Button
            onClick={handleStartOnboarding}
            variant="outline"
            className="min-h-11 w-full sm:w-auto"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            {isOnboardingComplete ? t('settingsRestart') : t('settingsStart')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
