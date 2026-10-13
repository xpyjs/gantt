import Konva from "konva";
import type { TweenConfig } from "konva/lib/Tween";
import {
  clamp,
  formatNumber,
  getStandardCornerRadius,
  getStandardPercent,
  getStandardValue,
  parseNumberWithPercent,
  svgToImage
} from "../../utils/helpers";
import { EventName, EventBus } from "../../event";
import { colorjs } from "../../utils/color";
import { getBarVisual } from "../thumbnail/barVisual";
import { IContext } from "@/types/render";
import type { Task } from "@/models/Task";
import type { Dayjs } from "dayjs";
import { EmitData } from "@/types";
import { Logger } from "../../utils/logger";
import { HandlerIcon } from "../../utils/svg";

export class ChartSlider {
  private offsetX: number = 0;
  private offsetY: number = 0;

  public sliderGroup: Konva.Group;
  private slider!: Konva.Group;
  private sliderBar: Konva.Shape | null = null;

  private sliderType: string = '';

  private leftHandleGroup: Konva.Group | null = null;
  private rightHandleGroup: Konva.Group | null = null;
  private progressGroup: Konva.Group | null = null;

  private handlerWidth = 10;

  // 自动滚动相关变量
  private autoMoveTimer: number | null = null;
  private autoScrollTimer: number | null = null;
  private autoExpandTimer: number | null = null;
  private readonly EDGE_THRESHOLD = 20; // 边缘检测阈值，单位px
  private readonly SCROLL_STEP = 5; // 每次滚动的步长，单位px
  private readonly MOVE_INTERVAL = 1000 / 60; // 移动间隔，单位ms，约60fps
  private readonly AUTO_EXPAND_INTERVAL = 500; // 自动扩展间隔，单位ms

  // 拖拽状态变量
  private isDragging = false;
  private draggingDirection: "left" | "right" | "none" = "none";
  private dragDiffX = 0;

  // 记录拖拽时的原始数据
  private oldTasks: Task[] = [];

  // 整体移动的吸附锚点：拖拽开始时的原始起止时间。
  // byUnit 移动吸附的是位移量，起止时间由锚点平移整数单位得出
  private dragAnchorStart?: Dayjs;
  private dragAnchorEnd?: Dayjs;

  constructor(
    private context: IContext,
    private x: number,
    private y: number,
    private task: Task,
    private rowWidth: number
  ) {
    this.sliderGroup = new Konva.Group({
      x,
      y,
      id: `chart-slider-bar-${task.id}`
    });

    this.render();
    this.bindEvents();

    this.registerEvents();
  }

  public update(x: number, y: number, task: Task) {
    this.task = task;
    this.x = x;
    this.y = y;

    this.sliderGroup.position({ x, y });
    this.render();
  }

  public setOffset(x: number, y: number) {
    this.offsetX = x;
    this.offsetY = y;
  }

  /** 太多需要 function 的判断，搞一个统一的转换 */
  private unpackFunc<T>(val: T | ((data: EmitData) => T)) {
    return this.context.store.getOptionManager().unpackFunc(val, this.task);
  }

  private registerEvents() {
    // 监听闪烁事件
    this.context.event.on(EventName.SLIDER_BLINK, (id: string) => {
      if (id !== this.task.id) return;
      this.handleBarBlink();
    });
  }

