import './CurrentStepPanel.css';

const TYPE_LABELS = {
  initialize: 'Initialize',
  sort: 'Sort by position',
  process: 'Process robot',
  push: 'Push to stack',
  approach: 'Robots approaching',
  collision: 'Collision',
  robotDestroyed: 'Robot destroyed',
  healthReduced: 'Health reduced',
  exit: 'Survivors drive away',
  survivor: 'Collect survivors',
  complete: 'Complete',
};

/**
 * Explains the current step. Every line comes from the step snapshot, so the
 * text always matches the state the algorithm is actually in.
 */
export default function CurrentStepPanel({ step, stepIndex, totalSteps }) {
  if (!step) {
    return (
      <section className="card" aria-labelledby="current-step-title">
        <div className="card__header">
          <h2 className="card__title" id="current-step-title">
            Current Step
          </h2>
        </div>
        <p className="step-panel__empty">Run the algorithm to see a step-by-step explanation.</p>
      </section>
    );
  }

  const currentRobot = step.robots.find((robot) => robot.id === step.currentRobot) ?? null;
  return (
    <section className="card step-panel" aria-labelledby="current-step-title">
      <div className="card__header">
        <h2 className="card__title" id="current-step-title">
          Current Step
        </h2>
        <span className="card__hint">
          {stepIndex + 1} / {totalSteps}
        </span>
      </div>

      <div className="step-panel__headline">
        <span className={`badge badge--${step.type}`}>{TYPE_LABELS[step.type] ?? step.type}</span>
        <p className="step-panel__message" aria-live="polite">
          {step.message}
        </p>
      </div>

      {currentRobot && (
        <div className="step-panel__robot">
          <span className="step-panel__robot-title">Current robot</span>
          <div className="step-panel__robot-grid">
            <span>{currentRobot.label}</span>
            <span>Position: {currentRobot.position}</span>
            <span>Health: {currentRobot.health}</span>
            <span>
              Direction: {currentRobot.direction} {currentRobot.direction === 'R' ? '→' : '←'}
            </span>
          </div>
        </div>
      )}

      {step.collision && <Duel step={step} />}

      <ul className="step-panel__detail">
        {step.detail.map((line, index) => (
          <li key={`${index}-${line}`}>{line}</li>
        ))}
      </ul>
    </section>
  );
}

const OUTCOME_VISIBLE = new Set(['robotDestroyed', 'healthReduced']);

/**
 * The two robots of the current collision side by side: health before the
 * crash, the comparison, and - once the algorithm has resolved it - who won.
 */
function Duel({ step }) {
  const { collision } = step;
  const robotOf = (id) => step.robots.find((robot) => robot.id === id);
  const healthBefore = (id) =>
    id === collision.waitingRobot ? collision.before.waiting : collision.before.mover;

  // Left card = the robot standing further left on the line.
  const [left, right] = [collision.waitingRobot, collision.movingRobot]
    .map(robotOf)
    .filter(Boolean)
    .sort((a, b) => a.position - b.position);
  if (!left || !right) return null;

  const leftHealth = healthBefore(left.id);
  const rightHealth = healthBefore(right.id);
  const top = Math.max(leftHealth, rightHealth, 1);
  const sign = leftHealth === rightHealth ? '=' : leftHealth > rightHealth ? '>' : '<';
  const resolved = OUTCOME_VISIBLE.has(step.type);

  const stage =
    step.type === 'approach'
      ? `They drive toward each other and will meet at x = ${formatPoint(collision.point)}.`
      : step.type === 'collision'
        ? 'Impact! Now compare their health.'
        : collision.outcome === 'both'
          ? 'Same health: nobody wins, both robots are destroyed.'
          : `${robotOf(collision.winner)?.label} wins and keeps going with ${collision.winnerHealthAfter} health.`;

  const card = (robot, health) => {
    const lost = resolved && !robot.alive;
    const won = resolved && robot.id === collision.winner;
    return (
      <div className={`duel__robot${lost ? ' duel__robot--lost' : ''}${won ? ' duel__robot--won' : ''}`}>
        <span className="duel__name">
          {robot.label} {robot.direction === 'R' ? '→' : '←'}
        </span>
        <span className="duel__bar">
          <span className="duel__bar-fill" style={{ width: `${(health / top) * 100}%` }} />
        </span>
        <span className="duel__health">
          ♥ {health}
          {won && <> → {collision.winnerHealthAfter}</>}
        </span>
        <span className="duel__state">
          {!resolved ? (robot.id === collision.movingRobot ? 'driving in' : 'was waiting') : lost ? '💀 destroyed' : '🏆 survives'}
        </span>
      </div>
    );
  };

  return (
    <div className="duel" aria-label={`Collision number ${collision.number}`}>
      <div className="duel__title">
        <span>Collision #{collision.number}</span>
        <span className="duel__rule">rule: more health wins and loses 1 · equal health → both destroyed</span>
      </div>
      <div className="duel__row">
        {card(left, leftHealth)}
        <span className="duel__sign" aria-label="compared with">
          {step.type === 'approach' ? '💥' : sign}
        </span>
        {card(right, rightHealth)}
      </div>
      <p className="duel__stage">{stage}</p>
    </div>
  );
}

function formatPoint(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
