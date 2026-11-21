import type { TestProfileId } from "@netforge/engine";
import { create } from "zustand";

/**
 * État de session de la vue Câblage, par projet : onglet, extrémité où le
 * testeur est branché et profil de test choisis pour chaque câble (jamais
 * enregistrés dans le projet). Le câble testé est la sélection du laboratoire.
 */
export type CablingTab = "tester" | "faults";

export interface CablingSession {
  readonly tab: CablingTab;
  readonly ends: Readonly<Record<string, 0 | 1>>;
  readonly profiles: Readonly<Record<string, TestProfileId>>;
}

const EMPTY: CablingSession = { tab: "tester", ends: {}, profiles: {} };

interface CablingState {
  sessions: Readonly<Record<string, CablingSession>>;
  setTab: (projectId: string, tab: CablingTab) => void;
  setEnd: (projectId: string, linkId: string, end: 0 | 1) => void;
  setProfile: (projectId: string, linkId: string, profile: TestProfileId) => void;
}

export const useCablingStore = create<CablingState>()((set) => {
  const update = (projectId: string, change: (session: CablingSession) => Partial<CablingSession>) => {
    set((state) => {
      const session = state.sessions[projectId] ?? EMPTY;
      return { sessions: { ...state.sessions, [projectId]: { ...session, ...change(session) } } };
    });
  };
  return {
    sessions: {},
    setTab: (projectId, tab) => {
      update(projectId, () => ({ tab }));
    },
    setEnd: (projectId, linkId, end) => {
      update(projectId, (session) => ({ ends: { ...session.ends, [linkId]: end } }));
    },
    setProfile: (projectId, linkId, profile) => {
      update(projectId, (session) => ({ profiles: { ...session.profiles, [linkId]: profile } }));
    },
  };
});

export function useCablingSession(projectId: string): CablingSession {
  return useCablingStore((state) => state.sessions[projectId] ?? EMPTY);
}
