import{d as _,i as I,o as i,c as r,t as m,f,F as k,r as w,a as d,e as T,j as x,k as X,l as A,u as D,m as R,n as E,p as U,q as M,_ as O}from"./main-BLnvDueb.js";const b=70,G="  ",v=(t,p,l)=>{if(t===null)return"null";if(t===void 0)return"undefined";if(typeof t=="string")return`'${t}'`;if(["number","boolean","bigint"].includes(typeof t))return String(t);if(typeof t=="symbol")return t.toString();if(typeof t=="function"){const u=t.toString();return u.includes("[native code]")?`function ${t.name}() { [native code] }`:u}if(typeof t=="object"){if(l.has(t))return"'[Circular]'";l.add(t);const u=G.repeat(p),g=G.repeat(p+1);if(t instanceof Error)return l.delete(t),`new Error('${t.message}')`;if(t instanceof Date)return l.delete(t),`new Date('${t.toISOString()}')`;if(t instanceof RegExp)return l.delete(t),t.toString();let c;if(Array.isArray(t))if(t.length===0)c="[]";else{const s=t.map(a=>v(a,p+1,l)),n=`[${s.join(", ")}]`;c=n.length<=b?n:`[
${s.map(a=>`${g}${a}`).join(`,
`)}
${u}]`}else if(t instanceof Map)if(t.size===0)c="new Map()";else{const s=Array.from(t.entries()).map(([a,e])=>`[${v(a,p+1,l)}, ${v(e,p+1,l)}]`),n=`new Map([${s.join(", ")}])`;c=n.length<=b?n:`new Map([
${s.map(a=>`${g}${a}`).join(`,
`)}
${u}])`}else if(t instanceof Set)if(t.size===0)c="new Set()";else{const s=Array.from(t.values()).map(a=>v(a,p+1,l)),n=`new Set([${s.join(", ")}])`;c=n.length<=b?n:`new Set([
${s.map(a=>`${g}${a}`).join(`,
`)}
${u}])`}else{const s=Object.keys(t);if(s.length===0)c="{}";else{const n=s.map(e=>{const o=/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(e)?e:`'${e}'`,h=v(t[e],p+1,l);return{keyStr:o,valStr:h}}),a=`{ ${n.map(e=>`${e.keyStr}: ${e.valStr}`).join(", ")} }`;a.length<=b?c=a:c=`{
${n.map(o=>`${g}${o.keyStr}: ${o.valStr}`).join(`,
`)}
${u}}`}}return l.delete(t),c}return String(t)},$=(t,p)=>{const l=v(t,0,new Set);return p?l.split(`
`).map((u,g)=>g===0?u:p+u).join(`
`):l},S=[{id:1,name:"项目规划",startTime:"2025-01-01",endTime:"2025-01-15",progress:100},{id:2,name:"开发阶段",startTime:"2025-01-16",endTime:"2025-02-28",progress:45}],B=`import { XGantt } from '@xpyjs/gantt-core'

// 创建甘特图实例
const gantt = new XGantt({
  container: '#gantt-container',
  data: ${$(S,"  ")}
})`,F=`<template>
  <div>
    <XGanttVue :options="ganttOptions" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { XGanttVue } from '@xpyjs/gantt-vue'

const ganttOptions = ref({
  data: ${$(S,"  ")}
})
<\/script>`,L=`import React from 'react'
import { XGanttReact } from '@xpyjs/gantt-react'

function App() {
  const ganttOptions = {
    data: ${$(S,"    ")}
  }

  return (
    <div>
      <XGanttReact options={ganttOptions} />
    </div>
  )
}

export default App`,C={jsCode:B,vueCode:F,reactCode:L},N=`<!-- Vue 组件中使用 -->
<template>
  <div>
    <XGanttVue
      :options="ganttOptions"
      @select="handleSelect"
      @click:row="handleRowClick"
      @move="handleTaskMove"
      @create:link="handleCreateLink"
      @error="handleError"
    />
  </div>
</template>

<script setup>
import { reactive, onMounted } from 'vue'
import { XGanttVue } from '@xpyjs/gantt-vue'

const ganttOptions = reactive({
  data: [ // 初始化数据
    { id: 1, name: '任务1', start: '2023-10-01', end: '2023-10-05' },
    { id: 2, name: '任务2', start: '2023-10-03', end: '2023-10-07' }
  ],
  fields: {
    id: 'id',
    name: 'name',
    startTime: 'start',
    endTime: 'end'
  }
  // 其他配置...
})

const handleSelect = (data, checked, all) => {
  console.log('Vue: 选择事件', { data, checked, all })
}

const handleRowClick = (event, rowData) => {
  console.log('Vue: 行点击', { event, rowData })
}

const handleTaskMove = (data) => {
  console.log('Vue: 任务移动', data)
}

const handleCreateLink = (linkData) => {
  console.log('Vue: 创建依赖', linkData)
}

const handleError = (error) => {
  console.error('Vue: 错误处理', error)
}
<\/script>`,V=`// React 组件中使用
import React, { useRef, useEffect, useState } from 'react';
import { XGanttReact } from '@xpyjs/gantt-react'

const GanttComponent = () => {
  const [ganttOptions, setGanttOptions] = useState({
    data: [
      { id: 1, name: '任务1', start: '2023-10-01', end: '2023-10-05' },
      { id: 2, name: '任务2', start: '2023-10-03', end: '2023-10-07' }
    ],
    fields: {
      id: 'id',
      name: 'name',
      startTime: 'start',
      endTime: 'end'
    }
  });

  const handleSelect = (data, checked, all) => {
    console.log('React: 选择事件', { data, checked, all });
  };

  const handleRowClick = (event, rowData) => {
    console.log('React: 行点击', { event, rowData });
  };

  const handleTaskMove = (data) => {
    console.log('React: 任务移动', data);
  };

  const handleCreateLink = (linkData) => {
    console.log('React: 创建依赖', linkData);
  };

  const handleError = (error) => {
    console.error('React: 错误处理', error);
  };

  return (
    <XGanttReact
      options={ganttOptions}
      onSelect={handleSelect}
      onClickRow={handleRowClick}
      onMove={handleTaskMove}
      onCreateLink={handleCreateLink}
      onError={handleError}
    />
  );
};

export default GanttComponent;`,P=`// Angular 中使用。使用原生组件来实现
import { Component, OnInit, OnDestroy, ElementRef, ViewChild } from '@angular/core';
import { XGantt } from '@xpyjs/gantt-core';

@Component({
  selector: 'app-gantt-events',
  template: \`
    <div class="gantt-container">
      <h3>Angular 甘特图示例</h3>
      <div #ganttContainer class="gantt-chart"></div>
    </div>
  \`,
  styles: [\`
    .gantt-container {
      padding: 20px;
    }
    .gantt-chart {
      width: 100%;
      height: 400px;
      border: 1px solid #ddd;
    }
  \`]
})

export class GanttComponent implements OnInit, OnDestroy {
  @ViewChild('ganttContainer', { static: true }) ganttContainer!: ElementRef;

  private gantt!: XGantt;

  // 示例数据
  private ganttData = [
    { id: 1, name: '任务1', startTime: '2024-01-01', endTime: '2024-01-05' },
    { id: 2, name: '任务2', startTime: '2024-01-06', endTime: '2024-01-15' }
  ];

  ngOnInit(): void {
    this.initGantt();
    this.setupEvents();
  }

  ngOnDestroy(): void {
    if (this.gantt) {
      this.gantt.destroy?.();
    }
  }

  private initGantt(): void {
    const container = this.ganttContainer.nativeElement;

    this.gantt = new XGantt(container, {
      data: this.ganttData,
      // 其他配置...
    });
  }

  private setupEvents(): void {
    // 监听事件
    this.gantt.on('select', (data, checked, all) => {
      console.log('Angular: 选择事件', { data, checked, all });
    });

    this.gantt.on('click:row', (event, rowData) => {
      console.log('Angular: 行点击', { event, rowData });
    });

    this.gantt.on('move', (data) => {
      console.log('Angular: 任务移动', data);
    });

    this.gantt.on('create:link', (linkData) => {
      console.log('Angular: 创建依赖', linkData);
    });

    this.gantt.on('error', (error) => {
      console.error('Angular: 错误处理', error);
    });
  }
}
`,y={vueCode:N,reactCode:V,angularCode:P},j=[{id:"quick-start",title:"快速入门",sections:[{id:"installation",title:"安装",description:"XGantt 支持多种安装方式，你可以根据项目需求选择合适的包。",subsections:[{title:"核心包",code:[{framework:"vue",code:"npm install @xpyjs/gantt-vue",language:"bash"},{framework:"react",code:"npm install @xpyjs/gantt-react",language:"bash"},{framework:"javascript",code:"npm install @xpyjs/gantt-core",language:"bash"}]}]},{id:"basic-usage",title:"基础用法",description:"以下是不同框架下的基础使用方法：",code:[{framework:"vue",code:C.vueCode,language:"vue"},{framework:"react",code:C.reactCode,language:"tsx"},{framework:"javascript",code:C.jsCode,language:"javascript"}],customContent:'这样在浏览器中就可以看到效果了。想要实践一下，去 <a href="/demo/basic/simple">演示广场</a> 试试吧。'},{id:"data-structure",title:"数据结构",description:"数据结构应当保证有唯一 id。如果需要展示时间进度等信息，需要添加对应字段。这些字段都可以通过 fields 来自定义。",subsections:[{title:"基础数据结构",code:[{framework:"javascript",code:`const data = [
  {
    id: '1',                    // 唯一标识
    name: '项目规划',            // 任务名称
    startTime: '2025-01-01',    // 开始时间
    endTime: '2025-01-15',      // 结束时间
    progress: 80,               // 进度百分比
    children: [                 // 子任务
      {
        id: '1-1',
        name: '需求分析',
        startTime: '2025-01-01',
        endTime: '2025-01-05',
        progress: 100
      }
    ]
  }
]`,language:"javascript"}]}]},{id:"configuration",title:"配置选项",description:"XGantt 提供了丰富的配置选项来定制甘特图的外观和行为。",customContent:'可以参考 <a href="/api">API Reference</a> 查看详细配置。',subsections:[{table:{headers:["属性","类型","默认值","说明"],rows:[{property:"primaryColor",type:"String",default:'"#eca710"',description:"主色调"},{property:"unit",type:"String",default:'"day"',description:"时间刻度单位"},{property:"scaleUnit",type:"ScaleUnit",default:"undefined",description:"自定义时间轴刻度配置"},{property:"width",type:"Number",default:"undefined",description:"甘特图宽度"},{property:"height",type:"Number",default:"undefined",description:"甘特图高度"}]}}]}]},{id:"core-concepts",title:"核心概念",sections:[{id:"table",title:"表格",description:"表格是甘特图的重要组成部分，它在整个视图的左侧，用于展示任务的重要信息。",subsections:[{customContent:'<img src="/tutorials-table.png" />'},{code:[{framework:"javascript",code:`const options = {
  table: {
    columns: [
      { label: "Name", width: 150, field: "name" },
      {
        label: "时间",
        children: [    // 通过 children 配置，支持多行表头
          { label: "Start Date", width: 100, field: "startTime" },
          { label: "End Date", width: 100, field: "endTime" }
        ]
      },
      { label: "进度", field: "progress" }
    ]
  }
}`,language:"javascript"}]}],customContent:'完整表格配置可以参考 <a href="/api/options#table">Table API</a>'},{id:"time-axis",title:"时间轴",description:"时间轴是甘特图的核心概念，用于可视化任务的用时、进度等重要指标。 XGantt 支持多种时间单位和自定义格式。",subsections:[{customContent:'<img src="/tutorials-axis.png" />'},{title:"时间单位",list:["`hour` - 小时","`day` - 天（默认）","`week` - 周","`month` - 月","`quarter` - 季度"]},{code:[{framework:"javascript",code:`const options = {
  unit: 'week',                    // 设置时间单位为周
  chart: {                         // chart 字段可以对时间轴区域进行各种配置
    cellWidth: 30
  }
}`,language:"javascript"}]},{title:"自定义时间轴（scaleUnit）",description:"从 v0.1.0 开始，XGantt 支持通过 scaleUnit 配置自定义多层表头，可以灵活组合任意时间单位和步长，实现更精细的时间轴控制。"},{title:"与 unit 的关系",list:["**`unit`** 是简单模式，只需指定一个单位即可自动生成两层表头","**`scaleUnit`** 是高级模式，可自定义 N 层表头，每层独立配置单位、步长、格式化、行高等","两者**互斥**：配置了 `scaleUnit` 后，`unit` 将被忽略","已有的 `unit` 配置**无需修改**，`scaleUnit` 为新增能力，完全向后兼容","如果可以，建议优先使用 `scaleUnit` 进行更灵活的时间轴配置"]},{title:"基础用法",description:"scaleUnit 接收一个数组，从上（粗粒度）到下（细粒度）排列。每项可配置 unit、step、format 等属性。",code:[{framework:"javascript",code:`const options = {
  // 两层表头：上层按周，下层按天
  scaleUnit: [
    { unit: 'week', step: 1, format: 'YYYY 第ww周' },
    { unit: 'day', step: 1, format: 'DD' }
  ]
}`,language:"javascript"}]},{title:"三层表头 + 自定义步长与行高",description:"下面的示例展示了三层表头配置：月 → 日 → 8小时。底层每格 40px（8小时），月层行高固定 30px，其余两层自动平分。",code:[{framework:"javascript",code:`const options = {
  scaleUnit: [
    {
      unit: 'month',
      step: 1,
      format: 'YYYY年MM月',
      height: 30                         // 固定月层行高为 30px
    },
    {
      unit: 'day',
      step: 1,
      format: 'MM-DD ddd'               // 未指定 height，自动平分剩余空间
    },
    {
      unit: 'hour',
      step: 8,                           // 每格 8 小时
      format: 'HH:mm',
      cellWidth: 40                      // 每格宽度 40px（仅底层允许设置）
    }
  ]
}`,language:"javascript"}]},{description:"渲染效果如下图，三层表头各层独立控制，拖拽扩展时表头保持稳定不偏移："},{customContent:'<img src="/tutorials-scale-unit.png" />'},{title:"配置要点",list:["**`cellWidth`** 仅允许在数组最后一项（底层 scale）设置，非底层的宽度由其包含的底层 cell 数量自动计算","**`height`** 可为每层单独指定行高（最小 20px），未指定的层自动平分 `header.height` 剩余空间","**`step`** 控制每格合并几个 unit，如 `step: 8, unit: 'hour'` 表示每格 8 小时","当所有层 height 之和超过 `header.height` 时，表头高度会自动扩展"]}],customContent:'完整时间轴的图表区域配置可以参考 <a href="/api/options#chart">Chart API</a>，自定义时间轴配置可参考 <a href="/api/options#scaleUnit">scaleUnit API</a> 和 <a href="/api/types#ScaleUnit">ScaleUnit 类型定义</a>'},{id:"task-bars",title:"任务条",description:"任务条是甘特图中 显示/操作 任务时间范围和进度的可视化元素。只要当前任务数据中包含起止时间，那么默认就会渲染对应的任务条。甘特图中的所有操作都是基于任务条的，所以它是甘特图的核心内容。",code:[{framework:"javascript",code:`const options = {
  bar: {
    height: 20,                     // 任务条高度
    backgroundColor: '#007acc',     // 背景颜色
    color: '#fff',                  // 文字颜色
    radius: 4,                      // 圆角半径
    move: {
      enabled: true,                // 是否允许拖拽
      byUnit: true                  // 是否按时间单位拖拽
    },
    progress: {
      show: true,                   // 是否显示进度
      backgroundColor: '#40a9ff'    // 进度条颜色
    }
  }
}`,language:"javascript"}],customContent:'完整任务条配置可以参考 <a href="/api/options#bar">Bar API</a>'},{id:"task-milestone",title:"里程碑",description:"里程碑是甘特图中一个特殊任务节点。它通常用于标记重要的时间节点或事件。里程碑没有持续时间，通常只显示一个点或图标。在 XGantt 中，里程碑默认情况下是使用一个菱形块来展示。",subsections:[{description:"里程碑本身也是一条 task 数据，可以通过数据中 type 字段设置为 `milestone` 来实现。"},{customContent:'<img src="/tutorials-milestone.png" />'},{code:[{framework:"javascript",code:`const options = {
  bar: {
    height: 20,
    backgroundColor: '#007acc',
    color: '#fff',
    radius: 4,
    move: {
      enabled: true,
      byUnit: true
    }
  },
  milestone: {
    show: true,             // 允许显示里程碑
    size: 10,               // 里程碑图标大小
    color: 'red',         // 自定义里程碑图标颜色
    border: {
      width: 1              // 设置里程碑图标边框
    },
    label: {
      show: true,           // 允许里程碑显示一个标签
      text: '测试标签',       // 标签内容
    }
  }
}`,language:"javascript"}]}]},{id:"task-summary",title:"汇总集合",description:"汇总集合是甘特图中对多个或多组任务进行汇总查阅的特殊任务。它通常不包含具体任务信息，而是把所有子项的任务时间框选起来，提高可视化效果。",subsections:[{description:"汇总集合本身也是一条 task 数据，可以通过数据中 type 字段设置为 `summary` 来实现。"},{description:"汇总集合通常使用一个类似括号的形状将子项时间框选起来。它默认不支持自身的移动，但可以通过配置进行调整。"},{description:"当汇总集合的任务被折叠收起时，它会展示成一个普通任务条的形状。"},{customContent:'<img src="/tutorials-summary.png" />'},{code:[{framework:"javascript",code:`const options = {
  summary: {
    show: true
  },
}`,language:"javascript"}]}]},{id:"baselines",title:"基线",description:"基线是时间可视化中非常重要的一个概念和实现方式。它可以与实际时间进行非常之观的可视化对比，从而高效的看到哪一个任务滞后，进而可以调整工作进度。",subsections:[{description:"XGantt基线功能支持：",list:["多条基线","基线对比","指定对比","基线高亮","指定高亮","对比指示器"],customContent:'<img src="/tutorials-baseline.png" />'},{description:"XGantt 提供了丰富的基线配置，包括但不限于形式、位置、颜色等，最大限度地让用户自定义出不同的效果。"},{code:[{framework:"javascript",code:`const options = {
  baselines: {
    show: true,
    offset: 0,
    backgroundColor: '#999',
    data: [
      {
        id: "baseline1",
        taskId: "1",
        startTime: "2025-01-01",
        endTime: "2025-01-15",
        name: "Baseline 1",
        highlight: false        // 该条内容不用高亮对比显示
      },
      {
        id: "baseline1-1",
        taskId: "1",            // taskId 相同时，可以在同一行显示多个基线
        startTime: "2025-01-16",
        endTime: "2025-01-18",
        name: "Baseline 1-1",
        target: true            // 使用该条数据与任务时间进行对比
      },
      {
        id: "baseline2",
        taskId: "2",
        startTime: "2025-01-16",
        endTime: "2025-01-28",
        name: "Baseline 2"
      },
      {
        id: "baseline3",
        taskId: "1-1",
        startTime: "2025-01-01",
        endTime: "2025-01-04",
        name: "Baseline 3"
      }
    ],
    label: {
      show: true,
      position: 'left'
    },
    compare: {
      enabled: true,
      indicator: {
        show: true,
        ahead: {
          opacity: 0.5,
          text: (diff, row) => \`领先 \${diff} 天\`
        },
        delayed: {
          text: (diff, row) => {
            return \`超期 \${-diff} 天\`;
          }
        },
      }
    }
  }
}`,language:"javascript"}]},{customContent:'完整基线配置可以参考 <a href="/api/options#baselines">Baselines API</a>'}]},{id:"dependencies",title:"依赖关系",description:"XGantt 支持任务之间的依赖关系，包括创建、编辑和删除依赖线。",subsections:[{description:"现在的 XGantt 支持更多依赖关系：",list:["`FS` - 完成-开始（默认）","`FF` - 完成-完成","`SS` - 开始-开始","`SF` - 开始-完成"],customContent:'<img src="/tutorials-link.png" />'},{description:"它们分别对应任务条的 左侧(开始)、右侧(完成) 的连线方式。"},{code:[{framework:"javascript",code:`const options = {
  links: {
    data: [
      {
        id: 'link1',
        from: '1',                // 起始任务ID
        to: '2',                  // 目标任务ID
        type: 'FS'                // 依赖类型：FS, FF, SS, SF
      }
    ],
    show: true,                   // 是否显示依赖线
    create: {
      enabled: true,              // 是否允许创建依赖
      mode: 'hover'               // 启用创建，则可以配置连接点的展示方式。 hover | always
    }
  }
}`,language:"javascript"}]},{customContent:'完整关连线配置可以参考 <a href="/api/options#links">Links API</a>'},{title:"依赖关系的使用",description:"依赖关系线的使用，需要配置、事件配合"},{description:"1、加载数据，并进行相关设置"},{code:[{framework:"javascript",language:"javascript",code:` const links = [
  { from: "1", to: "2", index: "111" },
  { from: "3", to: "4", index: "222", color: "green", type: "SF" },
  { from: "2-1", to: "2-2", index: "333", color: "red" },
  { from: "3-3", to: "3-1", index: "444", color: "#123" },
  { from: "3-3", to: "3-2", index: "555", type: "SF" },
  { from: "2-1", to: "3-1", index: "666", gap: 10 }
];

const options = {
  links: {
    show: true,                 // 显示依赖线，默认不展示
    data: links,                // 配置默认数据
    key: "index",               // 需要指定数据中的唯一标识的字段
    create: {                   // 配置创建属性
      enabled: true,
      mode: "always",
      to: row => {              // 创建结束点的控制
        // 只允许一级任务可以创建结束点
        return row.level === 1;
      },
      from: row => {            // 创建起始点的控制
        // 一级任务只能以结束时间（右侧）为起始点，其他层级任务只能以开始时间（左侧）为起始点
        return row.level === 1 ? "F" : "S";
      }
    }
  }
}`}]},{description:"2、配置好所有属性，通过事件可以进行控制。"},{code:[{framework:"javascript",language:"javascript",code:`// 更新关连线
gantt.on("update:link", link => {
  const index = links.findIndex(l => l.index === link.index);
  if (index !== -1) {
    links.splice(index, 1, link);
  }
});

// 添加连线
gantt.on("create:link", link => {
  links.push({ ...link, index: \`\${Date.now()}\` });   // 需要保证每一个添加的依赖关系都有唯一字段值
});

// 选中连线
gantt.on("select:link", (add, cancel, all) => {
  if (add?.index === "555") {
    links.splice(links.findIndex(l => l.index === add.index), 1);  // 模拟选中删除
  }
});`}]},{description:"操作完关连线，不需要做额外的操作，界面会自动更新。如果在操作方法中使用了异步方法或者其他影响执行的操作，为保证数据的准确，请手动更新界面。"},{title:"依赖关系的性能问题",customContent:'<code>XGantt</code> 内部使用了 <code>Konva</code> 库进行渲染，当绘制大量依赖关系时，会出现页面卡顿现象，这是因为 <code>Konva</code> 在处理虚线时，会计算大量位置关系，尤其是像我们的依赖关系这样的多段折线。<div style="margin-top: 12px;">● 如果您的项目需要大量连线，我们十分建议您使用实线，这样会大幅度提升性能。</div><div>● 如果您确实需要使用虚线，可以尝试设置为 [5, 5] 这样的等宽值，它会相应的减少一些计算量。</div><div>● 当然，您还可以尝试使用更细的线条，这样也会对性能优化有很大帮助。</div>'}]},{id:"events",title:"事件交互",description:"XGantt 提供了完整的事件交互功能，基本可以满足大部分使用场景。",code:[{framework:"vue",code:`<XGanttVue
  :options="options"
  @move="onTaskMove"
  @select="onTaskSelect"
  @click:row="onRowClick"
  @create:link="onLinkCreate"
/>`,language:"vue"},{framework:"react",code:`// React 事件需要使用首字母大写拼接
<XGanttReact
  options={options}
  onMove={handleTaskMove}
  onSelect={handleTaskSelect}
  onClickRow={handleRowClick}
  onCreateLink={handleLinkCreate}
/>`,language:"tsx"},{framework:"javascript",code:`// 原生 JavaScript 事件监听
gantt.on('move', (data) => {
  console.log('任务移动:', data);
});

gantt.on('select', (data) => {
  console.log('任务选择:', data);
});

gantt.on('click:row', (data) => {
  console.log('行点击:', data);
});

gantt.on('create:link', (data) => {
  console.log('创建依赖:', data);
});`,language:"javascript"}],customContent:'完整的事件可以参考 <a href="/api/events">Event API</a>'}]},{id:"advanced-features",title:"高级功能",sections:[{id:"split-tasks",title:"单行多任务",description:"单行多任务（split）允许把一个任务的多个时间段（段，segment）渲染在同一行中，而不是展开为树形的多行。适用于施工排期、轮班计划等同一责任人在时间上断续推进的场景。",subsections:[{description:"开启 split 后，数据中 split 字段为真值的任务，其直接子级将作为段内联渲染在同一行：",list:["父任务无需提供起止时间，由所有段的最早开始与最晚结束自动派生（包络）","表格中 split 行不出现展开箭头，展开相关配置对其无效","未标记 split 的父任务保持普通树形展开语义，可与 split 任务共存","段与段、段与普通任务或里程碑之间均可建立依赖线，基线也可指向段"]},{description:"生效条件为：任务类型为普通 task、存在直接子级且无更深层级。字段名可通过 fields.split 自定义。",code:[{framework:"javascript",code:`const options = {
  split: {
    enabled: true,        // 全局开关，可运行时通过 update() 切换
    overlap: "merge"      // 段重叠策略：free / forbid / merge
  },
  data: [
    {
      id: "p1",
      name: "装修施工",
      split: true,         // 仅需一个真值标记
      children: [
        // 以下三段将渲染在同一行
        { id: "p1-s1", name: "水电改造", start: "2026-07-20", end: "2026-07-25", progress: 100 },
        { id: "p1-s2", name: "瓦工进场", start: "2026-08-03", end: "2026-08-08", progress: 60 },
        { id: "p1-s3", name: "木工收尾", start: "2026-08-17", end: "2026-08-20", progress: 0 }
      ]
    }
  ]
}`,language:"javascript"}]},{description:"段的重叠策略（split.overlap）决定拖拽/缩放时段之间发生接触或交叠时的行为：free 不做约束；forbid 禁止交叠，交互被相邻段边界夹取；merge 在段接触时自动合并为一个段。"},{description:"merge 策略合并段时，指向被合并段的连线会重定向到保留段，自连、重复、成环的连线被移除。这些连线变更通过 update:link（携带 link 与 old 新旧数据）和 delete:link（携带被删连线）两个标准事件逐条抛出，可直接用于实现撤销。任务时间的变化则由 move 事件携带 { row, old }[] 数据提供。"},{customContent:'完整配置与事件说明可以参考 <a href="/api/options#split">Split API</a>，可运行的完整示例见 <a href="/demo/advanced/split-segment">单行多任务 Demo</a>'}]},{id:"custom-table",title:"定制表格",description:"表格支持丰富的自定义配置，包括多行表头、表格内容、以及自定义渲染等。",subsections:[{code:[{framework:"javascript",code:`const options = {
  table: {
    align: "left",           // 表格内容对齐方式
    ellipsis: true,          // 是否启用省略号
    columns: [               // 表格列配置
      {
        label: "Name",
        width: 150,
        field: "name",       // 字段键值，支持 \`.\` 操作符取对象值
        merge: (value, data, colIndex, level) => {     // 合并单元格逻辑
          if (value === "Task 1") return { col: 3, row: 1 };   // 返回大于 1 的值，进行合并
          if (value === "Subtask 1") return { col: 3, row: 2 };
        },
        align: "left",       // 当前列的对齐方式，优先级高于 table 的 align 字段
        customStyle: {       // 自定义样式，与 style 合并
          display: "flex",
          "align-items": "center"
        },
        render: row => {     // 自定义渲染表格内容
          return row.level === 1
            ? row.data.name
            : \`<div style="color: red">\${row.data.name}</div>\`;
        }
      },
      {
        label: "时间",
        children: [
          { label: "Start Date", width: 100, field: "startDate" },
          { label: "End Date", width: 100, field: "endDate" }
        ]
      },
      {
        label: "其他",
        children: [
          { label: "Field1", width: 60, field: "field1" },
          {
            label: "二级菜单",
            children: [
              {
                label: "Field2",
                width: 80,
                field: "field2",
                ellipsis: false     // 单独设置某一列的省略号
              },
              {
                label: "Field3",
                width: 50,
                field: "field3",
                align: "right",
                headerAlign: "left"
              }
            ]
          }
        ]
      }
    ]
  }
}`,language:"javascript"}]},{description:"渲染的内容如下图，可以看到多级表头，合并的行列，以及自定义的表格内容："},{customContent:'<img src="/tutorials-custom-table.png" />'}]},{id:"custom-chart",title:"定制时间轴",description:"时间轴支持丰富的自定义配置，包括颜色、样式等。",subsections:[{code:[{framework:"javascript",code:`const options = {
  primaryColor: '#007acc',                  // 主色调
  chart: {
    startTime: '2025-01-01',                // 强制固定时间轴的起始时间
    headerCellFormat: (date, unit) => {
      return dayjs(date).format('DD号');    // 自定义时间轴下层表头内容
    }
  },
  locale: 'zh',                             // 设置语言环境
  header: {
    fontSize: 16,                           // 设置表头字体大小。表格与时间轴共享此设置
  },
  row: {
    backgroundColor: [                      // 设置行背景色
      '#f0f0f0',
      '#ffffff'
    ],
    hover: {
      opacity: 0.4,                         // 鼠标悬停时的透明度
      backgroundColor: '#959595'            // 鼠标悬停时的背景色
    },
    select: {
      backgroundColor: '#007acc',           // 选中行的背景色
      opacity: 0.4                          // 选中行的文字颜色
    }
  },
  bar: {
    height: '40%',                          // 任务条高度。支持百分比，将按照行高计算
    field: 'name',                          // 任务条显示的字段
    align: 'center',                        // 任务条内容对齐方式
    fontSize: 12,                           // 任务条字体大小
    move: {
      enabled: row => row.level === 1,      // 只允许一级任务条拖拽
      lock: false,                          // 锁定在视图区域内拖动，无法超越时间轴范围
      byUnit: true,                         // 按时间单位拖拽。建议打开
      single: {
        left: true,                         // 允许左侧单独拖拽
        right: false                        // 禁止右侧单独拖拽
      },
      link: {                               // 配置拖拽时父子任务的联动方式
        child: "scale",                     // 子任务条以缩放的方式伸缩
        parent: "none"                      // 不受父任务的限制影响
      }
    }
  },
  weekend: {
    pattern: "stripe",                      // 配置周末区域的背景样式
    patternOptions: {
      color: '#007acc',                     // 条纹颜色
    }
  },
  today: {
    show: true,
    type: 'line'                            // 展示一条竖线，以当前时间为准  line | block
  },
  holiday: {
    show: true,                             // 显示假期区域
    holidays: [                             // 配置假期列表
      {
        date: '2025-05-05',
        backgroundColor: 'green',
        opacity: 0.1
      },
      {
        date: [                             // 假期支持对多个日期同时配置
          '2025-01-01',
          '2025-01-28',
          '2025-04-04',
          '2025-05-01',
          '2025-05-31',
          '2025-10-01'
        ],
        backgroundColor: 'red',
        opacity: 0.1
      }
    ]
  }
}`,language:"javascript"}]},{description:"渲染的内容如下图，可以看到表头、任务条、周末、假期等自定义后的显示效果："},{customContent:'<img src="/tutorials-custom-axis.png" />'}]},{id:"frameworks",title:"框架集成",description:"XGantt 可以很方便的集成到各种框架中。并且 XGantt 已经自带 vue 与 react 的框架",subsections:[{title:"Vue 集成",code:[{framework:"vue",language:"vue",code:y.vueCode},{framework:"react",language:"tsx",code:y.reactCode},{framework:"angular",language:"ts",code:y.angularCode}]}]},{id:"performance",title:"性能优化",description:"为了确保在大数据量下的流畅体验，XGantt 内置了多种性能优化策略。在多数情况，用户不用关心也不必担心性能问题，但是用户仍然可以通过编码使其更加优秀。",subsections:[{list:["**确保数据唯一键**：尽可能给每条数据添加唯一 ID，这会让 XGantt 处理数据更加高效","**只更新需要的内容**：尽可能不要每次全量更新 options，当数据没有变化时，不要传递它","**拖拽功能**：拖拽是一个耗时操作，非必要不开启，尽量启用按单位拖拽（byUnit）",'**依赖关系**：依赖关系是一个十分消耗性能的渲染功能，尽可能避免使用虚线绘制，具体可以查看 <a href="/tutorials#依赖关系的性能问题">依赖关系的性能问题</a>']}]},{id:"thumbnail",title:"缩略图导航",description:"当项目跨越多个月份或任务行数较多时，可以通过缩略图查看整体排期。高亮框对应主图当前可见的区域，滚动主图或切换时间单位时会同步更新。",subsections:[{description:"将 thumbnail.show 设为 true 即可在右下角显示缩略图。默认仅展示排期，鼠标仍可操作下方的主图。需要在缩略图中定位时，再开启 clickToNavigate。",customContent:`<img src="${new URL("/gantt/assets/screenshot-C8EcOmaK.png",import.meta.url).href}" alt="缩略图中的蓝色高亮框对应主图当前显示的任务和日期" />`,code:[{framework:"javascript",code:`const gantt = new XGantt(container, {
  data,
  thumbnail: {
    clickToNavigate: true,
    highlight: {
      backgroundColor: "rgba(37, 99, 235, 0.15)",
      borderColor: "#2563eb"
    },
    position: "bottom-right",
    show: true,
    size: { height: 160, width: 240 }
  }
})`,language:"javascript"}]},{list:["**快速定位**：点击缩略图中的目标位置，主图会尽量将该位置移到视口中心。","**拖动视口**：按住高亮框拖动，主图会跟随移动。在框外按下时，视口会先跳到按下的位置，再跟随拖动。","**键盘导航**：点击缩略图或按 `Tab` 使其获得焦点。上下方向键每次移动一行，左右方向键每次移动可视宽度的十分之一。按住 `Shift` 再按方向键可翻页。"]},{description:"如果缩略图挡住了正在查看的任务，可以通过 update() 切换位置或临时隐藏缩略图。",code:[{framework:"javascript",code:`// 移到左上角
gantt.update({ thumbnail: { position: "top-left" } })

// 隐藏缩略图，保留其他配置
gantt.update({ thumbnail: { show: false } })`,language:"javascript"}]},{customContent:'完整配置可以参考 <a href="/api/options#thumbnail">Thumbnail API</a>，可运行的完整示例见 <a href="/demo/advanced/thumbnail">缩略图导航 Demo</a>'}]}]}],z=()=>{const t=[];return j.forEach(p=>{t.push({id:p.id,title:p.title,sections:p.sections.map(l=>({id:l.id,title:l.title}))})}),t},H={class:"tutorial-content"},Y={key:0,class:"section-description"},W=["id"],q={key:1,class:"subsection-description"},K={key:2,class:"content-list"},Z=["innerHTML"],J={key:3,class:"config-table"},Q=["innerHTML"],tt=["innerHTML"],et=_({__name:"TutorialSection",props:{section:{}},setup(t){const p=I(),l=c=>{let s=c.replace(/`([^`]+)`/g,"<code>$1</code>");return s=s.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"),u(s)},u=c=>{if(!c)return"";const s="/gantt/";let n=c.replace(/href="(\/[^"]*)"/g,(a,e)=>{const o=s.replace(/\/$/,""),h=e.startsWith("/")?e:`/${e}`;return`href="${o}${h}"`});return n=n.replace(/src="(\/[^"]*)"/g,(a,e)=>{const o=s.replace(/\/$/,""),h=e.startsWith("/")?e:`/${e}`;return`src="${o}${h}"`}),n},g=c=>{const s=c.target;if(s.tagName==="A"){const n=s.getAttribute("href");if(n){const a=new URL(n,window.location.origin);if(a.origin===window.location.origin){c.preventDefault();const e="/gantt/";let o=a.pathname;o.startsWith(e)&&(o=o.substring(e.length)),p.push(o+a.search+a.hash)}}}};return(c,s)=>(i(),r("div",H,[t.section.description?(i(),r("p",Y,m(t.section.description),1)):f("",!0),t.section.subsections?(i(!0),r(k,{key:1},w(t.section.subsections,(n,a)=>(i(),r("div",{key:a,class:"subsection"},[n.title?(i(),r("h3",{key:0,class:"subsection-title",id:n.title},m(n.title),9,W)):f("",!0),n.description?(i(),r("p",q,m(n.description),1)):f("",!0),n.list?(i(),r("ul",K,[(i(!0),r(k,null,w(n.list,(e,o)=>(i(),r("li",{key:o,innerHTML:l(e)},null,8,Z))),128))])):f("",!0),n.table?(i(),r("div",J,[d("table",null,[d("thead",null,[d("tr",null,[(i(!0),r(k,null,w(n.table.headers,e=>(i(),r("th",{key:e},m(e),1))),128))])]),d("tbody",null,[(i(!0),r(k,null,w(n.table.rows,e=>(i(),r("tr",{key:e.property},[d("td",null,[d("code",null,m(e.property),1)]),d("td",null,m(e.type),1),d("td",null,m(e.default),1),d("td",null,m(e.description),1)]))),128))])])])):f("",!0),n.code?(i(),T(x,{key:4,codeBlocks:n.code},null,8,["codeBlocks"])):f("",!0),n.customContent?(i(),r("div",{key:5,innerHTML:u(n.customContent),class:"custom-content",onClick:g},null,8,Q)):f("",!0)]))),128)):f("",!0),t.section.code?(i(),T(x,{key:2,codeBlocks:t.section.code},null,8,["codeBlocks"])):f("",!0),t.section.customContent?(i(),r("div",{key:3,innerHTML:u(t.section.customContent),class:"custom-content",onClick:g},null,8,tt)):f("",!0)]))}}),nt={class:"tutorials-page"},at={class:"tutorials-content"},ot={class:"tutorials-sidebar"},it={class:"tutorials-nav"},rt=["href","onClick"],st={class:"category-title"},lt=["id"],ct=_({__name:"Tutorials",setup(t){const p=z(),l=M(""),u=(n,a)=>{let e;return(...o)=>{clearTimeout(e),e=setTimeout(()=>n.apply(null,o),a)}},g=()=>{const n=[];return j.forEach(a=>{a.sections.forEach(e=>{n.push(e.id)})}),n},c=u(()=>{const n=g(),a=150;for(let e=n.length-1;e>=0;e--){const o=document.getElementById(n[e]);if(o&&o.getBoundingClientRect().top<=a){l.value=n[e];break}}},100),s=n=>{const a=document.getElementById(n);if(a){const h=a.offsetTop-80;window.scrollTo({top:h,behavior:"smooth"}),l.value=n}};return X(()=>{window.addEventListener("scroll",c,{passive:!0}),c()}),A(()=>{window.removeEventListener("scroll",c)}),(n,a)=>(i(),r("div",nt,[a[0]||(a[0]=d("header",{class:"page-header"},[d("div",{class:"container"},[d("h1",null,"教程文档"),d("p",null,"深入学习 XGantt 的各种功能和 API")])],-1)),d("div",at,[d("aside",ot,[d("nav",it,[(i(!0),r(k,null,w(D(p),e=>(i(),r("div",{key:e.id,class:"nav-section"},[d("h3",null,m(e.title),1),d("ul",null,[(i(!0),r(k,null,w(e.sections,o=>(i(),r("li",{key:o.id},[d("a",{href:`#${o.id}`,class:E({active:l.value===o.id}),onClick:R(h=>s(o.id),["prevent"])},m(o.title),11,rt)]))),128))])]))),128))])]),d("main",null,[(i(!0),r(k,null,w(D(j),e=>(i(),r("section",{key:e.id,class:"tutorials-main"},[d("h1",st,m(e.title),1),(i(!0),r(k,null,w(e.sections,o=>(i(),r("div",{key:o.id,id:o.id,class:"tutorial-section"},[d("h2",null,m(o.title),1),U(et,{section:o},null,8,["section"])],8,lt))),128))]))),128))])])]))}}),pt=O(ct,[["__scopeId","data-v-e766eae9"]]);export{pt as default};