  private render() {
    if (!this.task.startTime || !this.task.endTime) return;
    if (this.task.endTime.isBefore(this.task.startTime)) {
      Logger.error('The endTime of the current task is earlier than the startTime.', this.task)
      return;
    }

    // 计算位置
    const rowHeight = this.context.getOptions().row.height;
    const height = parseNumberWithPercent(
      this.unpackFunc(this.context.getOptions().bar.height),
      rowHeight
    );

    // 颜色 / 形状统一由 getBarVisual 解析（与缩略图共用）
    const visual = getBarVisual(
      this.task,
      this.context.getOptions(),
      this.context
    );

    const y = (rowHeight - height) / 2;
    const startTime = this.task.startTime;
    // endTime 为含尾末尾（'end' 语义下是尾单位最后一秒），宽度即
    // 整数个格子（差 1 秒像素，视觉不可见）
    const endTime = this.task.endTime!;
    const x = this.context.store.getTimeAxis().getTimeLeft(startTime);
    const end = this.context.store.getTimeAxis().getTimeLeft(endTime);
    const sliderWidth = end - x;

    // 获取一些属性
    const fill = visual.fill;
    const cornerRadius = getStandardCornerRadius(visual.radius);
    const shadowColor = this.unpackFunc(this.context.getOptions().bar.shadowColor) || "rgba(0, 0, 0, 0.2)";
    const shadowBlur = this.unpackFunc(this.context.getOptions().bar.shadowBlur) || 0;
    const shadowOffsetX = this.unpackFunc(this.context.getOptions().bar.shadowOffsetX) || 0;
    const shadowOffsetY = this.unpackFunc(this.context.getOptions().bar.shadowOffsetY) || 0;

    // 生成任务条，并设置拖拽
    if (!this.slider) {
      this.slider = new Konva.Group({
        dragBoundFunc: pos => {
          let min = Math.min(0, -(-this.offsetX - this.slider.x()));
          const _end = this.context.store.getTimeAxis().getTimeLeft(this.context.store.getTimeAxis().getEndTime());
          let max = _end + this.offsetX - this.slider.width();

          // 严格父级模式下，移动时需要判定不能超过父级边界
          // split 父的时间是段的包络派生值，随段移动，不能反向约束段
          const parent = this.context.getOptions().bar.move.link.parent;
          if (parent === "strict" && this.task.parent && !this.task.parent.isSplit()) {
            if (this.task.parent.startTime) {
              const parentStart = this.task.parent.startTime;
              const parentLeft = this.context.store
                .getTimeAxis()
                .getTimeLeft(parentStart);
              min = parentLeft;
            }
            if (this.task.parent.endTime) {
              const parentEnd = this.task.parent.endTime;
              const parentRight = this.context.store
                .getTimeAxis()
                .getTimeLeft(parentEnd);
              max = Math.abs(parentRight - this.slider.width());
            }
          }

          // forbid 策略：段移动不能越过相邻段边界（与数据层夹取一致）。
          // 视觉钳制让段顶住边界后保持静止，鼠标移回有效范围后恢复移动
          if (this.isDragging) {
            const fb = this.getForbidPixelBounds();
            if (fb) {
              min = Math.max(min, fb.minX);
              max = Math.min(max, fb.maxX);
            }
          }
          return {
            x: clamp(pos.x, min, max),
            y: this.y + y + this.offsetY
          };
        }
      });
    }
    this.slider.position({ x, y });
    this.slider.size({ width: sliderWidth, height });
    const draggable = !!this.unpackFunc(this.context.getOptions().bar.move.enabled) &&
      (this.task.isSummary() ? this.context.getOptions().summary.move.enabled : true);
    this.slider.draggable(draggable);
    this.slider.on("mouseover", e => {
      if (draggable && !this.isDragging) {
        e.target.getStage()!.container().style.cursor = "grab";
      }

      this.handleBarHighlight({
        shadowColor: colorjs(shadowColor).alpha(colorjs(shadowColor).alpha() + 0.1).toHex(),
        shadowBlur: Math.max((shadowBlur || 1) * 2, 4),
        shadowOffsetX: Math.max((shadowOffsetX || 1), 2),
        shadowOffsetY: Math.max((shadowOffsetY || 1) * 1.5, 4),
      });
      this.context.event.emit(EventName.SLIDER_ENTER, e.evt, this.task);
    });
    this.slider.on("mousemove", e => {
      this.context.event.emit(EventName.SLIDER_HOVER, e.evt, this.task);
    })
    this.slider.on("mouseout", e => {
      if (draggable && !this.isDragging) {
        e.target.getStage()!.container().style.cursor = "default";
      }

      if (!this.isDragging) {
        this.handleBarHighlight({
          shadowColor,
          shadowBlur,
          shadowOffsetX,
          shadowOffsetY
        });
      }

      this.context.event.emit(EventName.SLIDER_LEAVE, e.evt, this.task);
    });

    if (this.task.isMilestone()) {
      // 里程碑类型的任务条
      if (this.sliderBar && !this.sliderType.startsWith('milestone')) {
        this.slider.destroyChildren();
        this.sliderBar = null;
        this.progressGroup = null;
        this.leftHandleGroup = null;
        this.rightHandleGroup = null;
      }

      const r = visual.milestone ? visual.milestone.size : Math.min(this.unpackFunc(this.context.getOptions().milestone.size) || height, rowHeight / 2);
      const msColor = visual.milestone ? visual.milestone.color : (this.unpackFunc(this.context.getOptions().milestone.color) || fill);
      const msBorderColor = visual.milestone ? visual.milestone.borderColor : this.unpackFunc(this.context.getOptions().milestone.border.color);
      const msBorderWidth = visual.milestone ? visual.milestone.borderWidth : this.unpackFunc(this.context.getOptions().milestone.border.width);
      const shape = visual.milestone ? visual.milestone.shape : this.unpackFunc(this.context.getOptions().milestone.shape);
      if (!this.sliderBar) {
        switch (shape) {
          case 'triangle':
            this.sliderBar = new Konva.RegularPolygon({
              sides: 3,
              radius: r,
              rotation: 0,
              fill: msColor,
              stroke: msBorderColor,
              strokeWidth: msBorderWidth,
              y: height / 2 // 居中
            });
            break;
          case 'circle':
            this.sliderBar = new Konva.Circle({
              radius: r,
              fill: msColor,
              stroke: msBorderColor,
              strokeWidth: msBorderWidth,
              y: height / 2 // 居中
            });
            break;
          case 'star':
            this.sliderBar = new Konva.Star({
              numPoints: 5,
              innerRadius: r / 2,
              outerRadius: r,
              fill: msColor,
              stroke: msBorderColor,
              strokeWidth: msBorderWidth,
              y: height / 2 // 居中
            });
            break;
          case 'diamond':
          default:
            this.sliderBar = new Konva.RegularPolygon({
              sides: 4,
              radius: r,
              rotation: 0,
              fill: msColor,
              stroke: msBorderColor,
              strokeWidth: msBorderWidth,
              y: height / 2 // 居中
            });
        }

        this.slider.add(this.sliderBar);

        // 添加标签
        if (this.unpackFunc(this.context.getOptions().milestone.label.show)) {
          const content = this.unpackFunc(this.context.getOptions().milestone.label.text);
          const position = this.unpackFunc(this.context.getOptions().milestone.label.position);
          const fontSize = this.unpackFunc(this.context.getOptions().milestone.label.fontSize);
          const fontFamily = this.unpackFunc(this.context.getOptions().milestone.label.fontFamily);
          const color = this.unpackFunc(this.context.getOptions().milestone.label.color);

          const text = new Konva.Text({
            height,
            text: content,
            fill: color || msColor,
            fontSize: fontSize,
            fontFamily: fontFamily
          });

          const contentWidth = text.measureSize(content);
          text.width(contentWidth.width);

          const pos = { x: 0, y: 0 };
          switch (position) {
            case 'top-left':
              pos.x = -(12 + contentWidth.width);
              pos.y = -8;
              break;
            case 'bottom-left':
              pos.x = -(12 + contentWidth.width);
              pos.y = 10;
              break;
            case 'bottom-right':
              pos.x = 12;
              pos.y = 10;
              break;
            case 'top-right':
            default:
              pos.x = 12;
              pos.y = -8;
              break;
          }

          text.setAttrs(pos);

          this.slider.add(text);
        }
      }

      this.sliderType = 'milestone';
    } else if (this.task.isSummary() &&
      (this.context.getOptions().summary.mode === 'always' || this.task.expanded)) {
      // 里程碑类型的任务条
      if (this.sliderBar && this.sliderType !== 'summary') {
        this.slider.destroyChildren();
        this.sliderBar = null;
        this.progressGroup = null;
        this.leftHandleGroup = null;
        this.rightHandleGroup = null;
      }

      const color = this.unpackFunc(this.context.getOptions().summary.color) || fill;
      const summaryHeight = rowHeight * 0.2; // 汇总任务高度稍小
      const capHeight = rowHeight * 0.3; // 端点高度

      const createSummary = (width: number) => {
        return new Konva.Shape({
          sceneFunc: (context, shape) => {
            const earWidth = capHeight * 0.5; // 端点宽度

            context.beginPath();

            // 左端点
            context.moveTo(0, (rowHeight - summaryHeight) / 2);
            context.lineTo(earWidth, (rowHeight - summaryHeight) / 2);
            context.lineTo(earWidth, (rowHeight - summaryHeight) / 2 + summaryHeight);
            context.lineTo(0, (rowHeight - summaryHeight) / 2 + summaryHeight + capHeight);
            context.lineTo(0, (rowHeight - summaryHeight) / 2);

            // 主体横条
            context.rect(earWidth, (rowHeight - summaryHeight) / 2, width - 2 * earWidth, summaryHeight);

            // 右端点
            context.moveTo(width - earWidth, (rowHeight - summaryHeight) / 2);
            context.lineTo(width, (rowHeight - summaryHeight) / 2);
            context.lineTo(width, (rowHeight - summaryHeight) / 2 + summaryHeight + capHeight);
            context.lineTo(width - earWidth, (rowHeight - summaryHeight) / 2 + summaryHeight);
            context.lineTo(width - earWidth, (rowHeight - summaryHeight) / 2);

            context.fillStrokeShape(shape);
          },
          width: width,
          fill: color,
          shadowColor: shadowColor,
          shadowBlur: shadowBlur,
          shadowOffsetX: shadowOffsetX,
          shadowOffsetY: shadowOffsetY,
          y: -(capHeight + summaryHeight) / 2 - y / 2
        });
      }

      // 如果宽度发生变化，重新创建 Shape
      if (!this.sliderBar || this.sliderBar.width() !== sliderWidth) {
        if (this.sliderBar) {
          this.sliderBar.destroy();
        }
        this.sliderBar = createSummary(sliderWidth);
        this.slider.add(this.sliderBar);
      } else {
        // 只更新颜色和阴影属性
        this.sliderBar.setAttrs({
          fill: color,
          shadowColor: shadowColor,
          shadowBlur: shadowBlur,
          shadowOffsetX: shadowOffsetX,
          shadowOffsetY: shadowOffsetY
        });
      }

      this.sliderType = 'summary';
    } else {
      // 只要没有特殊类型，全部渲染为普通 bar
      if (this.sliderBar && this.sliderType !== 'bar') {
        this.slider.destroyChildren();
        this.sliderBar = null;
      }


      // 滑块主体背景
      if (!this.sliderBar) {
        this.sliderBar = new Konva.Rect({
          x: 0,
          y: 0
        });
        this.slider.add(this.sliderBar);
        this.sliderType = 'bar';
      }
      this.sliderBar.setAttrs({
        width: sliderWidth,
        height,
        fill,
        cornerRadius: cornerRadius,
      });

      this.renderProgress(sliderWidth, height);

      const resizeIcon = this.context.getOptions().bar.move.single?.icon;
      const singleColor = this.context.getOptions().bar.move.single?.backgroundColor;
      const resizeColor = singleColor ?
        colorjs(singleColor).alpha(this.context.getOptions().bar.move.single?.opacity ?? 1).toHex() :
        colorjs(fill)
          .brighten(30 * (!!this.unpackFunc(this.context.getOptions().bar.progress?.show) ? -1 : 1))
          .alpha(this.context.getOptions().bar.move.single?.opacity ?? 1)
          .toHex();
      // 渲染左右拖拽按钮
      const moveLeft = !!this.unpackFunc(this.context.getOptions().bar.move.single?.left);
      if (moveLeft && !this.task.isSummary()) {
        if (!this.leftHandleGroup) {
          this.leftHandleGroup = new Konva.Group({
            x: 0,
            y: 0,
            opacity: 0
          });
          this.slider.add(this.leftHandleGroup);
          this.leftHandleGroup.on("mousedown", e => {
            this.resizeMove(e, "left");
          });
          this.leftHandleGroup.on("mouseover", e => {
            setTimeout(() => {
              e.target.getStage()!.container().style.cursor = "ew-resize";
            }, 0);
          });
          this.leftHandleGroup.on("mouseout", e => {
            if (!this.isDragging) {
              e.target.getStage()!.container().style.cursor = "default";
            }
          });

          const leftHandler = new Konva.Rect({
            x: 0,
            y: 0,
          });
          this.leftHandleGroup.add(leftHandler);

          if (resizeIcon !== null) {
            svgToImage(resizeIcon || HandlerIcon, this.handlerWidth, height).then(image => {
              const icon = new Konva.Image({
                image,
                x: 0,
                y: (height - this.handlerWidth) / 2,
                width: this.handlerWidth,
                height: this.handlerWidth
              });
              this.leftHandleGroup?.add(icon);
            })
          }
        }

        this.leftHandleGroup.findOne("Rect")?.setAttrs({
          width: this.handlerWidth,
          height: height,
          fill: resizeColor,
          cornerRadius: [cornerRadius[0], 0, 0, cornerRadius[3]]
        });
        this.leftHandleGroup.findOne("Image")?.setAttrs({
          x: 0,
          y: (height - this.handlerWidth) / 2,
          width: this.handlerWidth,
          height: this.handlerWidth
        });
      } else if (this.leftHandleGroup) {
        // 如果不需要左侧拖拽按钮，移除它
        this.leftHandleGroup.remove();
        this.leftHandleGroup = null;
      }

      // 右侧拖拽按钮
      const moveRight = !!this.unpackFunc(this.context.getOptions().bar.move.single?.right);
      if (moveRight && !this.task.isSummary()) {
        if (!this.rightHandleGroup) {
          this.rightHandleGroup = new Konva.Group({
            x: 0,
            y: 0,
            opacity: 0
          });
          this.slider.add(this.rightHandleGroup);
          this.rightHandleGroup.on("mousedown", e => {
            this.resizeMove(e, "right");
          });
          this.rightHandleGroup.on("mouseover", e => {
            setTimeout(() => {
              e.target.getStage()!.container().style.cursor = "ew-resize";
            }, 0);
          });
          this.rightHandleGroup.on("mouseout", e => {
            if (!this.isDragging) {
              e.target.getStage()!.container().style.cursor = "default";
            }
          });

          const rightHandler = new Konva.Rect({
            x: 0,
            y: 0,
          });
          this.rightHandleGroup.add(rightHandler);

          if (resizeIcon !== null) {
            svgToImage(resizeIcon || HandlerIcon, this.handlerWidth, height).then(image => {
              const icon = new Konva.Image({
                image,
                x: sliderWidth - this.handlerWidth,
                y: (height - this.handlerWidth) / 2,
                width: this.handlerWidth,
                height: this.handlerWidth
              });
              this.rightHandleGroup?.add(icon);
            })
          }
        }
        this.rightHandleGroup.findOne("Rect")?.setAttrs({
          x: sliderWidth - this.handlerWidth,
          width: this.handlerWidth,
          height: height,
          fill: resizeColor,
          cornerRadius: [0, cornerRadius[1], cornerRadius[2], 0]
        });
        this.rightHandleGroup.findOne("Image")?.setAttrs({
          x: sliderWidth - this.handlerWidth,
          y: (height - this.handlerWidth) / 2,
          width: this.handlerWidth,
          height: this.handlerWidth
        });
      } else if (this.rightHandleGroup) {
        // 如果不需要右侧拖拽按钮，移除它
        this.rightHandleGroup.remove();
        this.rightHandleGroup = null;
      }

      this.renderText(sliderWidth, height);

      this.leftHandleGroup?.moveToTop();
      this.rightHandleGroup?.moveToTop();
    }

    // 拖拽时，需要保持阴影突出效果
    if (!this.isDragging) {
      this.sliderBar.setAttrs({
        shadowColor,
        shadowBlur,
        shadowOffsetX,
        shadowOffsetY
      });
    }

    this.sliderGroup.add(this.slider);

    if (this.unpackFunc(this.context.getOptions().bar.show) === false) {
      this.sliderGroup.hide();
    } else {
      this.sliderGroup.show();
    }
  }

