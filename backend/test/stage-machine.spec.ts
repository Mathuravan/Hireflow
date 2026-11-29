import { Stage } from '@prisma/client';
import { canTransition, TRANSITIONS } from '../src/applications/stage-machine';

describe('stage machine', () => {
  it.each([
    [Stage.SUBMITTED, Stage.SCREENING, true],
    [Stage.SCREENING, Stage.INTERVIEW, true],
    [Stage.INTERVIEW, Stage.OFFER, true],
    [Stage.OFFER, Stage.REJECTED, true],
    [Stage.SUBMITTED, Stage.OFFER, false],
    [Stage.INTERVIEW, Stage.SCREENING, false],
    [Stage.REJECTED, Stage.SCREENING, false],
  ])('%s -> %s allowed=%s', (from, to, allowed) => expect(canTransition(from, to)).toBe(allowed));

  it('REJECTED is terminal', () => expect(TRANSITIONS.REJECTED).toHaveLength(0));
});
