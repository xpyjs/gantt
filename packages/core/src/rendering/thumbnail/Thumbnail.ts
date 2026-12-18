/*
 * @Author: JeremyJone
 * @Date: 2026-09-14
 * @Description: 甘特图缩略图（minimap）核心。基于独立 Konva Stage 渲染
 *              全部任务条 / 里程碑 / 汇总，并以高亮框标示当前视口。任务条
 *              样式完全沿用其自身配置，仅按比例缩小；背景 / 边框自动跟随
 *              主题明暗。仅静态渲染，数据变更时重绘；支持点击 / 相对拖拽
 *              导航（点击居中、框内拖拽 1:1 跟随、框外按下即居中）。
 */

import Konva from "konva";
import { isEqual } from "lodash-es";
import { clamp } from "../../utils/helpers";
import { colorjs } from "../../utils/color";
import { IContext } from "@/types/render";
import type { IThumbnailOptions } from "@/types/options";
import type { Task } from "@/models/Task";
import { getBarVisual, type BarVisual } from "./barVisual";
import {
  computeContentSize,
  computeScales,
  mapTaskToRect,
  mapViewportToBox,
  type ContentSize,
  type ThumbnailScales
} from "./coordinates";

/** 主题相关配色 */
interface ThemePalette {
  backgroundColor: string;
  borderColor: string;
}

/** 拖拽锚点：mousedown 时的指针位置与滚动位置 */
interface DragAnchor {
  pointerX: number;
  pointerY: number;
  scrollX: number;
  scrollY: number;
}

/** 拖拽判定阈值（缩略图像素）：超过则认为发生了拖动 */
const DRAG_THRESHOLD = 3;

/** 高亮框解析结果 */
interface HighlightStyle {
  borderColor: string;
  backgroundColor: string;
  borderWidth: number;
  opacity: number;
}

/**
 * 甘特图缩略图。
 *
 * @example
 * const thumbnail = new Thumbnail(context, rootElement, options.thumbnail);
 * // 主图完成布局后同步视口
 * thumbnail.updateViewport(x, y, viewportW, viewportH);
 */
export class Thumbnail {
  private container: HTMLDivElement;
  private stage: Konva.Stage;
  private layer: Konva.Layer;
  private bgRect: Konva.Rect;
  private barsGroup: Konva.Group;
  private highlightRect: Konva.Rect;

  private themePalette: ThemePalette;
  private highlight: HighlightStyle;
  private primaryColor: string;
  private locale: string;

  // 缓存的几何信息，供 clickToNavigate 反算使用
  private contentSize: ContentSize = { contentW: 0, contentH: 0 };
  private scales: ThumbnailScales | null = null;

  // 缓存的视口信息，供 drawBars / resize 后重建高亮框
  private hasViewport = false;
  private lastScrollX = 0;
  private lastScrollY = 0;
  private viewportW = 0;
  private viewportH = 0;

  // 点击导航拖拽状态
  private isDragging = false;
  private dragAnchor: DragAnchor | null = null;
  private dragMoved = false;

