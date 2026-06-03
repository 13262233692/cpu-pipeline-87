import React from 'react';
import { Cpu, Github } from 'lucide-react';
import { usePipeline } from '../hooks/usePipeline';
import { CodeEditor } from '../components/CodeEditor';
import { ControlPanel } from '../components/ControlPanel';
import { PipelineVisualization } from '../components/PipelineVisualization';
import { TimelineChart } from '../components/TimelineChart';
import { StatsPanel } from '../components/StatsPanel';
import { IssueQueue } from '../components/IssueQueue';
import { ROB } from '../components/ROB';

const Home: React.FC = () => {
  const {
    code,
    setCode,
    parseErrors,
    pipelineState,
    stats,
    status,
    speed,
    setSpeed,
    forwardingEnabled,
    setForwardingEnabled,
    superscalarEnabled,
    setSuperscalarEnabled,
    issueWidth,
    setIssueWidth,
    outOfOrderEnabled,
    setOutOfOrderEnabled,
    parseCode,
    run,
    pause,
    step,
    reset,
    runFull
  } = usePipeline();

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/30">
                <Cpu className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                  CPU流水线模拟器
                </h1>
                <p className="text-xs text-slate-400">MIPS 5级流水线教学可视化工具</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <a
                href="#"
                className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm"
              >
                <Github className="w-4 h-4" />
                文档
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        <div className="space-y-6">
          <div className="p-6 bg-gradient-to-r from-cyan-900/30 via-blue-900/20 to-violet-900/30 rounded-2xl border border-cyan-500/20">
            <h2 className="text-lg font-semibold text-white mb-2">欢迎使用CPU流水线模拟器</h2>
            <p className="text-sm text-slate-400 max-w-3xl">
              本工具帮助您直观理解MIPS架构5级流水线的工作原理。
              输入汇编代码，系统将自动解析并动态展示流水线执行过程，包括数据冒险、控制冒险和转发路径。
            </p>
          </div>

          <ControlPanel
            status={status}
            speed={speed}
            onSpeedChange={setSpeed}
            onRun={run}
            onPause={pause}
            onStep={step}
            onReset={reset}
            onRunFull={runFull}
            forwardingEnabled={forwardingEnabled}
            onForwardingChange={setForwardingEnabled}
            superscalarEnabled={superscalarEnabled}
            onSuperscalarChange={setSuperscalarEnabled}
            issueWidth={issueWidth}
            onIssueWidthChange={setIssueWidth}
            outOfOrderEnabled={outOfOrderEnabled}
            onOutOfOrderChange={setOutOfOrderEnabled}
            disabled={!pipelineState}
          />

          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-4">
              <div className="h-[500px]">
                <CodeEditor
                  code={code}
                  onChange={setCode}
                  onParse={parseCode}
                  errors={parseErrors}
                  disabled={status === 'running'}
                />
              </div>
            </div>

            <div className="col-span-8">
              <div className="h-[500px]">
                <PipelineVisualization pipelineState={pipelineState} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-8">
              <div className="h-[400px]">
                <TimelineChart pipelineState={pipelineState} />
              </div>
            </div>

            <div className="col-span-4">
              <div className="h-[400px]">
                <StatsPanel stats={stats} />
              </div>
            </div>
          </div>

          {superscalarEnabled && (
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-6">
                <div className="h-[400px]">
                  <IssueQueue superscalarState={pipelineState?.superscalar} />
                </div>
              </div>

              <div className="col-span-6">
                <div className="h-[400px]">
                  <ROB superscalarState={pipelineState?.superscalar} />
                </div>
              </div>
            </div>
          )}

          <div className="p-6 bg-slate-900/50 rounded-2xl border border-slate-800">
            <h3 className="text-lg font-semibold text-white mb-4">使用说明</h3>
            <div className="grid grid-cols-4 gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 bg-cyan-500/20 rounded flex items-center justify-center text-cyan-400 font-bold text-sm">
                    1
                  </div>
                  <span className="font-medium text-white">输入代码</span>
                </div>
                <p className="text-sm text-slate-400">
                  在左侧编辑器输入MIPS汇编代码，或点击示例按钮快速加载示例代码
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 bg-cyan-500/20 rounded flex items-center justify-center text-cyan-400 font-bold text-sm">
                    2
                  </div>
                  <span className="font-medium text-white">解析代码</span>
                </div>
                <p className="text-sm text-slate-400">
                  点击"解析代码"按钮验证代码语法并初始化流水线
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 bg-cyan-500/20 rounded flex items-center justify-center text-cyan-400 font-bold text-sm">
                    3
                  </div>
                  <span className="font-medium text-white">执行模拟</span>
                </div>
                <p className="text-sm text-slate-400">
                  使用控制面板运行、单步执行或暂停流水线模拟
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 bg-cyan-500/20 rounded flex items-center justify-center text-cyan-400 font-bold text-sm">
                    4
                  </div>
                  <span className="font-medium text-white">观察分析</span>
                </div>
                <p className="text-sm text-slate-400">
                  观察流水线状态、时序图和统计信息，理解冒险和转发机制
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between text-sm text-slate-500">
            <span>CPU流水线教学可视化工具 - 计算机组成原理教学辅助</span>
            <span>支持MIPS架构 · 5级流水线 · 冒险检测 · 转发机制</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
