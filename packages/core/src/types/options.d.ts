import { EmitData, EmitBaseline } from ".";
import { IChartOptions } from "./chart";
import { ILink } from "./link";
import { IPattern } from "./styles";
import { ITableOptions } from "./table";
import { IHolidayOpts, IWeekendOpts, IWorkTimeOpts } from "./calendar";

export type XGanttUnit = "hour" | "day" | "week" | "month" | "quarter";
export type TaskType = "task" | "milestone" | "summary";

/** 所有支持的时间刻度单位 */
export type DurationUnit = 'minute' | 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';

/**
 * 时间轴刻度的基础配置
 *
 * @description 用于自定义时间轴的刻度显示。每个配置项定义一个表头层级。
 * 数组从上（粗粒度）到下（细粒度）排列，最后一项为底层刻度。
 */
export interface IScaleConfigBase {
  /** 时间单位 */
  unit: DurationUnit;

  /**
   * 步长：每格合并几个 unit。
   *
   * @default 1
   *
   * @example step: 8, unit: 'hour' → 每格8小时
   * @example step: 2, unit: 'week' → 每格2周
   * @example step: 15, unit: 'day' → 每格15天
   */
  step?: number;

  /**
   * 标签格式化
   *
   * @description 字符串：使用 dayjs format 字符串。具体格式可以参考 [dayjs format](https://day.js.org/docs/en/display/format)，以及支持 [dayjs plugin AdvancedFormat](https://day.js.org/docs/en/plugin/advanced-format)
   * @description 函数：(date: Date, unit: DurationUnit, step: number) => string
   * @description 未指定时使用默认格式
   */
  format?: string | ((date: Date, unit: DurationUnit, step: number) => string);

  /**
   * 该层表头行高（px）。
   *
   * @description 取值最小为 20px，低于该值会被钳位。
   * @description 未指定时，由 `header.height` 减去已指定层的高度后在未指定层中平分。
   * @description 应当确保所有层高总和不小于 `header.height`。
   * @description 如果所有层指定的高度之和超过 `header.height`，则 `header.height` 会自动扩展。
   */
  height?: number;

  /** 非底层 scale 不允许设置 cellWidth */
  cellWidth?: never;
}

/**
 * 最下层时间轴刻度配置（scaleUnit 数组的最后一项）
 *
 * @description 底层 scale 允许设置 cellWidth，用于指定每格的像素宽度。
 */
export interface IScaleConfigBottom extends Omit<IScaleConfigBase, 'cellWidth'> {
  /**
   * 该层每格的宽度（px）。仅对底层 scale（scaleUnit 数组最后一项）生效。
   *
   * 非底层 scale 的宽度由其包含的底层 cell 数决定。
   *
   * 优先级：`scaleUnit[].cellWidth` > `chart.cellWidth`。
   * 当底层 scale 指定了 cellWidth 时，将忽略 `chart.cellWidth` 配置；
   * 未指定时，回退到 `chart.cellWidth` 按最小渲染单位推导。
   */
  cellWidth?: number;
}

/**
 * 单层时间轴刻度配置
 */
export type IScaleConfig = IScaleConfigBase | IScaleConfigBottom;

/**
 * 自定义时间轴刻度配置
 */
export type ScaleUnit = [...IScaleConfigBase[], IScaleConfigBottom];

/**
 * 甘特图缩略图（minimap）配置
 *
 * @description 在图表右下角（默认）展示一张缩略全景图，包含全部任务条 /
 * @description 里程碑 / 汇总，并以高亮框标示当前视口。任务条 / 里程碑 / 汇总
 * @description 样式完全沿用其自身配置（缩略图不单独定制），仅按比例缩小；
 * @description 背景与边框自动跟随主题明暗。仅静态渲染，数据变更时重绘。
 */
export interface IThumbnailOptions {
  /** 是否显示缩略图。默认 false */
  show?: boolean;

  /** 缩略图在容器中的位置。默认 'bottom-right' */
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";

  /** 缩略图尺寸（px）。默认 { width: 320, height: 220 } */
  size?: { width: number; height: number };

  /** 缩略图内边距（px）。默认 4 */
  padding?: number;

  /** 背景颜色，覆盖主题默认值 */
  backgroundColor?: string;

  /** 边框颜色，覆盖主题默认值 */
  borderColor?: string;

  /** 边框宽度（px）。默认 1 */
  borderWidth?: number;

  /** 整体透明度。默认 0.9 */
  opacity?: number;

  /** 缩略图中任务条 / 汇总的圆角（px）。默认 1 */
  barRadius?: number;

  /** 视口高亮框配置 */
  highlight?: {
    /** 高亮框边框颜色，默认主色调 */
    borderColor?: string;
    /** 高亮框填充颜色，默认主色调混合 0.18 透明度 */
    backgroundColor?: string;
    /** 高亮框边框宽度（px）。默认 1.5 */
    borderWidth?: number;
    /** 高亮框整体透明度。默认 1 */
    opacity?: number;
  };

  /** 开启点击、拖动导航。聚焦后可用方向键微调，Shift 加方向键翻页。默认 false */
  clickToNavigate?: boolean;
}

