export type Score = {
  label: string;
  score: number;
};

type ClassStatistics = {
  count: number;
  sum: number;
  min: number;
  max: number;
};

export type Statistics = {
  total: number;
  invalid: number;
  classes: Record<string, ClassStatistics>;
};

export function createStatistics(): Statistics {
  return {
    total: 0,
    invalid: 0,
    classes: {},
  };
}

export function updateStatistics(
  statistics: Statistics,
  scores: Score[],
): Statistics {
  if (scores.length === 0) {
    return {
      ...statistics,
      invalid: statistics.invalid + 1,
    };
  }

  const winner = scores.reduce((best, current) =>
    current.score > best.score ? current : best,
  );

  const { label, score } = winner;
  const previous = statistics.classes[label];

  return {
    ...statistics,
    total: statistics.total + 1,
    classes: {
      ...statistics.classes,
      [label]: {
        count: (previous?.count ?? 0) + 1,
        sum: (previous?.sum ?? 0) + score,
        min: Math.min(previous?.min ?? score, score),
        max: Math.max(previous?.max ?? score, score),
      },
    },
  };
}
