import { create } from 'zustand'
import type { Category } from '@/lib/types'

/**
 * Ephemeral interface state that should outlive a tab switch but not a restart.
 */
interface UiState {
  /** A workout the user picked by hand, and the day they picked it. */
  picked: { category: Category; on: string } | null
  pick: (category: Category, on: string) => void
}

export const useUi = create<UiState>()((set) => ({
  picked: null,
  pick: (category, on) => set({ picked: { category, on } }),
}))