export interface IGanttOptions {
  /** 日志 level。 默认 warn */
  logLevel?: "debug" | "info" | "warn" | "error" | "none";

  /** 配置 resize 规则 */
  resize?: {
    /** 是否启用自适应 */
    enabled: boolean;
  };

  /** 源数据 */
  data: any[];

  /** 字段映射配置 */
  fields: {
    /** ID字段 */
    id: string;

    /** 开始时间字段 */
    startTime: string;

    /** 结束时间字段 */
    endTime: string;

    /**
     * 持续时间字段。
     *
     * @description 该字段不适用于 `day（不含）` 以下单位，仅针对单位为 `day` 及以上的情况有效
     * @description 与 endTime 字段互斥，endTime 优先级更高
     *
     * @example
     * // 只有 duration 没有 endTime
     * { id: 1, start: '2024-01-05', duration: 5 }
     * // endTime 自动计算为 2024-01-10（5个日历日）
     */
    duration?: string;

    /** 名称字段 */
    name: string;

    /** 进度字段 */
    progress: string;

    /** 子项字段 */
    children: string;

    /** 任务类型字段 */
    type: string;

    /**
     * 单行多任务（split）标记字段
     *
     * @default 'split'
     *
     * @description 仅当全局 `split.enabled` 开启时生效；数据中该字段
     * @description 可被判定为真（Boolean 语义，任意真值均可）的任务按
     * @description 单行多段渲染，未标记的任务（含 children 时）保持普通
     * @description 树形展开语义
     */
    split?: string;
  };

  /** 关联配置 */
  links: {
    /**
     * 关联数据集合
     *
     * - 每一条数据都需要指定自己的 key 作为唯一 id，默认 'id'。 XGantt 内部不会修改它，仅用于修改数据与本地数据对比更新使用，否则无法更新。字段名称除指定字段外，任意使用，可以通过 key 来配置
     * - 每条数据应当具有正确的 `from`、`to` 属性，这样就可以保证关连线的位置。每一个 `from`、`to` 属性都应当绑定正确的数据 `id`，如果绑定不正确，关连线无法渲染
     * - 支持单独设置每一条连线。除明确标明不支持单独配置的属性外，大部分属性均支持在 data 中单独配置。
     *
     * @notice 使用 links 功能之前，确保对应源数据中有 `id`（id 字段可以自定义） 字段
     * @notice 当 `from` 和 `to` 一样时，不会连线。
     *
     * @example
     * const data = [
     *    {
     *      from: 1,  // id 为 1 的数据
     *      to: 2     // id 为 2 的数据
     *    }
     * ]
     */
    data: ILink[];
    /** 指定唯一 id 的字段。 默认 'id'。 如果没有找到对应字段，可能会导致关联线无法查找/更新/删除 */
    key: string;
    /** 是否展示关联线。不支持单独配置 */
    show: boolean;
    /** 移动相关设置 */
    move: {
      /**
       * 是否允许移动连线到新节点。
       *
       * @default false
       *
       * @description 开启时，所有连线将按照 from 与 to 属性规则允许移动
       * @description 需要注意的是，开启移动后，需要主动添加对应 'update:link' 事件，否则会导致显示异常
       */
      enabled: boolean;
    };
    /** 创建相关设置 */
    create: {
      /**
       * 是否允许创建连线。
       *
       * @default false
       *
       * @description 开启时，所有节点将按照 from 与 to 属性规则允许创建连线
       */
      enabled: boolean;
      /**
       * 创建点的展示方式
       *
       * @default 'hover'
       *
       * - `always` - 始终展示
       * - `hover` - 鼠标悬停在任务条时展示
       */
      mode: "always" | "hover";
      /** 创建点的颜色 */
      color?: string;
      /** 透明度 */
      opacity?: number;
      /** 内圈空心半径。 默认 3 */
      radius: number;
      /** 线条宽度。 默认 2 */
      width: number;
      /**
       * 是否允许节点作为起始点创建连线。允许开启后，将可以通过创建按钮去链接被允许的任务节点
       *
       * @default true
       *
       * @argument {true} - 允许创建连线
       * @argument {false} - 不允许创建连线
       * @argument {"S"} - 允许以 S，也就是左侧起始点作为起点创建连线
       * @argument {"F"} - 允许以 F，也就是右侧结束点作为起点创建连线
       */
      from: boolean | "S" | "F" | ((row: EmitData, to?: EmitData) => boolean | "S" | "F");
      /**
       * 是否允许节点被链接。如果允许，可以将当前任务节点作为被连接点
       *
       * @default true
       *
       * @argument {true} - 允许创建连线
       * @argument {false} - 不允许创建连线
       * @argument {"S"} - 允许以 S，也就是左侧起始点作为终点创建连线
       * @argument {"F"} - 允许以 F，也就是右侧结束点作为终点创建连线
       */
      to:
      | boolean
      | "S"
      | "F"
      | ((row: EmitData, from: EmitData) => boolean | "S" | "F");
    };
    /** 默认关连线的颜色。每一条线可以单独配置后覆盖当前颜色。默认主色 */
    color?: string;
    /**
     * 转角到起始或结束点的距离。它指起始点或结束点到转向点的距离，防止出现连线初始就转向，目视不好定位的情况。
     *
     * @default 20
     */
    distance: number;
    /** 线条的起点/终点位置与任务条的距离。 默认 5 */
    gap: number;
    /** 线条的虚线设定。 默认 [0]，设为 0 即实线 */
    dash: number[];
    /** 线条的宽度。 默认 1 */
    width: number;
    /** 箭头设置 */
    arrow: {
      /** 箭头颜色。 可单独配置，默认继承 link 的颜色 */
      color?: string;
      /** 箭头宽度 */
      width: number;
      /** 箭头高度 */
      height: number;
    };
    /** 原点大小。 默认 3 */
    radius: number;
    /**
     * 启用环检测。默认开启状态。
     *
     * 开启后，会自动检查每一条连线的构成，如果存在环链路，在创建、更新连线时，会发出 `LINK_CYCLE` 错误事件。
     *
     * @default true
     */
    enableCycleDetection: boolean;
  };

