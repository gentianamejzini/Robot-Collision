/**
 * Input parsing, validation and layout helpers shared by the UI components.
 * None of this touches the algorithm itself.
 */

export const MAX_ROBOTS = 24;

/** Same limits as the LeetCode problem: 1 <= positions[i], healths[i] <= 10^9. */
export const MIN_VALUE = 1;
export const MAX_VALUE = 1_000_000_000;

export const EXAMPLES = [
  {
    name: 'Example 1',
    hint: 'All right-moving, no collisions',
    positions: '5, 4, 3, 2, 1',
    healths: '2, 17, 9, 15, 10',
    directions: 'RRRRR',
  },
  {
    name: 'Example 2',
    hint: 'Chained collisions',
    positions: '3, 5, 2, 6',
    healths: '10, 10, 15, 12',
    directions: 'RLRL',
  },
  {
    name: 'Example 3',
    hint: 'Small chain, one survivor',
    positions: '1, 2, 3, 4',
    healths: '5, 3, 4, 2',
    directions: 'RLRL',
  },
];

/** Accepts "5, 4, 3", "[5,4,3]" or "5 4 3". Returns raw tokens plus parsed numbers. */
export function parseNumberList(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[[\]()]/g, ' ')
    .trim();

  if (cleaned === '') return { tokens: [], values: [] };

  const tokens = cleaned.split(/[\s,;]+/).filter(Boolean);
  const values = tokens.map(parseIntegerToken);

  return { tokens, values };
}

/**
 * Plain decimal whole numbers only. Number() would also accept "0x10", "1e1",
 * "0b11" or "1.0", and would silently round integers beyond 2^53, so those
 * tokens become NaN and are reported as invalid.
 */
export function parseIntegerToken(token) {
  const text = String(token).trim();
  if (!/^[+-]?\d+$/.test(text)) return Number.NaN;

  const value = Number(text);
  return Number.isSafeInteger(value) ? value : Number.NaN;
}

function inRange(value) {
  return Number.isInteger(value) && value >= MIN_VALUE && value <= MAX_VALUE;
}

/** Accepts "RRLL", "R,R,L,L" or "r r l l". */
export function parseDirections(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[[\]()"'\s,;]/g, '')
    .toUpperCase();

  return { tokens: Array.from(cleaned), value: cleaned };
}

/**
 * Validates the three raw input strings.
 * Returns every problem found so the user can fix them all at once.
 */
export function validateInput({ positions, healths, directions }) {
  const errors = [];
  const parsedPositions = parseNumberList(positions);
  const parsedHealths = parseNumberList(healths);
  const parsedDirections = parseDirections(directions);

  const positionCount = parsedPositions.tokens.length;
  const healthCount = parsedHealths.tokens.length;
  const directionCount = parsedDirections.tokens.length;

  if (positionCount === 0 && healthCount === 0 && directionCount === 0) {
    return { ok: false, errors: ['Enter positions, healths and directions to begin.'], parsed: null };
  }

  if (positionCount === 0) errors.push('Positions cannot be empty.');
  if (healthCount === 0) errors.push('Healths cannot be empty.');
  if (directionCount === 0) errors.push('Directions cannot be empty.');

  if (positionCount > 0 && healthCount > 0 && positionCount !== healthCount) {
    errors.push('Positions and healths must contain the same number of elements.');
  }

  if (positionCount > 0 && directionCount > 0 && positionCount !== directionCount) {
    errors.push(
      `Directions must contain one character per robot (${positionCount} expected, ${directionCount} given).`,
    );
  }

  const invalidPositions = parsedPositions.tokens.filter(
    (token, index) => !inRange(parsedPositions.values[index]),
  );
  if (invalidPositions.length > 0) {
    errors.push(
      `Positions must be whole numbers from ${MIN_VALUE} to ${MAX_VALUE}. Invalid: ${invalidPositions.join(', ')}.`,
    );
  }

  const duplicatePositions = findDuplicates(parsedPositions.values.filter(inRange));
  if (duplicatePositions.length > 0) {
    errors.push(`Positions must be unique. Repeated: ${duplicatePositions.join(', ')}.`);
  }

  const invalidHealths = parsedHealths.tokens.filter((token, index) => !inRange(parsedHealths.values[index]));
  if (invalidHealths.length > 0) {
    errors.push(
      `Healths must be whole numbers from ${MIN_VALUE} to ${MAX_VALUE}. Invalid: ${invalidHealths.join(', ')}.`,
    );
  }

  const invalidDirections = parsedDirections.tokens.filter((char) => char !== 'L' && char !== 'R');
  if (invalidDirections.length > 0) {
    errors.push(`Directions may only contain L or R. Invalid: ${invalidDirections.join(', ')}.`);
  }

  if (positionCount > MAX_ROBOTS) {
    errors.push(`Use at most ${MAX_ROBOTS} robots so the simulation stays readable.`);
  }

  if (errors.length > 0) {
    return { ok: false, errors, parsed: null };
  }

  return {
    ok: true,
    errors: [],
    parsed: {
      positions: parsedPositions.values,
      healths: parsedHealths.values,
      directions: parsedDirections.value,
    },
  };
}

function findDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();

  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }

  return Array.from(duplicates);
}

