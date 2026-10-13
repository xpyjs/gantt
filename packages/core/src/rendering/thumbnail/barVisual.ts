/*
 * @Author: JeremyJone
 * @Date: 2026-09-14
 * @Description: 任务条视觉解析（纯函数）。将 ChartSlider.render() 中
 *                bar / milestone / summary 的颜色与形状判定集中于此，
 *                供缩略图与 ChartSlider 复用，保证视觉一致。
 */

import type { Task } from "@/models/Task";
import type { IGanttOptions } from "@/types/options";
import type { IContext } from "@/types/render";
import { parseNumberWithPercent } from "../../utils/helpers";

/** 任务条视觉类型 */
export type BarVisualType = "task" | "milestone" | "summary";

/** 里程碑形状解析结果 */
export interface BarVisualMilestone {
  /** 形状 */
  shape: "diamond" | "star" | "triangle" | "circle";
  /** 形状半径（full 坐标系 px，已 clamp 到行高一半） */
  size: number;
  /** 填充颜色 */
  color: string;
  /** 边框颜色 */
  borderColor?: string;
  /** 边框宽度 */
  borderWidth?: number;
}

/** 任务条视觉描述 */
export interface BarVisual {
  /** 视觉类型 */
  type: BarVisualType;
  /** 解析后的背景色 */
  fill: string;
  /** 边框色（bar / milestone / summary） */
  stroke?: string;
  /** 边框宽度 */
  strokeWidth?: number;
  /** 条高 / 行高，0..1（task / summary 用） */
  heightRatio: number;
  /** 条圆角 */
  radius: number;
  /** 里程碑专用视觉 */
  milestone?: BarVisualMilestone;
}

/**
 * 解析函数型配置项。
 *
 * 与 OptionManager.unpackFunc 对齐：函数型配置以 task 的 emitData 调用。
 * 优先使用 context 提供的 unpackFunc（保证与 ChartSlider 完全一致），
 * 无 context 时降级为 local 解析。
 */
function unpack<T>(
  value: T | ((data: any) => T),
  task: Task,
  context?: IContext
): T {
  if (typeof value === "function") {
    if (context) {
      return context.store.getOptionManager().unpackFunc(value, task);
    }
    return (value as (data: any) => T)(task.getEmitData());
  }
  return value;
}

/**
 * 解析条圆角为单一数值（与 getStandardCornerRadius 默认值 4 对齐）。
 */
function resolveRadius(value: number | number[] | undefined): number {
  if (typeof value === "number") return value;
  if (Array.isArray(value)) return value[0] ?? 4;
  return 4;
}

/**
 * 获取单个任务在图表中的视觉描述。
 *
 * 颜色与形状判定逐行对齐 ChartSlider.render()，是 ChartSlider 与
 * 缩略图共用的唯一真相来源。
 *
 * @param task 任务
 * @param options 全局配置
 * @param context 渲染上下文（用于 unpackFunc），可选
 */
export function getBarVisual(
  task: Task,
  options: IGanttOptions,
  context?: IContext
): BarVisual {
  const rowH = options.row.height;

  // 条高（px） → 高度比例
  const barHeight = parseNumberWithPercent(
    unpack(options.bar.height, task, context) as number | string,
    rowH
  );
  const heightRatio = rowH > 0 ? barHeight / rowH : 0;

  // 任务条填充色（bar.backgroundColor 缺省回退主色）
  const barFill =
    (unpack(options.bar.backgroundColor, task, context) as string | undefined) ||
    options.primaryColor;

  const radius = resolveRadius(
    unpack(options.bar.radius, task, context) as number | number[] | undefined
  );

  // 视觉类型判定（与 ChartSlider 完全一致）
  let type: BarVisualType = "task";
  if (task.isMilestone()) {
    type = "milestone";
  } else if (
    task.isSummary() &&
    (options.summary.mode === "always" || !!task.expanded)
  ) {
    type = "summary";
  }

  if (type === "milestone") {
    const msSize = unpack(options.milestone.size, task, context) as
      | number
      | undefined;
    const size = Math.min(msSize || barHeight, rowH / 2);
    const shape =
      (unpack(options.milestone.shape, task, context) as BarVisualMilestone["shape"]) ||
      "diamond";
    const color =
      (unpack(options.milestone.color, task, context) as string | undefined) ||
      barFill;
    const borderColor = unpack(
      options.milestone.border.color,
      task,
      context
    ) as string | undefined;
    const borderWidth = unpack(
      options.milestone.border.width,
      task,
      context
    ) as number | undefined;

    return {
      type,
      fill: color,
      heightRatio,
      radius,
      milestone: {
        shape,
        size,
        color,
        borderColor,
        borderWidth
      }
    };
  }

  if (type === "summary") {
    // 汇总主条高度占行高 0.2，与 ChartSlider 的 summaryHeight 对齐
    const summaryColor =
      (unpack(options.summary.color, task, context) as string | undefined) ||
      barFill;
    return {
      type,
      fill: summaryColor,
      heightRatio: 0.2,
      radius: 0
    };
  }

  // 普通任务条
  return {
    type,
    fill: barFill,
    heightRatio,
    radius
  };
}
