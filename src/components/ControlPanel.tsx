import React from 'react';
import { Play, Pause, SkipForward, RotateCcw, FastForward, Gauge, Layers, ListOrdered } from 'lucide-react';
import type { SimulatorStatus } from '../core/types';

interface ControlPanelProps {
  status: SimulatorStatus;
  speed: number;
  onSpeedChange: (speed: number) => void;
  onRun: () => void;
  onPause: () => void;
  onStep: () => void;
  onReset: () => void;
  onRunFull: () => void;
  forwardingEnabled: boolean;
  onForwardingChange: (enabled: boolean) => void;
  superscalarEnabled: boolean;
  onSuperscalarChange: (enabled: boolean) => void;
  issueWidth: number;
  onIssueWidthChange: (width: number) => void;
  outOfOrderEnabled: boolean;
  onOutOfOrderChange: (enabled: boolean) => void;
  disabled?: boolean;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  status,
  speed,
  onSpeedChange,
  onRun,
  onPause,
  onStep,
  onReset,
  onRunFull,
  forwardingEnabled,
  onForwardingChange,
  superscalarEnabled,
  onSuperscalarChange,
  issueWidth,
  onIssueWidthChange,
  outOfOrderEnabled,
  onOutOfOrderChange,
  disabled = false
}) => {
  const isRunning = status === 'running';
  const canControl = !disabled && status !== 'idle' && status !== 'error';

  const speedLabel = speed <= 200 ? '快速' : speed <= 500 ? '正常' : '慢速';

  return (
    <div className="bg-slate-900 rounded-xl p-4 border border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={onRun}
            disabled={!canControl || isRunning}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200 hover:shadow-lg hover:shadow-emerald-500/20"
            title="运行"
          >
            <Play className="w-4 h-4" />
            运行
          </button>

          <button
            onClick={onPause}
            disabled={!canControl || !isRunning}
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200 hover:shadow-lg hover:shadow-amber-500/20"
            title="暂停"
          >
            <Pause className="w-4 h-4" />
            暂停
          </button>

          <button
            onClick={onStep}
            disabled={!canControl || isRunning}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/20"
            title="单步执行"
          >
            <SkipForward className="w-4 h-4" />
            单步
          </button>

          <button
            onClick={onRunFull}
            disabled={!canControl || isRunning}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200 hover:shadow-lg hover:shadow-violet-500/20"
            title="执行到结束"
          >
            <FastForward className="w-4 h-4" />
            执行到底
          </button>

          <button
            onClick={onReset}
            disabled={!canControl}
            className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200"
            title="重置"
          >
            <RotateCcw className="w-4 h-4" />
            重置
          </button>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <Gauge className="w-5 h-5 text-slate-400" />
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">速度:</span>
              <input
                type="range"
                min="100"
                max="1000"
                step="100"
                value={1100 - speed}
                onChange={(e) => onSpeedChange(1100 - parseInt(e.target.value))}
                disabled={disabled}
                className="w-24 accent-cyan-500"
              />
              <span className="text-sm text-cyan-400 font-mono w-12">{speedLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={forwardingEnabled}
                onChange={(e) => onForwardingChange(e.target.checked)}
                disabled={disabled || isRunning}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              <span className="text-sm text-slate-300">启用转发</span>
            </label>
          </div>

          <div className="h-8 w-px bg-slate-700" />

          <div className="flex items-center gap-3">
            <Layers className="w-5 h-5 text-violet-400" />
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={superscalarEnabled}
                onChange={(e) => onSuperscalarChange(e.target.checked)}
                disabled={disabled || isRunning}
                className="w-4 h-4 accent-violet-500 rounded"
              />
              <span className="text-sm text-slate-300">超标量模式</span>
            </label>
          </div>

          {superscalarEnabled && (
            <>
              <div className="flex items-center gap-2">
                <ListOrdered className="w-4 h-4 text-violet-400" />
                <span className="text-sm text-slate-400">发射宽度:</span>
                <select
                  value={issueWidth}
                  onChange={(e) => onIssueWidthChange(parseInt(e.target.value))}
                  disabled={disabled || isRunning}
                  className="bg-slate-800 text-slate-300 text-sm px-2 py-1 rounded border border-slate-600 focus:outline-none focus:border-violet-500"
                >
                  <option value={1}>1 发射</option>
                  <option value={2}>2 发射</option>
                  <option value={3}>3 发射</option>
                  <option value={4}>4 发射</option>
                </select>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={outOfOrderEnabled}
                    onChange={(e) => onOutOfOrderChange(e.target.checked)}
                    disabled={disabled || isRunning}
                    className="w-4 h-4 accent-violet-500 rounded"
                  />
                  <span className="text-sm text-slate-300">乱序执行</span>
                </label>
              </div>
            </>
          )}

          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${
              status === 'running' ? 'bg-emerald-500 animate-pulse' :
              status === 'paused' ? 'bg-amber-500' :
              status === 'completed' ? 'bg-cyan-500' :
              status === 'error' ? 'bg-red-500' :
              'bg-slate-600'
            }`} />
            <span className="text-sm text-slate-400">
              {status === 'running' ? '运行中' :
               status === 'paused' ? '已暂停' :
               status === 'completed' ? '已完成' :
               status === 'error' ? '错误' :
               '待执行'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
