'use client'

import type { ComponentType } from 'react'
import { useTranslations } from 'next-intl'
import { AnimatePresence, motion } from 'motion/react'
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileBox,
  Package,
  PackageOpen,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Undo2,
  Users
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useRouter } from '@/lib/i18n/navigation'
import { type TourRole, useOnboarding } from './onboarding-provider'

type TourStep = {
  title: string
  description: string
  action?: string
  href?: string
}

const icons: Record<TourRole, ComponentType<{ className?: string }>[]> = {
  ADMIN: [Store, PackageOpen, Truck, ShoppingBag, Undo2],
  ASSISTANT: [ShieldCheck, FileBox, Truck, Undo2, CircleHelp],
  RESELLER: [Package, Users, ShoppingBag, Banknote, Repeat]
}

const roleKey: Record<TourRole, 'admin' | 'assistant' | 'reseller'> = {
  ADMIN: 'admin',
  ASSISTANT: 'assistant',
  RESELLER: 'reseller'
}

/**
 * Tour de primeiro acesso, por perfil. Fechar clicando fora, Esc ou ficar sem
 * botão X é proposital: só "Pular tour" e "Concluir" marcam como concluído.
 */
export function OnboardingModal() {
  const {
    isHydrated,
    role,
    isOnboardingComplete,
    currentStep,
    totalSteps,
    setCurrentStep,
    completeOnboarding,
    skipOnboarding
  } = useOnboarding()
  const t = useTranslations('Onboarding')
  const router = useRouter()

  if (!role) return null

  const steps = t.raw(`${roleKey[role]}.steps`) as TourStep[]
  const open = isHydrated && !isOnboardingComplete && steps.length > 0
  const step = steps[Math.min(currentStep, steps.length - 1)]
  const Icon = icons[role][Math.min(currentStep, icons[role].length - 1)]
  const isLast = currentStep >= steps.length - 1
  const progress = ((currentStep + 1) / steps.length) * 100
  const hasHelpAction = Boolean(step?.href?.includes('/help'))

  const handleNext = () => {
    if (isLast) {
      completeOnboarding()
    } else {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleOpenHelp = () => {
    if (!step?.href) return
    completeOnboarding()
    router.push(step.href as never)
  }

  return (
    <Dialog open={open}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <div className="border-b px-4 pt-4 pb-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-sm">
              {t('progress', { current: currentStep + 1, total: totalSteps })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 px-3"
              onClick={skipOnboarding}
            >
              {t('skip')}
            </Button>
          </div>
          <Progress
            value={progress}
            className="h-2"
            aria-label={t('progress', {
              current: currentStep + 1,
              total: totalSteps
            })}
          />
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <DialogTitle className="sr-only">{step.title}</DialogTitle>
          <DialogDescription className="sr-only">
            {step.description}
          </DialogDescription>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${role}-${currentStep}`}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-start gap-4"
            >
              <div className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-full">
                <Icon className="size-6" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {step.title}
              </h2>
              <p className="text-muted-foreground text-base leading-relaxed">
                {step.description}
              </p>
              {hasHelpAction && step.action && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={handleOpenHelp}
                >
                  {step.action}
                </Button>
              )}
              {isLast && (
                <p className="text-muted-foreground text-sm">{t('helpHint')}</p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setCurrentStep(Math.max(currentStep - 1, 0))}
            disabled={currentStep === 0}
          >
            <ChevronLeft className="mr-1 size-4" />
            {t('previous')}
          </Button>
          <div className="flex gap-1.5" aria-hidden="true">
            {steps.map((_, index) => (
              <div
                key={index}
                className={`h-2 rounded-full transition-all ${
                  index === currentStep
                    ? 'bg-primary w-5'
                    : index < currentStep
                      ? 'bg-primary/50 w-2'
                      : 'bg-muted w-2'
                }`}
              />
            ))}
          </div>
          <Button type="button" className="min-h-11" onClick={handleNext}>
            {isLast ? t('getStarted') : t('next')}
            {!isLast && <ChevronRight className="ml-1 size-4" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
