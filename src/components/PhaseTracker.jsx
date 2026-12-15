import { PHASES } from '../algorithms/robotCollisions.js';
import { classNames } from '../utils/helpers.js';
import './PhaseTracker.css';

/** Start → Sort → Collisions → Result, with the current phase highlighted. */
export default function PhaseTracker({ phase }) {
  const currentIndex = Math.max(
    0,
    PHASES.findIndex((item) => item.id === phase),
  );

  return (
    <ol className="phase-tracker" aria-label="Algorithm phases">
      {PHASES.map((item, index) => (
        <li
          key={item.id}
          className={classNames(
            'phase-tracker__item',
            index < currentIndex && 'phase-tracker__item--done',
            index === currentIndex && 'phase-tracker__item--current',
          )}
          aria-current={index === currentIndex ? 'step' : undefined}
        >
          <span className="phase-tracker__number">{index < currentIndex ? '✓' : index + 1}</span>
          <span className="phase-tracker__text">
            <span className="phase-tracker__label">{item.label}</span>
            <span className="phase-tracker__hint">{item.hint}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
