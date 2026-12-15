import { classNames } from '../utils/helpers.js';
import './StackView.css';

/** The stack of robots that are waiting for something to drive into them. */
export default function StackView({ step }) {
  const waitDirection = step.scanDirection === 'rtl' ? 'L' : 'R';
  const arrow = waitDirection === 'R' ? '→' : '←';
  const robots = step.stack.map((id) => step.robots.find((robot) => robot.id === id)).filter(Boolean);
  const activeId = step.collision?.waitingRobot ?? null;

  return (
    <div className="stack-view" aria-label="Stack contents">
      <div className="stack-view__title">
        <span className="stack-view__name">Stack</span>
        <span className="stack-view__hint">
          robots moving {arrow} that are waiting · the top one is hit first
        </span>
      </div>

      <div className="stack-view__items">
        {robots.length === 0 ? (
          <span className="stack-view__empty">empty</span>
        ) : (
          <>
            <span className="stack-view__end">bottom</span>
            {robots.map((robot, index) => (
              <span
                key={robot.id}
                className={classNames(
                  'stack-view__item',
                  index === robots.length - 1 && 'stack-view__item--top',
                  robot.id === activeId && 'stack-view__item--active',
                )}
              >
                #{robot.originalIndex + 1} {arrow} <span className="stack-view__hp">♥{robot.health}</span>
              </span>
            ))}
            <span className="stack-view__end stack-view__end--top">top</span>
          </>
        )}
      </div>
    </div>
  );
}
