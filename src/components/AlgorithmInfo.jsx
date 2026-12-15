import './AlgorithmInfo.css';

/* Small inline diagrams. Each one illustrates the step it sits under, using the
   same arrows, hearts and stack shapes as the live simulation. */

function SortDiagram() {
  return (
    <div className="diagram">
      <span className="diagram__caption">positions as given</span>
      <div className="diagram__chips">
        {[5, 3, 6, 2].map((position) => (
          <span className="tile" key={position}>
            {position}
          </span>
        ))}
      </div>

      <span className="diagram__arrow" aria-hidden="true">
        ↓
      </span>

      <span className="diagram__caption">order we walk the line in</span>
      <div className="diagram__chips">
        {[2, 3, 5, 6].map((position) => (
          <span className="tile tile--accent" key={position}>
            {position}
          </span>
        ))}
      </div>
      <div className="diagram__line" />
    </div>
  );
}

function StackDiagram() {
  return (
    <div className="diagram">
      <span className="diagram__caption">
        <span aria-hidden="true">↓</span> push every right-moving robot
      </span>

      <div className="diagram__stack">
        <div className="stack-box stack-box--top">
          <span>
            🤖 <span className="dir dir--right">→</span>
          </span>
          <span className="stack-box__flag">TOP</span>
        </div>
        <div className="stack-box">
          <span>
            🤖 <span className="dir dir--right">→</span>
          </span>
        </div>
        <div className="stack-box">
          <span>
            🤖 <span className="dir dir--right">→</span>
          </span>
        </div>
      </div>

      <span className="diagram__caption">the top one is always hit first</span>
    </div>
  );
}

function CollisionDiagram() {
  return (
    <div className="diagram">
      <div className="diagram__lane">
        <span className="lane-robot">
          🤖 <span className="dir dir--right">→</span>
        </span>
        <span className="diagram__burst" aria-hidden="true">
          💥
        </span>
        <span className="lane-robot">
          <span className="dir dir--left">←</span> 🤖
        </span>
      </div>
      <div className="diagram__line" />
      <div className="diagram__labels">
        <span>moving right</span>
        <span>moving left</span>
      </div>
    </div>
  );
}

const HEALTH_CASES = [
  { id: 'left', left: 5, right: 3, leftAfter: 4, rightAfter: null, note: 'more health wins' },
  { id: 'right', left: 3, right: 5, leftAfter: null, rightAfter: 4, note: 'more health wins' },
  { id: 'equal', left: 4, right: 4, leftAfter: null, rightAfter: null, note: 'equal: both go' },
];

function HealthDiagram() {
  const outcome = (value) =>
    value === null ? (
      <span className="hp hp--dead" aria-label="destroyed">
        💀
      </span>
    ) : (
      <span className="hp hp--alive">♥ {value}</span>
    );

  return (
    <div className="diagram diagram--cases">
      {HEALTH_CASES.map((health) => (
        <div className="case" key={health.id}>
          <div className="case__row">
            <span className="hp">♥ {health.left}</span>
            <span className="case__vs" aria-hidden="true">
              ✕
            </span>
            <span className="hp">♥ {health.right}</span>
          </div>

          <span className="diagram__arrow" aria-hidden="true">
            ↓
          </span>

          <div className="case__row">
            {outcome(health.leftAfter)}
            <span className="case__vs" aria-hidden="true" />
            {outcome(health.rightAfter)}
          </div>

          <span className="case__note">{health.note}</span>
        </div>
      ))}
    </div>
  );
}

function ResultDiagram() {
  return (
    <div className="diagram">
      <span className="diagram__caption">survivors, in the order we met them</span>
      <div className="diagram__chips">
        <span className="tile tile--wide">#3 ♥ 14</span>
        <span className="tile tile--wide">#1 ♥ 4</span>
      </div>

      <span className="diagram__arrow" aria-hidden="true">
        ↓
      </span>

      <span className="diagram__caption">sorted back by original index</span>
      <div className="diagram__chips">
        <span className="tile tile--wide tile--accent">#1 ♥ 4</span>
        <span className="tile tile--wide tile--accent">#3 ♥ 14</span>
      </div>

      <span className="diagram__output">[4, 14]</span>
    </div>
  );
}

const STEPS = [
  {
    icon: '🔢',
    title: 'Step 1 - Sort by position',
    body: [
      'The input can list robots in any order, but collisions only ever happen between neighbours on the line.',
      'Sorting by position lets us walk the line from left to right and be sure that no robot further right can interfere before we get to it.',
    ],
    Diagram: SortDiagram,
  },
  {
    icon: '📚',
    title: 'Step 2 - Keep a stack of right-moving robots',
    body: [
      'A robot moving right can never be hit from behind, so it has to wait to see whether something moving left comes toward it.',
      'Pushing right-movers onto a stack keeps them in the correct order: the nearest one to a new left-moving robot is always on top.',
      'The mirror image works just as well: walk from right to left and keep the left-moving robots on the stack. Pick either one with "Scan direction" in the input panel - the answer is always the same.',
    ],
    Diagram: StackDiagram,
  },
  {
    icon: '💥',
    title: 'Step 3 - Detect a collision',
    body: [
      'A collision is possible in exactly one situation: a right-moving robot is on the stack and the robot being processed moves left.',
      'Two robots going the same way never meet, and a left-mover followed by a right-mover only drift apart.',
    ],
    Diagram: CollisionDiagram,
  },
  {
    icon: '⚖️',
    title: 'Step 4 - Compare health',
    body: [
      'The robot with more health survives and pays one health for the win. If both have the same health, neither survives.',
    ],
    Diagram: HealthDiagram,
  },
  {
    icon: '🏁',
    title: 'Step 5 - Build the final result',
    body: [
      'A left-moving robot that wins keeps going and may destroy several robots in a row, losing one health each time.',
      'When the line is fully processed, the surviving robots are sorted back by their original index so the answer matches the order of the input arrays.',
    ],
    Diagram: ResultDiagram,
  },
];

/** Body of the "How the Algorithm Works" dialog; the modal supplies the title. */
export default function AlgorithmInfo() {
  return (
    <div className="algorithm-info">
      <div className="algorithm-info__grid">
        {STEPS.map(({ icon, title, body, Diagram }) => (
          <article className="info-step" key={title}>
            <h3 className="info-step__title">
              <span className="info-step__icon" aria-hidden="true">
                {icon}
              </span>
              {title}
            </h3>
            {body.map((paragraph) => (
              <p className="info-step__body" key={paragraph}>
                {paragraph}
              </p>
            ))}
            <Diagram />
          </article>
        ))}
      </div>
    </div>
  );
}
