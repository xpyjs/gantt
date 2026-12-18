/*
 * @Author: JeremyJone
 * @Date: 2025-04-18 10:56:01
 * @LastEditors: JeremyJone
 * @LastEditTime: 2026-07-07 10:09:31
 * @Description: 配置项管理器
 */

import { Task } from "@/models/Task";
import { IOptionConfig, IOptions } from "@/types";
import { IGanttOptions } from "@/types/options";
import dayjs, { Dayjs } from "dayjs";
import { isArray, isFunction, isString, merge } from "lodash-es";

const DEFAULT_OPTIONS: () => IGanttOptions = () => ({
  data: [],
  links: {
    show: false,
    key: "id",
    data: [],
    distance: 20,
    dash: [0],
    width: 1,
    gap: 5,
    arrow: {
      width: 6,
      height: 8
    },
    radius: 3,
    create: {
      enabled: false,
      mode: "hover",
      radius: 3,
      width: 2,
      from: true,
      to: true
    },
    move: {
      enabled: false
    },
    enableCycleDetection: true
  },
  baselines: {
    data: [],
    taskKey: "taskId",
    show: false,
    fields: {
      startTime: 'startTime',
      endTime: 'endTime',
      name: 'name',
      id: 'id',
      target: 'target',
      highlight: 'highlight'
    },
    mode: 'line',
    position: "bottom",
    backgroundColor: "#999",
    opacity: 0.6,
    radius: 2,
    label: {
      show: false,
      forceDisplay: false,
      color: "#666",
      fontSize: 10,
      position: 'right',
      fontFamily: "Arial"
    },
    compare: {
      enabled: false,
      tolerance: 0.5,
      mode: 'both',
      target: 'end',
      delayed: {
        backgroundColor: "#ff4444",
        opacity: 0.8,
      },
      ahead: {
        backgroundColor: "#44ff44",
        opacity: 0.8,
      },
      indicator: {
        show: true,
        position: 'top',
        fontFamily: "Arial",
        fontSize: 10,
        size: 6,
        delayed: {
          show: true,
          color: "#af1b1b",
          opacity: 1,
        },
        ahead: {
          show: true,
          color: "#1baf1b",
          opacity: 1,
        },
        ontime: {
          show: false,
          color: '#999',
          opacity: 1,
        }
      }
    }
  },
  milestone: {
    show: false,
    shape: 'diamond',
    border: {
      width: 1
    },
    label: {
      show: true,
      text: "",
      fontSize: 10,
      fontFamily: "Arial",
      position: "top-right"
    }
  },
  summary: {
    show: false,
    mode: 'expand',
    move: {
      enabled: false
    }
  },
  fields: {
    id: "id",
    startTime: "startTime",
    endTime: "endTime",
    name: "name",
    progress: "progress",
    children: "children",
    duration: 'duration',
    type: "type",
    split: "split"
  },
  split: {
    enabled: false,
    overlap: "free"
  },
  selection: {
    enabled: false,
    includeSelf: true
  },
  expand: {
    show: true,
    enabled: true
  },
  drag: {
    enabled: false,
    color: "#999",
    targetOpacity: 0.2
  },
  dateFormat: "YYYY-MM-DD HH:mm:ss",
  date: {
    format: "YYYY-MM-DD HH:mm:ss",
  },
  locale: "en",
  unit: "day",
  table: {
    width: 100,
    ellipsis: true,
    align: "left",
    headerAlign: "center",
    emptyText: "-"
  },
  chart: {
    autoCellWidth: false,
    cellWidth: "normal",
    showVerticalLine: false
  },
  primaryColor: "#eca710",
  border: {
    color: "#e5e5e5"
  },
  collapse: {
    show: true,
    backgroundColor: "#fff",
    radius: 6
  },
  header: {
    height: 80,
    color: "auto",
    fontSize: 14,
    fontWeight: 600,
    fontFamily: "Arial"
  },
  row: {
    height: 30,
    indent: 16,
    hover: {
      backgroundColor: "#000",
      opacity: 0.05
    },
    select: {
      backgroundColor: "#000",
      opacity: 0.1
    }
  },
  bar: {
    height: 20,
    show: true,
    move: {
      byUnit: false,
      link: {
        child: "none",
        parent: "none"
      }
    }
  },
  today: {
    show: true,
    type: "line",
    backgroundColor: "lightblue",
    opacity: 1,
    width: 1
  },
  weekend: {
    show: true,
    backgroundColor: "#c9c9c9",
    opacity: 0.1,
    days: [0, 6]  // 默认周六、周日为周末
  },
  holiday: {
    opacity: 0.1
  },
  thumbnail: {
    show: false,
    position: "bottom-right",
    size: { width: 320, height: 220 },
    padding: 4,
    borderWidth: 1,
    opacity: 0.9,
    barRadius: 1,
    highlight: {
      borderWidth: 1.5,
      opacity: 1
    },
    clickToNavigate: false
  }
});

export class OptionManager {
  private options: IGanttOptions = DEFAULT_OPTIONS();

  constructor() { }

  getOptions(): IGanttOptions {
    return this.options;
  }

  setOptions(options: IOptions, config: IOptionConfig = { merge: true }) {
    this.options = config.merge
      ? merge(DEFAULT_OPTIONS(), this.options, options)
      : merge(DEFAULT_OPTIONS(), options);

    // 处理假期
    if (options.holiday?.holidays && options.holiday.holidays.length > 0) {
      const res: typeof options.holiday.holidays = [];
      options.holiday.holidays.forEach(holiday => {
        if (isArray(holiday.date)) {
          // 检查所有日期是否连续，把非连续的日期截取出来
          const _dates = holiday.date.map(date => dayjs(date)).sort((a, b) => a.diff(b));
          for (let i = 1; i < _dates.length; i++) {
            // 只需要考虑天就可以，所有假期都以 day 为单位
            if (_dates[i].diff(_dates[i - 1], 'day') > 1) {
              res.push({
                ...holiday,
                date: _dates.slice(0, i).map(d => d.valueOf())
              });
              _dates.splice(0, i);
              break;
            }
          }
          if (_dates.length > 0) {
            res.push({
              ...holiday,
              date: _dates.map(d => d.valueOf())
            });
          }
        } else {
          res.push(holiday);
        }
      });

      this.options.holiday.holidays = res;
    }

    // 校验 weekend.days
    if (this.options.weekend?.days) {
      this.options.weekend.days = this.options.weekend.days.filter(
        d => d >= 0 && d <= 6
      );
    }

    // showVerticalLine 旧 API 兼容：
    // 无 scaleUnit 且 unit 为 day/hour 时，未显式设置 showVerticalLine 则默认 true
    if (
      options.chart?.showVerticalLine === undefined &&
      !this.options.scaleUnit
    ) {
      const unit = this.options.unit;
      if (unit === "day" || unit === "hour") {
        this.options.chart.showVerticalLine = true;
      }
    }
  }

  update(newOptions: IOptions) {
    this.setOptions(newOptions);
  }

  getRowBackgroundColor(task: Task): string {
    let fill = "";
    const backgroundColor = this.options.row?.backgroundColor;
    if (isString(backgroundColor)) {
      fill = backgroundColor;
    } else if (isArray(backgroundColor) && backgroundColor.length > 0) {
      fill = backgroundColor[task.level];
    } else if (isFunction(backgroundColor)) {
      fill = backgroundColor(task.getEmitData());
    }

    return fill;
  }

  unpackFunc<T>(value: T | ((data: any) => T), task: Task): T {
    if (isFunction(value)) {
      return value(task.getEmitData());
    }
    return value;
  }
}