  private renderText(width: number, height: number) {
    const id = `chart-slider-text-${this.task.id}`;
    const clearText = () => {
      if (this.slider.find(`#${id}`)) {
        this.slider.find(`#${id}`).forEach(text => text.remove());
      }
    };

    if (
      !this.context.getOptions().bar.field &&
      !this.context.getOptions().bar.label
    ) {
      clearText();
      return;
    }

    const _label = this.context.getOptions().bar.label;
    let content = "";
    if (_label) {
      content = this.unpackFunc(_label);
    } else if (this.context.getOptions().bar.field) {
      content = this.task.getField(this.context.getOptions().bar.field!);
    }

    clearText();

    // 渲染文本
    const textWidth =
      width -
      (this.leftHandleGroup ? this.handlerWidth : 0) -
      (this.rightHandleGroup ? this.handlerWidth : 0);
    if (textWidth > 20) {
      // 太短不展示文本
      const text = new Konva.Text({
        id: id,
        x: this.leftHandleGroup ? 10 : 0,
        y: 0,
        width: textWidth,
        height,
        padding: 10,
        text: content,
        fill: this.unpackFunc(this.context.getOptions().bar.color) || "#000",
        fontSize: this.unpackFunc(this.context.getOptions().bar.fontSize) || 12,
        fontFamily: this.unpackFunc(this.context.getOptions().bar.fontFamily) || "Arial",
        align: this.unpackFunc(this.context.getOptions().bar.align),
        verticalAlign: this.unpackFunc(this.context.getOptions().bar.verticalAlign) || "middle",
        ellipsis: true
      });
      this.slider.add(text);
    }
  }

