import { create } from "zustand";

/**
 * État de session de la vue Physique, par projet : lieu ou baie choisi
 * (jamais enregistré dans le projet).
 */
interface PhysicalState {
  selected: Readonly<Record<string, string | null>>;
  select: (projectId: string, id: string | null) => void;
}

export const usePhysicalStore = create<PhysicalState>()((set) => ({
  selected: {},
  select: (projectId, id) => {
    set((state) => ({ selected: { ...state.selected, [projectId]: id } }));
  },
}));

export function usePhysicalSelection(projectId: string): string | null {
  return usePhysicalStore((state) => state.selected[projectId] ?? null);
}
