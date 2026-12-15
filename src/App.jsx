import { useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header.jsx';
import RobotInput from './components/RobotInput.jsx';
import RobotVisualizer from './components/RobotVisualizer.jsx';
import ControlPanel, { SPEEDS } from './components/ControlPanel.jsx';
import CurrentStepPanel from './components/CurrentStepPanel.jsx';
import OutputPanel from './components/OutputPanel.jsx';
import AlgorithmInfo from './components/AlgorithmInfo.jsx';
import Legend from './components/Legend.jsx';
import CollisionLog from './components/CollisionLog.jsx';
import Modal from './components/Modal.jsx';
import { generateSimulationSteps } from './algorithms/robotCollisions.js';
import { EXAMPLES, validateInput } from './utils/helpers.js';
import './App.css';

const DEFAULT_EXAMPLE = EXAMPLES[1];

export default function App() {
  const [inputs, setInputs] = useState({
    positions: DEFAULT_EXAMPLE.positions,
    healths: DEFAULT_EXAMPLE.healths,
    directions: DEFAULT_EXAMPLE.directions,
  });
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState('normal');
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [scanDirection, setScanDirection] = useState('ltr');

  const validation = useMemo(() => validateInput(inputs), [inputs]);

  // The simulation is regenerated whenever the input becomes valid, so the
  // visualizer always shows a real algorithm state instead of a placeholder.
  const simulation = useMemo(() => {
    if (!validation.ok) return null;

    const { positions, healths, directions } = validation.parsed;
    return generateSimulationSteps(positions, healths, directions, scanDirection);
  }, [validation, scanDirection]);

  const steps = simulation?.steps ?? [];
  const totalSteps = steps.length;
  const lastIndex = Math.max(0, totalSteps - 1);
  const safeIndex = Math.min(stepIndex, lastIndex);
  const currentStep = steps[safeIndex] ?? null;
  const isComplete = totalSteps > 0 && safeIndex === lastIndex;

  // A new simulation always starts from the beginning.
  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [simulation]);

  // Playback: advance one step per tick and stop on the last step.
  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return undefined;

    if (safeIndex >= lastIndex) {
      setIsPlaying(false);
      return undefined;
    }

    const delay = SPEEDS.find((option) => option.id === speed)?.delay ?? 700;
    const timer = window.setTimeout(() => {
      setStepIndex((index) => Math.min(index + 1, lastIndex));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isPlaying, safeIndex, lastIndex, speed, totalSteps]);

  const handleInputChange = useCallback((field, value) => {
    setInputs((previous) => ({ ...previous, [field]: value }));
  }, []);

  // Used by examples, files and the random generator: replaces all three fields.
  const handleReplaceInputs = useCallback((values) => {
    setInputs({
      positions: values.positions,
      healths: values.healths,
      directions: values.directions,
    });
  }, []);

  const handleRun = useCallback(() => {
    setStepIndex(0);
    setIsPlaying(true);
  }, []);

  const handlePlay = useCallback(() => setIsPlaying(true), []);
  const handlePause = useCallback(() => setIsPlaying(false), []);

  const handleNext = useCallback(() => {
    setIsPlaying(false);
    setStepIndex((index) => Math.min(index + 1, lastIndex));
  }, [lastIndex]);

  const handlePrevious = useCallback(() => {
    setIsPlaying(false);
    setStepIndex((index) => Math.max(index - 1, 0));
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setStepIndex(0);
  }, []);

  const handleSeek = useCallback(
    (index) => {
      setIsPlaying(false);
      setStepIndex(Math.max(0, Math.min(index, lastIndex)));
    },
    [lastIndex],
  );

  const handleSkipToEnd = useCallback(() => {
    setIsPlaying(false);
    setStepIndex(lastIndex);
  }, [lastIndex]);

  const handleCloseInfo = useCallback(() => setIsInfoOpen(false), []);

  return (
    <div className="app">
      <Header onOpenAlgorithmInfo={() => setIsInfoOpen(true)} />

      <main className="app__main">
        <div className="app__row app__row--split">
          <RobotInput
            values={inputs}
            errors={validation.errors}
            isValid={validation.ok}
            parsed={validation.parsed}
            scanDirection={scanDirection}
            onChange={handleInputChange}
            onReplace={handleReplaceInputs}
            onScanDirectionChange={setScanDirection}
            onRun={handleRun}
          />
          <RobotVisualizer step={currentStep} />
        </div>

        <ControlPanel
          hasSteps={totalSteps > 0}
          isPlaying={isPlaying}
          stepIndex={safeIndex}
          totalSteps={totalSteps}
          speed={speed}
          onPlay={handlePlay}
          onPause={handlePause}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onReset={handleReset}
          onSeek={handleSeek}
          onSpeedChange={setSpeed}
        />

        <div className="app__row app__row--even">
          <CurrentStepPanel step={currentStep} stepIndex={safeIndex} totalSteps={totalSteps} />
          <CollisionLog steps={steps} stepIndex={safeIndex} onSeek={handleSeek} />
        </div>

        <OutputPanel step={currentStep} isComplete={isComplete} onSkipToEnd={handleSkipToEnd} />

        <Legend scanDirection={scanDirection} />
      </main>

      <footer className="app__footer">
        <span>
          Robot Collisions - sort by position, resolve with a stack. O(n log n) time, O(n) space.
        </span>
        <a
          className="app__footer-link"
          href="https://leetcode.com/problems/robot-collisions/description/"
          target="_blank"
          rel="noreferrer"
        >
          LeetCode problem
        </a>
      </footer>

      <Modal open={isInfoOpen} title="How the Algorithm Works" onClose={handleCloseInfo}>
        <AlgorithmInfo />
      </Modal>
    </div>
  );
}