  private renderProgress(width: number, height: number) {
    if (!this.unpackFunc(this.context.getOptions().bar.progress?.show)) {
      if (this.progressGroup) {
        this.progressGroup.destroy();
        this.progressGroup = null;
      }
      return;
    }

    if (this.task.progress) {
      const progressVal = getStandardPercent(
        this.task.progress,
        this.context.getOptions().bar.progress?.targetVal ?? 100
      );
      if (progressVal === 0) return;

      const barBC = this.unpackFunc(
        this.context.getOptions().bar.backgroundColor
      ) || this.context.getOptions().primaryColor;

      const bg =
        this.unpackFunc(this.context.getOptions().bar.progress?.backgroundColor) ||
        colorjs(barBC)
          .brighten(this.context.getOptions().bar.progress?.amount || 30)
          .toHex();

      const bgCornerRadius = getStandardCornerRadius(
        this.unpackFunc(this.context.getOptions().bar.radius)
      );
      const progressCornerRadius = getStandardCornerRadius(
        this.unpackFunc(this.context.getOptions().bar.progress?.radius),
        2 // 默认 2
      );
      // 左侧永远继承背景圆角
      progressCornerRadius[0] = bgCornerRadius[0];
      progressCornerRadius[3] = bgCornerRadius[3];

      // 右侧如果 100%，则使用背景圆角
      if (progressVal === 1) {
        progressCornerRadius[1] = bgCornerRadius[1];
        progressCornerRadius[2] = bgCornerRadius[2];
      }

      const progressWidth = width * progressVal;

      if (!this.progressGroup) {
        // 创建进度条
        this.progressGroup = new Konva.Group({
          x: 0,
          y: 0,
          width: progressWidth,
          height: height,
          listening: false
        });

        this.slider.add(this.progressGroup);
      } else {
        // 更新进度条宽度
        this.progressGroup.width(progressWidth);
        this.progressGroup.destroyChildren();
      }

      const progress = new Konva.Rect({
        x: 0,
        y: 0,
        width: progressWidth,
        height: height,
        fill: bg,
        cornerRadius: progressCornerRadius,
        opacity: this.unpackFunc(this.context.getOptions().bar.progress?.opacity)
      });
      this.progressGroup.add(progress);

      const progressText = `${formatNumber(
        progressVal * 100,
        this.context.getOptions().bar.progress?.decimal
      )}%`;
      const textWidth = new Konva.Text().measureSize(progressText).width;
      const textAlign = this.unpackFunc(this.context.getOptions().bar.progress?.textAlign);
      const text = new Konva.Text({
        x: 0,
        y:
          textAlign === "top"
            ? -height
            : 0,
        width:
          textAlign === "right"
            ? progressWidth + textWidth
            : Math.max(progressWidth, textWidth),
        height: height,
        fill:
          this.unpackFunc(this.context.getOptions().bar.progress?.color) ||
          colorjs("#000000").mix(bg, 50).alpha(0.7).toHex(),
        text: progressText,
        fontSize: this.unpackFunc(this.context.getOptions().bar.progress?.fontSize) || 10,
        fontStyle: this.unpackFunc(this.context.getOptions().bar.progress?.fontStyle) || "italic",
        fontFamily: "Arial",
        verticalAlign:
          textAlign === "top"
            ? "bottom"
            : "middle",
        align: "right"
      });

      this.progressGroup?.add(text);
    }
  }

  // 绑定事件，包括拖拽和边缘检测
  private bindEvents() {
    if (!this.slider) return;

    this.slider.on("dragstart", e => this.handleDragStart(e));
    this.slider.on("dragend", e => this.handleDragEnd(e));
    this.slider.on("dragmove", e => this.handleDragMove(e));

    this.slider.on("mouseover", () => this.handleMouseEnter());
    this.slider.on("mouseout", () => this.handleMouseLeave());
    this.slider.on("mousedown", (e) => {
      if (e.evt.button !== 0) return; // 只处理左键点击
      const stage = e.target.getStage();
      if (!stage) return;

      if (this.slider.draggable()) {
        stage.container().style.cursor = "grabbing";
      }
    })
    this.slider.on("mouseup", (e) => {
      if (e.evt.button !== 0) return; // 只处理左键点击
      const stage = e.target.getStage();
      if (!stage) return;

      if (this.slider.draggable()) {
        stage.container().style.cursor = "grab";
      }
    });

    this.slider.on("click", e => {
      if (e.evt.button !== 0) return; // 只处理左键点击
      e.cancelBubble = true; // 阻止事件冒泡

      this.isDragging = false; // 点击时重置拖拽状态
      this.context.event.emit(EventName.SLIDER_CLICK, e.evt, this.task);
    });
    this.slider.on("contextmenu", e => {
      e.cancelBubble = true; // 阻止事件冒泡
      e.evt.stopPropagation(); // 阻止事件传播
      e.evt.preventDefault(); // 阻止默认右键菜单

      this.context.event.emit(EventName.SLIDER_CONTEXTMENU, e.evt, this.task);
    });
    this.slider.on("dblclick", e => {
      if (e.evt.button !== 0) return; // 只处理左键双击
      e.cancelBubble = true; // 阻止事件冒泡

      this.context.event.emit(EventName.SLIDER_DBL_CLICK, e.evt, this.task);
    });
  }

  /**
   * forbid 策略下相邻段的边界时间
   *
   * 左边界 = 左侧相邻段的最晚结束，右边界 = 右侧相邻段的最早开始。
   * 判定基准与 DataManager.clampSegmentByOverlap 一致（当前任务时间）：
   * 结束不晚于段起始的是左段、开始不早于段结束的是右段，
   * 初始就交叠的段不参与约束（避免无解交叠中死锁）。
   * 其他策略 / 非段任务返回 null，不产生任何约束
   */
  private getForbidNeighborBounds(): {
    left: Dayjs | null;
    right: Dayjs | null;
  } | null {
    const options = this.context.getOptions();
    if (options.split?.overlap !== "forbid") return null;

    const parent = this.task.parent;
    if (!parent?.isSplit()) return null;
    if (!this.task.startTime || !this.task.endTime) return null;

    let left: Dayjs | null = null;
    let right: Dayjs | null = null;
    parent.getSegments().forEach(seg => {
      if (seg.id === this.task.id || !seg.startTime || !seg.endTime) return;

      if (seg.endTime.isSameOrBefore(this.task.startTime)) {
        if (!left || seg.endTime.isAfter(left)) left = seg.endTime;
      } else if (seg.startTime.isSameOrAfter(this.task.endTime)) {
        if (!right || seg.startTime.isBefore(right)) right = seg.startTime;
      }
    });
    return { left, right };
  }

