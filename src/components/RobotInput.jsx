import { useRef, useState } from 'react';
import {
  EXAMPLES,
  FILE_ACCEPT,
  MAX_ROBOTS,
  RANDOM_DIRECTION_MODES,
  RANDOM_LIMITS,
  SAMPLE_FILES,
  classNames,
  generateRandomRobots,
  parseDirections,
  parseNumberList,
  parseRobotFile,
  serializeRobots,
  setAllDirections,
  setDirectionAt,
  validateInput,
} from '../utils/helpers.js';
import './RobotInput.css';

const FIELDS = [
  {
    key: 'positions',
    label: 'Positions',
    placeholder: '5, 4, 3, 2, 1',
    hint: 'Unique whole numbers from 1 to 10⁹, in any order.',
  },
  {
    key: 'healths',
    label: 'Healths',
    placeholder: '2, 17, 9, 15, 10',
    hint: 'Whole numbers from 1 to 10⁹.',
  },
  {
    key: 'directions',
    label: 'Directions',
    placeholder: 'RRRRR',
    hint: 'One L or R per robot - or click the robots below.',
  },
];

const SOURCES = [
  { id: 'manual', label: 'Manual', icon: '✎' },
  { id: 'file', label: 'From file', icon: '📂' },
  { id: 'random', label: 'Random', icon: '🎲' },
];

const SCAN_OPTIONS = [
  {
    id: 'ltr',
    label: 'Left → Right',
    hint: 'Robots moving → wait on the stack; robots moving ← drive into them.',
  },
  {
    id: 'rtl',
    label: 'Right → Left',
    hint: 'Robots moving ← wait on the stack; robots moving → drive into them.',
  },
];

