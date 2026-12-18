import { describe, expect, it } from 'vitest';
import { Task } from '../../src/models/Task';
import { EventBus } from '../../src/event';
import { getBarVisual } from '../../src/rendering/thumbnail/barVisual';
import '../../src/utils/time';

function makeOptions(overrides: Record<string, any> = {}): any {
  return {
    row: { height: 40 },
    header: { height: 40 },
    primaryColor: '#eca710',
    bar: {
      height: 20,
      backgroundColor: '#1890ff',
      radius: 4,
      ...overrides.bar
    },
    milestone: {
      show: false,
      shape: 'diamond',
      size: undefined,
      color: undefined,
      border: { color: undefined, width: undefined },
      ...overrides.milestone
    },
    summary: { show: false, mode: 'expand', color: undefined, ...overrides.summary },
    fields: {
      id: 'id',
      startTime: 'startTime',
      endTime: 'endTime',
      name: 'name',
      progress: 'progress',
      children: 'children',
      duration: 'duration',
      type: 'type'
    },
    expand: { show: true, enabled: true }
  };
}

function makeContext(options: any): any {
  return {
    store: {
      getOptionManager: () => ({
        getOptions: () => options,
        unpackFunc: (v: any, task: Task) =>
          typeof v === 'function' ? v(task.getEmitData()) : v
      }),
      updateTime: () => {},
      getWorkCalendar: () => null,
      getTimeAxis: () => ({ getCellUnit: () => 'day' })
    }
  };
}

function buildTask(options: any, data: any, parent?: Task): Task {
  return new Task(makeContext(options).store, new EventBus(), data, parent);
}

describe('thumbnail/barVisual', () => {
  describe('normal task', () => {
    it('resolves fill from bar.backgroundColor and heightRatio from bar.height', () => {
      const options = makeOptions();
      const task = buildTask(options, { id: 't', startTime: '2026-07-01', endTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.type).toBe('task');
      expect(v.fill).toBe('#1890ff');
      expect(v.heightRatio).toBeCloseTo(20 / 40);
      expect(v.radius).toBe(4);
    });

    it('supports percentage bar.height', () => {
      const options = makeOptions({ bar: { height: '50%' } });
      const task = buildTask(options, { id: 't', startTime: '2026-07-01', endTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.heightRatio).toBeCloseTo(0.5);
    });

    it('falls back to primaryColor when bar.backgroundColor is unset', () => {
      const options = makeOptions({ bar: { backgroundColor: undefined } });
      const task = buildTask(options, { id: 't', startTime: '2026-07-01', endTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.fill).toBe('#eca710');
    });

    it('unpacks function-style bar.backgroundColor via unpackFunc', () => {
      const options = makeOptions({ bar: { backgroundColor: () => '#abcabc' } });
      const task = buildTask(options, { id: 't', startTime: '2026-07-01', endTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.fill).toBe('#abcabc');
    });

    it('preserves all four corners of bar.radius', () => {
      const options = makeOptions({ bar: { radius: [6, 0, 0, 6] } });
      const task = buildTask(options, { id: 't', startTime: '2026-07-01', endTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.radius).toEqual([6, 0, 0, 6]);
    });
  });

  describe('milestone', () => {
    it('resolves shape / color / size / border from milestone config', () => {
      const options = makeOptions({
        milestone: { show: true, shape: 'star', size: 12, color: '#ff0000', border: { color: '#000000', width: 2 } }
      });
      const task = buildTask(options, { id: 'm', type: 'milestone', startTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.type).toBe('milestone');
      expect(v.fill).toBe('#ff0000');
      expect(v.milestone?.shape).toBe('star');
      expect(v.milestone?.size).toBe(12);
      expect(v.milestone?.borderColor).toBe('#000000');
      expect(v.milestone?.borderWidth).toBe(2);
    });

    it('falls back milestone color to bar fill', () => {
      const options = makeOptions({ milestone: { show: true } });
      const task = buildTask(options, { id: 'm', type: 'milestone', startTime: '2026-07-05' });
      const v = getBarVisual(task, options, makeContext(options));
      expect(v.fill).toBe('#1890ff');
      expect(v.milestone?.shape).toBe('diamond');
    });
  });

  describe('summary', () => {
    it('renders as summary (expand mode, expanded) with 0.2 heightRatio and no radius', () => {
      const options = makeOptions({ summary: { show: true, mode: 'expand', color: '#aa00aa' } });
      const parent = buildTask(options, { id: 's', type: 'summary', startTime: '2026-07-01', endTime: '2026-07-10' });
      buildTask(options, { id: 'c', startTime: '2026-07-02', endTime: '2026-07-05' }, parent);
      parent.expanded = true;
      const v = getBarVisual(parent, options, makeContext(options));
      expect(v.type).toBe('summary');
      expect(v.fill).toBe('#aa00aa');
      expect(v.heightRatio).toBeCloseTo(0.2);
      expect(v.radius).toBe(0);
    });

    it('falls back to task when summary is collapsed (expand mode)', () => {
      const options = makeOptions({ summary: { show: true, mode: 'expand' } });
      const parent = buildTask(options, { id: 's', type: 'summary', startTime: '2026-07-01', endTime: '2026-07-10' });
      buildTask(options, { id: 'c', startTime: '2026-07-02', endTime: '2026-07-05' }, parent);
      parent.expanded = false;
      const v = getBarVisual(parent, options, makeContext(options));
      expect(v.type).toBe('task');
    });
  });
});