  /**
   * forbid 策略下整条段（移动拖拽）可停留的像素区间
   *
   * 用于拖拽中的视觉钳制：段顶到相邻段边界后不再跟随鼠标（保持
   * 静止），鼠标移回有效范围后恢复移动，避免「鼠标位置」与
   * 「数据位置」交替渲染的闪烁。间隙容不下整条段时钉在当前位置，
   * 与数据层「放不进间隙保持不动」一致
   */
  private getForbidPixelBounds(): { minX: number; maxX: number } | null {
    const nb = this.getForbidNeighborBounds();
    if (!nb || (!nb.left && !nb.right)) return null;

    const timeAxis = this.context.store.getTimeAxis();
    const minX = nb.left ? timeAxis.getTimeLeft(nb.left) : -Infinity;
    const maxX = nb.right
      ? timeAxis.getTimeLeft(nb.right) - this.slider.width()
      : Infinity;

    if (minX > maxX) {
      if (!this.task.startTime) return null;
      const cur = timeAxis.getTimeLeft(this.task.startTime);
      return { minX: cur, maxX: cur };
    }
    return { minX, maxX };
  }

  /**
   * 移动后更新任务时间
   * - 整体移动：锚定 startTime，duration 不变，用 duration 算 endTime
   * - 单侧移动：锚定另一侧，重新计算 duration
   */
  private emitUpdate(direction: "left" | "right" | "both") {
    let start = this.task.startTime!.clone();
    let end = this.task.endTime!.clone();
    if (direction !== "right") {
      start = this.context.store.getTimeAxis().getTimeByLeft(this.slider.x());
    }
    if (direction !== "left") {
      end = this.context.store
        .getTimeAxis()
        .getTimeByLeft(this.slider.x() + this.slider.width());
    }

    const unit = this.context.store.getTimeAxis().getCellUnit();

    // 按单位吸附分两种语义，共同点是吸附位移量而非绝对位置：
    // - 整体移动：吸附位移量而非绝对位置。任务起止可能不在单位网格上
    //   （如 8:00 起），直接 startOf 会抹掉相位：起始贴零、时长膨胀，回
    //   写后任务条重渲染到贴零位置，与 Konva 拖拽基准（鼠标位置）冲突，
    //   会在两个位置间反复横跳。改为将拖拽锚点平移整数个单位，相位与
    //   时长保持不变（主流组件的通用做法：移动保持任务形状，只换位置）
    // - 边缘缩放：被拖动边缘同样由锚点平移整数单位（8:00 的左缘停在
    //   8:00、20:00:59 的右缘停在 20:00:59）。吸附到绝对网格会先跳到
    //   0 点，从锚定边缘起算整数单位则会跳到次日同一时刻
    if (!!this.context.getOptions().bar.move.byUnit) {
      if (direction === "both") {
        const anchorStart = this.dragAnchorStart ?? start;
        const anchorEnd = this.dragAnchorEnd ?? end;
        const steps = Math.round(start.diff(anchorStart, unit, true));
        start = anchorStart.add(steps, unit);
        end = anchorEnd.add(steps, unit);
      } else if (direction === "left") {
        const anchor = this.dragAnchorStart ?? start;
        start = anchor.add(Math.round(start.diff(anchor, unit, true)), unit);
        // 相位吸附下的最小尺寸：起止各自停在相位节点上，步进是整数
        // 单位，最小跨度由相位间距决定（如 8:00~20:00:59 的任务最小
        // 保持 12 小时），不再强制 1 个整单位
        if (start.isSameOrAfter(end)) start = start.subtract(1, unit);
      } else {
        const anchor = this.dragAnchorEnd ?? end;
        end = anchor.add(Math.round(end.diff(anchor, unit, true)), unit);
        if (end.isSameOrBefore(start)) end = end.add(1, unit);
      }
    } else {
      // 自由缩放保底一个最小单位，写入前按时间再钳一次。结束时间
      // 落在尾单位最后一秒（含尾）时，最晚开始时间是该单位的起点
      // 而不是再退一个整单位，否则左缘缩到 1 格会被钳回 2 格
      const endAtUnitEnd = end
        .add(1, "second")
        .isSame(end.startOf(unit).add(1, unit));
      const minStart = endAtUnitEnd ? end.startOf(unit) : end.subtract(1, unit);
      if (direction === "left" && start.isAfter(minStart)) {
        start = minStart;
      } else if (direction === "right" && end.isBefore(start.add(1, unit))) {
        end = start.add(1, unit);
      }
    }

    if (
      !start?.isSame(this.task.startTime) ||
      !end?.isSame(this.task.endTime)
    ) {
      this.context.store
        .getDataManager()
        .updateTaskTime(this.task, start, end, direction, this.oldTasks);
    }
  }

  private handleDragStart(e: Konva.KonvaEventObject<MouseEvent>) {
    const stage = e.target.getStage();
    if (!stage) return;

    this.isDragging = true;
    this.oldTasks = [];
    this.dragAnchorStart = this.task.startTime?.clone();
    this.dragAnchorEnd = this.task.endTime?.clone();
    this.context.event.emit(EventName.SLIDER_DRAGGING, true);
    stage.container().style.cursor = "grabbing";

    const currentX = e.target.x();
    const cellWidth = this.context.store.getTimeAxis().getCellWidth();
    const standardValue = getStandardValue(currentX, cellWidth);
    this.dragDiffX = standardValue - currentX;

    this.handleMove(e, stage);
  }

  private handleDragMove(e: Konva.KonvaEventObject<MouseEvent>) {
    if (!this.isDragging) return;

    // 记录拖拽方向
    if (e.evt.movementX > 0) {
      if (this.draggingDirection !== 'right') {
        this.draggingDirection = "right";
        this.stopAutoScroll();
        this.stopAutoExpand();
      }
    } else if (e.evt.movementX < 0) {
      if (this.draggingDirection !== 'left') {
        this.draggingDirection = "left";
        this.stopAutoScroll();
        this.stopAutoExpand();
      }
    }

    const moveStep = !!this.context.getOptions().bar.move.byUnit;
    if (moveStep) {
      const currentX = e.target.x();
      const cellWidth = this.context.store.getTimeAxis().getCellWidth();
      const standardValue = getStandardValue(currentX, cellWidth);
      e.target.x(standardValue - this.dragDiffX);
    }

    // byUnit 吸附可能把位置推过相邻段边界（相位点越界），
    // 夹回边界保持静止，与 dragBoundFunc 的钳制结果一致。
    // 端侧段单侧无相邻段时该侧边界为 ±Infinity，通用 clamp 对
    // 非有限数有保护分支（会错误返回 min 或 0），须用 Math 直接夹取
    const fb = this.getForbidPixelBounds();
    if (fb) {
      e.target.x(Math.max(fb.minX, Math.min(fb.maxX, e.target.x())));
    }
  }

