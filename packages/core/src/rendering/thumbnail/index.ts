/*
 * @Author: JeremyJone
 * @Date: 2026-09-14
 * @Description: 缩略图模块导出
 */

export { getBarVisual } from "./barVisual";
export type { BarVisual, BarVisualMilestone, BarVisualType } from "./barVisual";
export {
  computeContentSize,
  computeScales,
  mapTaskToRect,
  mapViewportToBox
} from "./coordinates";
export type {
  ContentSize,
  ThumbnailScales,
  TaskRect,
  ViewportBox
} from "./coordinates";
export { Thumbnail } from "./Thumbnail";
