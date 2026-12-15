import { formatArray } from '../utils/helpers.js';
import './OutputPanel.css';

/**
 * Final answer, revealed once playback reaches the last step so the result is
 * not spoiled mid-run.
 */
export default function OutputPanel({ step, isComplete, onSkipToEnd }) {
  if (!step) {
    return (
      <section className="card" aria-labelledby="output-title">
        <div className="card__header">
          <h2 className="card__title" id="output-title">
            Output
          </h2>
        </div>
        <p className="output__empty">No simulation loaded yet.</p>
      </section>
    );
  }

  if (!isComplete) {
    return (
      <section className="card" aria-labelledby="output-title">
        <div className="card__header">
          <h2 className="card__title" id="output-title">
            Output
          </h2>
        </div>
        <div className="output__pending">
          <p className="output__empty">The result appears when the algorithm reaches its last step.</p>
          <button type="button" className="button" onClick={onSkipToEnd}>
            Skip to result
          </button>
        </div>
      </section>
    );
  }

  const survivors = step.robots
    .filter((robot) => robot.alive)
    .sort((a, b) => a.originalIndex - b.originalIndex);
  const total = step.robots.length;
  const destroyed = total - survivors.length;
  const result = step.result ?? survivors.map((robot) => robot.health);

  return (
    <section className="card output" aria-labelledby="output-title">
      <div className="card__header">
        <h2 className="card__title" id="output-title">
          Final Result
        </h2>
        <span className="badge badge--complete">complete</span>
      </div>

      <div className="output__stats">
        <div className="stat">
          <span className="stat__value">{total}</span>
          <span className="stat__label">Robots</span>
        </div>
        <div className="stat stat--success">
          <span className="stat__value">{survivors.length}</span>
          <span className="stat__label">Survived</span>
        </div>
        <div className="stat stat--danger">
          <span className="stat__value">{destroyed}</span>
          <span className="stat__label">Destroyed</span>
        </div>
      </div>

      <div className="output__survivors">
        <h3 className="output__subtitle">Surviving robots (original input order)</h3>
        {survivors.length === 0 ? (
          <p className="output__empty">Every robot was destroyed.</p>
        ) : (
          <ul className="output__list">
            {survivors.map((robot) => (
              <li key={robot.id} className="output__item">
                <span className="output__robot">{robot.label}</span>
                <span className="output__arrow" aria-hidden="true">
                  →
                </span>
                <span className="output__health">Health: {robot.health}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="output__result">
        <span className="output__subtitle">Output</span>
        <code className="output__code">{formatArray(result)}</code>
      </div>
    </section>
  );
}
