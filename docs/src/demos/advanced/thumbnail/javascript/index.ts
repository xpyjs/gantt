import { XGantt, dayjs } from "@xpyjs/gantt-core";
import "@xpyjs/gantt-core/style.css";
import "./style.css";

const ganttContainer = document.getElementById("gantt-container");
if (!ganttContainer) {
  throw new Error("Gantt container not found");
}

// 每个模块依次完成设计、开发、测试和验收，相邻模块错开一周启动。
const modules = ["首页", "搜索", "商品", "购物车", "订单", "支付", "物流", "售后"];
const stages = [
  { name: "交互设计", offset: 0, days: 3, color: "#7961d8" },
  { name: "接口开发", offset: 2, days: 5, color: "#148b85" },
  { name: "页面开发", offset: 3, days: 5, color: "#3480d6" },
  { name: "联调测试", offset: 8, days: 3, color: "#d67b26" },
  { name: "验收", offset: 12, days: 0, color: "#dc526c" }
];
const start = dayjs("2026-03-02");
const data = modules.flatMap((name, index) =>
  stages.map((stage, step) => {
    const date = start.add(index * 7 + stage.offset, "day");
    return {
      id: `${index}-${step}`,
      name: `${name} · ${stage.name}`,
      type: stage.days === 0 ? "milestone" : "task",
      startTime: date.format("YYYY-MM-DD"),
      endTime: date.add(stage.days, "day").format("YYYY-MM-DD"),
      color: stage.color
    };
  })
);

const gantt = new XGantt(ganttContainer, {
  data,
  locale: "zh",
  primaryColor: "#2563eb",
  table: { columns: [{ field: "name", label: "模块 · 任务", width: 146 }] },
  chart: { startTime: "2026-03-01", endTime: "2026-05-06" },
  bar: { backgroundColor: row => row.data.color, height: "58%" },
  milestone: { show: true, color: "#dc526c", size: 8 },
  resize: { enabled: true },
  row: { height: 32 },

  // 点击缩略图跳转，或按住高亮框拖动。聚焦后可用方向键微调。
  thumbnail: {
    backgroundColor: "#ffffff",
    borderColor: "#94a3b8",
    clickToNavigate: true,
    highlight: {
      backgroundColor: "rgba(37, 99, 235, 0.15)",
      borderColor: "#2563eb"
    },
    opacity: 1,
    position: "bottom-right",
    show: true,
    size: { height: 156, width: 216 }
  }
});

// 通过 update() 调整缩略图，无需重新创建甘特图。
const controls = document.getElementById("btn-container");
if (controls) {
  const toggle = document.createElement("button");
  const move = document.createElement("button");
  let show = true;
  let onRight = true;

  toggle.textContent = "隐藏缩略图";
  toggle.onclick = () => {
    show = !show;
    gantt.update({ thumbnail: { show } });
    toggle.textContent = show ? "隐藏缩略图" : "显示缩略图";
    move.disabled = !show;
  };

  move.textContent = "移到左下角";
  move.onclick = () => {
    onRight = !onRight;
    gantt.update({ thumbnail: { position: onRight ? "bottom-right" : "bottom-left" } });
    move.textContent = onRight ? "移到左下角" : "移到右下角";
  };
  controls.append(toggle, move);
}