  /** 基线配置 */
  baselines: {
    /**
     * 基线数据集合
     *
     * - 每条基线数据需要包含对应任务的关联ID
     * - 基线数据应包含开始时间、结束时间等信息
     * - 支持多条基线数据对应同一个任务
     *
     * @example
     * const baselines = [
     *   {
     *     id: 'baseline_1',
     *     taskId: 'task_1', // 对应任务的ID
     *     startTime: '2024-01-01',
     *     endTime: '2024-01-15',
     *     name: '原计划'
     *   }
     * ]
     */
    data: any[];

    /** 是否展示基线 */
    show: boolean;

    /** 指定关联任务 id 的字段。默认 'taskId' */
    taskKey: string;

    /** 数据字段支持单独配置。默认与 data 保持一致，共享 fields 配置。 */
    fields: {
      /** 开始时间字段 */
      startTime: string;
      /** 结束时间字段 */
      endTime: string;
      /** 名称字段 */
      name: string;
      /** 基线数据 id */
      id: string;
      /** 禁用高亮对比的字段。该字段默认值为 true */
      highlight: string;
      /** 指定指示器的字段 */
      target: string;
    };

    /**
     * 基线展示形式
     *
     * @param shadow - 以阴影形式展示基线
     * @param line - 以线条形式展示基线
     *
     * @description 'line'
     */
    mode: 'shadow' | 'line';

    /**
     * 基线条高度
     *
     * @description 当 mode 为 'shadow' 时，默认与 bar 的高度一致；
     * @description 当 mode 为 'line' 时，默认 5px
     */
    height?: number | string;

    /**
     * 与 bar 的偏移展示量。
     *
     * @description 为保证可视化的时间不会出现偏移，只在 y 轴上做偏移
     * @description 正数向下偏移，负数向上偏移
     * @description 在 'line' 模式下使用 offset，会影响 position 的最终位置
     */
    offset?: number;

    /**
     * 基线条相对任务条的位置。默认 'bottom'
     *
     * @description 仅当 mode 为 'line' 时有效。
     */
    position: 'top' | 'bottom' | 'center';

    /** 基线条背景颜色。默认 #999 */
    backgroundColor: string;

    /** 基线条透明度。默认 0.6 */
    opacity: number;

    /** 基线条圆角。默认 2 */
    radius: number | number[];

    /** 基线标签配置 */
    label: {
      /** 是否显示标签。默认 false */
      show: boolean;
      /** 标签内容。默认使用 name 字段 */
      field?: string;
      /** 强制显示标签
       *
       * @description 当基线过小时，系统会自动隐藏。如果你需要强制显示标签，可以设置为 true，不过可能文本显示会很奇怪，建议配合 fontSize 使用。
       */
      forceDisplay?: boolean;
      /** 标签文字颜色。默认 #666 */
      color: string;
      /** 标签字体大小。默认 10 */
      fontSize: number;
      /** 标签字体。默认 'Arial' */
      fontFamily: string;
      /** 标签位置。默认 'right' */
      position: 'left' | 'right' | 'center';
    };

    /**
     * 基线对比分析配置
     *
     * @description 如果一个任务配置了多个基线，默认情况下：
     *  - 1、 高亮状态是和所有基线匹配。如果不希望某条基线进行对比，请在基线数据中添加 `highlight: false` 字段。
     *  - 2、 指示器只会和第一个基线进行匹配。如果需要指定对比基线，请在基线数据中添加 `target: true` 字段。
     */
    compare: {
      /** 是否启用对比功能。默认 false */
      enabled: boolean;
      /** 时间容差（天）。在此范围内认为是准时完成。默认 0.5 */
      tolerance: number;
      /** 差异显示模式 */
      mode: 'highlight' | 'indicator' | 'both';
      /** 以何种基准展示对比。基线高亮只会以一种（起始/结束）基线进行对比。默认以结束时间为基准（'end'） */
      target: 'start' | 'end';

      /** 超期任务的高亮配置 */
      delayed: {
        /** 高亮颜色。默认 #ff4444 */
        backgroundColor: string;
        /** 高亮颜色的透明度。默认 0.8 */
        opacity: number;
      };

      /** 提前完成任务的高亮配置 */
      ahead: {
        /** 高亮颜色。默认 #44ff44 */
        backgroundColor: string;
        /** 高亮颜色透明度。默认 0.8 */
        opacity: number;
      };

      /**
       * 差异指示器配置
       *
       * @description 展示在任务条左右两侧，用于显示与基线时间差异的内容
       */
      indicator: {
        /**
         * 是否展示指示器
         *
         * @default true
         *
         * @description 可以配置展示起始、结束，或者同时展示。
         * @description true 与 'both' 效果一致，两侧都会展示。
         */
        show: boolean | 'start' | 'end' | 'both';
        /** 显示位置。当前支持任务条两侧的上端或者下端 */
        position: 'top' | 'bottom';
        /** 超期指示器大小。默认 6 */
        size: number;
        /** 标签字体大小。默认 10 */
        fontSize: number;
        /** 标签字体。默认 'Arial' */
        fontFamily: string;

        /** 提前任务指示器配置 */
        ahead: {
          /** 任务提前，是否显示指示器。默认展示 */
          show: boolean;
          /** 显示文本。如果不需要展示文本，请设置为空字符 */
          text?: string | ((diff: number, row: EmitBaseline) => string);
          /** 提前指示器颜色。默认 #1baf1b */
          color: string;
          /** 高亮颜色透明度 */
          opacity: number;
        };
        /** 超期任务指示器配置 */
        delayed: {
          /** 任务超期，是否显示指示器。默认展示 */
          show: boolean;
          /** 显示文本。如果不需要展示文本，请设置为空字符 */
          text?: string | ((diff: number, row: EmitBaseline) => string);
          /** 超期指示器颜色。默认 #af1b1b */
          color: string;
          /** 高亮颜色透明度 */
          opacity: number;
        };
        /** 按时任务指示器配置 */
        ontime: {
          /** 任务正常，是否显示指示器。默认不展示 */
          show: boolean;
          /** 显示文本。如果不需要展示文本，请设置为空字符 */
          text?: string | ((diff: number, row: EmitBaseline) => string);
          /** 按时的指示器颜色。默认 #999 */
          color: string;
          /** 高亮颜色透明度 */
          opacity: number;
        };
      };
    };
  };