  private handleDragEnd(e: Konva.KonvaEventObject<MouseEvent>, direction?: "left" | "right" | "both") {
    this.stopAutoMove();
    this.stopAutoScroll();
    this.stopAutoExpand();
    this.isDragging = false;
    this.dragDiffX = 0;
    this.dragAnchorStart = undefined;
    this.dragAnchorEnd = undefined;
    this.draggingDirection = "none"; // 重置拖拽方向

    // 获取当前视图的坐标范围
    const stage = e.target.getStage();
    if (stage) {
      // 重新计算所有任务项是否在时间轴范围内
      const stageWidth = stage.width();
      const cellWidth = this.context.store.getTimeAxis().getCellWidth();
      const initSliderWidth = e.target.width();
      const initSliderLeft = e.target.x();
      const initSliderRight = initSliderLeft + initSliderWidth;
      const initSliderLeftDiffX = Math.max(0, -this.offsetX - initSliderLeft);
      const initSliderRightDiffX = Math.max(0, initSliderRight - (-this.offsetX + stageWidth));

      if (initSliderLeftDiffX > 0) {
        this.context.store.getTimeAxis().expand('left', Math.ceil(initSliderLeftDiffX / cellWidth));
        this.context.event.emit(EventName.CHART_OFFSET_CHANGE);
      } else if (initSliderRightDiffX > 0) {
        this.context.store.getTimeAxis().expand('right', Math.ceil(initSliderRightDiffX / cellWidth));
        this.context.event.emit(EventName.CHART_OFFSET_CHANGE);
      }
    }

    // 完成后更新一次数据，是数据可以匹配到工作日视图
    this.context.store.getDataManager().fitTaskTime(this.task, direction || 'both', this.oldTasks);

    // 抛出移动后的所有数据
    if (this.oldTasks.length > 0) {
      this.context.event.emit(
        EventName.TASK_DRAG_END,
        this.task,
        this.oldTasks
      );
      this.oldTasks = [];
    }

    // 判断当前鼠标是否在当前行，如果不在当前行，重置所有样式
    if (stage) {
      const mousePos = stage.getPointerPosition();

      if (mousePos) {
        const rowHeight = this.context.getOptions().row.height;
        const rowTop = this.y + this.offsetY;
        const rowBottom = rowTop + rowHeight;

        if (mousePos.y < rowTop || mousePos.y > rowBottom) {
          // 鼠标不在当前行，重置样式
          const shadowColor = this.unpackFunc(this.context.getOptions().bar.shadowColor) || "rgba(0, 0, 0, 0.2)";
          const shadowBlur = this.unpackFunc(this.context.getOptions().bar.shadowBlur) || 0;
          const shadowOffsetX = this.unpackFunc(this.context.getOptions().bar.shadowOffsetX) || 0;
          const shadowOffsetY = this.unpackFunc(this.context.getOptions().bar.shadowOffsetY) || 0;
          this.handleBarHighlight({
            shadowColor,
            shadowBlur,
            shadowOffsetX,
            shadowOffsetY
          });

          this.handleResizeHighlight(0);

          // 重置鼠标
          stage.container().style.cursor = "default";
        }
      }
    }


    this.context.event.emit(EventName.SLIDER_DRAGGING, false);
  }

  private handleMove(
    e: Konva.KonvaEventObject<MouseEvent>,
    stage: Konva.Stage
  ) {
    // 获取当前视图的坐标范围
    const stageWidth = stage.width();

    // 获取移动参数
    const dragLock = !!this.context.getOptions().bar.move.lock;
    const moveStep = !!this.context.getOptions().bar.move.byUnit;
    const cellWidth = this.context.store.getTimeAxis().getCellWidth();

    // 获取任务条初始状态
    const initSliderWidth = e.target.width();
    const initSliderLeft = e.target.x();
    const initSliderRight = initSliderLeft + initSliderWidth;
    const initSliderLeftDiffX = Math.max(0, -this.offsetX - initSliderLeft);
    const initSliderRightDiffX = Math.max(0, initSliderRight - (-this.offsetX + stageWidth));

    this.autoMoveTimer = window.setInterval(() => {
      // 获取当前任务条的属性
      const sliderWidth = e.target.width();
      const sliderLeft = e.target.x();
      const sliderRight = sliderLeft + sliderWidth;

      const viewportLeft = -this.offsetX; // 视图的左侧边界（绝对坐标）
      const viewportRight = viewportLeft + stageWidth; // 视图的右侧边界（绝对坐标）
      const totalWidth = this.context.store.getTimeAxis().getTotalWidth();

      // 判断是否触碰边界
      const isTouchingLeftEdge =
        sliderLeft <= viewportLeft + this.EDGE_THRESHOLD;
      const isTouchingRightEdge =
        sliderRight >= viewportRight - this.EDGE_THRESHOLD;

      // 优先根据移动方向判断边界
      if (this.draggingDirection === "left" && isTouchingLeftEdge) {
        if (viewportLeft <= 0) {
          e.target.x(-initSliderLeftDiffX); // 顶到最左边，直接贴边
          this.stopAutoScroll();
          if (!dragLock) {
            // 顶到最左边，继续滚动
            this.startAutoExpand("left", -initSliderLeftDiffX);
          }
        } else {
          // 向左滚动
          const step = moveStep ? -cellWidth : -this.SCROLL_STEP;
          this.startAutoScroll(
            step,
            moveStep,
            () => {
              e.target.x(e.target.x() + step);
            },
            () => e.target.x(e.target.x() - initSliderLeftDiffX)
          );
        }
      } else if (this.draggingDirection === "right" && isTouchingRightEdge) {
        if (viewportRight >= totalWidth) {
          // 顶到最右边，停止滚动
          e.target.x(totalWidth - sliderWidth + initSliderRightDiffX);
          this.stopAutoScroll();
          if (!dragLock) {
            // 顶到最右边，继续滚动
            this.startAutoExpand("right", 0, initSliderRightDiffX);
          }
        } else {
          // 向右滚动
          const step = moveStep ? cellWidth : this.SCROLL_STEP;
          this.startAutoScroll(step, moveStep, () => {
            e.target.x(e.target.x() + step);
          });
        }
      } else {
        // 普通移动（在视图内）或方向不匹配
        this.stopAutoExpand();
        this.stopAutoScroll();
      }

      // 自动滚动的位置补偿可能把段推过相邻段边界，夹回边界。
      // 端侧段单侧无相邻段时该侧边界为 ±Infinity，通用 clamp 对
      // 非有限数有保护分支（会错误返回 min 或 0），须用 Math 直接夹取
      const fb = this.getForbidPixelBounds();
      if (fb) {
        e.target.x(Math.max(fb.minX, Math.min(fb.maxX, e.target.x())));
      }

      this.emitUpdate("both");
    }, this.MOVE_INTERVAL);
  }

