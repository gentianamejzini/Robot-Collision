import { classNames } from '../utils/helpers.js';
import './Robot.css';

const ARROWS = { R: '→', L: '←' };

/**
 * A single robot rendered on the world line. Everything it shows comes from the
 * snapshot produced by the algorithm; the component holds no state of its own.
 */
export default function Robot({ robot, percent, lane, nudge = 0, healthChanged = false }) {
  const arrow = ARROWS[robot.direction];

  return (
    <div
      className={classNames(
        'robot',
        `robot--${robot.direction === 'R' ? 'right' : 'left'}`,
        `robot--${robot.state}`,
      )}
      style={{
        left: `${percent}%`,
        '--lane': lane,
        '--nudge': `${nudge}px`,
      }}
      title={`${robot.label} · position ${robot.position} · health ${robot.health} · direction ${robot.direction}`}
    >
      <div className="robot__tag">
        <span className="robot__index">#{robot.originalIndex + 1}</span>
        <span className="robot__arrow" aria-hidden="true">
          {arrow}
        </span>
      </div>

      <div className="robot__body">
        <span className="robot__face" aria-hidden="true">
          {robot.alive ? '🤖' : '💀'}
        </span>
      </div>

      <div className={classNames('robot__health', healthChanged && 'robot__health--changed')}>
        <span className="robot__heart" aria-hidden="true">
          ♥
        </span>
        <span key={robot.health} className="robot__health-value">
          {robot.health}
        </span>
      </div>

      {/* The card can sit away from its input position once the robot has
          travelled into a collision, so this is labelled as the start. */}
      <div className="robot__position">start {robot.position}</div>

      <span className="sr-only">
        {robot.label}, position {robot.position}, health {robot.health}, direction{' '}
        {robot.direction === 'R' ? 'right' : 'left'}, {robot.alive ? robot.state : 'destroyed'}
      </span>
    </div>
  );
}