  /**
   * 里程碑配置
   *
   * @description 里程碑是一个特殊的任务类型，通常用于标记项目中的重要节点或事件。它没有持续时间，默认只会使用开始时间
   */
  milestone: {
    /**
     * 启用里程碑模式
     *
     * @description 默认情况下，所有任务都是普通任务模式。启用里程碑模式后，会将标记为里程碑的任务展示为特殊形状。
     */
    show: boolean;
    /** 里程碑形状。默认 'diamond' */
    shape: 'diamond' | 'star' | 'triangle' | 'circle' | ((row: EmitData) => 'diamond' | 'star' | 'triangle' | 'circle');
    /** 形状大小。默认形状半径与 bar 大小一致。但最大不会超过整行高度 */
    size?: number | ((row: EmitData) => number | undefined);
    /** 里程碑颜色。默认与 bar 颜色保持一致 */
    color?: string | ((row: EmitData) => string | undefined);
    /** 边框样式配置 */
    border: {
      width?: number | ((row: EmitData) => number | undefined);
      color?: string | ((row: EmitData) => string | undefined);
    };

    /** 里程碑标签配置 */
    label: {
      /** 是否显示里程碑标签。默认 false */
      show: boolean | ((row: EmitData) => boolean);
      /** 标签文本 */
      text: string | ((row: EmitData) => string);
      /** 标签位置。默认 'top-right' */
      position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | ((row: EmitData) => 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right');
      /** 标签字体大小。默认 12 */
      fontSize: number | ((row: EmitData) => number);
      /** 标签字体粗细 */
      fontFamily: string | ((row: EmitData) => string);
      /** 标签颜色。默认与里程碑的颜色保持一致 */
      color?: string | ((row: EmitData) => string | undefined);
    };
  };

  /** 汇总集合配置 */
  summary: {
    /**
     * 是否启用汇总集合
     *
     * @default false
     *
     * @description 启用后，所有标记为汇总集合的任务将会被特殊处理。
     */
    show: boolean;
    /** 汇总集合的颜色。默认与 bar 颜色保持一致 */
    color?: string | ((row: EmitData) => string | undefined);
    /** 移动相关配置 */
    move: {
      /** 是否启用移动。默认情况，汇总是不允许主动移动的 */
      enabled: boolean;
    };
    /**
     * 展示模式
     *
     * @default 'expand'
     *
     * - 'always' 永远展示为汇总集合形式
     * - 'expand' 展开时展示为汇总集合形式，当任务收起后，展示为普通类型
     */
    mode: "always" | "expand"
  };

  /** 主色调。默认 #eca710 */
  primaryColor: string;

  /** 甘特图宽度 */
  width?: number;

  /** 甘特图高度 */
  height?: number;

  /**
   * 日期格式化格式。所有展示日期的地方都使用该格式化格式
   *
   * @default 'YYYY-MM-DD HH:mm:ss'
   *
   * @description 该格式将用于所有日期字段的格式化。至少需要格式化到指定单位的粒度，否则会丢失精度，导致出现渲染异常。
   *
   * @see 参考 dayjs 的 {@link https://day.js.org/docs/en/display/format|format} 文档
   *
   * @deprecated 该配置将在 v2 移除，请使用 date.format 配置自定义日期格式
   */
  dateFormat: string;

  /** 时间日期配置 */
  date: {
    /**
     * 日期格式化格式。所有展示日期的地方都使用该格式化格式
     *
     * @default 'YYYY-MM-DD HH:mm:ss'
     *
     * @description 该参数同 dateFormat，优先级高于 dateFormat。
     *
     * @description 该格式将用于所有日期字段的格式化。至少需要格式化到指定单位的粒度，否则会丢失精度，导致出现渲染异常。
     *
     * @see 参考 dayjs 的 {@link https://day.js.org/docs/en/display/format|format} 文档
     */
    format: string;
    /**
     * 设置任务的结束时间。该属性用于处理给定单位之下的具体截止时间。
     *
     * 取值含义：
     * @params 'start' - 缺失精度位补为该位的起始值（0）
     * @params 'end' - 缺失精度位补为该位的最大值（时=23，分/秒=59）。
     *                 含尾语义：结束时间保持在尾单位内（如 day 粒度的
     *                 '2026-08-18' 解析为 2026-08-18 23:59:59），时长
     *                 按“从起始秒起数的完整秒数”计算，整单位任务的
     *                 duration 为整数；不足尾单位最后一秒的为小数
     * @params [时, 分, 秒] - 固定三元组，缺失精度位补为对应位的值。已有位保留
     *
     * @description 底层单位为大于'day'（含）时，可调位为 [时, 分, 秒]。
     * @description 底层单位为小于'day'（不含）时，可调位为 [分, 秒]，元组第 0 位（时）被忽略。
     *
     * @description 默认（endOfAll=false）仅对字符串原始值按其给出精度补全缺失位，已有位保留；
     *              Date/number 不调整。无缺失位时不补全，保持原始解析值。
     * @description 未配置 endOf 时，所有结束时间保持原始解析值。
     * @description 拖拽等交互产生的时间按最小单位网格对齐，更新的数据会被一并抛出供外部处理保存。
     *
     * @example
     * ```ts
     * // 任务集合，unit 配置为 'day'，以 天 为单位展示。
     * tasks = [
     *   { name: '任务1', startTime: '2024-01-01', endTime: '2024-01-01' },
     *   { name: '任务2', startTime: '2024-01-01 13:00:00', duration: 1 }
     * ]
     * // 'end' => 任务1 占满 '2024-01-01' 当天，结束时间为 '2024-01-01 23:59:59'，
     * //          duration 为 1、视觉宽度为 1 格。原始数据 '2024-01-01' 不变。
     * // 'end' => 任务2 的结束时间为 '2024-01-02 12:59:59'（13:00:00 为第一秒，
     * //          数满 1 天），duration 为 1。
     * // [0, 12, 30] => 任务1 解析为 '2024-01-01 00:12:30'，duration 不足 1 天
     * ```
     */
    endOf?: 'start' | 'end' | [number, number, number];
    /**
     * 是否强制对所有任务结束时间应用 endOf 解析规则。
     *
     * @default false
     *
     * @description 默认为 false，仅对字符串原始值按其给出精度补全缺失位（Date/number 不调整）。
     * @description 设置为 true 时，忽略精度感知，对所有任务的结束时间（含 Date/number）强制按底层单位全位应用 endOf 调整。
     *
     * @description 该配置同样作用于 Baseline 数据。
     */
    endOfAll?: boolean;
  }

  /** 展开配置 */
  expand: {
    /**
     * 是否展示展开
     *
     * @default true
     *
     * @description 如果不展示展开按钮，则所有数据都将展开，不会被收起
     */
    show: boolean;
    /**
     * 是否默认展开
     *
     * @default true
     */
    enabled: boolean;
  };

  /**
   * 单行多任务（split）配置
   *
   * @description 将任务的直接子级作为多个时间段，内联渲染在同一行中。
   * @description 全局开关开启后，数据中 `split` 字段（字段名可通过
   * @description `fields.split` 配置）可被判定为真的任务生效；未标记的
   * @description 任务（含 children 时）保持普通树形展开语义。
   * @description 生效条件还包括：任务类型为普通 task、存在直接子级且无更深层级。
   *
   * @example
   * ```ts
   * // 开启后，任务1 的两段 children 将渲染在同一行
   * split: { enabled: true },
   * data: [
   *   {
   *     id: '1', name: '任务1', split: true,
   *     children: [
   *       { id: '1-1', startTime: '2026-07-25', endTime: '2026-07-30' },
   *       { id: '1-2', startTime: '2026-08-03', endTime: '2026-08-05' }
   *     ]
   *   }
   * ]
   * ```
   */
  split?: {
    /**
     * 是否启用单行多任务
     *
     * @default false
     *
     * @description 关闭时，即使数据中携带 split 字段，也按普通树形结构渲染，
     * @description 所有行为与未引入该配置时完全一致
     */
    enabled?: boolean;
    /**
     * 段重叠策略
     *
     * @default 'free'
     *
     * @description 拖拽/缩放与跳过非工作日适配之后的重叠处理方式：
     * - `free` - 不做约束，段之间允许任意交叠
     * - `forbid` - 禁止交叠，交互被相邻段边界夹取
     * - `merge` - 段接触或交叠时自动合并为一个段
     */
    overlap?: "free" | "forbid" | "merge";
  };

  /** 选择配置 */
  selection: {
    /** 是否启用选择功能 */
    enabled: boolean;
    /**
     * 右键点击时是否包含自身
     *
     * @default true
     *
     * @description 如果禁用，则右键点击选择框时，不会影响自身的选择，有时候这会反直觉。
     */
    includeSelf: boolean;
  };

  /** 配置任务间的拖拽 */
  drag: {
    /** 是否启用任务拖拽功能 */
    enabled: boolean | ((row: EmitData) => boolean);
    /** 图标颜色。默认 #999 */
    color?: string;
    /** 可放置区域的背景色。默认主色 */
    targetBackgroundColor?: string;
    /** 可放置区域的透明度。默认 0.2 */
    targetOpacity?: number;
    /** 放置的相关配置 */
    drop?: {
      /**
       * 允许放置的回调函数，如果不配置，则表示可被放置的内容均允许放置。
       *
       * @description 该方法的优先级最低，结合其他参数配置使用
       * @description 需要注意的是，无论如何配置，都不能将一个任务放置到其子项中的任意内容
       */
      allowed?: ((target: EmitData, source: EmitData) => boolean);
      /**
       * 允许跨层级放置。默认情况下只允许在当前父级下进行拖拽
       *
       * @description 主要注意的是，同层级、不同父级的内容，也属于跨层级放置
       */
      crossLevel?: boolean;
    }
  };

  /**
   * 时间刻度
   *
   * @default 'day'
   *
   * @deprecated 该方法将在 v2 移除，请使用 scaleUnit 配置自定义时间轴刻度
   */
  unit: XGanttUnit;

  /**
   * 自定义时间轴刻度配置。定义 N 层表头，从上（粗粒度）到下（细粒度）排列。
   *
   * 提供后将忽略 `unit`、`chart.headerGroupFormat`、`chart.headerCellFormat`。
   *
   * @example
   * // 8小时一格
   * scaleUnit: [
   *   { unit: 'day', step: 1, format: 'MM-DD ddd' },
   *   { unit: 'hour', step: 8, format: 'HH:mm' }
   * ]
   *
   * @example
   * // 单层表头
   * scaleUnit: [
   *   { unit: 'month', step: 1, format: 'YYYY-MM' }
   * ]
   *
   * @example
   * // 三层表头
   * scaleUnit: [
   *   { unit: 'year', step: 1 },
   *   { unit: 'month', step: 1 },
   *   { unit: 'day', step: 1 }
   * ]
   *
   * @example
   * // 指定底层 cellWidth（仅最后一项允许设置）
   * scaleUnit: [
   *   { unit: 'week', step: 1, format: 'YYYY 第ww周' },
   *   { unit: 'day', step: 1, format: 'DD', cellWidth: 50 }
   * ]
   */
  scaleUnit?: ScaleUnit;

  /**
   * 显示语言。配置参考 {@link https://day.js.org/docs/en/i18n/i18n|dayjs i18n}
   *
   * @default 'en'
   */
  locale: string;

  /**
   * 当鼠标悬停在具有起止时间的任务行上时，是否高亮对应的表头时间。
   *
   * @description 仅针对单位为 `day` 时生效
   */
  highlight?: boolean;

  /** 表格配置 */
  table: ITableOptions;

  /** 图表配置 */
  chart: IChartOptions;

  /** 整体的边框，以及纵向网格线 */
  border: {
    /** 是否展示边框 */
    show?: boolean;
    /** 边框颜色。默认 #e5e5e5 */
    color: string;
  };

  /** 表格收起按钮配置 */
  collapse: {
    /** 是否显示收起按钮。默认 true */
    show: boolean;
    /** 按钮背景颜色。默认 #fff */
    backgroundColor: string;
    /** 按钮圆角。针对右上角与右下角。默认 6 */
    radius: number;
  };

  /** 头部配置 */
  header: {
    /**
     * 表头高度。 >= 30
     *
     * @default 80
     */
    height: number;
    /** 背景颜色。默认使用主色调 */
    backgroundColor?: string;
    /** 文字颜色。支持 auto 特殊关键字，当为 auto 时，可根据背景色自动调整为 黑/白 */
    color: string;
    /**
     * 文字大小
     *
     * @default 14
     */
    fontSize: number;
    /**
     * 文字粗细
     *
     * @default 600
     */
    fontWeight: number | string;
    /**
     * 文字字体
     *
     * @default 'Arial'
     */
    fontFamily: string;
  };

  /** 行属性配置 */
  row: {
    /**
     * 行高。 [20, 70]
     *
     * @default 30
     */
    height: number;
    /**
     * 不同层级行的缩进宽度
     *
     * @default 16
     */
    indent: number;
    /** 背景颜色。数组可以根据行层级选择指定样式 */
    backgroundColor?: string | string[] | ((row: EmitData) => string);
    /** 悬停行样式 */
    hover: {
      /**
       * 悬停的背景颜色
       *
       * @default #000
       */
      backgroundColor: string;
      /**
       * 透明度
       *
       * @default 0.05
       */
      opacity: number;
    };
    /** 选择行样式 */
    select: {
      /**
       * 背景颜色
       *
       * @default #000
       */
      backgroundColor: string;
      /**
       * 透明度
       *
       * @default 0.1
       */
      opacity: number;
    };
  };

  /** 任务条配置 */
  bar: {
    /**
     * 任务条高度。支持百分比，将按 row 的 height 计算
     *
     * @default 20
     */
    height: number | string | ((row: EmitData) => string | number);

    /**
     * 是否显示任务条
     *
     * @default true
     */
    show?: boolean | ((row: EmitData) => boolean);

    /**
     * 显示在任务条上的字段内容。如果配置了 label，则会显示 label 的内容。支持点语法对嵌套字段进行访问
     */
    field?: string;
    /**
     * 显示在任务条上的文本内容。它的优先级比 field 高
     */
    label?: string | ((row: EmitData) => string);
    /** 任务条移动规则 */
    move: {
      /** 允许移动移动/缩放 */
      enabled?: boolean | ((row: EmitData) => boolean);
      /**
       * 是否锁定时间范围。如果锁定，拖动将无法超出范围
       */
      lock?: boolean;
      /**
       * 是否允许左右分别单独移动。移动规则同整体效果
       */
      single?: {
        /** 是否允许左移 */
        left?: boolean | ((row: EmitData) => boolean);
        /** 是否允许右移 */
        right?: boolean | ((row: EmitData) => boolean);
        /**
         * 左右移动手柄的背景颜色
         *
         * @default bar.backgroundColor.brighten(30)
         */
        backgroundColor?: string;
        /** 左右移动手柄的透明度 */
        opacity?: number;
        /**
         * 允许给手柄设置一个 svg 图标。设为 null 可以置空。
         *
         * @description 仅支持 svg 图标，`<svg>...</svg>` 的字符串形式。
         */
        icon?: string | null;
      };
      /**
       * 是否按单位移动
       * @description 启用后，移动每次最小为一格，也就是一格最小单位宽度
       */
      byUnit: boolean;
      /** 配置联动 */
      link: {
        /**
         * 子级联动配置
         *
         * - none: 不联动
         * - scale: 按比例缩放。按照伸缩比例进行联动
         * - fixed: 按固定值缩放。仅针对两边超出进行缩放
         */
        child: "none" | "scale" | "fixed";
        /**
         * 父级联动配置
         *
         * - none: 不联动
         * - strict: 严格在父级范围内
         * - expand: 父级跟随极值扩展
         */
        parent: "none" | "strict" | "expand";
      };
    };
    /** 背景颜色 */
    backgroundColor?: string | ((row: EmitData) => string | undefined);
    /** 圆角 */
    radius?: number | number[] | ((row: EmitData) => number | number[] | undefined);
    /** 阴影颜色 */
    shadowColor?: string | ((row: EmitData) => string | undefined);
    /** 阴影模糊度 */
    shadowBlur?: number | ((row: EmitData) => number | undefined);
    /** 阴影偏移量 */
    shadowOffsetX?: number | ((row: EmitData) => number | undefined);
    /** 阴影偏移量 */
    shadowOffsetY?: number | ((row: EmitData) => number | undefined);
    /** 文字颜色 */
    color?: string | ((row: EmitData) => string | undefined);
    /** 任务条的字体大小 */
    fontSize?: number | ((row: EmitData) => number | undefined);
    /** 任务条的字体 */
    fontFamily?: string | ((row: EmitData) => string | undefined);
    /** 任务条的文本对齐方式 */
    align?: "left" | "center" | "right" | ((row: EmitData) => "left" | "center" | "right" | undefined);
    /** 任务条的文本垂直对齐方式 */
    verticalAlign?: "top" | "middle" | "bottom" | ((row: EmitData) => "top" | "middle" | "bottom" | undefined);
    /** 进度样式 */
    progress?: {
      /** 是否显示进度 */
      show?: boolean | ((row: EmitData) => boolean);
      /**
       * 进度百分比的基准值。数据中的进度值将会以这个值作为 100% 的基准值
       *
       * @default 100
       *
       * @description 一般来说，这个值是百分比的满分值，通常是 1 或者 100。 所有进度值将按照它进行换算
       */
      targetVal?: number;
      /** 颜色 */
      backgroundColor?: string | ((row: EmitData) => string | undefined);
      /** 文本颜色 */
      color?: string | ((row: EmitData) => string | undefined);
      /**
       * 基于任务条颜色的高亮百分比 0-100
       *
       * @description 优先级比 backgroundColor 低。默认 30
       *
       * @default 30
       */
      amount?: number;
      /** 透明度 */
      opacity?: number | ((row: EmitData) => number | undefined);
      /** 圆角 */
      radius?: number | number[] | ((row: EmitData) => number | number[] | undefined);
      /** 进度小数位 0-10 */
      decimal?: number;
      /**
       * 文本显示位置
       *
       * - top 在进度条上方
       * - right 在进度条右侧外部
       * - inside 在进度条右侧内部
       */
      textAlign?: "top" | "right" | "inside" | ((row: EmitData) => "top" | "right" | "inside" | undefined);
      /** 字体大小。默认 10 */
      fontSize?: number | ((row: EmitData) => number | undefined);
      /** 字体样式。默认斜体 */
      fontStyle?: string | ((row: EmitData) => string | undefined);
    };
  };

  /** 今日时间线配置 */
  today: {
    /**
     * 是否展示今日线
     *
     * @default true
     */
    show: boolean;
    /**
     * 如何展示今日时间线
     *
     * @param line 展示一条竖线，以当前时间为准
     * @param block 会将今天的整个区域进行填充
     *
     * @default 'line'
     */
    type: "line" | "block";
    /**
     * 线条的颜色
     *
     * @default lightblue
     */
    backgroundColor: string;
    /**
     * 线条的透明度
     *
     * @default 1
     */
    opacity: number;
    /**
     * 线条的宽度。 当 type 为 line 时有效。
     *
     * @default 1
     */
    width: number;
    /**
     * 今日时间线的文本
     */
    text?: {
      /** 是否显示文本 */
      show?: boolean;
      /** 文本内容。默认为 '今天' */
      content?: string;
      /** 文本颜色 */
      color?: string;
      /** 背景颜色 */
      backgroundColor?: string;
      /** 透明度 */
      opacity?: number;
      /** 文本字体大小 */
      fontSize?: number;
      /** 文本字体 */
      fontFamily?: string;
    }
  };

  /** 周末配置 */
  weekend: IPattern & IWeekendOpts;

  /** 节假日期配置 */
  holiday: IPattern & IHolidayOpts;

  /**
   * 配置工作日模式。启用后可以将任务范围控制在工作日内
   */
  workTime?: IWorkTimeOpts;

  /** 标志配置。它用于配置一个或多个标志性日期 */
  flag?: {
    /**
     * 是否展示标志
     *
     * @default false
     */
    show: boolean;
    /**
     * 标志的背景颜色。默认使用主色调
     */
    backgroundColor?: string;
    /**
     * 透明度
     *
     * @description 它会影响标志的整体透明度
     */
    opacity?: number;
    /** 文本颜色 */
    color?: string;
    /** 文本字体大小 */
    fontSize?: number;
    /** 文本字体 */
    fontFamily?: string;
    /** 标志日期的数据以及配置 */
    data: Array<{
      /**
       * 标志的背景颜色
       */
      backgroundColor?: string;
      /**
       * 透明度
       *
       * @description 它会影响标志的整体透明度
       */
      opacity?: number;
      /**
       * 标志时间。支持精准时间，会根据最精度位置展示
       */
      date: Date | number | string;
      /** 文本内容。展示文本就是普通文本旗帜 */
      content?: string;
      /**
       * 如果不展示文本，支持几种特殊旗帜符号
       *
       * @description 它与文本内容互斥，如果 content 不为空，则不会展示特殊旗帜
       *
       * @param banner 横幅旗（比带文本旗帜略小）
       * @param pennant 三角信号旗
       * @param tag 矩形带缺口旗
       * @param wedge 锥形旗
       * @param ribbon 丝带旗
       */
      flag?: "banner" | "pennant" | "tag" | "wedge" | "ribbon";
      /** 文本颜色 */
      color?: string;
      /** 文本字体大小 */
      fontSize?: number;
      /** 文本字体 */
      fontFamily?: string;
    }>
  }

  /** 滚动条配置 */
  scrollbar?: {
    /** 是否显示水平滚动条 */
    showHorizontal?: boolean;
    /** 是否显示垂直滚动条 */
    showVertical?: boolean;
    track?: {
      /** 滚动条轨道尺寸 (px) */
      size?: number;
      /** 滚动条轨道圆角 (px)，默认 4px */
      radius?: number;
      /** 滚动条轨道颜色，默认 transparent */
      color?: string;
    };
    thumb?: {
      /** 滚动条滑块最小尺寸 (px)，默认 30px */
      size?: number;
      /** 滚动条滑块圆角 (px)，默认 4px */
      radius?: number;
      /** 滚动条滑块颜色，默认 rgba(0, 0, 0, 0.4) */
      color?: string;
    };
    /** 鼠标悬停时显示滚动条的延迟时间 (ms)，默认 0 */
    showDelay?: number;
    /** 鼠标离开后隐藏滚动条的延迟时间 (ms)，默认 500 */
    hideDelay?: number;
    /** 滚动条显示动画时长 (ms)，默认 200 */
    showDuration?: number;
    /** 滚动条隐藏动画时长 (ms)，默认 200 */
    hideDuration?: number;
    /**
     * 滚动动画持续时间 (ms)， 默认 100
     *
     * @description 它用于控制滚动条跳转时长，而非滚轮的滚动
     */
    animationDuration?: number;
  };

  /** 缩略图（minimap）配置 */
  thumbnail?: IThumbnailOptions;
};