  constructor(
    private context: IContext,
    private rootElement: HTMLElement,
    private options: IThumbnailOptions
  ) {
    // 容器 div
    this.container = document.createElement("div");
    this.primaryColor = context.getOptions().primaryColor;
    this.locale = context.getOptions().locale;
    this.container.className = "x-gantt-thumbnail";
    this.applyContainerStyle();

    const TW = this.options.size?.width ?? 220;
    const TH = this.options.size?.height ?? 320;

    // Konva 舞台
    this.stage = new Konva.Stage({
      container: this.container,
      width: TW,
      height: TH
    });

    this.layer = new Konva.Layer({ listening: true });

    // 主题配色
    this.themePalette = this.resolveThemePalette();

    // 背景矩形（含边框）
    const borderWidth = this.options.borderWidth ?? 1;
    this.bgRect = new Konva.Rect({
      x: borderWidth / 2,
      y: borderWidth / 2,
      width: TW - borderWidth,
      height: TH - borderWidth,
      fill: this.themePalette.backgroundColor,
      stroke: this.themePalette.borderColor,
      strokeWidth: borderWidth,
      cornerRadius: 4,
      listening: false
    });

    // 任务条容器
    this.barsGroup = new Konva.Group();

    // 视口高亮框
    this.highlight = this.resolveHighlightStyle();
    this.highlightRect = new Konva.Rect({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      stroke: this.highlight.borderColor,
      fill: this.highlight.backgroundColor,
      strokeWidth: this.highlight.borderWidth,
      opacity: this.highlight.opacity,
      listening: false
    });

    this.layer.add(this.bgRect);
    this.layer.add(this.barsGroup);
    this.layer.add(this.highlightRect);
    this.stage.add(this.layer);

    this.rootElement.appendChild(this.container);

    // 点击导航
    if (this.options.clickToNavigate) {
      this.setupClickNavigation();
    }

    // 初始绘制
    this.drawBars();
  }

  public matchesOptions(options: IThumbnailOptions): boolean {
    const { primaryColor, locale } = this.context.getOptions();
    return this.primaryColor === primaryColor &&
      this.locale === locale && isEqual(this.options, options);
  }

  /** 挂载到根元素（幂等），并触发一次重绘 */
  public mount(): void {
    if (!this.container.parentElement) {
      this.rootElement.appendChild(this.container);
    }
    this.drawBars();
  }

  /**
   * 重绘所有任务条。清空 barsGroup → 计算内容尺寸与缩放 → 遍历渲染任务
   * → 同步视口高亮框并批量绘制。
   */
  public drawBars(): void {
    const dm = this.context.store.getDataManager();
    const timeAxis = this.context.store.getTimeAxis();
    const options = this.context.getOptions();

    const contentSize = computeContentSize(options, timeAxis, dm);
    this.contentSize = contentSize;
    const scales = computeScales(this.options, contentSize);
    this.scales = scales;

    this.barsGroup.destroyChildren();

    dm.getRenderTasks().forEach(task => {
      if (!task.startTime || !task.endTime) return;

      const visual = getBarVisual(task, options, this.context);

      const rect = mapTaskToRect(
        task,
        options,
        timeAxis,
        contentSize,
        scales,
        visual
      );

      let shape: Konva.Shape | Konva.Rect;
      if (visual.type === "milestone" && visual.milestone) {
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height / 2;
        const r = rect.width / 2;
        shape = this.createMilestoneShape(cx, cy, r, visual.milestone);
      } else {
        shape = new Konva.Rect({
          x: rect.x,
          y: rect.y,
          width: Math.max(rect.width, 0.5),
          height: Math.max(rect.height, 0.5),
          fill: visual.fill,
          cornerRadius: this.options.barRadius ?? 1,
          listening: false
        });
      }

      this.barsGroup.add(shape);
    });

    this.layer.batchDraw();

    // 若有缓存的视口，重建高亮框
    if (this.hasViewport) {
      this.updateViewport(
        this.lastScrollX,
        this.lastScrollY,
        this.viewportW,
        this.viewportH
      );
    }
  }

  /**
   * 更新视口高亮框（仅改 highlightRect 并批量绘制）。
   *
   * @param scrollX 滚动条横向位置
   * @param scrollY 滚动条纵向位置
   * @param viewportW 图表可视宽度（= options.width - 表格宽度）
   * @param viewportH 图表可视高度（= options.height）
   */
  public updateViewport(
    scrollX: number,
    scrollY: number,
    viewportW: number,
    viewportH: number
  ): void {
    this.hasViewport = true;
    this.lastScrollX = scrollX;
    this.lastScrollY = scrollY;
    this.viewportW = viewportW;
    this.viewportH = viewportH;

    if (!this.scales) return;

    const box = mapViewportToBox(
      scrollX,
      scrollY,
      viewportW,
      viewportH,
      this.scales
    );

    this.highlightRect.setAttrs({
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      stroke: this.highlight.borderColor,
      fill: this.highlight.backgroundColor,
      strokeWidth: this.highlight.borderWidth,
      opacity: this.highlight.opacity
    });

    this.layer.batchDraw();
  }

