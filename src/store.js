import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export const useAppStore = create(
  persist(
    (set) => ({
      resolutions: null,
      areas: null,
      checkins: null,
      profile: null,
      onboardingComplete: false,
      notifications: null,
      setResolutions: (updater) => set((state) => ({
        resolutions: typeof updater === "function" ? updater(state.resolutions) : updater
      })),
      setAreas: (updater) => set((state) => ({
        areas: typeof updater === "function" ? updater(state.areas) : updater
      })),
      setCheckins: (updater) => set((state) => ({
        checkins: typeof updater === "function" ? updater(state.checkins) : updater
      })),
      setProfile: (updater) => set((state) => ({
        profile: typeof updater === "function" ? updater(state.profile) : updater
      })),
      setNotifications: (updater) => set((state) => ({
        notifications: typeof updater === "function" ? updater(state.notifications) : updater
      })),
      completeOnboarding: () => set({ onboardingComplete: true })
    }),
    { name: "anrestra-zustand", storage: createJSONStorage(() => localStorage) }
  )
);
