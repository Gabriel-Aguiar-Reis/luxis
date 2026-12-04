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
import {
  clampStep,
  getTourSteps,
  readTourCompleted,
  type TourRole,
  toTourRole,
  writeTourCompleted
} from './tour-steps'

export type { TourRole } from './tour-steps'
export { onboardingStorageKey } from './tour-steps'

function storage() {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

interface OnboardingContextType {
  /** Já lemos o localStorage para o papel atual. */
  isHydrated: boolean
  /** Papel do tour (null fora das áreas /home e /my-space). */
  role: TourRole | null
  isOnboardingComplete: boolean
  currentStep: number
  totalSteps: number
  /** Só "Concluir", "Pular" e Esc marcam como concluído. */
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
  const totalSteps = getTourSteps(role).length

  const [hydratedRole, setHydratedRole] = useState<TourRole | null>(null)
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(true)
  const [currentStep, setStep] = useState(0)

  useEffect(() => {
    if (!role) {
      setHydratedRole(null)
      return
    }
    setIsOnboardingComplete(readTourCompleted(role, storage()))
    setStep(0)
    setHydratedRole(role)
  }, [role])

  const markComplete = useCallback(() => {
    if (role) writeTourCompleted(role, true, storage())
    setIsOnboardingComplete(true)
    setStep(0)
  }, [role])

  const startOnboarding = useCallback(() => {
    if (role) writeTourCompleted(role, false, storage())
    setIsOnboardingComplete(false)
    setStep(0)
  }, [role])

  const setCurrentStep = useCallback(
    (step: number) => setStep(clampStep(step, totalSteps)),
    [totalSteps]
  )

  const value = useMemo<OnboardingContextType>(
    () => ({
      isHydrated: role !== null && hydratedRole === role,
      role,
      isOnboardingComplete,
      currentStep,
      totalSteps,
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
      totalSteps,
      markComplete,
      startOnboarding,
      setCurrentStep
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