  /** 调整视口尺寸，未滚动时以原点初始化高亮框。 */
  public resize(chartW: number, chartH: number): void {
    this.updateViewport(this.lastScrollX, this.lastScrollY, chartW, chartH);
  }

  /** 销毁缩略图，清理 DOM 与 Konva 资源 */
  public destroy(): void {
    // 清理可能残留的文档级拖拽监听
    this.handleDragEnd();
    this.container.removeEventListener("keydown", this.handleKeyDown);
    this.stage.destroy();
    if (this.container.parentElement) {
      this.container.parentElement.removeChild(this.container);
    }
  }

  // ============ 私有方法 ============

  /** 创建里程碑形状（diamond / star / triangle / circle） */
  private createMilestoneShape(
    cx: number,
    cy: number,
    r: number,
    m: NonNullable<BarVisual["milestone"]>
  ): Konva.Shape {
    return new Konva.Shape({
      x: cx,
      y: cy,
      sceneFunc: (ctx: Konva.Context, shape: Konva.Shape) => {
        ctx.beginPath();
        switch (m.shape) {
          case "triangle":
            ctx.moveTo(0, -r);
            ctx.lineTo(r, r);
            ctx.lineTo(-r, r);
            ctx.closePath();
            break;
          case "circle":
            ctx.arc(0, 0, r, 0, Math.PI * 2, false);
            break;
          case "star":
            for (let i = 0; i < 10; i++) {
              const angle = (Math.PI / 5) * i - Math.PI / 2;
              const radius = i % 2 === 0 ? r : r / 2;
              const px = Math.cos(angle) * radius;
              const py = Math.sin(angle) * radius;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            break;
          case "diamond":
          default:
            ctx.moveTo(0, -r);
            ctx.lineTo(r, 0);
            ctx.lineTo(0, r);
            ctx.lineTo(-r, 0);
            ctx.closePath();
            break;
        }
        ctx.fillStrokeShape(shape);
      },
      fill: m.color,
      stroke: m.borderColor,
      strokeWidth: m.borderWidth ?? 0,
      listening: false
    });
  }

  /**
   * 解析明暗主题配色。始终跟随主题：依据根元素背景色自动判定明暗；
   * backgroundColor / borderColor 可作为可选项覆盖默认值。
   */
  private resolveThemePalette(): ThemePalette {
    const light: ThemePalette = {
      backgroundColor: "rgba(255,255,255,0.9)",
      borderColor: "rgba(0,0,0,0.12)"
    };
    const dark: ThemePalette = {
      backgroundColor: "rgba(0,0,0,0.7)",
      borderColor: "rgba(255,255,255,0.18)"
    };

    // auto：依据根元素背景色判定明暗，完全跟随主题
    const bg = getComputedStyle(this.rootElement).backgroundColor || "#fff";
    const palette: ThemePalette = colorjs(bg).isDark() ? dark : light;

    return {
      backgroundColor: this.options.backgroundColor ?? palette.backgroundColor,
      borderColor: this.options.borderColor ?? palette.borderColor
    };
  }

  /** 解析视口高亮框样式 */
  private resolveHighlightStyle(): HighlightStyle {
    const primary = this.primaryColor;
    const h = this.options.highlight ?? {};
    return {
      borderColor: h.borderColor ?? primary,
      backgroundColor:
        h.backgroundColor ?? colorjs(primary).alpha(0.18).toRgbString(),
      borderWidth: h.borderWidth ?? 1.5,
      opacity: h.opacity ?? 1
    };
  }

  /** 应用容器定位与样式 */
  private applyContainerStyle(): void {
    const style = this.container.style;
    style.position = "absolute";
    style.zIndex = "60";
    style.opacity = `${this.options.opacity ?? 0.9}`;
    style.background = "transparent";
    style.pointerEvents =
      this.options.clickToNavigate ? "auto" : "none";

    const gap = "8px";
    switch (this.options.position ?? "bottom-right") {
      case "bottom-left":
        style.bottom = gap;
        style.left = gap;
        break;
      case "top-right":
        style.top = gap;
        style.right = gap;
        break;
      case "top-left":
        style.top = gap;
        style.left = gap;
        break;
      case "bottom-right":
      default:
        style.bottom = gap;
        style.right = gap;
        break;
    }
  }

  /**
   * 设置点击 / 拖拽导航。
   *
   * 语义（与主流 minimap 一致）：
   * - **点击**（按下后未移动即松开）：视图居中到点击点；
   * - **按在高亮框外**：按下立即居中到该点，随后进入相对拖拽；
   * - **按在高亮框内**：不跳变，直接进入相对拖拽——高亮框跟随指针 1:1
   *   移动，避免「指针居中对齐」语义在框内偏左/偏右按下时产生的反向跳变。
   *
   * 拖拽期间使用文档级 mousemove/mouseup：支持指针移出缩略图后继续导航，
   * 并保证 mouseup 必然清理拖拽状态。
   */
  private setupClickNavigation(): void {
    this.container.tabIndex = 0;
    this.container.setAttribute("role", "group");
    const hint = this.locale === "en"
      ? "Gantt overview. Click or drag to navigate. Use arrow keys to move, Shift + arrows to page."
      : "甘特图缩略图。点击或拖动定位，方向键微调，Shift 加方向键翻页。";
    this.container.setAttribute("aria-label", hint);
    this.container.title = hint;
    this.container.style.cursor = "pointer";
    this.container.addEventListener("keydown", this.handleKeyDown);
    this.stage.on("mousemove", () => {
      if (!this.isDragging) this.updateCursor();
    });

    this.stage.on("mousedown", (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (e.evt?.button > 0) return;
      const pos = this.stage.getPointerPosition();
      if (!pos) return;
      e.evt?.preventDefault(); // 避免拖拽时选中页面文本
      this.container.focus({ preventScroll: true });
      this.container.style.cursor = "grabbing";

      this.dragMoved = false;
      this.isDragging = true;

      // 按在高亮框外：立即居中（立即滚动，保证锚点读取到跳变后的位置）
      if (!this.isInsideHighlightBox(pos)) {
        this.scrollToCenter(pos, "drag");
      }

      // 拖拽锚点：跳变后的滚动位置 + 按下点。随后的移动以此为基准做相对滚动
      const scroll = this.context.getScrollbar().getScrollPosition();
      this.dragAnchor = {
        pointerX: pos.x,
        pointerY: pos.y,
        scrollX: scroll.x,
        scrollY: scroll.y
      };

      document.addEventListener("mousemove", this.handleDragMove);
      document.addEventListener("mouseup", this.handleDragEnd);
      window.addEventListener("blur", this.handleDragEnd);
    });

    // 纯点击（未发生拖动）时居中到点击点
    this.stage.on("click", (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (this.dragMoved || e.evt?.button > 0) return;
      const pos = this.stage.getPointerPosition();
      if (pos) this.scrollToCenter(pos);
    });
  }

  private updateCursor(): void {
    const pos = this.stage.getPointerPosition();
    this.container.style.cursor = pos && this.isInsideHighlightBox(pos) ? "grab" : "pointer";
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey || this.isDragging) return;
    const { row, header } = this.context.getOptions();
    const dx = e.shiftKey ? this.viewportW : Math.max(1, this.viewportW / 10);
    const dy = e.shiftKey ? Math.max(row.height, this.viewportH - header.height) : row.height;
    const scrollbar = this.context.getScrollbar();
    const { x, y } = scrollbar.getScrollPosition();
    let target: { x?: number; y?: number };
    switch (e.key) {
      case "ArrowLeft": target = { x: x - dx }; break;
      case "ArrowRight": target = { x: x + dx }; break;
      case "ArrowUp": target = { y: y - dy }; break;
      case "ArrowDown": target = { y: y + dy }; break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
    scrollbar.scrollTo(target, "drag");
  };

  /** 拖拽移动：以 mousedown 锚点为基准做相对滚动（1:1 跟随，无跳变） */
  private handleDragMove = (e: MouseEvent): void => {
    if (!this.isDragging || !this.dragAnchor || !this.scales) return;

    const rect = this.container.getBoundingClientRect();
    // 与 Konva 的按下坐标保持一致，兼容外层 CSS 缩放。
    const px = (e.clientX - rect.left) * (rect.width ? this.stage.width() / rect.width : 1);
    const py = (e.clientY - rect.top) * (rect.height ? this.stage.height() / rect.height : 1);

    // 超过阈值视为发生了拖动（用于抑制随后触发的 click）
    if (
      Math.abs(px - this.dragAnchor.pointerX) > DRAG_THRESHOLD ||
      Math.abs(py - this.dragAnchor.pointerY) > DRAG_THRESHOLD
    ) {
      this.dragMoved = true;
    }
    if (!this.dragMoved) return;

    const { scaleX, scaleY } = this.scales;
    if (scaleX <= 0 || scaleY <= 0) return;

    const maxX = Math.max(0, this.contentSize.contentW - this.viewportW);
    const maxY = Math.max(0, this.contentSize.contentH - this.viewportH);

    const targetX = clamp(
      this.dragAnchor.scrollX + (px - this.dragAnchor.pointerX) / scaleX,
      0,
      maxX
    );
    const targetY = clamp(
      this.dragAnchor.scrollY + (py - this.dragAnchor.pointerY) / scaleY,
      0,
      maxY
    );

    // 拖拽使用立即滚动（source="drag" 不走动画），保证 1:1 跟随
    this.context.getScrollbar().scrollTo({ x: targetX, y: targetY }, "drag");
  };

  /** 拖拽结束：清理状态与文档级监听 */
  private handleDragEnd = (): void => {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.updateCursor();
    this.dragAnchor = null;
    window.removeEventListener("blur", this.handleDragEnd);
    document.removeEventListener("mousemove", this.handleDragMove);
    document.removeEventListener("mouseup", this.handleDragEnd);
  };

  /** 判断指针是否落在当前高亮框内 */
  private isInsideHighlightBox(pos: { x: number; y: number }): boolean {
    if (!this.scales || !this.hasViewport) return false;
    const box = mapViewportToBox(
      this.lastScrollX,
      this.lastScrollY,
      this.viewportW,
      this.viewportH,
      this.scales
    );
    return (
      pos.x >= box.x &&
      pos.x <= box.x + box.width &&
      pos.y >= box.y &&
      pos.y <= box.y + box.height
    );
  }

  /** 将视图居中到指定缩略图坐标点（纯点击 / 框外按下） */
  private scrollToCenter(
    pos: { x: number; y: number },
    source: "api" | "drag" = "api"
  ): void {
    if (!this.scales || this.contentSize.contentW <= 0) return;

    const { scaleX, scaleY, offset } = this.scales;
    if (scaleX <= 0 || scaleY <= 0) return;

    const contentX = (pos.x - offset) / scaleX;
    const contentY = (pos.y - offset) / scaleY;

    const maxX = Math.max(0, this.contentSize.contentW - this.viewportW);
    const maxY = Math.max(0, this.contentSize.contentH - this.viewportH);

    this.context.getScrollbar().scrollTo(
      {
        x: clamp(contentX - this.viewportW / 2, 0, maxX),
        y: clamp(contentY - this.viewportH / 2, 0, maxY)
      },
      source
    );
  }
}
