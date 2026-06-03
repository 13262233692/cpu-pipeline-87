import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import type { PipelineState, PipelineStageName } from '../core/types';

const STAGE_COLORS: Record<PipelineStageName, string> = {
  IF: '#3b82f6',
  ID: '#8b5cf6',
  EX: '#f59e0b',
  MEM: '#10b981',
  WB: '#f43f5e'
};

const STAGE_ORDER: PipelineStageName[] = ['IF', 'ID', 'EX', 'MEM', 'WB'];

interface TimelineChartProps {
  pipelineState: PipelineState | null;
}

export const TimelineChart: React.FC<TimelineChartProps> = ({ pipelineState }) => {
  const timelineData = useMemo(() => {
    if (!pipelineState || pipelineState.timeline.length === 0) {
      return { entries: [], maxCycle: 0 };
    }

    const entries = pipelineState.timeline.filter(t => t.stages.length > 0);
    const maxCycle = Math.max(
      ...entries.flatMap(e => e.stages.map(s => s.endCycle)),
      pipelineState.cycle
    );

    return { entries, maxCycle: Math.max(maxCycle, 5) };
  }, [pipelineState]);

  if (!pipelineState || timelineData.entries.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-900 rounded-xl border border-slate-700 p-8">
        <BarChart3 className="w-16 h-16 text-slate-600 mb-4" />
        <p className="text-slate-500 text-center">
          执行后将显示<br />流水线时序图
        </p>
      </div>
    );
  }

  const { instructions } = pipelineState;
  const cellWidth = 40;
  const rowHeight = 36;
  const headerHeight = 28;
  const labelWidth = 180;
  const chartWidth = labelWidth + timelineData.maxCycle * cellWidth;
  const chartHeight = headerHeight + timelineData.entries.length * rowHeight;

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-semibold text-white">时序图</h2>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div 
          className="relative"
          style={{ minWidth: chartWidth, minHeight: chartHeight }}
        >
          <div className="sticky top-0 flex" style={{ height: headerHeight, zIndex: 10 }}>
            <div 
              className="flex items-center justify-end pr-3 text-slate-400 text-xs font-medium bg-slate-900"
              style={{ width: labelWidth }}
            >
              指令\周期
            </div>
            <div className="flex bg-slate-800/50">
              {Array.from({ length: timelineData.maxCycle }, (_, i) => (
                <div
                  key={i}
                  className={`flex items-center justify-center text-xs font-mono ${
                    i + 1 <= pipelineState.cycle ? 'text-cyan-400' : 'text-slate-500'
                  }`}
                  style={{ width: cellWidth, height: headerHeight }}
                >
                  {i + 1}
                </div>
              ))}
            </div>
          </div>

          <div>
            {timelineData.entries.map((entry, rowIndex) => {
              const instruction = instructions.find(i => i.id === entry.instructionId);
              if (!instruction) return null;

              return (
                <div key={entry.instructionId} className="flex" style={{ height: rowHeight }}>
                  <div
                    className="flex items-center justify-end pr-3 text-xs font-mono text-slate-300 truncate bg-slate-900"
                    style={{ width: labelWidth }}
                  >
                    <span className="text-slate-500 mr-2">{rowIndex + 1}.</span>
                    {instruction.raw.trim()}
                  </div>
                  <div className="relative flex">
                    {Array.from({ length: timelineData.maxCycle }, (_, colIndex) => (
                      <div
                        key={colIndex}
                        className={`border-b border-r ${
                          colIndex + 1 <= pipelineState.cycle
                            ? 'border-slate-700'
                            : 'border-slate-800'
                        }`}
                        style={{ width: cellWidth, height: rowHeight }}
                      />
                    ))}
                    
                    {entry.stages.map((stage) => {
                      const stageIndex = STAGE_ORDER.indexOf(stage.name);
                      const left = (stage.startCycle - 1) * cellWidth + 2;
                      const width = (stage.endCycle - stage.startCycle + 1) * cellWidth - 4;
                      const top = stageIndex * (rowHeight / 5) + 2;
                      const height = rowHeight / 5 - 4;

                      return (
                        <div
                          key={`${stage.name}-${stage.startCycle}`}
                          className="absolute flex items-center justify-center text-white text-xs font-bold rounded"
                          style={{
                            left,
                            top,
                            width,
                            height,
                            backgroundColor: STAGE_COLORS[stage.name],
                            opacity: stage.stalled ? 0.5 : 1
                          }}
                          title={`${stage.name} - 周期 ${stage.startCycle}-${stage.endCycle}`}
                        >
                          {stage.name}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-700">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {STAGE_ORDER.map((stage) => (
            <div key={stage} className="flex items-center gap-2">
              <div
                className="w-4 h-4 rounded"
                style={{ backgroundColor: STAGE_COLORS[stage] }}
              />
              <span className="text-slate-400">{stage}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
