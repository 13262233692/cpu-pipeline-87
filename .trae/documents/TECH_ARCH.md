## 1. 架构设计

```mermaid
graph LR
    A["用户界面 (React)"] --> B["汇编解析模块"]
    A --> C["流水线模拟引擎"]
    A --> D["可视化渲染层"]
    A --> E["统计分析模块"]
    B --> C
    C --> D
    C --> E
    D --> F["Canvas/SVG动画"]
    E --> G["Chart.js图表"]
    
    style A fill:#1e3a8a,stroke:#fff,color:#fff
    style B fill:#06b6d4,stroke:#fff
    style C fill:#8b5cf6,stroke:#fff
    style D fill:#f97316,stroke:#fff
    style E fill:#10b981,stroke:#fff
```

## 2. 技术描述

- **前端框架**: React@18 + TypeScript
- **构建工具**: Vite@5
- **样式方案**: TailwindCSS@3
- **图表库**: Chart.js + react-chartjs-2
- **代码编辑器**: @uiw/react-codemirror
- **图标库**: lucide-react
- **状态管理**: React Hooks (useState, useReducer, useRef)

## 3. 目录结构

```
src/
├── components/
│   ├── CodeEditor/        # 代码编辑器组件
│   ├── Pipeline/          # 流水线可视化组件
│   ├── ControlPanel/      # 控制面板组件
│   ├── TimelineChart/     # 时序图组件
│   └── StatsPanel/        # 统计面板组件
├── core/
│   ├── parser.ts          # 汇编解析器
│   ├── simulator.ts       # 流水线模拟器
│   ├── hazardDetector.ts  # 冒险检测器
│   └── types.ts           # 类型定义
├── hooks/
│   └── usePipeline.ts     # 流水线状态管理hook
├── utils/
│   └── animation.ts       # 动画工具函数
├── App.tsx
└── main.tsx
```

## 4. 核心数据模型

### 4.1 指令类型定义

```typescript
interface Instruction {
  id: string;
  raw: string;
  type: 'R' | 'I' | 'J';
  opcode: string;
  rs?: string;
  rt?: string;
  rd?: string;
  imm?: number;
  address?: number;
  lineNumber: number;
}

interface PipelineStage {
  name: 'IF' | 'ID' | 'EX' | 'MEM' | 'WB';
  instruction: Instruction | null;
  cycle: number;
  stalled: boolean;
}

interface PipelineState {
  stages: PipelineStage[];
  cycle: number;
  instructions: Instruction[];
  completedInstructions: Instruction[];
  hazards: Hazard[];
  forwardingPaths: ForwardingPath[];
}

interface Hazard {
  type: 'data' | 'control';
  description: string;
  cycle: number;
  affectedInstruction: string;
  sourceInstruction?: string;
}

interface ForwardingPath {
  from: 'EX/MEM' | 'MEM/WB';
  to: 'EX';
  register: string;
  cycle: number;
}
```

### 4.2 模拟器状态定义

```typescript
interface SimulatorState {
  status: 'idle' | 'running' | 'paused' | 'completed';
  speed: number;
  currentCycle: number;
  pipeline: PipelineState;
  stats: {
    totalCycles: number;
    totalInstructions: number;
    completedInstructions: number;
    ipc: number;
    dataHazards: number;
    controlHazards: number;
    stalls: number;
  };
}
```

## 5. 核心算法

### 5.1 汇编解析流程

1. 按行分割输入代码
2. 去除注释和空白行
3. 识别指令类型（R/I/J）
4. 解析操作码和操作数
5. 验证寄存器和立即数格式
6. 返回指令数组或错误信息

### 5.2 流水线模拟算法

```
每个时钟周期:
  1. 从后向前更新流水线阶段 (WB → MEM → EX → ID → IF)
  2. 检测冒险情况
  3. 应用转发或插入气泡
  4. 推进指令到下一阶段
  5. 更新统计数据
```

### 5.3 冒险检测算法

**数据冒险检测**:
- 检查EX阶段指令的源寄存器
- 对比MEM和WB阶段指令的目标寄存器
- 判定是否需要转发或停顿

**控制冒险检测**:
- 识别分支和跳转指令
- 在ID阶段检测分支条件
- 计算目标地址
- 决定是否需要刷新流水线

## 6. 性能考虑

1. 使用Canvas进行流水线动画渲染，确保流畅度
2. 采用requestAnimationFrame进行动画控制
3. 状态更新采用不可变数据模式
4. 使用React.memo优化组件重渲染
5. 大代码量时采用虚拟滚动
