# Robot Collisions - Interactive Algorithm Visualizer

A React application that visualizes the LeetCode problem
[Robot Collisions](https://leetcode.com/problems/robot-collisions/description/) step by step.

Robots stand on a line, each with a position, a health value and a direction. They all move at the
same speed and destroy each other on impact. This app runs the standard sort-plus-stack solution and
replays it frame by frame, so you can watch the stack fill up, see each collision resolve, and read
an explanation that is generated from the algorithm's real state.

## Highlights

- **The algorithm drives the animation.** `generateSimulationSteps` records a snapshot after every
  meaningful transition, and React renders those snapshots. Nothing on screen is hardcoded or faked.
- **Full playback control:** run, pause, next step, previous step, reset, a scrub bar, and three
  speeds.
- **Live explanation** of the current step, the current robot and the collision pair.
- **"How the Algorithm Works"** opens from the header as a dialog, with a diagram for each step.
- **Three ways to enter robots:** type them (or load one of three examples), **select from a file**
  (.json, .txt or .csv - pick it or drop it on the panel), or **generate random** robots with a chosen
  count, position range, health range and direction pattern. The current input can be saved back to a
  JSON file.
- **Direction per robot:** click a robot's arrow to switch it between left and right, or use
  "All ←", "All →" and "Flip all".
- **Scan direction:** walk the line left → right (robots moving → wait on the stack, robots moving ←
  drive into them) or right → left (the mirror image). The answer is the same either way.
- **Clear story of every collision:** a phase tracker (Start → Sort → Collisions → Result), a caption
  on the stage, a "meet here" marker, the live stack, a duel card that compares health and shows who
  wins, and a "What Happened" history of every collision that you can click to jump back to it. At the
  end the survivors visibly drive away in their own direction.
- **Input validation** with clear messages.
- **No backend, no UI framework** - plain React, Vite and hand-written CSS.

## Requirements

- Node.js 18 or newer (the project pins Vite 5 and Vitest 2 so it runs on Node 18)
- npm 9 or newer

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts:

```bash
npm run build    # production build into dist/
npm run preview  # serve the production build
npm test         # run the algorithm and render tests once
npm run test:watch
```

## Project structure

```text
src/
├── algorithms/
│   ├── robotCollisions.js       # the algorithm and the step generator
│   └── robotCollisions.test.js  # algorithm tests
├── components/
│   ├── Header.jsx               # title bar
│   ├── RobotInput.jsx           # input fields, validation, examples
│   ├── ControlPanel.jsx         # run / pause / step / reset / speed / progress
│   ├── RobotVisualizer.jsx      # world line, lane layout, collision burst
│   ├── Robot.jsx                # a single robot card
│   ├── CurrentStepPanel.jsx     # explanation of the current step
│   ├── OutputPanel.jsx          # final result and counters
│   ├── AlgorithmInfo.jsx        # how it works, with a diagram per step (modal body)
│   ├── Modal.jsx                # dialog used by the header button
│   ├── Legend.jsx               # colour key
│   ├── PhaseTracker.jsx         # Start → Sort → Collisions → Result
│   ├── StackView.jsx            # live contents of the stack
│   └── CollisionLog.jsx         # history of every collision so far
├── utils/helpers.js             # parsing, validation, scaling, file reading, random robots
├── utils/helpers.test.js        # file parsing and random generator tests
├── smoke.test.js                # renders every step of several simulations
├── App.jsx                      # playback state
├── main.jsx
└── index.css                    # theme tokens and shared UI primitives
samples/                         # example input files (.json, .txt, .csv)
```

## The algorithm

```js
import { robotCollisions } from './src/algorithms/robotCollisions.js';

robotCollisions([3, 5, 2, 6], [10, 10, 15, 12], 'RLRL'); // -> [14]
robotCollisions([3, 5, 2, 6], [10, 10, 15, 12], 'RLRL', 'rtl'); // -> [14], scanning right to left
```

### Why the animation used to move only to the left

The stack solution walks the line in one direction. Walking left → right, robots moving right only
*wait* on the stack, and the robot that actually travels through a chain of collisions is always one
moving left. Survivors were also never shown leaving. So almost every movement on screen went to the
left. Now you can choose the scan direction (right → left makes the right-moving robots the ones that
travel), switch any robot's direction with one click, and the final "exit" step shows every survivor
driving away in its own direction.

1. **Sort by position.** Collisions only happen between neighbours on the line, so processing robots
   left to right makes every collision local.
2. **Push right-moving robots onto a stack.** A robot moving right cannot be hit from behind, so it
   waits to see whether something moving left comes toward it.
3. **A collision happens only when** the stack top moves right and the current robot moves left.
4. **Compare health.** More health wins and costs the winner one health; equal health destroys both.
   A winning left-mover keeps scanning the stack and can destroy several robots in a row.
5. **Rebuild the answer** by sorting the survivors back into their original input order.

| | |
| --- | --- |
| Time | O(n log n) - the sort dominates; the stack phase is O(n) because each robot is pushed and popped at most once |
| Space | O(n) - the robot objects and the stack |

### Simulation steps

`generateSimulationSteps(positions, healths, directions)` returns `{ steps, result }`. Each step is a
self-contained snapshot:

```js
{
  type: 'collision',              // initialize | sort | process | push | approach | collision |
                                  // robotDestroyed | healthReduced | exit | survivor | complete
  phase: 'scan',                  // start | sort | scan | result
  scanDirection: 'ltr',           // ltr | rtl
  collision: { number, waitingRobot, movingRobot, before, outcome, winner,
               winnerHealthAfter, point },   // only on steps that belong to a collision
  robots: [{ id, originalIndex, label, position, renderPosition,
             health, direction, alive, state }],
  stack: [1, 2],                  // robot ids, bottom to top
  currentRobot: 3,
  collisionPair: [2, 3],
  destroyedRobots: [],
  healthChangedRobot: null,
  message: 'Collision! Robot #2 vs Robot #4.',
  detail: ['Robot #2 → health 7', 'Robot #4 ← health 5', '...'],
  result: null                    // filled in on the final step
}
```

`renderPosition` is the coordinate the robot is drawn at. It equals `position` until the robot
actually travels into a collision, which is what produces the "move toward each other, then impact"
animation without inventing any motion the algorithm does not perform.

## Input rules

### Loading robots from a file

Ready-made samples are in `samples/` and can also be downloaded from the "From file" tab.

```jsonc
// robots.json - arrays...
{ "positions": [3, 5, 2, 6], "healths": [10, 10, 15, 12], "directions": "RLRL" }
// ...or a list of robots
[{ "position": 3, "health": 10, "direction": "R" }, { "position": 5, "health": 10, "direction": "L" }]
```

```text
# robots.txt - three lines (the "name:" prefix is optional)
positions: 3, 5, 2, 6
healths: 10, 10, 15, 12
directions: RLRL
```

```csv
position,health,direction
3,10,R
5,10,L
```

A text file with one robot per line (`3 10 R`) also works. The loaded values go into the normal
fields, so they are validated and can be edited like typed input.

### Field rules

- Positions and healths accept `5, 4, 3`, `[5,4,3]` or `5 4 3`.
- Directions accept `RRLL` or `R,R,L,L`, in any case.
- Positions and healths must be plain decimal whole numbers from 1 to 1 000 000 000, the same
  limits as the LeetCode problem. Notations such as `0x10`, `1e1`, `0b11` or `1.0` are rejected, so
  no value is ever changed silently. Positions must be unique, and all three inputs must describe
  the same number of robots.
- Up to 24 robots, so the simulation stays readable (LeetCode allows up to 100 000).
- A file is only reported as loaded when all three fields are present with one entry per robot. In a
  `.txt` file with labels (`healths: 5, 6`) the lines may come in any order; CSV cells may be quoted.

### Collisions in the visualisation

All robots start at the same moment with the same speed, so two robots that start at `a` and `b`
always meet at `x = (a + b) / 2`, at time `t = |b - a| / 2`, whatever happened to them before. The
"What Happened" panel shows `x` and `t` for every collision. Collisions are numbered in the order the
algorithm resolves them, which can differ from the order in time.

## Tests

```bash
npm test
```

Covers no collisions, single collisions in both directions, equal health, chained collisions, all
robots destroyed, a single robot, unsorted input, original-order output, and a consistency check that
the last simulation step always matches `robotCollisions`. A render test mounts every step of several
simulations to catch rendering regressions.
