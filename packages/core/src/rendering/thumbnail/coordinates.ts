/*
 * @Author: JeremyJone
 * @Date: 2026-09-14
 * @Description: 缩略图坐标映射纯函数。full 坐标系（甘特图原始像素）↔
 *                minimap 坐标系（缩略图内部像素）的换算。严格按设计公式。
 */

import type { Task } from "@/models/Task";
import type { IGanttOptions } from "@/types/options";
import type { TimeAxis } from "@/store/TimeAxis";
import type { DataManager } from "@/store/DataManager";
import type { IThumbnailOptions } from "@/types/options";
import { clamp } from "../../utils/helpers";
import type { BarVisual } from "./barVisual";

/** 内容（full 坐标系）尺寸 */
export interface ContentSize {
  contentW: number;
  contentH: number;
}

/** 缩放与内边距信息 */
export interface ThumbnailScales {
  scaleX: number;
  scaleY: number;
  /** 内容区起始偏移（padding + borderWidth） */
  offset: number;
  /** 内容区宽（innerW） */
  innerW: number;
  /** 内容区高（innerH） */
  innerH: number;
}

/** 矩形（minimap 坐标系） */
export interface TaskRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 视口高亮框（minimap 坐标系） */
export interface ViewportBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * 计算 full 坐标系内容尺寸。
 *
 * - contentW = timeAxis.getTotalWidth()（已含日期扩展，无需另算 Min/Max）
 * - contentH = 可见行数 * 行高 + 表头高（与 Renderer 传给 scrollbar 的
 *    contentHeight 一致）
 */
export function computeContentSize(
  options: IGanttOptions,
  timeAxis: TimeAxis,
  dm: DataManager
): ContentSize {
  const rowH = options.row.height;
  const headerH = options.header.height;
  const contentW = timeAxis.getTotalWidth();
  const contentH = dm.getVisibleSize() * rowH + headerH;
  return { contentW, contentH };
}

/**
 * 由缩略图尺寸计算缩放比例与内容区信息。
 */
export function computeScales(
  thumb: IThumbnailOptions,
  contentSize: ContentSize
): ThumbnailScales {
  const TW = thumb.size?.width ?? 220;
  const TH = thumb.size?.height ?? 320;
  const borderWidth = thumb.borderWidth ?? 1;
  const padding = thumb.padding ?? 4;

  const innerW = TW - 2 * borderWidth - 2 * padding;
  const innerH = TH - 2 * borderWidth - 2 * padding;
  const offset = padding + borderWidth;

  const scaleX = contentSize.contentW > 0 ? innerW / contentSize.contentW : 0;
  const scaleY = contentSize.contentH > 0 ? innerH / contentSize.contentH : 0;

  return { scaleX, scaleY, offset, innerW, innerH };
}

/**
 * 将单个任务映射到 minimap 坐标系的矩形。
 *
 * - 普通条 / 汇总：`x = offset + xFull*scaleX`，`y = offset + (rowTopFull + (rowH - barHpx)/2)*scaleY`
 *   `w = (timeAxis.getTimeLeft(end) - xFull)*scaleX`，`h = barHpx*scaleY`
 * - 里程碑（无宽）：返回以 (cx, cy) 为中心、半径 r 的 bounding box，
 *   `cx = offset + xFull*scaleX`，`cy = offset + (rowTopFull + rowH/2)*scaleY`，
 *   `r = size*scaleY`（clamp 不超过 innerH/2）
 *
 * 注意：返回值含 `offset`（padding + borderWidth），与 `mapViewportToBox` 的
 * 高亮框坐标系一致——条形与高亮框都位于缩略图的内容区内，二者严格对齐。
 */
export function mapTaskToRect(
  task: Task,
  options: IGanttOptions,
  timeAxis: TimeAxis,
  contentSize: ContentSize,
  scales: ThumbnailScales,
  visual: BarVisual
): TaskRect {
  const rowH = options.row.height;
  const headerH = options.header.height;
  const { scaleX, scaleY, offset, innerH } = scales;

  const xFull = timeAxis.getTimeLeft(task.startTime!);
  const rowTopFull = task.flatIndex * rowH + headerH;

  if (visual.type === "milestone" && visual.milestone) {
    const cx = offset + xFull * scaleX;
    const cy = offset + (rowTopFull + rowH / 2) * scaleY;
    const r = Math.min(visual.milestone.size * scaleY, innerH / 2);
    return { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r };
  }

  const barHpx = visual.heightRatio * rowH;
  const x = offset + xFull * scaleX;
  const y = offset + (rowTopFull + (rowH - barHpx) / 2) * scaleY;
  const w =
    (timeAxis.getTimeLeft(task.endTime!) - xFull) * scaleX;
  const h = barHpx * scaleY;

  return { x, y, width: w, height: h };
}

/**
 * 将当前视口映射到 minimap 高亮框。对齐滚动条坐标系：
 *
 * `boxX = offset + scrollX*scaleX`，`boxY = offset + scrollY*scaleY`
 * `boxW = viewportW*scaleX`，`boxH = viewportH*scaleY`，
 * 并 clamp 在 [offset, offset+innerW] × [offset, offset+innerH] 内。
 */
export function mapViewportToBox(
  scrollX: number,
  scrollY: number,
  viewportW: number,
  viewportH: number,
  scales: ThumbnailScales
): ViewportBox {
  const { scaleX, scaleY, offset, innerW, innerH } = scales;

  const maxX = offset + innerW;
  const maxY = offset + innerH;

  let x = clamp(offset + scrollX * scaleX, offset, maxX);
  let y = clamp(offset + scrollY * scaleY, offset, maxY);
  let w = clamp(viewportW * scaleX, 0, innerW);
  let h = clamp(viewportH * scaleY, 0, innerH);

  // 防止高亮框超出内容区右 / 下边界
  if (x + w > maxX) w = maxX - x;
  if (y + h > maxY) h = maxY - y;

  return { x, y, width: w, height: h };
}
