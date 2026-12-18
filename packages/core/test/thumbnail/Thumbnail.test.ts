import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import Konva from 'konva';
import dayjs from 'dayjs';
import { Thumbnail } from '../../src/rendering/thumbnail/Thumbnail';
import { Task } from '../../src/models/Task';
import { EventBus } from '../../src/event';
import { stubCanvasContext } from '../rendering/helpers/canvasStub';
import '../../src/utils/time';

stubCanvasContext();

const PX_PER_DAY = 40;
const AXIS_START = dayjs('2026-07-01');
const AXIS_DAYS = 60;

function makeTimeAxis(): any {
  return {
    getTimeLeft: (t: dayjs.Dayjs) => t.diff(AXIS_START, 'day', true) * PX_PER_DAY,
    getTotalWidth: () => AXIS_DAYS * PX_PER_DAY
  };
}

function makeOptions(): any {
  return {
    row: { height: 40 },
    header: { height: 40 },
    primaryColor: '#eca710',
    bar: { height: 20, backgroundColor: '#1890ff', radius: 2 },
    milestone: { show: true, shape: 'diamond', border: {} },
    summary: { show: true, mode: 'always' },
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

/**
 * contentW = 60*40 = 2400；visibleSize=3 → contentH = 3*40+40 = 160。
 * 缩略图 size 220x320、borderWidth 1、padding 4 → innerW=210, innerH=310, offset=5。
 * scaleX = 210/2400 = 0.0875；scaleY = 310/160 = 1.9375。
 */
function setup(options: any, scrollPos: { x: number; y: number } = { x: 0, y: 0 }) {
  const event = new EventBus();
  const tasksRef: { current: Task[] } = { current: [] };
  const store: any = {
    getOptionManager: () => ({
      getOptions: () => options,
      unpackFunc: (v: any, task: Task) =>
        typeof v === 'function' ? v(task.getEmitData()) : v
    }),
    getTimeAxis: () => makeTimeAxis(),
    getWorkCalendar: () => null,
    updateTime: () => {},
    getDataManager: () => ({
      getRenderTasks: () => tasksRef.current,
      getVisibleSize: () => tasksRef.current.length
    })
  };
  const mk = (data: any, flatIndex: number) => {
    const t = new Task(store, event, data);
    t.flatIndex = flatIndex;
    return t;
  };
  tasksRef.current = [
    mk({ id: '1', startTime: '2026-07-05', endTime: '2026-07-10' }, 0),
    mk({ id: '2', type: 'milestone', startTime: '2026-07-12' }, 1),
    mk({ id: '3', startTime: '2026-07-15', endTime: '2026-07-25' }, 2)
  ];
  // 模拟滚动条立即滚动（缩略图拖拽走 source="drag"，立即生效）
  const scrollTo = vi.fn((pos: { x?: number; y?: number }) => {
    if (pos.x !== undefined) scrollPos.x = pos.x;
    if (pos.y !== undefined) scrollPos.y = pos.y;
  });
  const context: any = {
    getOptions: () => options,
    store,
    event,
    getScrollbar: () => ({ getScrollPosition: () => scrollPos, scrollTo })
  };
  return { context, scrollTo, tasksRef, mk };
}

describe('thumbnail/Thumbnail', () => {
  let rootElement: HTMLDivElement;

  beforeEach(() => {
    rootElement = document.createElement('div');
    rootElement.style.backgroundColor = '#ffffff'; // 强制亮色主题，保证确定性
    document.body.appendChild(rootElement);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('drawBars renders one Konva node per render task', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    expect((thumb as any).barsGroup.getChildren().length).toBe(3);
    thumb.destroy();
  });

  it('milestone renders as Konva.Shape, tasks/summary as Konva.Rect', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    const bars = (thumb as any).barsGroup.getChildren();
    const milestoneNode = bars.find(
      (n: any) => n instanceof Konva.Shape && !(n instanceof Konva.Rect)
    );
    const rects = bars.filter((n: any) => n instanceof Konva.Rect);
    expect(milestoneNode).toBeTruthy();
    expect(rects.length).toBe(2);
    thumb.destroy();
  });

  it('task bars use the real bar config color (no thumbnail override)', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    const rects = (thumb as any)
      .barsGroup.getChildren()
      .filter((n: any) => n instanceof Konva.Rect);
    expect(rects[0].fill()).toBe('#1890ff');
    thumb.destroy();
  });

  it('follows theme: light root → light palette, dark root → dark palette', () => {
    const options = makeOptions();

    rootElement.style.backgroundColor = '#ffffff';
    const light = new Thumbnail(setup(options).context, rootElement, { show: true });
    expect((light as any).bgRect.fill()).toBe('rgba(255,255,255,0.9)');
    light.destroy();

    rootElement.style.backgroundColor = '#000000';
    const dark = new Thumbnail(setup(options).context, rootElement, { show: true });
    expect((dark as any).bgRect.fill()).toBe('rgba(0,0,0,0.7)');
    dark.destroy();
  });

  it('updateViewport repositions the highlight box without rebuilding bars', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });

    const barsGroup = (thumb as any).barsGroup;
    const nodesBefore = barsGroup.getChildren().slice();

    (thumb as any).updateViewport(50, 10, 200, 100);

    const nodesAfter = barsGroup.getChildren();
    expect(nodesAfter.length).toBe(nodesBefore.length);
    expect(nodesAfter[0]).toBe(nodesBefore[0]); // 同一实例，未重建

    const hr = (thumb as any).highlightRect;
    // scaleX=0.0875, scaleY=1.9375, offset=5
    expect(hr.x()).toBeCloseTo(5 + 50 * 0.0875); // 9.375
    expect(hr.y()).toBeCloseTo(5 + 10 * 1.9375); // 24.375
    expect(hr.width()).toBeCloseTo(200 * 0.0875); // 17.5
    expect(hr.height()).toBeCloseTo(100 * 1.9375); // 193.75
    thumb.destroy();
  });

  it('resize stores viewport size and repositions the highlight box', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    (thumb as any).updateViewport(0, 0, 300, 200);
    thumb.resize(500, 400);
    expect((thumb as any).viewportW).toBe(500);
    expect((thumb as any).viewportH).toBe(400);
    thumb.destroy();
  });

  it('drawBars reflects updated render tasks (data-change redraw)', () => {
    const options = makeOptions();
    const { context, tasksRef, mk } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    expect((thumb as any).barsGroup.getChildren().length).toBe(3);

    tasksRef.current = [
      ...tasksRef.current,
      mk({ id: '4', startTime: '2026-07-27', endTime: '2026-07-30' }, 3)
    ];
    thumb.drawBars();
    expect((thumb as any).barsGroup.getChildren().length).toBe(4);
    thumb.destroy();
  });

  it('clickToNavigate scrolls the main view on click', () => {
    const options = makeOptions();
    const { context, scrollTo } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true, clickToNavigate: true });
    const stage = (thumb as any).stage as Konva.Stage;
    stage.getPointerPosition = () => ({ x: 105, y: 105 });
    stage.fire('click', { evt: {}, target: stage } as any);
    expect(scrollTo).toHaveBeenCalled();
    const arg = scrollTo.mock.calls[0][0];
    expect(arg.x).toBeGreaterThan(0);
    expect(arg.y).toBeGreaterThan(0);
    thumb.destroy();
  });

  it('drag inside the highlight box scrolls relatively (no jump, immediate)', () => {
    const options = makeOptions();
    const scrollPos = { x: 100, y: 20 };
    const { context, scrollTo } = setup(options, scrollPos);
    const thumb = new Thumbnail(context, rootElement, { show: true, clickToNavigate: true });
    const stage = (thumb as any).stage as Konva.Stage;

    // 视口 400x80、滚动 (100,20) → 高亮框 x∈[13.75, 48.75]、y∈[43.75, 198.75]
    (thumb as any).updateViewport(100, 20, 400, 80);

    // 框内偏左按下 (30,100)：不应发生任何跳变
    stage.getPointerPosition = () => ({ x: 30, y: 100 });
    stage.fire('mousedown', { evt: { preventDefault: () => {} }, target: stage } as any);
    expect(scrollTo).not.toHaveBeenCalled();

    // 向右下拖动 10px（文档级 mousemove；jsdom 中容器 rect 为 0）
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 40, clientY: 110 }));
    document.dispatchEvent(new MouseEvent('mouseup'));

    expect(scrollTo).toHaveBeenCalledTimes(1);
    const [arg, source] = scrollTo.mock.calls[0];
    // scaleX = 210/2400 = 0.0875；scaleY = 310/160 = 1.9375
    // 目标 = 锚点滚动 + 指针位移/scale —— 与拖动方向一致（无反向）
    expect(arg.x).toBeCloseTo(100 + 10 / 0.0875);
    expect(arg.y).toBeCloseTo(20 + 10 / 1.9375);
    expect(source).toBe('drag'); // 立即滚动，不走动画
    thumb.destroy();
  });

  it('click is suppressed after a real drag', () => {
    const options = makeOptions();
    const scrollPos = { x: 100, y: 20 };
    const { context, scrollTo } = setup(options, scrollPos);
    const thumb = new Thumbnail(context, rootElement, { show: true, clickToNavigate: true });
    const stage = (thumb as any).stage as Konva.Stage;
    (thumb as any).updateViewport(100, 20, 400, 80);

    stage.getPointerPosition = () => ({ x: 30, y: 100 });
    stage.fire('mousedown', { evt: { preventDefault: () => {} }, target: stage } as any);
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 60, clientY: 100 }));
    document.dispatchEvent(new MouseEvent('mouseup'));

    const callsAfterDrag = scrollTo.mock.calls.length;
    stage.fire('click', { evt: {}, target: stage } as any);
    expect(scrollTo.mock.calls.length).toBe(callsAfterDrag); // 拖动后的 click 不再居中
    thumb.destroy();
  });

  it('pressing outside the highlight box centers immediately, then drags relatively', () => {
    const options = makeOptions();
    const scrollPos = { x: 100, y: 20 };
    const { context, scrollTo } = setup(options, scrollPos);
    const thumb = new Thumbnail(context, rootElement, { show: true, clickToNavigate: true });
    const stage = (thumb as any).stage as Konva.Stage;
    (thumb as any).updateViewport(100, 20, 400, 80);

    // 框外按下 (60,100)：立即居中
    stage.getPointerPosition = () => ({ x: 60, y: 100 });
    stage.fire('mousedown', { evt: { preventDefault: () => {} }, target: stage } as any);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    const [jumpArg, jumpSource] = scrollTo.mock.calls[0];
    // contentX = (60-5)/0.0875 ≈ 628.57 → targetX ≈ 428.57；contentY ≈ 49.03 → targetY ≈ 9.03
    expect(jumpArg.x).toBeCloseTo((60 - 5) / 0.0875 - 200);
    expect(jumpArg.y).toBeCloseTo((100 - 5) / 1.9375 - 40);
    expect(jumpSource).toBe('drag'); // 立即居中

    // 随后的拖动以“跳变后”的位置为锚点继续相对滚动（不回弹）
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 70, clientY: 100 }));
    document.dispatchEvent(new MouseEvent('mouseup'));
    expect(scrollTo).toHaveBeenCalledTimes(2);
    const [dragArg] = scrollTo.mock.calls[1];
    expect(dragArg.x).toBeCloseTo(jumpArg.x + 10 / 0.0875);
    thumb.destroy();
  });

  it('supports precise keyboard movement and paging without capturing shortcuts', () => {
    const { context, scrollTo } = setup(makeOptions());
    const thumb = new Thumbnail(context, rootElement, { show: true, clickToNavigate: true });
    thumb.updateViewport(0, 0, 400, 100);
    const el = rootElement.querySelector<HTMLElement>('.x-gantt-thumbnail')!;
    el.focus();
    expect(document.activeElement).toBe(el);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true }));
    expect(scrollTo.mock.calls).toEqual([[{ y: 40 }, 'drag'], [{ x: 400 }, 'drag']]);
    thumb.destroy();
  });

  it('handles scaled dragging, ignores jitter and cancels on window blur', () => {
    const { context, scrollTo } = setup(makeOptions());
    const thumb = new Thumbnail(context, rootElement, { show: true, clickToNavigate: true });
    thumb.updateViewport(0, 0, 400, 100);
    const { container, stage } = thumb as any;
    container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 440, height: 640 });
    stage.getPointerPosition = () => ({ x: 20, y: 50 });
    stage.fire('mousedown', { evt: new MouseEvent('mousedown', { button: 2 }) });
    expect(container.style.cursor).toBe('pointer');
    stage.fire('mousedown', { evt: new MouseEvent('mousedown') });
    expect(container.style.cursor).toBe('grabbing');
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 42, clientY: 100 }));
    expect(scrollTo).not.toHaveBeenCalled();
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 60, clientY: 100 }));
    expect(scrollTo.mock.calls[0][0].x).toBeCloseTo(10 / 0.0875);
    window.dispatchEvent(new Event('blur'));
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 80, clientY: 100 }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(container.style.cursor).toBe('grab');
    thumb.destroy();
  });

  it('no click navigation by default (pointer events disabled)', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    expect((thumb as any).container.style.pointerEvents).toBe('none');
    thumb.destroy();
  });

  it('destroy removes the container from the DOM', () => {
    const options = makeOptions();
    const { context } = setup(options);
    const thumb = new Thumbnail(context, rootElement, { show: true });
    const container = (thumb as any).container as HTMLDivElement;
    expect(container.parentElement).toBe(rootElement);
    thumb.destroy();
    expect(container.parentElement).toBeNull();
  });
});
