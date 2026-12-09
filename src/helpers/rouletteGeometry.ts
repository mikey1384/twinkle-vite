// Pure wheel geometry shared by components/Roulette and its tests: wedge
// angles, the landing angle for an outcome, and the grouped odds legend.

export interface RouletteSegment {
  key: string;
  label: string;
  weight: number;
  // Flat wedge fill (12-08 refresh): `color`, else the gradient's first stop.
  gradient: readonly [string, string];
  color?: string;
  // Label ink on the wedge; white unless the fill is light (gold).
  labelColor?: string;
  // Name in the odds legend when it differs from the wedge label.
  legendLabel?: string;
  // A thin glowing rim drawn over the wedge (the Bonus Chance ✦ jackpot).
  rim?: string;
}

export interface NormalizedRouletteSegment extends RouletteSegment {
  size: number;
  startAngle: number;
  share: number;
}

// Several wedges may share one outcome key (Bonus Chance: 11 wedges, 6
// keys); each wedge's angle is its weight's share of the circle.
export function normalizeRouletteSegments(
  segments: RouletteSegment[]
): NormalizedRouletteSegment[] {
  const totalWeight = segments.reduce(
    (sum, segment) => sum + Math.max(0, segment.weight),
    0
  );
  if (!totalWeight) return [];
  let angle = 0;
  return segments.map((segment) => {
    const size = (Math.max(0, segment.weight) / totalWeight) * 360;
    const startAngle = angle;
    angle += size;
    return {
      ...segment,
      size,
      startAngle,
      share: Math.round((Math.max(0, segment.weight) / totalWeight) * 100)
    };
  });
}

// The wheel rotation (degrees, negative = the wheel turns clockwise under
// the fixed 12 o'clock pointer) that lands inside a wedge matching the
// outcome. With several matching wedges one is picked in proportion to its
// size; the landing stays within the middle half of the wedge so the pointer
// never sits on a border. Returns null for a key the wheel does not show.
export function pickRouletteTargetAngle(
  segments: NormalizedRouletteSegment[],
  outcomeKey: string,
  random: () => number = Math.random
): number | null {
  const matches = segments.filter(
    (segment) => segment.key === outcomeKey && segment.size > 0
  );
  if (!matches.length) return null;
  const total = matches.reduce((sum, segment) => sum + segment.size, 0);
  let ticket = random() * total;
  let chosen = matches[matches.length - 1];
  for (const segment of matches) {
    if (ticket < segment.size) {
      chosen = segment;
      break;
    }
    ticket -= segment.size;
  }
  const within = 0.25 + random() * 0.5;
  return -(chosen.startAngle + chosen.size * within);
}

// The odds legend sums wedges that share a key.
export function groupRouletteLegend(segments: NormalizedRouletteSegment[]) {
  const groups: {
    key: string;
    label: string;
    fill: string;
    share: number;
    weight: number;
  }[] = [];
  const totalWeight = segments.reduce(
    (sum, segment) => sum + Math.max(0, segment.weight),
    0
  );
  for (const segment of segments) {
    const existing = groups.find((group) => group.key === segment.key);
    if (existing) {
      existing.weight += Math.max(0, segment.weight);
    } else {
      groups.push({
        key: segment.key,
        label: segment.legendLabel || segment.label,
        fill: segmentFill(segment),
        share: 0,
        weight: Math.max(0, segment.weight)
      });
    }
  }
  for (const group of groups) {
    group.share = totalWeight
      ? Math.round((group.weight / totalWeight) * 100)
      : 0;
  }
  return groups;
}

export function segmentFill(segment: Pick<RouletteSegment, 'color' | 'gradient'>) {
  return segment.color || segment.gradient[0];
}

