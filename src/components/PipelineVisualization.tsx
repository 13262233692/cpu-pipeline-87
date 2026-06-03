import React from 'react';
import { Cpu, AlertTriangle, ArrowRightLeft } from 'lucide-react';
import type { PipelineState, PipelineStage } from '../core/types';

const STAGE_COLORS: Record<string, string> = {
  IF: 'bg-blue-500',
  ID: 'bg-violet-500',
  EX: 'bg-amber-500',
  MEM: 'bg-emerald-500',
  WB: 'bg-rose-500'
};

const STAGE_BG: Record<string, string> = {
  IF: 'bg-blue-900/30 border-blue-500/50',
  ID: 'bg-violet-900/30 border-violet-500/50',
  EX: 'bg-amber-900/30 border-amber-500/50',
  MEM: 'bg-emerald-900/30 border-emerald-500/50',
  WB: 'bg-rose-900/30 border-rose-500/50'
};

interface PipelineVisualizationProps {
  pipelineState: PipelineState | null;
}

export const PipelineVisualization: React.FC<PipelineVisualizationProps> = ({
  pipelineState
}) => {
  if (!pipelineState) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-900 rounded-xl border border-slate-700 p-8">
        <Cpu className="w-16 h-16 text-slate-600 mb-4" />
        <p className="text-slate-500 text-center">
          请先输入并解析汇编代码<br />
          以开始流水线可视化
        </p>
      </div>
    );
  }

  const { stages, cycle, currentHazards, forwardingPaths } = pipelineState;

  const currentForwardingPaths = forwardingPaths.filter(f => f.cycle === cycle);

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-semibold text-white">流水线状态</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-slate-400 text-sm">周期</span>
              <span className="ml-2 text-2xl font-bold text-cyan-400 font-mono">{cycle}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 text-sm">已完成</span>
              <span className="ml-2 text-2xl font-bold text-emerald-400 font-mono">
                {pipelineState.completedInstructions.length}/{pipelineState.instructions.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 p-6">
        <div className="relative">
          <div className="flex gap-3">
            {stages.map((stage: PipelineStage) => (
              <StageCard
                key={stage.name}
                stage={stage}
                isActive={!!stage.instruction}
              />
            ))}
          </div>

          {currentForwardingPaths.length > 0 && (
            <div className="mt-6 p-4 bg-cyan-900/20 border border-cyan-500/30 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <ArrowRightLeft className="w-4 h-4 text-cyan-400" />
                <span className="text-cyan-400 font-medium text-sm">转发路径</span>
              </div>
              <div className="space-y-1">
                {currentForwardingPaths.map((path, i) => (
                  <div key={i} className="text-sm text-slate-300">
                    {path.from} → {path.to}: ${path.register} 寄存器
                  </div>
                ))}
              </div>
            </div>
          )}

          {currentHazards.length > 0 && (
            <div className="mt-4 p-4 bg-amber-900/20 border border-amber-500/30 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span className="text-amber-400 font-medium text-sm">冒险检测</span>
              </div>
              <div className="space-y-1">
                {currentHazards.map((hazard, i) => (
                  <div
                    key={i}
                    className={`text-sm ${
                      hazard.type === 'data' ? 'text-orange-300' : 'text-red-300'
                    }`}
                  >
                    <span className={`px-2 py-0.5 rounded text-xs font-medium mr-2 ${
                      hazard.type === 'data' 
                        ? 'bg-orange-500/20 text-orange-400' 
                        : 'bg-red-500/20 text-red-400'
                    }`}>
                      {hazard.type === 'data' ? '数据冒险' : '控制冒险'}
                    </span>
                    {hazard.description}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-700">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-blue-500" />
            <span className="text-slate-400">IF (取指)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-violet-500" />
            <span className="text-slate-400">ID (译码)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-amber-500" />
            <span className="text-slate-400">EX (执行)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-emerald-500" />
            <span className="text-slate-400">MEM (访存)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-rose-500" />
            <span className="text-slate-400">WB (写回)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-slate-700 border-2 border-dashed border-slate-500" />
            <span className="text-slate-400">气泡 (Bubble)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StageCardProps {
  stage: PipelineStage;
  isActive: boolean;
}

const StageCard: React.FC<StageCardProps> = ({ stage, isActive }) => {
  return (
    <div
      className={`flex-1 rounded-xl border-2 ${STAGE_BG[stage.name]} ${
        isActive ? 'scale-100' : 'scale-100 opacity-75'
      } transition-all duration-300`}
    >
      <div className={`${STAGE_COLORS[stage.name]} text-white text-sm font-bold py-2 px-3 rounded-t-lg text-center`}>
        {stage.name}
      </div>
      
      <div className="p-3 min-h-24 flex flex-col justify-center">
        {stage.instruction && !stage.bubble ? (
          <div className={`${stage.stalled ? 'animate-pulse' : ''}`}>
            <div className="font-mono text-sm text-white font-medium truncate">
              {stage.instruction.raw.trim()}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              指令 #{stage.instruction.lineNumber}
            </div>
            {stage.stalled && (
              <div className="text-xs text-amber-400 mt-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                停顿中
              </div>
            )}
          </div>
        ) : stage.bubble ? (
          <div className="text-center">
            <div className="text-slate-500 text-sm font-mono italic">BUBBLE</div>
            <div className="text-xs text-slate-600 mt-1">气泡</div>
          </div>
        ) : (
          <div className="text-center text-slate-600 text-sm">
            空闲
          </div>
        )}
      </div>
    </div>
  );
};
