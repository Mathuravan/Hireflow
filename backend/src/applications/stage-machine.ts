import { Stage } from '@prisma/client';

/** Allowed pipeline transitions. REJECTED is terminal; no skipping or going backwards. */
export const TRANSITIONS: Record<Stage, Stage[]> = {
  SUBMITTED: [Stage.SCREENING, Stage.REJECTED],
  SCREENING: [Stage.INTERVIEW, Stage.REJECTED],
  INTERVIEW: [Stage.OFFER, Stage.REJECTED],
  OFFER: [Stage.REJECTED],
  REJECTED: [],
};

export const canTransition = (from: Stage, to: Stage) => TRANSITIONS[from].includes(to);
