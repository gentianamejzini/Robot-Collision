import { useMemo } from 'react';
import { STEP_TYPES, listCollisions } from '../algorithms/robotCollisions.js';
import { classNames } from '../utils/helpers.js';
import './CollisionLog.css';

/** Steps of a collision after which its outcome is visible on screen. */
const OUTCOME_SHOWN = new Set([STEP_TYPES.ROBOT_DESTROYED, STEP_TYPES.HEALTH_REDUCED]);

/**
 * "What happened so far": every collision up to the current step, with who
 * hit whom, the health comparison and the outcome. Click one to jump to it.
 */
export default function CollisionLog({ steps, stepIndex, onSeek }) {
  const collisions = useMemo(() => listCollisions(steps), [steps]);
  const step = steps[stepIndex];

  if (!step) {
    return (
      <section className="card" aria-labelledby="collision-log-title">
        <div className="card__header">
          <h2 className="card__title" id="collision-log-title">
            What Happened
          </h2>
        </div>
        <p className="collision-log__empty">Run the algorithm to see the history of collisions.</p>
      </section>
    );
  }

  const activeNumber = step.collision?.number ?? null;
  // A collision is listed as soon as the robots start driving toward each other.
  const visible = collisions.filter(
    (collision) => collision.stepIndex - 1 <= stepIndex || collision.number === activeNumber,
  );
  const destroyedSoFar = step.robots.filter((robot) => !robot.alive).length;
  const finished = step.phase === 'result';

  const robotOf = (id) => step.robots.find((robot) => robot.id === id);
  const name = (id) => `#${(robotOf(id)?.originalIndex ?? id) + 1}`;
  const arrow = (id) => (robotOf(id)?.direction === 'R' ? '→' : '←');

  return (
    <section className="card collision-log" aria-labelledby="collision-log-title">
      <div className="card__header">
        <h2 className="card__title" id="collision-log-title">
          What Happened
        </h2>
        <span className="card__hint">
          {finished ? `${collisions.length} total` : `${visible.length} so far`}
        </span>
      </div>

      <div className="collision-log__stats">
        <span>
          <strong>{visible.length}</strong> collision{visible.length === 1 ? '' : 's'}
        </span>
        <span>
          <strong>{destroyedSoFar}</strong> destroyed
        </span>
        <span>
          <strong>{step.robots.length - destroyedSoFar}</strong> still alive
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="collision-log__empty">
          No collisions yet. Two robots collide only when they drive <em>toward</em> each other: a robot
          moving → on the left meets a robot moving ← on the right.
        </p>
      ) : (
        <p className="collision-log__note">
          Collisions are numbered in the order the algorithm resolves them. <em>t</em> is the moment the crash
          really happens, so the order in time can be different.
        </p>
      )}

      {visible.length > 0 && (
        <ol className="collision-log__list">
          {visible.map((collision) => {
            const isActive = collision.number === activeNumber;
            const showOutcome = !isActive || OUTCOME_SHOWN.has(step.type);
            const [leftId, rightId] = [collision.waitingRobot, collision.movingRobot].sort(
              (a, b) => (robotOf(a)?.position ?? 0) - (robotOf(b)?.position ?? 0),
            );
            const healthOf = (id) =>
              id === collision.waitingRobot ? collision.before.waiting : collision.before.mover;
            const leftHealth = healthOf(leftId);
            const rightHealth = healthOf(rightId);
            const sign = leftHealth === rightHealth ? '=' : leftHealth > rightHealth ? '>' : '<';

            return (
              <li key={collision.number}>
                <button
                  type="button"
                  className={classNames('collision-log__item', isActive && 'collision-log__item--active')}
                  onClick={() => onSeek(collision.stepIndex)}
                  title="Jump to this collision"
                >
                  <span className="collision-log__number">#{collision.number}</span>
                  <span className="collision-log__duel">
                    Robot {name(leftId)} {arrow(leftId)} <span className="collision-log__hp">♥{leftHealth}</span>
                    <span className="collision-log__sign">{sign}</span>
                    <span className="collision-log__hp">♥{rightHealth}</span> {arrow(rightId)} Robot {name(rightId)}
                  </span>
                  <span className="collision-log__outcome">
                    {!showOutcome
                      ? isActive && step.type === STEP_TYPES.APPROACH
                        ? 'driving toward each other…'
                        : 'comparing health…'
                      : collision.outcome === 'both'
                        ? '💀 both destroyed'
                        : `🏆 Robot ${name(collision.winner)} wins, ♥ ${collision.winnerHealthAfter} left`}
                  </span>
                  <span className="collision-log__where">
                    meet at x = {formatNumber(collision.point)} · t = {formatNumber(collision.time)}
                  </span>
                  {isActive && <span className="collision-log__now">now</span>}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {finished && (
        <p className="collision-log__footer">
          After the last collision no two neighbours drive toward each other any more, so the survivors simply
          drive away.
        </p>
      )}
    </section>
  );
}

function formatNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '?';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
