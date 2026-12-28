/**
 * Google Calendar–style geometric layout algorithms:
 * 1. Connected-component sweep-line overlap column assignment (`computeDayColumnLayout`).
 * 2. Multi-day spanning horizontal track packing (`computeWeekSpanTracks`).
 *
 * Pure and DOM-free so layout behavior can be unit-tested deterministically in Node.
 */
import { addDays, getItemDateSpan, parseLocalDateKey } from './calendar-date';
import {
  isAllDayOrDateOnlyItem,
  isUnscheduledTask,
  type FzlCalendarItem,
  type FzlCalendarSpanSegment,
  type FzlCalendarTimedBlock,
} from './calendar.types';

export interface DayColumnLayoutOptions {
  defaultEventMinutes?: number;
  defaultTaskMinutes?: number;
  minVisualMinutes?: number;
}

interface RawTimedSegment {
  item: FzlCalendarItem;
  startMinute: number;
  endMinute: number;
  effectiveEndMinute: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

/**
 * Computes side-by-side non-overlapping columns (`colIndex`, `colSpan`, `totalCols`, `topPct`, `heightPct`)
 * for timed items intersecting a specific local `dayKey` (`YYYY-MM-DD`).
 */
export function computeDayColumnLayout(
  items: FzlCalendarItem[],
  dayKey: string,
  options: DayColumnLayoutOptions = {}
): FzlCalendarTimedBlock[] {
  const dayStart = parseLocalDateKey(dayKey);
  if (!dayStart) return [];

  const nextDayStart = parseLocalDateKey(addDays(dayKey, 1));
  if (!nextDayStart) return [];

  const dayStartMs = dayStart.getTime();
  const dayEndMs = nextDayStart.getTime();
  const minVisualMinutes = Math.max(15, options.minVisualMinutes ?? 25);

  const segments: RawTimedSegment[] = [];

  for (const item of items) {
    if (isUnscheduledTask(item) || isAllDayOrDateOnlyItem(item)) continue;
    const span = getItemDateSpan(item);
    if (!span || span.allDay) continue;

    const startMs = span.startDate.getTime();
    const endMs = span.endDate.getTime();

    // Check strict half-open overlap with [dayStartMs, dayEndMs)
    if (endMs <= dayStartMs || startMs >= dayEndMs) {
      continue;
    }

    const clampedStartMs = Math.max(startMs, dayStartMs);
    const clampedEndMs = Math.min(endMs, dayEndMs);

    const startMinute = Math.max(0, Math.min(1439, Math.round((clampedStartMs - dayStartMs) / 60_000)));
    const endMinute = Math.max(
      startMinute + 1,
      Math.min(1440, Math.round((clampedEndMs - dayStartMs) / 60_000))
    );

    const effectiveEndMinute = Math.min(1440, Math.max(endMinute, startMinute + minVisualMinutes));

    segments.push({
      item,
      startMinute,
      endMinute,
      effectiveEndMinute,
      continuesBefore: startMs < dayStartMs,
      continuesAfter: endMs > dayEndMs,
    });
  }

  if (segments.length === 0) return [];

  // Sort by start time ascending, then longer blocks first, then stable ID
  segments.sort((a, b) => {
    if (a.startMinute !== b.startMinute) return a.startMinute - b.startMinute;
    const durA = a.endMinute - a.startMinute;
    const durB = b.endMinute - b.startMinute;
    if (durA !== durB) return durB - durA;
    return String(a.item.id).localeCompare(String(b.item.id));
  });

  // Partition into connected overlapping clusters
  const clusters: RawTimedSegment[][] = [];
  let currentCluster: RawTimedSegment[] = [];
  let clusterMaxEnd = -1;

  for (const seg of segments) {
    if (currentCluster.length === 0) {
      currentCluster = [seg];
      clusterMaxEnd = seg.effectiveEndMinute;
    } else if (seg.startMinute < clusterMaxEnd) {
      currentCluster.push(seg);
      clusterMaxEnd = Math.max(clusterMaxEnd, seg.effectiveEndMinute);
    } else {
      clusters.push(currentCluster);
      currentCluster = [seg];
      clusterMaxEnd = seg.effectiveEndMinute;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const result: FzlCalendarTimedBlock[] = [];

  for (const cluster of clusters) {
    // Track end minute of last item placed in each column
    const columnEndTimes: number[] = [];
    const placed: { seg: RawTimedSegment; colIndex: number }[] = [];

    for (const seg of cluster) {
      let chosenCol = -1;
      for (let col = 0; col < columnEndTimes.length; col++) {
        if (columnEndTimes[col] <= seg.startMinute) {
          chosenCol = col;
          break;
        }
      }
      if (chosenCol === -1) {
        chosenCol = columnEndTimes.length;
        columnEndTimes.push(seg.effectiveEndMinute);
      } else {
        columnEndTimes[chosenCol] = seg.effectiveEndMinute;
      }
      placed.push({ seg, colIndex: chosenCol });
    }

    const totalCols = Math.max(1, columnEndTimes.length);

    // Expand horizontal colSpan into unoccupied neighboring columns on the right
    for (const entry of placed) {
      let colSpan = 1;
      for (let nextCol = entry.colIndex + 1; nextCol < totalCols; nextCol++) {
        const hasCollisionInNextCol = placed.some(
          (other) =>
            other !== entry &&
            other.colIndex === nextCol &&
            other.seg.startMinute < entry.seg.effectiveEndMinute &&
            entry.seg.startMinute < other.seg.effectiveEndMinute
        );
        if (hasCollisionInNextCol) break;
        colSpan++;
      }

      const visualMinutes = Math.max(
        minVisualMinutes,
        entry.seg.endMinute - entry.seg.startMinute
      );
      const topPct = (entry.seg.startMinute / 1440) * 100;
      const heightPct = Math.min(100 - topPct, (visualMinutes / 1440) * 100);

      result.push({
        item: entry.seg.item,
        startMinute: entry.seg.startMinute,
        endMinute: entry.seg.endMinute,
        colIndex: entry.colIndex,
        colSpan,
        totalCols,
        topPct,
        heightPct,
        continuesBefore: entry.seg.continuesBefore,
        continuesAfter: entry.seg.continuesAfter,
      });
    }
  }

  return result;
}

export interface WeekSpanLayout {
  tracks: FzlCalendarSpanSegment[][];
  allSegments: FzlCalendarSpanSegment[];
  dayCounts: number[];
}

/**
 * Packs all-day, date-only, or multi-day spanning items across a horizontal array of consecutive days
 * (e.g., a 7-day Month row or a Day/Week all-day header strip) into minimal non-overlapping horizontal tracks.
 */
export function computeWeekSpanTracks(
  items: FzlCalendarItem[],
  weekDays: string[]
): WeekSpanLayout {
  const numCols = weekDays.length;
  const dayCounts = new Array<number>(numCols).fill(0);
  if (numCols === 0) {
    return { tracks: [], allSegments: [], dayCounts };
  }

  const weekStart = weekDays[0];
  const weekEnd = weekDays[numCols - 1];
  const indexByKey = new Map<string, number>();
  weekDays.forEach((key, idx) => indexByKey.set(key, idx));

  const rawSegments: Omit<FzlCalendarSpanSegment, 'trackIndex'>[] = [];

  for (const item of items) {
    if (isUnscheduledTask(item)) continue;
    const span = getItemDateSpan(item);
    if (!span) continue;

    if (span.endKey < weekStart || span.startKey > weekEnd) {
      continue;
    }

    const continuesBefore = span.startKey < weekStart;
    const continuesAfter = span.endKey > weekEnd;

    const clampedStartKey = continuesBefore ? weekStart : span.startKey;
    const clampedEndKey = continuesAfter ? weekEnd : span.endKey;

    const startCol = indexByKey.get(clampedStartKey);
    const endCol = indexByKey.get(clampedEndKey);
    if (startCol === undefined || endCol === undefined || endCol < startCol) {
      continue;
    }

    const spanCols = endCol - startCol + 1;
    for (let c = startCol; c <= endCol; c++) {
      dayCounts[c]++;
    }

    rawSegments.push({
      item,
      startCol,
      spanCols,
      continuesBefore,
      continuesAfter,
    });
  }

  // Sort earlier columns first, wider multi-day banners first, all-day before timed, then title
  rawSegments.sort((a, b) => {
    if (a.startCol !== b.startCol) return a.startCol - b.startCol;
    if (a.spanCols !== b.spanCols) return b.spanCols - a.spanCols;
    const allDayA = isAllDayOrDateOnlyItem(a.item) ? 0 : 1;
    const allDayB = isAllDayOrDateOnlyItem(b.item) ? 0 : 1;
    if (allDayA !== allDayB) return allDayA - allDayB;
    return String(a.item.title).localeCompare(String(b.item.title));
  });

  const tracks: FzlCalendarSpanSegment[][] = [];
  const trackOccupancy: boolean[][] = [];
  const allSegments: FzlCalendarSpanSegment[] = [];

  for (const seg of rawSegments) {
    let placedTrack = -1;
    for (let t = 0; t < tracks.length; t++) {
      let free = true;
      for (let c = seg.startCol; c < seg.startCol + seg.spanCols; c++) {
        if (trackOccupancy[t][c]) {
          free = false;
          break;
        }
      }
      if (free) {
        placedTrack = t;
        break;
      }
    }

    if (placedTrack === -1) {
      placedTrack = tracks.length;
      tracks.push([]);
      trackOccupancy.push(new Array<boolean>(numCols).fill(false));
    }

    for (let c = seg.startCol; c < seg.startCol + seg.spanCols; c++) {
      trackOccupancy[placedTrack][c] = true;
    }

    const fullSeg: FzlCalendarSpanSegment = {
      ...seg,
      trackIndex: placedTrack,
    };
    tracks[placedTrack].push(fullSeg);
    allSegments.push(fullSeg);
  }

  return { tracks, allSegments, dayCounts };
}
