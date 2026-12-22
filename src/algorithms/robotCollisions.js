/**
 * Robot Collisions - https://leetcode.com/problems/robot-collisions/
 *
 * This module is the single source of truth for the algorithm. It exposes:
 *
 *   robotCollisions(positions, healths, directions, scanDirection?)
 *     -> number[] : healths of the surviving robots, in original input order.
 *
 *   generateSimulationSteps(positions, healths, directions, scanDirection?)
 *     -> { steps, result } : the same run, recorded as immutable snapshots so
 *        the UI can replay it step by step without re-implementing any logic.
 *
 * `scanDirection` chooses which way the algorithm walks the line:
 *
 *   'ltr' (default) - left to right. Robots moving RIGHT wait on the stack and
 *                     every LEFT-moving robot travels into them.
 *   'rtl'           - right to left, the mirror image. Robots moving LEFT wait on
 *                     the stack and every RIGHT-moving robot travels into them.
 *
 * Both scans resolve exactly the same collisions, so the answer is identical.
 *
 * Complexity: O(n log n) time (dominated by the sort), O(n) space.
 */

export const STEP_TYPES = {
  INITIALIZE: 'initialize',
  SORT: 'sort',
  PROCESS: 'process',
  PUSH: 'push',
  APPROACH: 'approach',
  COLLISION: 'collision',
  ROBOT_DESTROYED: 'robotDestroyed',
  HEALTH_REDUCED: 'healthReduced',
  EXIT: 'exit',
  SURVIVOR: 'survivor',
  COMPLETE: 'complete',
};

export const SCAN_DIRECTIONS = {
  LEFT_TO_RIGHT: 'ltr',
  RIGHT_TO_LEFT: 'rtl',
};

/** The four phases every run goes through, in order. */
export const PHASES = [
  { id: 'start', label: 'Start', hint: 'Robots are placed on the line' },
  { id: 'sort', label: 'Sort', hint: 'Order them by position' },
  { id: 'scan', label: 'Collisions', hint: 'Walk the line, resolve every crash' },
  { id: 'result', label: 'Result', hint: 'Survivors drive away' },
];

const PHASE_OF_TYPE = {
  initialize: 'start',
  sort: 'sort',
  process: 'scan',
  push: 'scan',
  approach: 'scan',
  collision: 'scan',
  robotDestroyed: 'scan',
  healthReduced: 'scan',
  exit: 'result',
  survivor: 'result',
  complete: 'result',
};

export function phaseOfStep(step) {
  return PHASE_OF_TYPE[step?.type] ?? 'start';
}

/** How far the two colliding robots travel toward their midpoint on the "approach" frame. */
const APPROACH_RATIO = 0.78;
/** How far survivors drive on the "exit" frame, as a share of the world width. */
const EXIT_RATIO = 0.08;

const ARROW = { R: '→', L: '←' };
const WORD = { R: 'right', L: 'left' };

/** Human readable name used in both the generated messages and the UI. */
export function robotLabel(robot) {
  return `Robot #${robot.originalIndex + 1}`;
}

/** Which robots wait on the stack and which ones travel into them. */
export function scanConfig(scanDirection = SCAN_DIRECTIONS.LEFT_TO_RIGHT) {
  if (scanDirection === SCAN_DIRECTIONS.RIGHT_TO_LEFT) {
    return {
      id: SCAN_DIRECTIONS.RIGHT_TO_LEFT,
      waitDir: 'L',
      moverDir: 'R',
      walk: 'right to left',
      compare: (a, b) => b.position - a.position,
    };
  }

  return {
    id: SCAN_DIRECTIONS.LEFT_TO_RIGHT,
    waitDir: 'R',
    moverDir: 'L',
    walk: 'left to right',
    compare: (a, b) => a.position - b.position,
  };
}

/**
 * Builds the internal working set: one object per input robot, sorted by
 * position (always ascending, so snapshots read left to right on screen).
 * `originalIndex` is preserved so the answer can be rebuilt in input order.
 */
function buildRobots(positions, healths, directions) {
  const directionList = Array.from(directions);

  return positions
    .map((position, index) => ({
      id: index,
      originalIndex: index,
      position,
      health: healths[index],
      direction: directionList[index],
      alive: true,
      // Where the robot is drawn. It starts at its real position and only
      // changes when the robot physically travels.
      renderPosition: position,
    }))
    .sort((a, b) => a.position - b.position);
}

/** Survivor healths, restored to the original input order. */
function collectResult(robots) {
  return robots
    .filter((robot) => robot.alive)
    .sort((a, b) => a.originalIndex - b.originalIndex)
    .map((robot) => robot.health);
}

/**
 * Plain algorithm, no instrumentation. Kept deliberately small so it is easy
 * to compare against the LeetCode reference solution.
 */
