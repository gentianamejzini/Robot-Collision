import { describe, expect, it } from 'vitest';
import {
  SCAN_DIRECTIONS,
  STEP_TYPES,
  generateSimulationSteps,
  listCollisions,
  robotCollisions,
} from './robotCollisions.js';

/** Fixtures reused by both the direct-solution and the simulation tests. */
const FIXTURES = [
  {
    name: 'no collisions - all robots move right',
    positions: [5, 4, 3, 2, 1],
    healths: [2, 17, 9, 15, 10],
    directions: 'RRRRR',
    expected: [2, 17, 9, 15, 10],
  },
  {
    name: 'no collisions - all robots move left',
    positions: [1, 2, 3, 4],
    healths: [4, 3, 2, 1],
    directions: 'LLLL',
    expected: [4, 3, 2, 1],
  },
  {
    name: 'LeetCode example 2 - chained collisions',
    positions: [3, 5, 2, 6],
    healths: [10, 10, 15, 12],
    directions: 'RLRL',
    expected: [14],
  },
  {
    name: 'LeetCode example 3',
    positions: [1, 2, 3, 4],
    healths: [5, 3, 4, 2],
    directions: 'RLRL',
    expected: [4, 3],
  },
  {
    name: 'single robot',
    positions: [7],
    healths: [3],
    directions: 'L',
    expected: [3],
  },
  {
    name: 'single collision, right-mover wins',
    positions: [1, 5],
    healths: [5, 3],
    directions: 'RL',
    expected: [4],
  },
  {
    name: 'single collision, left-mover wins',
    positions: [1, 5],
    healths: [3, 5],
    directions: 'RL',
    expected: [4],
  },
  {
    name: 'equal health destroys both robots',
    positions: [1, 5],
    healths: [4, 4],
    directions: 'RL',
    expected: [],
  },
  {
    name: 'all robots destroyed',
    positions: [1, 2, 3, 4],
    healths: [2, 2, 6, 6],
    directions: 'RLRL',
    expected: [],
  },
  {
    name: 'one left-mover survives several collisions',
    positions: [1, 2, 3, 10],
    healths: [1, 1, 1, 10],
    directions: 'RRRL',
    expected: [7],
  },
  {
    name: 'arbitrary input order is sorted internally',
    positions: [40, 10, 30, 20],
    healths: [6, 9, 2, 5],
    directions: 'LRLR',
    expected: [8],
  },
];

describe('robotCollisions', () => {
  for (const fixture of FIXTURES) {
    it(fixture.name, () => {
      expect(robotCollisions(fixture.positions, fixture.healths, fixture.directions)).toEqual(
        fixture.expected,
      );
    });
  }

  it('returns healths in original input order, not sorted-by-position order', () => {
    // Robot #1 sits furthest right, so it is processed last; it must still be
    // reported first because it was given first.
    const positions = [100, 1, 50];
    const healths = [8, 4, 3];
    const directions = 'RLL';

    expect(robotCollisions(positions, healths, directions)).toEqual([8, 4, 3]);
  });

  it('does not mutate the caller arrays', () => {
    const positions = [3, 5, 2, 6];
    const healths = [10, 10, 15, 12];

    robotCollisions(positions, healths, 'RLRL');

    expect(positions).toEqual([3, 5, 2, 6]);
    expect(healths).toEqual([10, 10, 15, 12]);
  });

  it('handles an empty input', () => {
    expect(robotCollisions([], [], '')).toEqual([]);
  });
});

