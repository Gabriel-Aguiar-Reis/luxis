'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import { useAuthStore } from '@/stores/use-auth-store'

export type TourRole = 'ADMIN' | 'ASSISTANT' | 'RESELLER'

const TOUR_ROLES: TourRole[] = ['ADMIN', 'ASSISTANT', 'RESELLER']
const STORAGE_PREFIX = 'luxis-onboarding-complete'
export const TOUR_TOTAL_STEPS = 5

/** Chave de conclusão por perfil: cada papel tem o seu próprio tour. */
export function onboardingStorageKey(role: TourRole) {
  return `${STORAGE_PREFIX}:${role}`
}

function toTourRole(role: string | null | undefined): TourRole | null {
  return TOUR_ROLES.includes(role as TourRole) ? (role as TourRole) : null
}

interface OnboardingContextType {
  /** Já lemos o localStorage para o papel atual. */
  isHydrated: boolean
  /** Papel do tour (null fora das áreas /home e /my-space). */
  role: TourRole | null
  isOnboardingComplete: boolean
  currentStep: number
  totalSteps: number
  /** Só "Concluir" e "Pular" marcam como concluído. */
  completeOnboarding: () => void
  skipOnboarding: () => void
  /** Reabre o tour (usado pela página de Ajuda e pelas Configurações). */
  startOnboarding: () => void
  setCurrentStep: (step: number) => void
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
)

export function OnboardingProvider({
  children
}: {
  children: React.ReactNode
}) {
  const userRole = useAuthStore((state) => state.user?.role)
  const role = toTourRole(userRole)

  const [hydratedRole, setHydratedRole] = useState<TourRole | null>(null)
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(true)
  const [currentStep, setCurrentStep] = useState(0)

  useEffect(() => {
    if (!role) {
      setHydratedRole(null)
      return
    }
    let completed = false
    try {
      completed = localStorage.getItem(onboardingStorageKey(role)) === 'true'
    } catch {
      completed = false
    }
    setIsOnboardingComplete(completed)
    setCurrentStep(0)
    setHydratedRole(role)
  }, [role])

  const markComplete = useCallback(() => {
    if (role) {
      try {
        localStorage.setItem(onboardingStorageKey(role), 'true')
      } catch {
        // sem localStorage: o tour só não é lembrado
      }
    }
    setIsOnboardingComplete(true)
    setCurrentStep(0)
  }, [role])

  const startOnboarding = useCallback(() => {
    if (role) {
      try {
        localStorage.removeItem(onboardingStorageKey(role))
      } catch {
        // ignora
      }
    }
    setIsOnboardingComplete(false)
    setCurrentStep(0)
  }, [role])

  const value = useMemo<OnboardingContextType>(
    () => ({
      isHydrated: role !== null && hydratedRole === role,
      role,
      isOnboardingComplete,
      currentStep,
      totalSteps: TOUR_TOTAL_STEPS,
      completeOnboarding: markComplete,
      skipOnboarding: markComplete,
      startOnboarding,
      setCurrentStep
    }),
    [
      role,
      hydratedRole,
      isOnboardingComplete,
      currentStep,
      markComplete,
      startOnboarding
    ]
  )

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  )
}

export function useOnboarding() {
  const context = useContext(OnboardingContext)
  if (context === undefined) {
    throw new Error('useOnboarding must be used within an OnboardingProvider')
  }
  return context
}
