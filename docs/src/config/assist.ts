import type { MethodParameter, CodeExample, MethodConfig, BestPractice, MethodsPageConfig } from "./methods";

/**
 * 辅助页面配置数据
 */
export const assistPageConfig: MethodsPageConfig = {
  // 页面概述
  overview: {
    title: "辅助概述",
    description:
      "为了方便使用，XGantt 还提供了一些辅助工具方法，帮助开发者更高效地操作和管理甘特图。",
  },

  // 方法列表
  methods: [
    {
      id: "colorjs",
      name: "colorjs(color)",
      type: "颜色处理",
      description: "Colorjs 工厂函数，用于创建 Colorjs 实例。它支持链式调用，方便进行颜色转换和操作。",
      icon: "🎨",
      parameters: [
        {
          name: "color",
          type: "string",
          description: "颜色值 (字符串, 如 '#rgb', '#rrggbb', 'rgb()', 'rgba()', 颜色名; 或对象 {r, g, b, a}; 或 Colorjs 实例)",
          optional: false
        }
      ],
      returnType: "Colorjs",
      returnDescription: "colorjs 实例，包含了 XGantt 内部使用的所有颜色相关扩展插件和配置。",
      href: "https://docs.xiaopangying.com/color/",
    },
    {
      id: "dayjs",
      name: "dayjs(date)",
      type: "日期处理",
      description: "XGantt 内部使用了 dayjs 插件。该方法是内部 dayjs 对外的一个引用，用户可以在不用额外安装 dayjs 的情况下，直接使用该方法进行日期处理。它同时继承了内部使用到的一些扩展插件以及对应配置。",
      icon: "🗓️",
      parameters: [
        {
          name: "date",
          type: "string | Date | dayjs.Dayjs",
          description: "要处理的日期",
          optional: true
        }
      ],
      returnType: "Dayjs",
      returnDescription: "dayjs 实例，包含了 XGantt 内部使用的所有时间相关扩展插件和配置。",
      href: "https://day.js.org/",
    },
    {
      id: "generateId",
      name: "generateId()",
      type: "ID 生成",
      description: "生成一个唯一的 ID，主要用于标识甘特图中的任务。",
      icon: "🆔",
      parameters: [],
      returnType: "string",
      returnDescription: "生成的唯一 ID。",
    },
  ],
};

/**
 * 导出辅助页面配置
 */
export default assistPageConfig;
