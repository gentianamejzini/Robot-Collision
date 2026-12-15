import './ControlPanel.css';

export const SPEEDS = [
  { id: 'slow', label: 'Slow', delay: 1400 },
  { id: 'normal', label: 'Normal', delay: 700 },
  { id: 'fast', label: 'Fast', delay: 280 },
];

export default function ControlPanel({
  hasSteps,
  isPlaying,
  stepIndex,
  totalSteps,
  speed,
  onPlay,
  onPause,
  onNext,
  onPrevious,
  onReset,
  onSeek,
  onSpeedChange,
}) {
  const lastIndex = Math.max(0, totalSteps - 1);
  const atEnd = stepIndex >= lastIndex;
  const progress = totalSteps > 1 ? (stepIndex / lastIndex) * 100 : 0;

  return (
    <section className="card control-panel" aria-labelledby="control-panel-title">
      <div className="card__header">
        <h2 className="card__title" id="control-panel-title">
          Controls
        </h2>
        <span className="card__hint" aria-live="polite">
          {hasSteps ? `Step ${stepIndex + 1} / ${totalSteps}` : 'Step 0 / 0'}
        </span>
      </div>

      <div className="control-panel__row">
        <div className="control-panel__buttons">
          {isPlaying ? (
            <button type="button" className="button" onClick={onPause} disabled={!hasSteps}>
              <span aria-hidden="true">⏸</span> Pause
            </button>
          ) : (
            <button
              type="button"
              className="button button--primary"
              onClick={onPlay}
              disabled={!hasSteps || atEnd}
            >
              <span aria-hidden="true">▶</span> Run
            </button>
          )}
          <button
            type="button"
            className="button"
            onClick={onPrevious}
            disabled={!hasSteps || stepIndex === 0}
          >
            <span aria-hidden="true">⏮</span> Previous
          </button>
          <button type="button" className="button" onClick={onNext} disabled={!hasSteps || atEnd}>
            <span aria-hidden="true">⏭</span> Next Step
          </button>
          <button type="button" className="button" onClick={onReset} disabled={!hasSteps}>
            <span aria-hidden="true">↻</span> Reset
          </button>
        </div>

        <div className="control-panel__speed" role="group" aria-label="Animation speed">
          <span className="control-panel__speed-label">Speed</span>
          <div className="segmented">
            {SPEEDS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`segmented__option${speed === option.id ? ' segmented__option--active' : ''}`}
                aria-pressed={speed === option.id}
                onClick={() => onSpeedChange(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="control-panel__progress">
        <div className="progress-bar" role="presentation">
          <div className="progress-bar__fill" style={{ width: `${progress}%` }} />
        </div>
        <input
          className="control-panel__scrub"
          type="range"
          min="0"
          max={lastIndex}
          step="1"
          value={stepIndex}
          disabled={!hasSteps}
          aria-label="Scrub through algorithm steps"
          onChange={(event) => onSeek(Number(event.target.value))}
        />
      </div>
    </section>
  );
}