export function robotCollisions(positions, healths, directions, scanDirection) {
  const config = scanConfig(scanDirection);
  const robots = buildRobots(positions, healths, directions);
  const order = robots.slice().sort(config.compare);
  /** robots that wait for something to come toward them */
  const stack = [];

  for (const current of order) {
    if (current.direction === config.waitDir) {
      stack.push(current);
      continue;
    }

    // A travelling robot walks back through every waiting robot until it dies
    // or the stack runs out.
    while (stack.length > 0 && current.alive) {
      const top = stack[stack.length - 1];

      if (top.health === current.health) {
        top.alive = false;
        current.alive = false;
        stack.pop();
      } else if (top.health > current.health) {
        top.health -= 1;
        current.alive = false;
      } else {
        current.health -= 1;
        top.alive = false;
        stack.pop();
      }
    }
  }

  return collectResult(robots);
}

/**
 * Instrumented run. Every meaningful transition is recorded as a self
 * contained snapshot: the UI renders `steps[i]` directly and never mutates or
 * derives simulation state on its own.
 */
export function generateSimulationSteps(positions, healths, directions, scanDirection) {
  const config = scanConfig(scanDirection);
  const robots = buildRobots(positions, healths, directions);
  const order = robots.slice().sort(config.compare);
  const stack = [];
  const steps = [];
  let collisionCount = 0;

  const waitArrow = ARROW[config.waitDir];
  const moverArrow = ARROW[config.moverDir];
  const waitWord = WORD[config.waitDir];
  const moverWord = WORD[config.moverDir];

  /**
   * Freezes the current world into a step. Any `state` not passed explicitly
   * is derived from the stack / current robot / alive flags.
   */
  const record = ({
    type,
    message,
    detail = [],
    currentRobot = null,
    collisionPair = null,
    collision = null,
    destroyedRobots = [],
    healthChangedRobot = null,
    survivors = false,
    leaving = false,
    result = null,
  }) => {
    const stackIds = stack.map((robot) => robot.id);

    steps.push({
      type,
      phase: PHASE_OF_TYPE[type],
      scanDirection: config.id,
      message,
      detail,
      currentRobot,
      collisionPair,
      collision,
      destroyedRobots,
      healthChangedRobot,
      stack: stackIds,
      result,
      robots: robots.map((robot) => ({
        id: robot.id,
        originalIndex: robot.originalIndex,
        label: robotLabel(robot),
        position: robot.position,
        renderPosition: robot.renderPosition,
        health: robot.health,
        direction: robot.direction,
        alive: robot.alive,
        state: resolveState(robot, {
          stackIds,
          currentRobot,
          collisionPair,
          survivors,
          leaving,
        }),
      })),
    });
  };

  const describe = (robot) => `${robotLabel(robot)} ${ARROW[robot.direction]} health ${robot.health}`;
  const listLabels = (list) => list.map((robot) => robotLabel(robot)).join(', ');

  // ---------------------------------------------------------------- start
  record({
    type: STEP_TYPES.INITIALIZE,
    message: `Start: ${robots.length} robot${robots.length === 1 ? '' : 's'} stand on the line.`,
    detail: [
      'All robots start at the same moment and move at the same speed, each in the direction of its arrow.',
      'When two robots meet, the one with more health survives and loses 1 health. Equal health destroys both.',
      ...robots
        .slice()
        .sort((a, b) => a.originalIndex - b.originalIndex)
        .map(
          (robot) =>
            `${robotLabel(robot)} · position ${robot.position} · health ${robot.health} · moving ${
              WORD[robot.direction] ?? robot.direction
            } ${ARROW[robot.direction] ?? ''}`,
        ),
    ],
  });

  // ---------------------------------------------------------------- sort
  record({
    type: STEP_TYPES.SORT,
    message: `Sort the robots by position and walk the line from ${config.walk}.`,
    detail: [
      'Robots only ever meet their neighbours, so walking the line in order lets a stack resolve every collision.',
      `Visiting order: ${order.map((robot) => robotLabel(robot)).join(' → ')}`,
      `Robots moving ${waitWord} ${waitArrow} will wait on a stack; robots moving ${moverWord} ${moverArrow} travel into them.`,
      'This sort is what makes the algorithm O(n log n).',
    ],
  });

  // ---------------------------------------------------------------- scan
  for (const current of order) {
    const top = stack[stack.length - 1];
    const waits = current.direction === config.waitDir;

    record({
      type: STEP_TYPES.PROCESS,
      message: `Look at ${robotLabel(current)} (position ${current.position}, moving ${WORD[current.direction]} ${
        ARROW[current.direction]
      }).`,
      detail: waits
        ? [
            `${robotLabel(current)} moves ${waitWord}, away from every robot we have already visited, so none of them can reach it.`,
            `It goes on the stack and waits for a robot coming toward it (moving ${moverWord} ${moverArrow}).`,
          ]
        : stack.length === 0
          ? [
              `${robotLabel(current)} moves ${moverWord}, back toward the robots we already visited.`,
              `The stack is empty: nobody is coming toward it, so it drives away untouched.`,
            ]
          : [
              `${robotLabel(current)} moves ${moverWord}, toward the robots waiting on the stack.`,
              `The nearest one is the top of the stack: ${robotLabel(top)} moving ${waitWord} ${waitArrow}.`,
              'They drive toward each other, so a collision is certain.',
            ],
      currentRobot: current.id,
    });

    if (waits) {
      stack.push(current);
      record({
        type: STEP_TYPES.PUSH,
        message: `${robotLabel(current)} waits on the stack.`,
        detail: [
          `Stack (bottom → top): ${listLabels(stack)}.`,
          'Every robot is pushed and popped at most once, so the collision phase costs O(n).',
        ],
        currentRobot: current.id,
      });
      continue;
    }

    // Travelling robot: resolve it against the stack until it dies or the
    // stack is empty.
    while (stack.length > 0 && current.alive) {
      const waiting = stack[stack.length - 1];
      const pair = [waiting.id, current.id];
      collisionCount += 1;

      const before = { waiting: waiting.health, mover: current.health };
      const outcome =
        waiting.health === current.health ? 'both' : waiting.health > current.health ? 'waiting' : 'mover';
      const winner = outcome === 'both' ? null : outcome === 'waiting' ? waiting : current;

      // All robots start at the same moment with the same speed, so two robots
      // that start at a and b always meet at (a + b) / 2, at time |b - a| / 2,
      // no matter what happened to either of them before. The point must come
      // from the starting positions, not from where an earlier collision left
      // the winner on screen.
      const midpoint = (waiting.position + current.position) / 2;
      const time = Math.abs(current.position - waiting.position) / 2;
      const collision = {
        number: collisionCount,
        waitingRobot: waiting.id,
        movingRobot: current.id,
        before,
        outcome,
        winner: winner ? winner.id : null,
        winnerHealthAfter: winner ? winner.health - 1 : null,
        point: midpoint,
        time,
      };

      const waitingStart = waiting.renderPosition;
      const moverStart = current.renderPosition;
      waiting.renderPosition = waitingStart + (midpoint - waitingStart) * APPROACH_RATIO;
      current.renderPosition = moverStart + (midpoint - moverStart) * APPROACH_RATIO;

      record({
        type: STEP_TYPES.APPROACH,
        message: `Collision #${collisionCount} is coming: ${robotLabel(waiting)} ${ARROW[waiting.direction]} and ${robotLabel(
          current,
        )} ${ARROW[current.direction]} drive toward each other.`,
        detail: [
          describe(waiting),
          describe(current),
          `They started at x = ${waiting.position} and x = ${current.position} at the same moment and with the same speed, so they meet halfway: x = (${waiting.position} + ${current.position}) / 2 = ${formatPoint(midpoint)}, at time t = ${formatPoint(time)}.`,
        ],
        currentRobot: current.id,
        collisionPair: pair,
        collision,
      });

      waiting.renderPosition = midpoint;
      current.renderPosition = midpoint;

      const sign = before.waiting === before.mover ? '=' : before.waiting > before.mover ? '>' : '<';

      record({
        type: STEP_TYPES.COLLISION,
        message: `💥 Collision #${collisionCount}: ${robotLabel(waiting)} hits ${robotLabel(current)}.`,
        detail: [
          `Compare health: ${before.waiting} ${sign} ${before.mover}.`,
          outcome === 'both'
            ? 'Equal health: both robots are destroyed.'
            : `${robotLabel(winner)} has more health, so it wins and loses 1 health.`,
        ],
        currentRobot: current.id,
        collisionPair: pair,
        collision,
      });

      if (outcome === 'both') {
        waiting.alive = false;
        current.alive = false;
        stack.pop();

        record({
          type: STEP_TYPES.ROBOT_DESTROYED,
          message: `Both robots are destroyed.`,
          detail: [
            `Health ${before.waiting} equals health ${before.mover}.`,
            `${robotLabel(waiting)} leaves the stack.`,
            stack.length > 0
              ? `Next robot waiting on the stack: ${robotLabel(stack[stack.length - 1])}.`
              : 'The stack is now empty.',
          ],
          currentRobot: current.id,
          collisionPair: pair,
          collision,
          destroyedRobots: pair,
        });
      } else if (outcome === 'waiting') {
        // The waiting robot wins and stays on the stack.
        current.alive = false;

        record({
          type: STEP_TYPES.ROBOT_DESTROYED,
          message: `${robotLabel(current)} is destroyed.`,
          detail: [
            `${before.waiting} > ${before.mover}, so the robot driving in loses.`,
            `${robotLabel(waiting)} stays on the stack.`,
          ],
          currentRobot: current.id,
          collisionPair: pair,
          collision,
          destroyedRobots: [current.id],
        });

        waiting.health -= 1;

        record({
          type: STEP_TYPES.HEALTH_REDUCED,
          message: `${robotLabel(waiting)} survives with 1 health less (${before.waiting} → ${waiting.health}).`,
          detail: [
            `${robotLabel(current)} is gone, so this chain of collisions ends here.`,
            'Move on to the next robot on the line.',
          ],
          currentRobot: current.id,
          collisionPair: pair,
          collision,
          healthChangedRobot: waiting.id,
        });
      } else {
        // The travelling robot wins and keeps scanning the stack.
        waiting.alive = false;
        stack.pop();

        record({
          type: STEP_TYPES.ROBOT_DESTROYED,
          message: `${robotLabel(waiting)} is destroyed.`,
          detail: [
            `${before.mover} > ${before.waiting}, so the waiting robot loses.`,
            `${robotLabel(waiting)} leaves the stack.`,
          ],
          currentRobot: current.id,
          collisionPair: pair,
          collision,
          destroyedRobots: [waiting.id],
        });

        current.health -= 1;

        record({
          type: STEP_TYPES.HEALTH_REDUCED,
          message: `${robotLabel(current)} survives with 1 health less (${before.mover} → ${current.health}).`,
          detail: [
            stack.length > 0
              ? `It keeps driving ${moverWord} ${moverArrow} and now meets ${robotLabel(stack[stack.length - 1])}: another collision follows.`
              : `The stack is empty, so nothing else is in its way. It drives away ${moverArrow}.`,
          ],
          currentRobot: current.id,
          collisionPair: pair,
          collision,
          healthChangedRobot: current.id,
        });
      }
    }
  }

  // ---------------------------------------------------------------- result
  const survivorRobots = robots
    .filter((robot) => robot.alive)
    .sort((a, b) => a.originalIndex - b.originalIndex);

  if (survivorRobots.length > 0) {
    const span = Math.max(1, robots[robots.length - 1].position - robots[0].position);
    const distance = span * EXIT_RATIO;

    for (const robot of survivorRobots) {
      robot.renderPosition += robot.direction === 'R' ? distance : -distance;
    }

    const goingRight = survivorRobots.filter((robot) => robot.direction === 'R');
    const goingLeft = survivorRobots.filter((robot) => robot.direction === 'L');

    record({
      type: STEP_TYPES.EXIT,
      message: 'No more collisions are possible: the survivors drive away.',
      detail: [
        'Every remaining pair of neighbours is either moving the same way or moving apart.',
        goingLeft.length > 0 ? `Driving left ←: ${listLabels(goingLeft)}.` : 'Nobody drives left.',
        goingRight.length > 0 ? `Driving right →: ${listLabels(goingRight)}.` : 'Nobody drives right.',
      ],
      survivors: true,
      leaving: true,
    });
  }

  const result = collectResult(robots);

  record({
    type: STEP_TYPES.SURVIVOR,
    message:
      survivorRobots.length === 0
        ? 'No robot survived.'
        : `Collect ${survivorRobots.length} surviving robot${survivorRobots.length === 1 ? '' : 's'}.`,
    detail:
      survivorRobots.length === 0
        ? ['Every robot was destroyed, so the answer is an empty array.']
        : [
            'Survivors are sorted back into their original input order.',
            ...survivorRobots.map((robot) => `${robotLabel(robot)} → health ${robot.health}`),
          ],
    survivors: true,
  });

  record({
    type: STEP_TYPES.COMPLETE,
    message: 'Algorithm complete.',
    detail: [
      `Output: [${result.join(', ')}]`,
      `${survivorRobots.length} of ${robots.length} robots survived after ${collisionCount} collision${
        collisionCount === 1 ? '' : 's'
      }.`,
    ],
    survivors: true,
    result,
  });

  return { steps, result };
}

/**
 * Every collision of a run, in the order it happened, with the index of the
 * step where its impact is shown. Used by the collision log.
 */
export function listCollisions(steps) {
  const collisions = [];

  steps.forEach((step, index) => {
    if (step.type === STEP_TYPES.COLLISION && step.collision) {
      collisions.push({ ...step.collision, stepIndex: index });
    }
  });

  return collisions;
}

function formatPoint(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Derives the visual state of a robot for a given snapshot. */
function resolveState(robot, { stackIds, currentRobot, collisionPair, survivors, leaving }) {
  if (!robot.alive) return 'destroyed';
  if (collisionPair && collisionPair.includes(robot.id)) return 'colliding';
  if (leaving) return 'leaving';
  if (survivors) return 'survivor';
  if (robot.id === currentRobot) return 'current';
  if (stackIds.includes(robot.id)) return 'stacked';
  return 'idle';
}
