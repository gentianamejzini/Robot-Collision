import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from './App.jsx';
import RobotVisualizer from './components/RobotVisualizer.jsx';
import CurrentStepPanel from './components/CurrentStepPanel.jsx';
import OutputPanel from './components/OutputPanel.jsx';
import AlgorithmInfo from './components/AlgorithmInfo.jsx';
import Modal from './components/Modal.jsx';
import CollisionLog from './components/CollisionLog.jsx';
import RobotInput from './components/RobotInput.jsx';
import { generateSimulationSteps } from './algorithms/robotCollisions.js';

describe('render smoke test', () => {
  it('renders the whole app', () => {
    const html = renderToStaticMarkup(createElement(App));
    expect(html).toContain('Robot Collisions');
    expect(html).toContain('Robot Simulation');
  });

  it('renders every step of several simulations', () => {
    const fixtures = [
      [[5, 4, 3, 2, 1], [2, 17, 9, 15, 10], 'RRRRR'],
      [[3, 5, 2, 6], [10, 10, 15, 12], 'RLRL'],
      [[1, 2, 3, 4], [5, 3, 4, 2], 'RLRL'],
      [[1, 2, 3, 10], [1, 1, 1, 10], 'RRRL'],
      [[1, 5], [4, 4], 'RL'],
      [[7], [3], 'L'],
    ];

    for (const [positions, healths, directions] of fixtures) {
      const { steps } = generateSimulationSteps(positions, healths, directions);

      for (const [index, step] of steps.entries()) {
        expect(() =>
          renderToStaticMarkup(createElement(RobotVisualizer, { step })),
        ).not.toThrow();
        expect(() =>
          renderToStaticMarkup(
            createElement(CurrentStepPanel, { step, stepIndex: index, totalSteps: steps.length }),
          ),
        ).not.toThrow();
        expect(() =>
          renderToStaticMarkup(
            createElement(OutputPanel, {
              step,
              isComplete: index === steps.length - 1,
              onSkipToEnd: () => {},
            }),
          ),
        ).not.toThrow();
      }
    }
  });

  it('renders the algorithm explanation inside the modal', () => {
    const html = renderToStaticMarkup(
      createElement(
        Modal,
        { open: true, title: 'How the Algorithm Works', onClose: () => {} },
        createElement(AlgorithmInfo),
      ),
    );

    expect(html).toContain('How the Algorithm Works');
    expect(html).toContain('Step 1 - Sort by position');
    expect(html).toContain('Step 5 - Build the final result');
    // Every step carries its own icon and diagram.
    expect(html.match(/class="info-step__icon"/g)).toHaveLength(5);
    expect(html.match(/class="diagram[" ]/g)).toHaveLength(5);
    // The code snippets and the complexity block were removed.
    expect(html).not.toContain('info-step__code');
    expect(html).not.toContain('complexity');
  });

  it('renders nothing when the modal is closed', () => {
    const html = renderToStaticMarkup(
      createElement(Modal, { open: false, title: 'Hidden', onClose: () => {} }),
    );

    expect(html).toBe('');
  });

  it('assigns a lane to every robot so none overlap invisibly', () => {
    const positions = Array.from({ length: 12 }, (_, i) => i + 1);
    const healths = Array.from({ length: 12 }, (_, i) => (i % 5) + 1);
    const { steps } = generateSimulationSteps(positions, healths, 'RRRRRRLLLLLL');

    for (const step of steps) {
      const html = renderToStaticMarkup(createElement(RobotVisualizer, { step }));
      expect(html).not.toContain('--lane:undefined');
      expect(html).not.toContain('NaN');
    }
  });

  it('renders every step in both scan directions, including the collision log', () => {
    const fixtures = [
      [[3, 5, 2, 6], [10, 10, 15, 12], 'RLRL'],
      [[1, 2, 3, 10], [10, 1, 1, 1], 'RLLL'],
      [[1, 2, 8, 9], [3, 3, 3, 3], 'LLRR'],
      [[1, 5], [4, 4], 'RL'],
    ];

    for (const scan of ['ltr', 'rtl']) {
      for (const [positions, healths, directions] of fixtures) {
        const { steps } = generateSimulationSteps(positions, healths, directions, scan);

        for (const [index, step] of steps.entries()) {
          const visual = renderToStaticMarkup(createElement(RobotVisualizer, { step }));
          expect(visual).not.toContain('NaN');
          expect(visual).toContain('phase-tracker__item--current');
          renderToStaticMarkup(
            createElement(CurrentStepPanel, { step, stepIndex: index, totalSteps: steps.length }),
          );
          const log = renderToStaticMarkup(
            createElement(CollisionLog, { steps, stepIndex: index, onSeek: () => {} }),
          );
          expect(log).not.toContain('undefined');
        }
      }
    }
  });

  it('renders the input panel with direction toggles and scan choice', () => {
    const html = renderToStaticMarkup(
      createElement(RobotInput, {
        values: { positions: '1, 2, 3', healths: '1, 1, 1', directions: 'RL' },
        errors: [],
        isValid: false,
        parsed: null,
        scanDirection: 'rtl',
        onChange: () => {},
        onReplace: () => {},
        onScanDirectionChange: () => {},
        onRun: () => {},
      }),
    );

    expect(html).toContain('From file');
    expect(html).toContain('Random');
    expect(html.match(/class="direction-toggle[ "]/g)).toHaveLength(3);
    expect(html).toContain('Right → Left');
  });
});