describe('generateSimulationSteps', () => {
  it('agrees with robotCollisions on every fixture', () => {
    for (const fixture of FIXTURES) {
      const { steps, result } = generateSimulationSteps(
        fixture.positions,
        fixture.healths,
        fixture.directions,
      );
      const lastStep = steps[steps.length - 1];

      expect(result).toEqual(fixture.expected);
      expect(lastStep.type).toBe(STEP_TYPES.COMPLETE);
      expect(lastStep.result).toEqual(
        robotCollisions(fixture.positions, fixture.healths, fixture.directions),
      );
    }
  });

  it('starts with initialize then sort, and ends with survivor then complete', () => {
    const { steps } = generateSimulationSteps([3, 5, 2, 6], [10, 10, 15, 12], 'RLRL');

    expect(steps[0].type).toBe(STEP_TYPES.INITIALIZE);
    expect(steps[1].type).toBe(STEP_TYPES.SORT);
    expect(steps[steps.length - 2].type).toBe(STEP_TYPES.SURVIVOR);
    expect(steps[steps.length - 1].type).toBe(STEP_TYPES.COMPLETE);
  });

  it('emits no collision steps when nothing can collide', () => {
    const { steps } = generateSimulationSteps([1, 2, 3], [4, 5, 6], 'RRR');

    expect(steps.some((step) => step.type === STEP_TYPES.COLLISION)).toBe(false);
    expect(steps.filter((step) => step.type === STEP_TYPES.PUSH)).toHaveLength(3);
  });

  it('records one collision per resolved pair for a chain of collisions', () => {
    // Robots at 1,2,3 move right with health 1; the robot at 10 moves left with
    // health 10 and grinds through all three of them.
    const { steps } = generateSimulationSteps([1, 2, 3, 10], [1, 1, 1, 10], 'RRRL');
    const collisions = steps.filter((step) => step.type === STEP_TYPES.COLLISION);

    expect(collisions).toHaveLength(3);

    const healthSteps = steps.filter((step) => step.type === STEP_TYPES.HEALTH_REDUCED);
    const survivorHealths = healthSteps.map(
      (step) => step.robots.find((robot) => robot.id === step.healthChangedRobot).health,
    );

    expect(survivorHealths).toEqual([9, 8, 7]);
  });

  it('destroys both robots in a single step when healths are equal', () => {
    const { steps } = generateSimulationSteps([1, 5], [4, 4], 'RL');
    const destroyStep = steps.find((step) => step.type === STEP_TYPES.ROBOT_DESTROYED);

    expect(destroyStep.destroyedRobots).toHaveLength(2);
    expect(destroyStep.robots.every((robot) => !robot.alive)).toBe(true);
    expect(steps.some((step) => step.type === STEP_TYPES.HEALTH_REDUCED)).toBe(false);
  });

  it('pops the stack when the left-moving robot wins', () => {
    const { steps } = generateSimulationSteps([1, 5], [3, 5], 'RL');
    const pushStep = steps.find((step) => step.type === STEP_TYPES.PUSH);
    const completeStep = steps[steps.length - 1];

    expect(pushStep.stack).toEqual([0]);
    expect(completeStep.stack).toEqual([]);
  });

  it('keeps snapshots independent so steps can be replayed in any order', () => {
    const { steps } = generateSimulationSteps([1, 5], [5, 3], 'RL');
    const first = steps[0].robots.find((robot) => robot.id === 0);
    const last = steps[steps.length - 1].robots.find((robot) => robot.id === 0);

    expect(first.health).toBe(5);
    expect(last.health).toBe(4);
  });

  it('moves colliding robots to their shared midpoint', () => {
    const { steps } = generateSimulationSteps([0, 10], [5, 3], 'RL');
    const collision = steps.find((step) => step.type === STEP_TYPES.COLLISION);
    const [left, right] = collision.robots;

    expect(left.renderPosition).toBeCloseTo(5);
    expect(right.renderPosition).toBeCloseTo(5);
  });

  it('labels robots with their 1-based original index', () => {
    const { steps } = generateSimulationSteps([40, 10], [3, 4], 'LR');
    const initialize = steps[0];

    expect(initialize.robots.find((robot) => robot.position === 40).label).toBe('Robot #1');
    expect(initialize.robots.find((robot) => robot.position === 10).label).toBe('Robot #2');
  });
});

describe('scan direction (left to right vs right to left)', () => {
  it('gives the same answer for every fixture in both directions', () => {
    for (const fixture of FIXTURES) {
      const rtl = robotCollisions(
        fixture.positions,
        fixture.healths,
        fixture.directions,
        SCAN_DIRECTIONS.RIGHT_TO_LEFT,
      );
      expect(rtl).toEqual(fixture.expected);

      const { result } = generateSimulationSteps(
        fixture.positions,
        fixture.healths,
        fixture.directions,
        SCAN_DIRECTIONS.RIGHT_TO_LEFT,
      );
      expect(result).toEqual(fixture.expected);
    }
  });

  it('agrees on 300 random inputs', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    for (let run = 0; run < 300; run += 1) {
      const count = 1 + Math.floor(random() * 12);
      const pool = Array.from({ length: 40 }, (_, i) => i + 1);
      const positions = [];
      for (let i = 0; i < count; i += 1) {
        positions.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
      }
      const healths = positions.map(() => 1 + Math.floor(random() * 6));
      const directions = positions.map(() => (random() < 0.5 ? 'L' : 'R')).join('');

      const ltr = robotCollisions(positions, healths, directions, SCAN_DIRECTIONS.LEFT_TO_RIGHT);
      const rtl = robotCollisions(positions, healths, directions, SCAN_DIRECTIONS.RIGHT_TO_LEFT);
      expect(rtl).toEqual(ltr);
      expect(generateSimulationSteps(positions, healths, directions, 'rtl').result).toEqual(ltr);
    }
  });

  it('in right-to-left mode the waiting robots are the left-movers', () => {
    const { steps } = generateSimulationSteps([1, 2, 3, 10], [10, 1, 1, 1], 'RLLL', 'rtl');
    const pushes = steps.filter((step) => step.type === STEP_TYPES.PUSH);

    expect(pushes).toHaveLength(3);
    // The right-moving robot is the one that travels through the chain.
    const collisions = listCollisions(steps);
    expect(collisions).toHaveLength(3);
    expect(collisions.every((collision) => collision.movingRobot === 0)).toBe(true);
  });

  it('the travelling robot moves right in right-to-left mode', () => {
    const { steps } = generateSimulationSteps([0, 10], [5, 3], 'RL', 'rtl');
    const approach = steps.find((step) => step.type === STEP_TYPES.APPROACH);
    const mover = approach.robots.find((robot) => robot.id === approach.collision.movingRobot);

    expect(mover.direction).toBe('R');
    expect(mover.renderPosition > mover.position).toBe(true);
  });
});

