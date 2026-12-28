import { IDLE_START, idlePose, type IdleState, stepIdle } from "./idle-motion.ts";

/** What a run of the idle motion is given. */
type Run = {
  /** How long it runs, in seconds. */
  readonly seconds: number;
  /** What it draws. */
  readonly random: () => number;
  /** Where it starts; at its beginning when not given. */
  readonly from?: IdleState;
  /** Whether the face speaks throughout. */
  readonly speaking?: boolean;
};

/** A frame at 60 fps, in seconds. */
const FRAME = 1 / 60;

/**
 * Runs the idle motion frame by frame.
 *
 * @param run - How long, from where, and what it draws.
 * @returns Where it stood after each frame.
 */
function statesOf(run: Run): Array<IdleState> {
  const { seconds, random, from = IDLE_START, speaking = false } = run;
  const states: Array<IdleState> = [];
  let state = from;

  for (let frame = 0; frame < seconds / FRAME; frame++) {
    state = stepIdle(state, FRAME, speaking, random);
    states.push(state);
  }

  return states;
}

/**
 * Where a run got to.
 *
 * @param states - Its states.
 * @returns The last.
 */
function lastOf(states: ReadonlyArray<IdleState>): IdleState {
  return states.at(-1) ?? IDLE_START;
}

/**
 * Picks the states whose lids are down.
 *
 * @param states - The states.
 * @returns Those amid a blink.
 */
function shutOf(states: ReadonlyArray<IdleState>): Array<IdleState> {
  return states.filter((state) => idlePose(state).weights.eyeBlinkLeft !== undefined);
}

describe("the idle motion", () => {
  it("blinks both eyes for 0.18 s, first at 3 s", () => {
    const shut = shutOf(statesOf({ seconds: 6, random: () => 0 }));

    expect(shut[0]?.clock).to.be.closeTo(3, 2 * FRAME);
    expect(shut).to.have.length.within(9, 11);
    expect(Math.max(...shut.map((state) => idlePose(state).weights.eyeBlinkRight ?? 0))).to.be.closeTo(1, 0.02);
  });

  for (const [drawn, apart] of [[0, 5], [1, 10]] as const) {
    it(`blinks again ${apart} s after when it draws ${drawn}`, () => {
      const shut = shutOf(statesOf({ seconds: 14, random: () => drawn }));
      const second = shut.find(({ clock }) => clock > 4);

      expect(second?.clock).to.be.closeTo((shut[0]?.clock ?? 0) + apart, 3 * FRAME);
    });
  }

  it("begins no blink while the face speaks, and none until a second after", () => {
    const spoken = statesOf({ seconds: 20, random: () => 0, speaking: true });
    const after = statesOf({ seconds: 2, random: () => 0, from: lastOf(spoken) });

    expect(shutOf(spoken)).to.eql([]);
    expect(shutOf(after)[0]?.clock).to.be.closeTo(lastOf(spoken).clock + 1, 3 * FRAME);
  });

  it("leaves a blink further off than that where it was", () => {
    const spoken = statesOf({ seconds: 0.5, random: () => 0, speaking: true });

    expect(lastOf(spoken).nextBlink).to.equal(IDLE_START.nextBlink);
  });

  it("ends a blink under way as the face begins to speak", () => {
    const blinking = lastOf(statesOf({ seconds: 3.05, random: () => 0 }));
    const spoken = statesOf({ seconds: 1, random: () => 0, from: blinking, speaking: true });

    expect(shutOf([blinking])).to.have.length(1);
    expect(shutOf(spoken)).to.have.length.within(5, 10);
    expect(shutOf([lastOf(spoken)])).to.eql([]);
  });

  it("glances at the place it draws, the eyes most of the way there in a fifth of a second", () => {
    const drawn = [
      1,
      0,
      0.5,
    ];
    const last = lastOf(statesOf({ seconds: 2.25, random: () => drawn.shift() ?? 0.5 }));
    const { gaze, gazeTarget } = last;

    expect(gazeTarget).to.eql([0.055, -0.025]);
    expect(gaze[0]).to.be.within(0.05, 0.055);
    expect(idlePose(last).eyes).to.eql([-gaze[1], gaze[0], 0]);
  });

  it("holds the painted gaze while the face speaks, drawing nothing, and glances away no sooner than 0.8 s after", () => {
    const draws: Array<number> = [];
    const aside: IdleState = { ...IDLE_START, gaze: [0.055, 0.025], gazeTarget: [0.055, 0.025] };
    const spoken = lastOf(statesOf({ seconds: 6, random: () => draws.push(1), from: aside, speaking: true }));
    const after = statesOf({ seconds: 2, random: () => 1, from: spoken });
    const away = after.find(({ gazeTarget }) => gazeTarget[0] !== 0);

    expect(draws).to.eql([]);
    expect(Math.hypot(...spoken.gaze)).to.be.closeTo(0, 0.0001);
    expect(away?.clock).to.be.closeTo(spoken.clock + 0.8, 3 * FRAME);
    expect(away?.gazeTarget).to.eql([0.055, 0.025]);
  });

  it("sways the head and lifts the brow by its clock alone, a hair either way", () => {
    const { head, weights } = idlePose({ ...IDLE_START, clock: 10 });

    expect(head.every((turn) => turn !== 0 && Math.abs(turn) <= 0.02)).to.equal(true);
    expect(idlePose({ ...IDLE_START, clock: 11 }).head).to.not.eql(head);
    expect(weights.browInnerUp).to.be.within(0, 0.06);
    expect(Object.keys(weights)).to.eql(["browInnerUp"]);
  });

  it("goes the same way for the same draws", () => {
    expect(statesOf({ seconds: 8, random: () => 0.3 })).to.eql(statesOf({ seconds: 8, random: () => 0.3 }));
  });
});
