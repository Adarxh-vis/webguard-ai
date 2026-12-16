import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type PlanTier = "starter" | "pro" | "enterprise";

interface PlanState {
  tier: PlanTier;
  paywallOpen: boolean;
  paywallFeature: string | null;

  setTier: (tier: PlanTier) => void;
  openPaywall: (feature?: string) => void;
  closePaywall: () => void;
}

export const PLAN_LIMITS: Record<
  PlanTier,
  { name: string; scansPerMonth: number; maxTargets: number; bulkUrls: number }
> = {
  starter: {
    name: "Starter (Free)",
    scansPerMonth: 10,
    maxTargets: 2,
    bulkUrls: 5,
  },
  pro: {
    name: "Pro Security",
    scansPerMonth: 500,
    maxTargets: 25,
    bulkUrls: 20,
  },
  enterprise: {
    name: "Enterprise",
    scansPerMonth: 99999,
    maxTargets: 99999,
    bulkUrls: 100,
  },
};

export const usePlanStore = create<PlanState>()(
  persist(
    (set) => ({
      tier: "starter",
      paywallOpen: false,
      paywallFeature: null,

      setTier: (tier) => set({ tier }),
      openPaywall: (feature) =>
        set({ paywallOpen: true, paywallFeature: feature ?? null }),
      closePaywall: () => set({ paywallOpen: false, paywallFeature: null }),
    }),
    {
      name: "webguard-plan",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ tier: s.tier }),
    },
  ),
);