  // 左右操作拖拽
  private resizeMove(
    e: Konva.KonvaEventObject<MouseEvent>,
    direction: "left" | "right"
  ) {
    e.cancelBubble = true;

    const stage = e.target.getStage();
    if (!stage) return;
    this.isDragging = true;
    this.dragAnchorStart = this.task.startTime?.clone();
    this.dragAnchorEnd = this.task.endTime?.clone();
    this.context.event.emit(EventName.SLIDER_DRAGGING, true);

    let startX = stage.getPointerPosition()?.x || 0;
    const moveStep = !!this.context.getOptions().bar.move.byUnit;
    const cellWidth = this.context.store.getTimeAxis().getCellWidth();
    const dragLock = !!this.context.getOptions().bar.move.lock;
    const stageWidth = stage.width();

    // 缩放下限在时间轴上取值，按吸附模式分两种：
    // - 相位吸附（byUnit）：被拖动边缘只能停在锚点的整数单位平移点
    //   上，最早/最晚的有效相位点由锚点间距决定（如 8:00~20:00:59 的
    //   任务右缘最早退到 20:00:59、左缘最晚进到 8:00），像素下限与
    //   emitUpdate 的相位钳制一致，拖拽中视觉不会越过极值再弹回
    // - 自由缩放：整单位宽度差 1 秒像素达不到边界，下限向内退让 1
    //   秒的像素量，越界部分由 emitUpdate 按时间兜底
    const timeAxis = this.context.store.getTimeAxis();
    const unit = timeAxis.getCellUnit();
    const secondPx = cellWidth / (unit === "day" ? 86400 : 3600);
    let minLeftEdge: number;
    let minRightEdge: number;
    if (moveStep) {
      const anchorStart = this.dragAnchorStart ?? this.task.startTime!;
      const anchorEnd = this.dragAnchorEnd ?? this.task.endTime!;
      // 右缘最小：anchorEnd 向前退整数单位后仍需晚于 anchorStart
      const rightSteps = Math.ceil(anchorStart.diff(anchorEnd, unit, true) + 1e-9);
      // 左缘最大：anchorStart 向后推整数单位后仍需早于 anchorEnd
      const leftSteps = Math.floor(anchorEnd.diff(anchorStart, unit, true) - 1e-9);
      minRightEdge = timeAxis.getTimeLeft(anchorEnd.add(rightSteps, unit));
      minLeftEdge = timeAxis.getTimeLeft(anchorStart.add(leftSteps, unit));
    } else {
      minLeftEdge = timeAxis.getTimeLeft(this.task.endTime!.subtract(1, unit)) + secondPx;
      minRightEdge = timeAxis.getTimeLeft(this.task.startTime!.add(1, unit)) - secondPx;
    }

    // 像素比较容差：下限与拖拽可达位置（原始边缘 ± 整数格宽）数学上
    // 相等，但两条计算路径的浮点舍入不同，可能差 1ulp。无容差时“恰好
    // 到达最小相位点”会被判越界，右缘卡在一步之外（左缘因比较方向不
    // 同碰巧放行），整体移动后绝对像素变化又可能恢复，表现为时好时坏
    const pxTol = secondPx;

    // 移动时使用，贴边需要重置值
    let leftScrollDiff = 0;
    let rightScrollDiff = 0;

    this.autoMoveTimer = window.setInterval(() => {
      // 获取当前任务条的属性
      const sliderWidth = this.slider.width();
      const sliderLeft = this.slider.x(); // 任务条的绝对左侧位置
      const sliderRight = sliderLeft + sliderWidth; // 任务条的绝对右侧位置

      // 获取当前视图的坐标范围
      const viewportLeft = -this.offsetX; // 视图的左侧边界（绝对坐标）
      const viewportRight = viewportLeft + stageWidth; // 视图的右侧边界（绝对坐标）

      // 判断是否触碰边界
      const isTouchingLeftEdge =
        sliderLeft <= viewportLeft + this.EDGE_THRESHOLD;
      const isTouchingRightEdge =
        sliderRight >= viewportRight - this.EDGE_THRESHOLD;

      // 正常移动左侧，并且贴左侧边
      if (isTouchingLeftEdge && direction === "left") {
        if (viewportLeft <= 0) {
          this.slider.x(0); // 顶到最左边，直接贴边
          this.stopAutoScroll();
          if (!dragLock) {
            if (this.draggingDirection === "left") {
              // 顶到最左边，继续滚动
              this.startAutoExpand("left");
            } else {
              // 停止向左滚动
              this.stopAutoExpand();
            }
          }
        } else {
          if (this.draggingDirection === "left") {
            // 向左滚动
            const step = moveStep ? -cellWidth : -this.SCROLL_STEP;
            this.startAutoScroll(step, moveStep, () => {
              leftScrollDiff += step;
              this.slider.x(this.slider.x() + step);
            });
          } else {
            this.stopAutoScroll();
          }
        }

        this.emitUpdate("left");
      } else if (isTouchingRightEdge && direction === "right") {
        // 正常移动右侧，并且贴右侧边
        if (viewportRight >= this.context.store.getTimeAxis().getTotalWidth()) {
          // 顶到最右边，停止滚动
          this.slider.width(
            this.context.store.getTimeAxis().getTotalWidth() - this.slider.x()
          );
          this.stopAutoScroll();
          if (!dragLock) {
            // 顶到最右边，继续滚动
            if (this.draggingDirection === "right") {
              // 继续向右滚动
              this.startAutoExpand("right");
            } else {
              // 停止向右滚动
              this.stopAutoExpand();
            }
          }
        } else {
          if (this.draggingDirection === "right") {
            // 向右滚动
            const step = moveStep ? cellWidth : this.SCROLL_STEP;
            this.startAutoScroll(step, moveStep, () => {
              rightScrollDiff += step;
              this.slider.x(this.slider.x() + step);
            });
          } else {
            this.stopAutoScroll();
          }
        }

        this.emitUpdate("right");
      } else if (
        direction === "right" &&
        sliderLeft <= viewportLeft &&
        sliderRight <= viewportLeft + this.EDGE_THRESHOLD + cellWidth
      ) {
        // 右侧向左移动，且左侧超出左侧视图：滚动，但是移动的还是左侧
        const step = moveStep ? -cellWidth : -this.SCROLL_STEP;
        this.startAutoScroll(step, moveStep, () => {
          rightScrollDiff += step;
          const minWidth = minRightEdge - this.slider.x();
          this.slider.width(Math.max(this.slider.width(), minWidth));
          if (this.slider.width() > minWidth) {
            this.slider.x(this.slider.x() + step);
          }

          this.emitUpdate("right");
        });
      } else if (
        direction === "left" &&
        sliderRight >= viewportRight &&
        sliderLeft >= viewportRight - this.EDGE_THRESHOLD - cellWidth
      ) {
        // 左侧向右移动，且右侧超出右侧视图：滚动，但是移动的还是右侧
        const step = moveStep ? cellWidth : this.SCROLL_STEP;
        this.startAutoScroll(step, moveStep, () => {
          leftScrollDiff += step;
          const minWidth = this.slider.x() + this.slider.width() - minLeftEdge;
          this.slider.width(Math.max(this.slider.width(), minWidth));
          if (this.slider.width() > minWidth) {
            this.slider.x(this.slider.x() + step);
          }

          this.emitUpdate("left");
        });
      } else {
        // 普通移动（在视图内）
        this.stopAutoExpand();
        this.stopAutoScroll();
      }
    }, this.MOVE_INTERVAL);

    let lastX: undefined | number = undefined;
    const targetStartX = this.slider.x();
    const targetStartWidth = this.slider.width();
    const handleMouseMove = (e: MouseEvent) => {
      // 记录拖拽方向
      if (e.movementX > 0) {
        this.draggingDirection = "right";
      } else if (e.movementX < 0) {
        this.draggingDirection = "left";
      }

      const currentX = Math.max(stage.getPointerPosition()?.x || 0, 0);
      let diffX = currentX - startX;
      if (moveStep) {
        diffX = getStandardValue(diffX, cellWidth);
      }

      if (lastX === undefined || lastX !== diffX) {
        // forbid 策略：缩放边缘不能越过相邻段边界（判定基准为当前
        // 任务时间，与数据层夹取一致）
        const nb = this.getForbidNeighborBounds();
        if (direction === "left") {
          // 左缘最晚顶到结束时间前一个单位
          if (targetStartX + diffX + leftScrollDiff <= minLeftEdge + pxTol) {
            if (currentX < stageWidth - this.EDGE_THRESHOLD) {
              let newX = targetStartX + diffX + leftScrollDiff;
              if (nb?.left) {
                const forbidX = timeAxis.getTimeLeft(nb.left);
                if (newX < forbidX) newX = forbidX;
              }
              // 右缘固定（targetStartX + targetStartWidth），宽度随左缘收缩
              this.slider.width(targetStartWidth - (newX - targetStartX));
              this.slider.x(newX);
              this.emitUpdate("left");
            }
          }
        } else {
          // 右缘最早顶到开始时间后一个单位
          if (targetStartX + targetStartWidth + diffX + rightScrollDiff >= minRightEdge - pxTol) {
            if (currentX > this.EDGE_THRESHOLD) {
              let newRight = targetStartX + targetStartWidth + diffX + rightScrollDiff;
              if (nb?.right) {
                const forbidX = timeAxis.getTimeLeft(nb.right);
                if (newRight > forbidX) newRight = forbidX;
              }
              this.slider.width(newRight - this.slider.x());
              this.emitUpdate("right");
            }
          }
        }
        lastX = diffX;
      }
    };

    const handleMouseUp = () => {
      this.handleDragEnd(e, direction);

      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  }

  // 开始自动扩展
  private startAutoExpand(direction: "left" | "right", diffLeft = 0, diffRight = 0) {
    if (this.autoExpandTimer) return;

    const timeAxis = this.context.store.getTimeAxis();
    this.autoExpandTimer = window.setInterval(() => {
      timeAxis.expand(direction, 1);
      this.context.event.emit(EventName.CHART_OFFSET_CHANGE);

      if (direction === "left") {
        this.slider.x(diffLeft); // 向左时，每次移动后任务条会刷新到第二格。手动贴边，触发继续移动
      } else {
        // 向右不会有问题
      }
    }, this.AUTO_EXPAND_INTERVAL);
  }

  // 开始自动滚动
  private startAutoScroll(offsetX: number, moveStep: boolean, cb?: () => void, once?: () => void) {
    if (this.autoScrollTimer) return;

    const scrollbar = this.context.getScrollbar();
    if (!scrollbar) return;

    if (once) {
      once?.();
    }

    this.autoScrollTimer = window.setInterval(
      () => {
        const pos = scrollbar.getScrollPosition();
        scrollbar.scrollTo({ x: pos.x + offsetX, y: pos.y }, "drag");
        cb?.();
      },
      moveStep ? 300 : this.MOVE_INTERVAL
    );
  }

  // 停止自动移动
  private stopAutoMove() {
    if (this.autoMoveTimer) {
      clearInterval(this.autoMoveTimer);
      this.autoMoveTimer = null;
    }
  }

  // 停止自动滚动
  private stopAutoScroll() {
    if (this.autoScrollTimer) {
      clearInterval(this.autoScrollTimer);
      this.autoScrollTimer = null;
    }
  }

  // 停止自动扩展
  private stopAutoExpand() {
    if (this.autoExpandTimer) {
      clearInterval(this.autoExpandTimer);
      this.autoExpandTimer = null;
    }
  }

  // 鼠标进入
  private handleMouseEnter() {
    this.handleResizeHighlight(1);
  }

  // 鼠标离开
  private handleMouseLeave() {
    if (this.isDragging) return;
    this.handleResizeHighlight(0);
  }

  // 拖拽块的高亮动画
  private handleResizeHighlight(opacity: number) {
    if (this.leftHandleGroup) {
      new Konva.Tween({
        node: this.leftHandleGroup,
        opacity,
        duration: 0.2
      }).play();
    }
    if (this.rightHandleGroup) {
      new Konva.Tween({
        node: this.rightHandleGroup,
        opacity,
        duration: 0.2
      }).play();
    }
  }

  /** 鼠标移入高亮 */
  private handleBarHighlight(attrs: Omit<TweenConfig, 'node'>) {
    if (this.sliderBar) {
      new Konva.Tween({
        ...attrs,
        node: this.sliderBar,
        duration: 0.2
      }).play();
    }
  }

  /** 闪烁 */
  private handleBarBlink() {
    if (!this.sliderGroup) return;

    const originalOpacity = this.sliderGroup.opacity();
    const blinkDuration = 500; // 每次闪烁持续时间（毫秒）
    const blinkCount = 2; // 闪烁次数
    const totalDuration = blinkDuration * blinkCount;

    const anim = new Konva.Animation((frame) => {
      if (!this.sliderGroup || !frame) return;

      const elapsed = frame.time;

      // 超过总时长，停止动画并恢复原状
      if (elapsed >= totalDuration) {
        this.sliderGroup.opacity(originalOpacity);
        anim.stop();
        return;
      }

      // 计算当前在第几次闪烁中
      const currentBlink = Math.floor(elapsed / blinkDuration);
      const blinkProgress = (elapsed % blinkDuration) / blinkDuration;

      // 每次闪烁的透明度变化：0 → 0.5 → 1（淡出→淡入）
      let opacity: number;
      if (blinkProgress < 0.5) {
        // 淡出阶段：从原始透明度到0
        opacity = originalOpacity * (1 - blinkProgress * 2);
      } else {
        // 淡入阶段：从0到原始透明度
        opacity = originalOpacity * ((blinkProgress - 0.5) * 2);
      }

      this.sliderGroup.opacity(Math.max(0, Math.min(originalOpacity, opacity)));
    }, this.sliderGroup.getLayer());

    anim.start();
  }

  /**
   * 销毁滑块，清理所有定时器和资源
   */
  public destroy(): void {
    this.stopAutoMove();
    this.stopAutoScroll();
    this.stopAutoExpand();

    if (this.slider) {
      this.slider.destroyChildren();
      this.slider.destroy();
    }
  }
}