describe('collision details', () => {
  it('numbers collisions and records their outcome', () => {
    const { steps } = generateSimulationSteps([3, 5, 2, 6], [10, 10, 15, 12], 'RLRL');
    const collisions = listCollisions(steps);

    expect(collisions.map((collision) => collision.number)).toEqual([1, 2]);
    expect(collisions[0].outcome).toBe('both');
    expect(collisions[1].outcome).toBe('waiting');
    expect(collisions[1].winnerHealthAfter).toBe(14);
    expect(steps[collisions[0].stepIndex].type).toBe(STEP_TYPES.COLLISION);
  });

  it('tags every step with its phase', () => {
    const { steps } = generateSimulationSteps([1, 5], [5, 3], 'RL');

    expect(steps[0].phase).toBe('start');
    expect(steps[1].phase).toBe('sort');
    expect(steps.some((step) => step.phase === 'scan')).toBe(true);
    expect(steps[steps.length - 1].phase).toBe('result');
  });

  it('lets survivors drive away in their own direction', () => {
    const { steps } = generateSimulationSteps([1, 2, 8, 9], [3, 3, 3, 3], 'LLRR');
    const exit = steps.find((step) => step.type === STEP_TYPES.EXIT);

    for (const robot of exit.robots) {
      expect(robot.state).toBe('leaving');
      if (robot.direction === 'R') expect(robot.renderPosition > robot.position).toBe(true);
      else expect(robot.renderPosition < robot.position).toBe(true);
    }
  });

  it('skips the exit step when nobody survives', () => {
    const { steps } = generateSimulationSteps([1, 5], [4, 4], 'RL');

    expect(steps.some((step) => step.type === STEP_TYPES.EXIT)).toBe(false);
  });
});

describe('meeting points (test report D1)', () => {
  it('robots that start at a and b meet at (a + b) / 2, even after earlier collisions', () => {
    // Robot #3 (L, health 9) first beats robot #2 at x = 4, then meets robot #1.
    const { steps } = generateSimulationSteps([1, 3, 5], [1, 1, 9], 'RRL');
    const collisions = listCollisions(steps);

    expect(collisions).toHaveLength(2);
    expect(collisions[0].point).toBe(4);
    expect(collisions[0].time).toBe(1);
    expect(collisions[1].point).toBe(3); // was 2.5
    expect(collisions[1].time).toBe(2);
  });

  it('holds for every collision of 300 random inputs, in both scan directions', () => {
    let seed = 11;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    for (let run = 0; run < 300; run += 1) {
      const count = 2 + Math.floor(random() * 9);
      const pool = Array.from({ length: 40 }, (_, i) => i + 1);
      const positions = [];
      for (let i = 0; i < count; i += 1) positions.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
      const healths = positions.map(() => 1 + Math.floor(random() * 5));
      const directions = positions.map(() => (random() < 0.5 ? 'L' : 'R')).join('');

      for (const scan of ['ltr', 'rtl']) {
        const { steps } = generateSimulationSteps(positions, healths, directions, scan);
        for (const collision of listCollisions(steps)) {
          const a = positions[collision.waitingRobot];
          const b = positions[collision.movingRobot];
          expect(collision.point).toBe((a + b) / 2);
          expect(collision.time).toBe(Math.abs(b - a) / 2);

          // On the impact frame both robots are drawn exactly at that point.
          const impact = steps[collision.stepIndex];
          for (const id of [collision.waitingRobot, collision.movingRobot]) {
            expect(impact.robots.find((robot) => robot.id === id).renderPosition).toBe(collision.point);
          }
        }
      }
    }
  });
});
