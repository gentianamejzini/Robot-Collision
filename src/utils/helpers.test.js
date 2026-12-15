import { describe, expect, it } from 'vitest';
import {
  SAMPLE_FILES,
  generateRandomRobots,
  parseRobotFile,
  setAllDirections,
  setDirectionAt,
  validateInput,
} from './helpers.js';

describe('parseRobotFile', () => {
  it('reads every bundled sample file into valid input', () => {
    for (const sample of Object.values(SAMPLE_FILES)) {
      const parsed = parseRobotFile(sample.content, sample.name);
      expect(parsed.ok).toBe(true);
      expect(parsed.count).toBe(6);
      expect(validateInput(parsed.values).ok).toBe(true);
      expect(parsed.values.directions).toBe('RLRLRL');
    }
  });

  it('reads a JSON list of robots', () => {
    const parsed = parseRobotFile(
      '[{"position":1,"health":3,"direction":"r"},{"position":4,"health":2,"direction":"L"}]',
      'robots.json',
    );
    expect(parsed.values).toEqual({ positions: '1, 4', healths: '3, 2', directions: 'RL' });
  });

  it('reads one robot per line', () => {
    const parsed = parseRobotFile('1 5 R\n2 3 L\n', 'robots.txt');
    expect(parsed.values).toEqual({ positions: '1, 2', healths: '5, 3', directions: 'RL' });
  });

  it('reads three plain lines without prefixes', () => {
    const parsed = parseRobotFile('[3,5,2]\n[1,2,3]\nRLR', 'x.txt');
    expect(parsed.values).toEqual({ positions: '3, 5, 2', healths: '1, 2, 3', directions: 'RLR' });
  });

  it('reports broken files', () => {
    expect(parseRobotFile('', 'a.json').ok).toBe(false);
    expect(parseRobotFile('{oops', 'a.json').ok).toBe(false);
    expect(parseRobotFile('just one line', 'a.txt').ok).toBe(false);
  });
});

describe('generateRandomRobots', () => {
  it('creates valid input with unique positions', () => {
    for (let run = 0; run < 200; run += 1) {
      const count = 1 + (run % 24);
      const values = generateRandomRobots({ count, maxPosition: count + (run % 5), maxHealth: 9 });
      const validation = validateInput(values);
      expect(validation.ok).toBe(true);
      expect(validation.parsed.positions).toHaveLength(count);
    }
  });

  it('respects the direction mode', () => {
    expect(generateRandomRobots({ count: 5, directionMode: 'right' }).directions).toBe('RRRRR');
    expect(generateRandomRobots({ count: 5, directionMode: 'left' }).directions).toBe('LLLLL');

    const values = generateRandomRobots({ count: 6, directionMode: 'alternate' });
    const { positions, directions } = validateInput(values).parsed;
    const alongLine = positions
      .map((position, index) => [position, directions[index]])
      .sort((a, b) => a[0] - b[0])
      .map(([, direction]) => direction)
      .join('');
    expect(alongLine).toBe('RLRLRL');
  });
});

describe('direction toggles', () => {
  it('flips one robot or all robots', () => {
    expect(setDirectionAt('RRL', 3, 1)).toBe('RLL');
    expect(setDirectionAt('R', 3, 2, 'L')).toBe('R?L');
    expect(setAllDirections('RLR', 3, 'flip')).toBe('LRL');
    expect(setAllDirections('', 2, 'left')).toBe('LL');
  });
});