/**
 * Maps a world coordinate onto a 0-100 percentage of the visualizer track,
 * leaving a margin on both sides so robot cards are never clipped.
 */
export function scalePosition(position, min, max, padding = 8) {
  if (!Number.isFinite(position)) return 50;
  if (max === min) return 50;

  const ratio = (position - min) / (max - min);
  return padding + ratio * (100 - padding * 2);
}

/** Evenly spaced ruler labels across the track, always including min and max. */
export function buildAxisTicks(min, max, count = 6, padding = 8) {
  if (max === min) return [{ value: min, percent: 50 }];

  const ticks = [];
  const stepCount = Math.max(1, count - 1);

  for (let i = 0; i < count; i += 1) {
    const value = min + ((max - min) * i) / stepCount;
    ticks.push({
      value: roundTick(value),
      percent: scalePosition(value, min, max, padding),
    });
  }

  return ticks;
}

function roundTick(value) {
  return Number.isInteger(value) ? value : Number(value.toFixed(1));
}

/** Bounds of the world line, with a little breathing room around the robots. */
export function getWorldBounds(robots) {
  if (!robots || robots.length === 0) return { min: 0, max: 1 };

  const positions = robots.map((robot) => robot.position);
  const min = Math.min(...positions);
  const max = Math.max(...positions);

  if (min === max) return { min: min - 1, max: max + 1 };

  return { min, max };
}

export function formatArray(values) {
  return `[${values.join(', ')}]`;
}

export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}

/* -------------------------------------------------------------------------- */
/* Input sources: file and random generator                                   */
/* -------------------------------------------------------------------------- */

export const FILE_ACCEPT = '.json,.txt,.csv';

export const RANDOM_LIMITS = {
  minCount: 1,
  maxCount: MAX_ROBOTS,
  maxPosition: 999,
  maxHealth: 99,
};

export const RANDOM_DIRECTION_MODES = [
  { id: 'random', label: 'Random' },
  { id: 'right', label: 'All →' },
  { id: 'left', label: 'All ←' },
  { id: 'alternate', label: '→ ← → ←' },
];

/** Three ready-made sample files, offered as downloads in the input panel. */
export const SAMPLE_FILES = {
  json: {
    name: 'robots-sample.json',
    type: 'application/json',
    content: `${JSON.stringify(
      { positions: [3, 5, 2, 6, 9, 12], healths: [10, 10, 15, 12, 4, 7], directions: 'RLRLRL' },
      null,
      2,
    )}\n`,
  },
  txt: {
    name: 'robots-sample.txt',
    type: 'text/plain',
    content: [
      '# One line per field. Lines starting with # are ignored.',
      'positions: 3, 5, 2, 6, 9, 12',
      'healths: 10, 10, 15, 12, 4, 7',
      'directions: RLRLRL',
      '',
    ].join('\n'),
  },
  csv: {
    name: 'robots-sample.csv',
    type: 'text/csv',
    content: ['position,health,direction', '3,10,R', '5,10,L', '2,15,R', '6,12,L', '9,4,R', '12,7,L', ''].join(
      '\n',
    ),
  },
};

