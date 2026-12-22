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

describe('file import fixes (test report D2-D4)', () => {
  it('D2: respects labels when the lines come in another order', () => {
    const parsed = parseRobotFile('healths: 5, 6\npositions: 1, 9\ndirections: RL', 'robots.txt');
    expect(parsed.ok).toBe(true);
    expect(parsed.values).toEqual({ positions: '1, 9', healths: '5, 6', directions: 'RL' });
  });

  it('D2: rejects mixed, unknown, repeated or missing labels', () => {
    expect(parseRobotFile('healths: 5, 6\n1, 9\nRL', 'a.txt').ok).toBe(false);
    expect(parseRobotFile('speed: 5, 6\npositions: 1, 9\ndirections: RL', 'a.txt').ok).toBe(false);
    expect(parseRobotFile('positions: 1\npositions: 2\ndirections: R', 'a.txt').ok).toBe(false);
    expect(parseRobotFile('positions: 1, 9\ndirections: RL', 'a.txt').ok).toBe(false);
  });

  it('D3: reads CSV files with quoted cells', () => {
    const parsed = parseRobotFile('"position","health","direction"\n"1","5","R"\n"4","3","L"\n', 'robots.csv');
    expect(parsed.ok).toBe(true);
    expect(parsed.values).toEqual({ positions: '1, 4', healths: '5, 3', directions: 'RL' });

    const semicolons = parseRobotFile('position;health;direction\n"1";"5";"R"\n', 'robots.csv');
    expect(semicolons.values).toEqual({ positions: '1', healths: '5', directions: 'R' });
  });

  it('D4: reports incomplete JSON instead of "loaded"', () => {
    const list = parseRobotFile('[1,2,3]', 'robots.json');
    expect(list.ok).toBe(false);
    expect(list.error).toContain('not an object');

    expect(parseRobotFile('{"positions": [1, 2]}', 'robots.json').ok).toBe(false);
    expect(parseRobotFile('[{"position": 1, "health": 2}]', 'robots.json').ok).toBe(false);
    expect(parseRobotFile('{"positions": [1, 2], "healths": [3], "directions": "RL"}', 'robots.json').ok).toBe(false);
  });
});

describe('number validation fixes (test report D9-D10)', () => {
  const run = (positions, healths = '1', directions = 'R') => validateInput({ positions, healths, directions });

  it('D9: rejects hexadecimal, binary, exponent and decimal notations', () => {
    for (const token of ['0x10', '1e1', '0b11', '1.0', '0o7']) {
      expect(run(token).ok).toBe(false);
      expect(run('1', token).ok).toBe(false);
    }
    expect(run('16').ok).toBe(true);
  });

  it('D10: rejects integers that would be changed, and keeps the LeetCode limits', () => {
    expect(run('5', '9007199254740993').ok).toBe(false);
    expect(run('1000000000', '1000000000').ok).toBe(true);
    expect(run('1000000001').ok).toBe(false);
    expect(run('0').ok).toBe(false);
    expect(run('-3').ok).toBe(false);
  });
});
