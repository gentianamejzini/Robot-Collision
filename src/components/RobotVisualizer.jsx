import { useEffect, useMemo, useRef, useState } from 'react';
import Robot from './Robot.jsx';
import PhaseTracker from './PhaseTracker.jsx';
import StackView from './StackView.jsx';
import { buildAxisTicks, getWorldBounds, scalePosition } from '../utils/helpers.js';
import './RobotVisualizer.css';

/** Footprint of a robot card, and of two colliding cards side by side. */
const CARD_WIDTH_PX = 84;
const PAIR_WIDTH_PX = 176;
const FALLBACK_STAGE_WIDTH = 900;
const MAX_LANES = 6;
/** Horizontal offset that keeps two colliding robots side by side. */
const PAIR_NUDGE_PX = 42;

/**
 * Draws the world line and every robot for the current step. Robot placement is
 * derived from `renderPosition`, which the algorithm moves only when robots
 * actually travel into a collision.
 */
export default function RobotVisualizer({ step }) {
  const stageRef = useRef(null);
  const stageWidth = useElementWidth(stageRef, Boolean(step));
  const layout = useMemo(() => (step ? buildLayout(step, stageWidth) : null), [step, stageWidth]);

  if (!step || !layout) {
    return (
      <section className="card visualizer" aria-labelledby="visualizer-title">
        <div className="card__header">
          <h2 className="card__title" id="visualizer-title">
            Robot Simulation
          </h2>
        </div>
        <PhaseTracker phase="start" />
        <p className="visualizer__empty">
          Enter valid robot data, load a file or generate random robots to see the simulation.
        </p>
      </section>
    );
  }

  const { placements, ticks, laneCount, collisionPercent, meetPercent } = layout;

  return (
    <section className="card visualizer" aria-labelledby="visualizer-title">
      <div className="card__header">
        <h2 className="card__title" id="visualizer-title">
          Robot Simulation
        </h2>
        <span className={`badge badge--${step.type}`}>{step.type}</span>
      </div>

      <PhaseTracker phase={step.phase} />

      <p className={`visualizer__caption visualizer__caption--${step.type}`} aria-live="polite">
        {step.message}
      </p>

      <div
        ref={stageRef}
        className="visualizer__stage"
        style={{ '--lane-count': laneCount }}
        role="img"
        aria-label={step.message}
      >
        {collisionPercent !== null && (
          <div className="visualizer__burst" style={{ left: `${collisionPercent}%` }}>
            <span aria-hidden="true">💥</span>
            <span className="visualizer__burst-label">COLLISION</span>
          </div>
        )}

        {meetPercent !== null && (
          <div className="visualizer__meet" style={{ left: `${meetPercent}%` }}>
            <span className="visualizer__meet-label">meet here</span>
          </div>
        )}

        <div className="visualizer__line" />
        <span className="visualizer__side visualizer__side--left">← left</span>
        <span className="visualizer__side visualizer__side--right">right →</span>

        {placements.map(({ robot, percent, lane, nudge }) => (
          <Robot
            key={robot.id}
            robot={robot}
            percent={percent}
            lane={lane}
            nudge={nudge}
            healthChanged={step.healthChangedRobot === robot.id}
          />
        ))}

        <div className="visualizer__axis">
          {ticks.map((tick) => (
            <span key={tick.percent} className="visualizer__tick" style={{ left: `${tick.percent}%` }}>
              <span className="visualizer__tick-mark" />
              <span className="visualizer__tick-label">{tick.value}</span>
            </span>
          ))}
        </div>
      </div>

      <StackView step={step} />
    </section>
  );
}

/**
 * Converts robot coordinates into track percentages and spreads overlapping
 * cards across vertical lanes so nothing is hidden.
 */