/** Turns parsed arrays back into the text the input fields expect. */
export function toInputValues({ positions, healths, directions }) {
  const dirs = Array.isArray(directions) ? directions.join('') : String(directions ?? '');

  return {
    positions: positions.join(', '),
    healths: healths.join(', '),
    directions: dirs.replace(/[\s,;"'[\]]/g, '').toUpperCase(),
  };
}

/**
 * Reads robot data from the text of a .json, .txt or .csv file.
 *
 * Supported shapes:
 *   JSON  {"positions": [..], "healths": [..], "directions": "RLRL"}
 *         [{"position": 3, "health": 10, "direction": "R"}, ...]  (also under "robots")
 *   TXT   three lines - positions, healths, directions. With labels
 *         ("healths: 5, 6") the lines may come in any order; without labels
 *         they must come in that order. Or one robot per line: "3 10 R"
 *   CSV   a header with position, health and direction columns, one robot per
 *         row. Cells may be quoted ("1","5","R").
 *
 * Returns { ok, values, count, format } on success or { ok: false, error }.
 * A file is only reported as loaded when all three fields are present and
 * have one entry per robot; the values themselves are then checked by the
 * normal validation, like typed input.
 */
export function parseRobotFile(text, fileName = '') {
  const source = String(text ?? '').replace(/^\uFEFF/, '').trim();
  const extension = fileName.toLowerCase().split('.').pop();

  if (source === '') return { ok: false, error: 'The file is empty.' };

  try {
    let parsed = null;
    let format = '';

    if (extension === 'json' || isJson(source)) {
      parsed = parseJsonRobots(source);
      format = 'JSON';
    } else if (looksLikeCsv(source)) {
      parsed = parseCsvRobots(source);
      format = 'CSV';
    } else {
      parsed = parseTextRobots(source);
      format = 'text';
    }

    checkComplete(parsed);
    const values = toInputValues(parsed);
    return { ok: true, values, count: parsed.positions.length, format };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

/** Every field present, nothing blank, and one entry per robot in each field. */
function checkComplete({ positions, healths, directions }) {
  const directionList = Array.isArray(directions)
    ? directions.map((value) => String(value ?? '').trim())
    : Array.from(String(directions ?? '').replace(/[\s,;"'[\]]/g, ''));

  const blank = (value) => value === undefined || value === null || String(value).trim() === '';

  if (!Array.isArray(positions) || positions.length === 0) {
    throw new Error('The file contains no positions.');
  }
  if (!Array.isArray(healths) || healths.length === 0) {
    throw new Error('The file contains no healths.');
  }
  if (directionList.length === 0) {
    throw new Error('The file contains no directions.');
  }

  const missing = [];
  positions.forEach((value, index) => blank(value) && missing.push(`position of robot ${index + 1}`));
  healths.forEach((value, index) => blank(value) && missing.push(`health of robot ${index + 1}`));
  directionList.forEach((value, index) => blank(value) && missing.push(`direction of robot ${index + 1}`));
  if (missing.length > 0) {
    throw new Error(`Missing values: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ', …' : ''}.`);
  }

  if (positions.length !== healths.length || positions.length !== directionList.length) {
    throw new Error(
      `The file has ${positions.length} positions, ${healths.length} healths and ${directionList.length} directions; they must match.`,
    );
  }
}

function isJson(source) {
  if (!source.startsWith('{') && !source.startsWith('[')) return false;
  try {
    JSON.parse(source);
    return true;
  } catch {
    return false;
  }
}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function parseJsonRobots(source) {
  let data;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error('The file is not valid JSON.');
  }

  const list = Array.isArray(data) ? data : Array.isArray(data?.robots) ? data.robots : null;

  if (list) {
    if (list.length === 0) throw new Error('The file contains no robots.');

    const badIndex = list.findIndex((robot) => !isPlainObject(robot));
    if (badIndex !== -1) {
      throw new Error(
        `Robot ${badIndex + 1} in the JSON list is not an object. Use [{"position": 3, "health": 10, "direction": "R"}, ...] or {"positions": [...], "healths": [...], "directions": "..."}.`,
      );
    }

    return {
      positions: list.map((robot) => robot.position ?? robot.pos ?? robot.p),
      healths: list.map((robot) => robot.health ?? robot.hp ?? robot.h),
      directions: list.map((robot) => robot.direction ?? robot.dir ?? robot.d),
    };
  }

  if (isPlainObject(data)) {
    const missing = ['positions', 'healths', 'directions'].filter((key) => !(key in data));
    if (missing.length > 0) {
      throw new Error(`The JSON object is missing ${missing.map((key) => `"${key}"`).join(', ')}.`);
    }

    const asList = (value) => (Array.isArray(value) ? value : parseNumberList(value).tokens);
    return {
      positions: asList(data.positions),
      healths: asList(data.healths),
      directions: Array.isArray(data.directions) ? data.directions : String(data.directions ?? ''),
    };
  }

  throw new Error('JSON must have "positions", "healths" and "directions", or be a list of robots.');
}

/**
 * Splits one CSV line, honouring double quotes ("a,b" stays one cell and ""
 * inside quotes is a literal quote).
 */
export function splitCsvLine(line, delimiter) {
  const cells = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += char;
    }
  }

  cells.push(cell.trim());
  return cells;
}

function csvDelimiter(header) {
  const outsideQuotes = header.replace(/"[^"]*"/g, '');
  const counts = [',', ';', '\t'].map((char) => [char, outsideQuotes.split(char).length - 1]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ',';
}

function looksLikeCsv(source) {
  const header = source.split(/\r?\n/)[0];
  const cells = splitCsvLine(header, csvDelimiter(header)).map((cell) => cell.toLowerCase());
  return (
    cells.length >= 3 &&
    cells.some((cell) => /pos/.test(cell)) &&
    cells.some((cell) => /health|hp/.test(cell)) &&
    cells.some((cell) => /dir/.test(cell))
  );
}

function parseCsvRobots(source) {
  const lines = source.split(/\r?\n/).filter((line) => line.trim() !== '');
  const delimiter = csvDelimiter(lines[0]);
  const header = splitCsvLine(lines[0], delimiter).map((cell) => cell.toLowerCase());

  const column = (pattern) => header.findIndex((cell) => pattern.test(cell));
  const positionColumn = column(/pos/);
  const healthColumn = column(/health|hp/);
  const directionColumn = column(/dir/);

  const rows = lines.slice(1).map((line) => splitCsvLine(line, delimiter));
  if (rows.length === 0) throw new Error('The CSV has a header but no robots.');

  return {
    positions: rows.map((row) => row[positionColumn]),
    healths: rows.map((row) => row[healthColumn]),
    directions: rows.map((row) => row[directionColumn]),
  };
}

const TEXT_LABELS = [
  ['positions', /^(positions?|pos)$/i],
  ['healths', /^(healths?|hp)$/i],
  ['directions', /^(directions?|dirs?)$/i],
];

function parseTextRobots(source) {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#') && !line.startsWith('//'));

  // One robot per line: "3 10 R"
  const rowPattern = /^[+-]?\d+[\s,;]+[+-]?\d+[\s,;]+[LRlr]$/;
  if (lines.length > 0 && lines.every((line) => rowPattern.test(line))) {
    const rows = lines.map((line) => line.split(/[\s,;]+/));
    return {
      positions: rows.map((row) => row[0]),
      healths: rows.map((row) => row[1]),
      directions: rows.map((row) => row[2]),
    };
  }

  // Lines like "healths: 5, 6" are read by their label, in any order.
  const labelled = lines.map((line) => {
    const match = line.match(/^([A-Za-z_ ]+?)\s*[:=]\s*(.*)$/);
    return match ? { label: match[1].trim(), value: match[2] } : { label: null, value: line };
  });
  const withLabel = labelled.filter((line) => line.label !== null);

  if (withLabel.length > 0) {
    if (withLabel.length !== labelled.length) {
      throw new Error('Some lines have a label (like "positions:") and some do not. Label all three lines or none.');
    }

    const found = {};
    for (const { label, value } of labelled) {
      const entry = TEXT_LABELS.find(([, pattern]) => pattern.test(label));
      if (!entry) {
        throw new Error(`Unknown label "${label}". Use positions, healths and directions.`);
      }
      if (found[entry[0]] !== undefined) {
        throw new Error(`The label "${entry[0]}" appears more than once.`);
      }
      found[entry[0]] = value;
    }

    const missing = TEXT_LABELS.map(([key]) => key).filter((key) => found[key] === undefined);
    if (missing.length > 0) {
      throw new Error(`The file is missing the ${missing.join(' and ')} line.`);
    }

    return {
      positions: parseNumberList(found.positions).tokens,
      healths: parseNumberList(found.healths).tokens,
      directions: parseDirections(found.directions).value,
    };
  }

  if (lines.length !== 3) {
    throw new Error(
      'A text file needs exactly three lines: positions, healths and directions (in that order, or labelled like "healths: 5, 6").',
    );
  }

  return {
    positions: parseNumberList(lines[0]).tokens,
    healths: parseNumberList(lines[1]).tokens,
    directions: parseDirections(lines[2]).value,
  };
}

/** Text of a JSON file holding the current input, for "Save to file". */
export function serializeRobots(parsed) {
  return `${JSON.stringify(
    { positions: parsed.positions, healths: parsed.healths, directions: parsed.directions },
    null,
    2,
  )}\n`;
}

/**
 * Random robots with unique positions. `random` can be swapped for a seeded
 * generator in tests.
 */
export function generateRandomRobots(
  { count = 6, maxPosition = 30, maxHealth = 20, directionMode = 'random' } = {},
  random = Math.random,
) {
  const safeCount = clampInt(count, RANDOM_LIMITS.minCount, RANDOM_LIMITS.maxCount);
  const safeMaxPosition = clampInt(maxPosition, safeCount, RANDOM_LIMITS.maxPosition);
  const safeMaxHealth = clampInt(maxHealth, 1, RANDOM_LIMITS.maxHealth);

  // Partial Fisher-Yates over 1..maxPosition gives unique positions in random order.
  const pool = Array.from({ length: safeMaxPosition }, (_, index) => index + 1);
  const positions = [];
  for (let i = 0; i < safeCount; i += 1) {
    const pick = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[pick]] = [pool[pick], pool[i]];
    positions.push(pool[i]);
  }

  const healths = positions.map(() => 1 + Math.floor(random() * safeMaxHealth));

  const directionFor = (index) => {
    if (directionMode === 'right') return 'R';
    if (directionMode === 'left') return 'L';
    if (directionMode === 'alternate') {
      // Alternate along the line (by position), not by input index, so the
      // robots really face each other.
      const rank = positions.filter((position) => position < positions[index]).length;
      return rank % 2 === 0 ? 'R' : 'L';
    }
    return random() < 0.5 ? 'L' : 'R';
  };

  const directions = positions.map((_, index) => directionFor(index)).join('');

  return toInputValues({ positions, healths, directions });
}

function clampInt(value, min, max) {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

/** Flips or sets single robot directions for the clickable direction toggles. */
export function setDirectionAt(directions, count, index, value) {
  const chars = Array.from(parseDirections(directions).value.padEnd(count, '?')).slice(0, count);
  chars[index] = value ?? (chars[index] === 'R' ? 'L' : 'R');
  return chars.join('');
}

export function setAllDirections(directions, count, mode) {
  const chars = Array.from(parseDirections(directions).value.padEnd(count, '?')).slice(0, count);
  return chars
    .map((char) => {
      if (mode === 'right') return 'R';
      if (mode === 'left') return 'L';
      return char === 'R' ? 'L' : 'R'; // flip
    })
    .join('');
}
