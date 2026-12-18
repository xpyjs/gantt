import { describe, expect, it } from 'vitest';
import dayjs from 'dayjs';
import {
  computeContentSize,
  computeScales,
  mapTaskToRect,
  mapViewportToBox,
  type ThumbnailScales
} from '../../src/rendering/thumbnail/coordinates';
import type { BarVisual } from '../../src/rendering/thumbnail/barVisual';

const PX_PER_DAY = 40;
const AXIS_START = dayjs('2026-07-01');
const AXIS_DAYS = 60; // 2026-07-01 ~ 2026-08-30

function makeTimeAxis(): any {
  return {
    getTimeLeft: (t: dayjs.Dayjs) => t.diff(AXIS_START, 'day', true) * PX_PER_DAY,
    getTotalWidth: () => AXIS_DAYS * PX_PER_DAY
  };
}

function makeOptions(): any {
  return { row: { height: 40 }, header: { height: 40 } };
}

function makeDm(visibleSize: number): any {
  return { getVisibleSize: () => visibleSize };
}

describe('thumbnail/coordinates', () => {
  describe('computeContentSize', () => {
    it('contentW = timeAxis.getTotalWidth()', () => {
      const cs = computeContentSize(makeOptions(), makeTimeAxis(), makeDm(10));
      expect(cs.contentW).toBe(AXIS_DAYS * PX_PER_DAY);
    });

    it('contentH = visibleSize*rowH + headerH (aligns with scrollbar)', () => {
      const cs = computeContentSize(makeOptions(), makeTimeAxis(), makeDm(10));
      expect(cs.contentH).toBe(10 * 40 + 40);
    });
  });

  describe('computeScales', () => {
    it('computes inner area, offset and scales from size/padding/border', () => {
      const scales = computeScales(
        { size: { width: 220, height: 320 }, borderWidth: 1, padding: 4 },
        { contentW: 2000, contentH: 2000 }
      );
      const innerW = 220 - 2 * 1 - 2 * 4; // 210
      const innerH = 320 - 2 * 1 - 2 * 4; // 310
      expect(scales.innerW).toBe(innerW);
      expect(scales.innerH).toBe(innerH);
      expect(scales.offset).toBe(5);
      expect(scales.scaleX).toBeCloseTo(innerW / 2000);
      expect(scales.scaleY).toBeCloseTo(innerH / 2000);
    });

    it('guards against zero content size (scaleX/scaleY = 0)', () => {
      const scales = computeScales({ size: { width: 220, height: 320 } }, { contentW: 0, contentH: 0 });
      expect(scales.scaleX).toBe(0);
      expect(scales.scaleY).toBe(0);
    });
  });

  describe('mapTaskToRect', () => {
    const options = makeOptions();
    const timeAxis = makeTimeAxis();
    const contentSize = { contentW: AXIS_DAYS * PX_PER_DAY, contentH: 10 * 40 + 40 };
    const scales = computeScales(
      { size: { width: 220, height: 320 }, borderWidth: 1, padding: 4 },
      contentSize
    );

    function fakeTask(flatIndex: number, startDay: number, endDay: number): any {
      return {
        flatIndex,
        startTime: AXIS_START.add(startDay, 'day'),
        endTime: AXIS_START.add(endDay, 'day')
      };
    }

    it('maps a normal task to a proportionally-scaled rect (inset by offset)', () => {
      const task = fakeTask(2, 5, 10);
      const visual: BarVisual = { type: 'task', fill: '#f00', heightRatio: 0.5, radius: 1 };
      const rect = mapTaskToRect(task, options, timeAxis, contentSize, scales, visual);

      const barHpx = 0.5 * 40; // 20
      const xFull = 5 * PX_PER_DAY;
      const wFull = 5 * PX_PER_DAY;
      const rowTopFull = 2 * 40 + 40; // 120
      const offset = scales.offset; // 5 = padding + borderWidth

      expect(rect.x).toBeCloseTo(offset + xFull * scales.scaleX);
      expect(rect.width).toBeCloseTo(wFull * scales.scaleX);
      expect(rect.y).toBeCloseTo(offset + (rowTopFull + (40 - barHpx) / 2) * scales.scaleY);
      expect(rect.height).toBeCloseTo(barHpx * scales.scaleY);
    });

    it('maps a milestone to a centered square (no width, inset by offset)', () => {
      const task = fakeTask(1, 3, 3);
      const visual: BarVisual = {
        type: 'milestone',
        fill: '#0f0',
        heightRatio: 0.5,
        radius: 0,
        milestone: { shape: 'diamond', size: 10, color: '#0f0' }
      };
      const rect = mapTaskToRect(task, options, timeAxis, contentSize, scales, visual);

      const offset = scales.offset;
      const cx = offset + 3 * PX_PER_DAY * scales.scaleX;
      const cy = offset + (1 * 40 + 40 + 40 / 2) * scales.scaleY;
      const r = Math.min(10 * scales.scaleY, scales.innerH / 2);

      expect(rect.x).toBeCloseTo(cx - r);
      expect(rect.y).toBeCloseTo(cy - r);
      expect(rect.width).toBeCloseTo(2 * r);
      expect(rect.height).toBeCloseTo(2 * r);
    });
  });

  describe('mapViewportToBox', () => {
    const scales: ThumbnailScales = { scaleX: 0.1, scaleY: 0.05, offset: 5, innerW: 200, innerH: 300 };

    it('maps scroll offset and viewport into the box', () => {
      const box = mapViewportToBox(100, 200, 400, 600, scales);
      expect(box.x).toBeCloseTo(5 + 100 * 0.1); // 15
      expect(box.y).toBeCloseTo(5 + 200 * 0.05); // 15
      expect(box.width).toBeCloseTo(400 * 0.1); // 40
      expect(box.height).toBeCloseTo(600 * 0.05); // 30
    });

    it('clamps the box within the content area', () => {
      const box = mapViewportToBox(100000, 100000, 400, 600, scales);
      const maxX = 5 + 200;
      const maxY = 5 + 300;
      expect(box.x).toBeLessThanOrEqual(maxX);
      expect(box.y).toBeLessThanOrEqual(maxY);
      expect(box.x + box.width).toBeLessThanOrEqual(maxX);
      expect(box.y + box.height).toBeLessThanOrEqual(maxY);
    });
  });
});