function buildLayout(step, stageWidth) {
  // The axis is derived from every robot, including the destroyed ones, so it
  // never shifts while the simulation runs.
  const { min, max } = getWorldBounds(step.robots);
  const pair = step.collisionPair;

  const trackWidth = stageWidth > 0 ? stageWidth : FALLBACK_STAGE_WIDTH;
  const cardWidth = Math.min(45, (CARD_WIDTH_PX / trackWidth) * 100);
  const pairWidth = Math.min(90, (PAIR_WIDTH_PX / trackWidth) * 100);
  // Keep half a card plus a little air inside the stage so edge robots are
  // never clipped, however narrow the screen is.
  // The extra room lets survivors visibly drive away at the end of the run.
  const padding = Math.min(26, Math.max(7, ((CARD_WIDTH_PX / 2 + 40) / trackWidth) * 100));
  const edge = Math.min(20, ((CARD_WIDTH_PX / 2 + 4) / trackWidth) * 100);

  // A destroyed robot leaves the line once its own collision is over; keeping
  // it around would pile up wreckage on the collision point.
  const entries = step.robots
    .filter((robot) => robot.alive || pair?.includes(robot.id))
    .map((robot) => ({
      robot,
      // Survivors driving away may leave the world range: keep them on stage.
      percent: clamp(scalePosition(robot.renderPosition, min, max, padding), edge, 100 - edge),
      nudge: 0,
    }));

  const byId = new Map(entries.map((entry) => [entry.robot.id, entry]));

  // Two colliding robots share a midpoint: pull them apart so both stay visible,
  // right-mover on the left, left-mover on the right.
  if (pair) {
    for (const id of pair) {
      const entry = byId.get(id);
      if (entry) entry.nudge = entry.robot.direction === 'R' ? -PAIR_NUDGE_PX : PAIR_NUDGE_PX;
    }
  }

  // Group the colliding pair into one unit so lane assignment reserves room for both.
  const units = [];
  const consumed = new Set();

  if (pair) {
    const pairEntries = pair.map((id) => byId.get(id)).filter(Boolean);
    if (pairEntries.length > 0) {
      pairEntries.forEach((entry) => consumed.add(entry.robot.id));
      units.push({
        entries: pairEntries,
        percent: pairEntries[0].percent,
        width: pairWidth,
      });
    }
  }

  for (const entry of entries) {
    if (consumed.has(entry.robot.id)) continue;
    units.push({ entries: [entry], percent: entry.percent, width: cardWidth });
  }

  units.sort((a, b) => a.percent - b.percent);

  const laneRightEdge = [];
  for (const unit of units) {
    const lane = assignLane(laneRightEdge, unit.percent, unit.width);
    unit.entries.forEach((entry) => {
      entry.lane = lane;
    });
  }

  // Reserve height for every robot at its starting position. Positions never
  // change, so the stage keeps a constant height for the whole run instead of
  // shrinking each time a robot is destroyed.
  const reservedLanes = [];
  for (const robot of [...step.robots].sort((a, b) => a.position - b.position)) {
    assignLane(reservedLanes, scalePosition(robot.position, min, max, padding), cardWidth);
  }

  return {
    placements: entries,
    ticks: buildAxisTicks(min, max, trackWidth < 480 ? 4 : 6, padding),
    laneCount: Math.max(1, laneRightEdge.length, reservedLanes.length),
    collisionPercent: pair && step.type === 'collision' ? byId.get(pair[0])?.percent ?? null : null,
    meetPercent:
      step.type === 'approach' && step.collision
        ? scalePosition(step.collision.point, min, max, padding)
        : null,
  };
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

/**
 * Tracks the pixel width of the stage so card footprints can be converted into
 * track percentages. Without this, robots overlap on narrow screens.
 */
function useElementWidth(ref, enabled) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) return undefined;

    const update = () => setWidth(node.clientWidth);
    update();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, enabled]);

  return width;
}

/** First lane whose last card ends before this one starts, otherwise a new lane. */
function assignLane(laneRightEdge, percent, width) {
  const start = percent - width / 2;
  const end = percent + width / 2;

  for (let lane = 0; lane < laneRightEdge.length; lane += 1) {
    if (start >= laneRightEdge[lane]) {
      laneRightEdge[lane] = end;
      return lane;
    }
  }

  if (laneRightEdge.length < MAX_LANES) {
    laneRightEdge.push(end);
    return laneRightEdge.length - 1;
  }

  let best = 0;
  for (let lane = 1; lane < laneRightEdge.length; lane += 1) {
    if (laneRightEdge[lane] < laneRightEdge[best]) best = lane;
  }
  laneRightEdge[best] = Math.max(laneRightEdge[best], end);
  return best;
}
