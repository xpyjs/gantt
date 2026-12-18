import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { XGantt } from '../../src/XGantt';
import { stubCanvasContext } from '../rendering/helpers/canvasStub';

stubCanvasContext();

describe('thumbnail integration', () => {
  let gantt: XGantt;
  let root: HTMLDivElement;

  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    document.body.appendChild(root);
    gantt = new XGantt(root, {
      width: 960,
      height: 450,
      table: { columns: [{ field: 'name', label: 'Name', width: 180 }] },
      chart: { startTime: '2025-01-01', endTime: '2025-12-31' },
      bar: { radius: [6, 0, 0, 6] },
      thumbnail: { show: true },
      data: Array.from({ length: 30 }, (_, i) => ({
        id: String(i + 1), name: 'Task ' + i, startTime: '2025-01-02', endTime: '2025-03-12'
      }))
    });
    vi.advanceTimersByTime(50);
  });

  afterEach(() => {
    gantt?.destroy();
    root.remove();
    vi.useRealTimers();
  });

  it('initializes the viewport and follows the updated time axis without scrolling', () => {
    const context = (gantt as any).context;
    const thumb = context.renderer.thumbnail;
    const width = thumb.highlightRect.width();
    expect(width).toBeGreaterThan(0);
    expect(thumb.highlightRect.height()).toBeGreaterThan(0);

    gantt.update({ unit: 'week' });
    vi.advanceTimersByTime(50);
    expect(context.renderer.thumbnail).toBe(thumb);
    expect(thumb.contentSize.contentW).toBe(context.store.getTimeAxis().getTotalWidth());
    expect(thumb.highlightRect.width()).toBeGreaterThan(width);
    const bar = thumb.barsGroup.children[0];
    context.getScrollbar().scrollTo({ x: 200 }, 'drag');
    expect(thumb.highlightRect.x()).toBeGreaterThan(5);
    expect(thumb.barsGroup.children[0]).toBe(bar);
  });

  it('coalesces consecutive task moves and draws the final position', () => {
    const context = (gantt as any).context;
    const thumb = context.renderer.thumbnail;
    const draw = vi.spyOn(thumb, 'drawBars');
    const before = thumb.barsGroup.children[0].x();
    const task = context.store.getDataManager().getTaskById('1');
    task.updateTime(task.startTime.add(1, 'day'), task.endTime.add(1, 'day'));
    task.updateTime(task.startTime.add(1, 'day'), task.endTime.add(1, 'day'));
    vi.advanceTimersByTime(50);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(thumb.barsGroup.children[0].x()).toBeGreaterThan(before);
  });

  it('updates configuration, removes the old stage and restores the scrolled viewport', () => {
    const context = (gantt as any).context;
    const renderer = context.renderer;
    const initial = root.querySelector('.x-gantt-thumbnail')!;
    gantt.update({ thumbnail: { show: false } });
    vi.advanceTimersByTime(50);
    expect(initial.isConnected).toBe(false);
    expect(renderer.thumbnail).toBeUndefined();
    expect(renderer.chart.bodyLayer.find('Rect').map((node: any) => node.cornerRadius()))
      .toContainEqual([6, 0, 0, 6]);

    context.getScrollbar().scrollTo({ x: 300 }, 'drag');
    gantt.update({ thumbnail: { show: true, clickToNavigate: true } });
    vi.advanceTimersByTime(50);
    expect(renderer.thumbnail.highlightRect.x()).toBeGreaterThan(5);
    expect(renderer.thumbnail.container.tabIndex).toBe(0);

    gantt.update({ thumbnail: {
      position: 'top-left', size: { width: 180, height: 120 },
      highlight: { borderColor: 'red' }, clickToNavigate: false
    } });
    vi.advanceTimersByTime(50);
    expect(root.querySelectorAll('.x-gantt-thumbnail')).toHaveLength(1);
    expect(renderer.thumbnail.stage.width()).toBe(180);
    expect(renderer.thumbnail.stage.height()).toBe(120);
    expect(renderer.thumbnail.container.style.left).toBe('8px');
    expect(renderer.thumbnail.container.style.pointerEvents).toBe('none');
    expect(renderer.thumbnail.highlightRect.stroke()).toBe('red');
  });
});