export default function RobotInput({
  values,
  errors,
  isValid,
  parsed,
  scanDirection,
  onChange,
  onReplace,
  onScanDirectionChange,
  onRun,
}) {
  const [source, setSource] = useState('manual');
  const robotCount = parsed?.positions.length ?? 0;

  return (
    <section className="card input-panel" aria-labelledby="input-panel-title">
      <div className="card__header">
        <h2 className="card__title" id="input-panel-title">
          Input
        </h2>
        {robotCount > 0 && (
          <span className="card__hint">
            {robotCount} robot{robotCount === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <div className="segmented segmented--full input-panel__sources" role="tablist" aria-label="Input source">
        {SOURCES.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={source === option.id}
            className={classNames('segmented__option', source === option.id && 'segmented__option--active')}
            onClick={() => setSource(option.id)}
          >
            <span aria-hidden="true">{option.icon}</span> {option.label}
          </button>
        ))}
      </div>

      <div className="input-panel__source" role="tabpanel">
        {source === 'manual' && <ManualSource onReplace={onReplace} />}
        {source === 'file' && <FileSource parsed={isValid ? parsed : null} onReplace={onReplace} />}
        {source === 'random' && <RandomSource onReplace={onReplace} />}
      </div>

      <form
        className="input-panel__form"
        onSubmit={(event) => {
          event.preventDefault();
          if (isValid) onRun();
        }}
      >
        {FIELDS.map((field) => (
          <label className="field" key={field.key} htmlFor={`field-${field.key}`}>
            <span className="field__label">{field.label}</span>
            <input
              id={`field-${field.key}`}
              className="field__input"
              type="text"
              value={values[field.key]}
              placeholder={field.placeholder}
              spellCheck="false"
              autoComplete="off"
              onChange={(event) => onChange(field.key, event.target.value)}
            />
            <span className="field__hint">{field.hint}</span>
          </label>
        ))}

        <DirectionToggles values={values} onChange={onChange} />

        <div className="field">
          <span className="field__label">Scan direction</span>
          <div className="segmented segmented--full" role="group" aria-label="Scan direction">
            {SCAN_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={classNames(
                  'segmented__option',
                  scanDirection === option.id && 'segmented__option--active',
                )}
                aria-pressed={scanDirection === option.id}
                onClick={() => onScanDirectionChange(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <span className="field__hint">
            {SCAN_OPTIONS.find((option) => option.id === scanDirection)?.hint} Same answer either way.
          </span>
        </div>

        {/* role="alert" sits on a wrapper: a <ul> with that role is no longer a list. */}
        <div className="input-panel__alerts" role="alert" aria-live="assertive">
          {errors.length > 0 && (
            <ul className="input-panel__errors">
              {errors.map((error) => (
                <li key={error} className="input-panel__error">
                  <span aria-hidden="true">⚠</span>
                  {error}
                </li>
              ))}
            </ul>
          )}
        </div>

        <button type="submit" className="button button--primary button--block" disabled={!isValid}>
          Run Algorithm
        </button>
      </form>
    </section>
  );
}

function ManualSource({ onReplace }) {
  return (
    <>
      <p className="input-panel__lead">Type the values below, or start from an example.</p>
      <div className="input-panel__examples" role="group" aria-label="Predefined examples">
        {EXAMPLES.map((example) => (
          <button
            key={example.name}
            type="button"
            className="chip"
            title={example.hint}
            onClick={() =>
              onReplace({
                positions: example.positions,
                healths: example.healths,
                directions: example.directions,
              })
            }
          >
            {example.name}
          </button>
        ))}
      </div>
    </>
  );
}

function FileSource({ parsed, onReplace }) {
  const inputRef = useRef(null);
  const [status, setStatus] = useState(null);
  const [dragging, setDragging] = useState(false);

  const readFile = async (file) => {
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseRobotFile(text, file.name);

      if (result.ok) {
        onReplace(result.values);
        const robots = `${result.count} robot${result.count === 1 ? '' : 's'}`;
        setStatus(
          validateInput(result.values).ok
            ? { ok: true, text: `Loaded ${robots} from ${file.name} (${result.format}).` }
            : {
                ok: false,
                text: `Read ${robots} from ${file.name} (${result.format}), but some values are not valid. See the errors below.`,
              },
        );
      } else {
        setStatus({ ok: false, text: `${file.name}: ${result.error}` });
      }
    } catch {
      setStatus({ ok: false, text: `Could not read ${file.name}.` });
    }
  };

  return (
    <>
      <div
        className={classNames('dropzone', dragging && 'dropzone--active')}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          readFile(event.dataTransfer.files?.[0]);
        }}
      >
        <button type="button" className="button" onClick={() => inputRef.current?.click()}>
          <span aria-hidden="true">📂</span> Select from file…
        </button>
        <span className="dropzone__hint">or drop a .json, .txt or .csv file here</span>
        <input
          ref={inputRef}
          type="file"
          accept={FILE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            readFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      {status && (
        <p className={classNames('input-panel__status', !status.ok && 'input-panel__status--error')} role="status">
          {status.ok ? '✓ ' : '⚠ '}
          {status.text}
        </p>
      )}

      <div className="input-panel__file-actions">
        <span className="input-panel__lead">Sample file:</span>
        {Object.entries(SAMPLE_FILES).map(([key, sample]) => (
          <button
            key={key}
            type="button"
            className="chip"
            onClick={() => downloadText(sample.name, sample.content, sample.type)}
          >
            .{key}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          disabled={!parsed}
          title="Download the current input as a JSON file"
          onClick={() => downloadText('robots.json', serializeRobots(parsed), 'application/json')}
        >
          💾 Save current
        </button>
      </div>
    </>
  );
}

function RandomSource({ onReplace }) {
  const [settings, setSettings] = useState({
    count: 8,
    maxPosition: 40,
    maxHealth: 20,
    directionMode: 'random',
  });

  const update = (key, value) => setSettings((previous) => ({ ...previous, [key]: value }));
  const generate = () => onReplace(generateRandomRobots(settings));

  return (
    <>
      <div className="random-grid">
        <NumberSetting
          label="Robots"
          value={settings.count}
          min={RANDOM_LIMITS.minCount}
          max={MAX_ROBOTS}
          onChange={(value) => update('count', value)}
        />
        <NumberSetting
          label="Max position"
          value={settings.maxPosition}
          min={1}
          max={RANDOM_LIMITS.maxPosition}
          onChange={(value) => update('maxPosition', value)}
        />
        <NumberSetting
          label="Max health"
          value={settings.maxHealth}
          min={1}
          max={RANDOM_LIMITS.maxHealth}
          onChange={(value) => update('maxHealth', value)}
        />
      </div>

      <div className="field">
        <span className="field__label">Directions</span>
        <div className="input-panel__examples" role="group" aria-label="Random directions">
          {RANDOM_DIRECTION_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={classNames('chip', settings.directionMode === mode.id && 'chip--active')}
              aria-pressed={settings.directionMode === mode.id}
              onClick={() => update('directionMode', mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="button button--block" onClick={generate}>
        <span aria-hidden="true">🎲</span> Generate random robots
      </button>
    </>
  );
}

function NumberSetting({ label, value, min, max, onChange }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className="field__input field__input--small"
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/** One clickable button per robot to set its direction without typing. */
function DirectionToggles({ values, onChange }) {
  const count = Math.min(parseNumberList(values.positions).tokens.length, MAX_ROBOTS);
  if (count === 0) return null;

  const directions = Array.from(parseDirections(values.directions).value.padEnd(count, '?')).slice(0, count);
  const set = (next) => onChange('directions', next);

  return (
    <div className="field">
      <div className="direction-toggles__header">
        <span className="field__label">Direction per robot</span>
        <div className="direction-toggles__bulk">
          <button type="button" className="chip chip--small" onClick={() => set(setAllDirections(values.directions, count, 'left'))}>
            All ←
          </button>
          <button type="button" className="chip chip--small" onClick={() => set(setAllDirections(values.directions, count, 'right'))}>
            All →
          </button>
          <button type="button" className="chip chip--small" onClick={() => set(setAllDirections(values.directions, count, 'flip'))}>
            Flip all
          </button>
        </div>
      </div>
      <div className="direction-toggles" role="group" aria-label="Direction per robot">
        {directions.map((direction, index) => (
          <button
            key={index}
            type="button"
            className={classNames(
              'direction-toggle',
              direction === 'R' && 'direction-toggle--right',
              direction === 'L' && 'direction-toggle--left',
            )}
            title={`Robot #${index + 1}: click to switch between left and right`}
            aria-label={`Robot #${index + 1} moves ${direction === 'R' ? 'right' : direction === 'L' ? 'left' : 'nowhere yet'}. Click to switch.`}
            onClick={() => set(setDirectionAt(values.directions, count, index))}
          >
            <span className="direction-toggle__index">#{index + 1}</span>
            <span className="direction-toggle__arrow">{direction === 'R' ? '→' : direction === 'L' ? '←' : '?'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function downloadText(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
