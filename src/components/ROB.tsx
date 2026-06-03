import React from 'react';
import { Layers, Clock, ArrowRight, Database, GitBranch, Cpu } from 'lucide-react';
import type { ROBEntry, SuperscalarState, ROBEntryStatus, ExecutionPort } from '../core/types';
import { getOpExecutionType } from '../core/types';

interface ROBProps {
  superscalarState: SuperscalarState | undefined;
}

const STATUS_COLORS: Record<ROBEntryStatus, string> = {
  ISSUED: 'bg-blue-500',
  EXECUTING: 'bg-amber-500',
  EXECUTED: 'bg-emerald-500',
  COMMITTED: 'bg-slate-500'
};

const STATUS_LABELS: Record<ROBEntryStatus, string> = {
  ISSUED: '已发射',
  EXECUTING: '执行中',
  EXECUTED: '已完成',
  COMMITTED: '已提交'
};

export const ROB: React.FC<ROBProps> = ({ superscalarState }) => {
  if (!superscalarState) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-900 rounded-xl border border-slate-700 p-8">
        <Layers className="w-12 h-12 text-slate-600 mb-3" />
        <p className="text-slate-500 text-center text-sm">
          启用超标量模式后<br />将显示重排序缓冲区
        </p>
      </div>
    );
  }

  const { rob, executionPorts, config } = superscalarState;
  const activeEntries = rob.filter(e => e.status !== 'COMMITTED');
  const committedEntries = rob.filter(e => e.status === 'COMMITTED');
  const utilization = (activeEntries.length / config.robSize) * 100;

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-violet-400" />
            <h2 className="text-lg font-semibold text-white">重排序缓冲区 (ROB)</h2>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">
              占用: <span className="text-violet-400 font-mono">{activeEntries.length}/{config.robSize}</span>
            </span>
          </div>
        </div>

        <div className="w-full bg-slate-700 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-violet-500 to-purple-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${utilization}%` }}
          />
        </div>
      </div>

      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span className="text-sm text-slate-400">执行端口</span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {executionPorts.map((port) => (
            <ExecutionPortView key={port.id} port={port} />
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {rob.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <Database className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <p className="text-slate-600 text-sm">ROB为空</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {committedEntries.length > 0 && (
              <div className="mb-3">
                <div className="flex items-center gap-2 mb-2">
                  <GitBranch className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-xs text-slate-500">最近已提交</span>
                </div>
                <div className="space-y-1">
                  {committedEntries.slice(-3).map((entry) => (
                    <ROBEntryItem key={entry.id} entry={entry} isCommitted />
                  ))}
                </div>
              </div>
            )}
            {activeEntries.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-xs text-slate-400">进行中</span>
                </div>
                <div className="space-y-2">
                  {activeEntries.map((entry) => (
                    <ROBEntryItem key={entry.id} entry={entry} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-700">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {Object.entries(STATUS_LABELS).map(([status, label]) => (
            <div key={status} className="flex items-center gap-1.5">
              <div className={`w-3 h-3 rounded-full ${STATUS_COLORS[status as ROBEntryStatus]}`} />
              <span className="text-slate-400">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface ExecutionPortViewProps {
  port: ExecutionPort;
}

const ExecutionPortView: React.FC<ExecutionPortViewProps> = ({ port }) => {
  return (
    <div
      className={`p-2 rounded-lg border transition-all duration-300 ${
        port.busy
          ? 'bg-emerald-900/30 border-emerald-500/50'
          : 'bg-slate-800/50 border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
          port.type === 'INT' ? 'bg-blue-500/20 text-blue-400' :
          port.type === 'MEM' ? 'bg-violet-500/20 text-violet-400' :
          'bg-rose-500/20 text-rose-400'
        }`}>
          {port.type}
        </span>
        {port.busy && port.cycle > 0 && (
          <span className="text-xs text-emerald-400 font-mono">{port.cycle}</span>
        )}
      </div>
      <div className="text-xs text-slate-400 truncate">
        {port.instruction ? (
          <span className="text-slate-200 font-mono">
            {port.instruction.raw.trim()}
          </span>
        ) : (
          <span className="text-slate-600">空闲</span>
        )}
      </div>
    </div>
  );
};

interface ROBEntryItemProps {
  entry: ROBEntry;
  isCommitted?: boolean;
}

const ROBEntryItem: React.FC<ROBEntryItemProps> = ({ entry, isCommitted = false }) => {
  const execType = getOpExecutionType(entry.instruction.opcode);

  return (
    <div
      className={`p-3 rounded-lg border transition-all duration-300 ${
        isCommitted
          ? 'bg-slate-800/30 border-slate-700/50 opacity-60'
          : entry.status === 'EXECUTED'
          ? 'bg-emerald-900/20 border-emerald-500/40'
          : entry.status === 'EXECUTING'
          ? 'bg-amber-900/20 border-amber-500/40'
          : 'bg-blue-900/20 border-blue-500/40'
      }`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${STATUS_COLORS[entry.status]}`} />
          <span className="text-xs font-mono text-slate-400">#{entry.id}</span>
          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
            execType === 'INT' ? 'bg-blue-500/20 text-blue-400' :
            execType === 'MEM' ? 'bg-violet-500/20 text-violet-400' :
            'bg-rose-500/20 text-rose-400'
          }`}>
            {execType}
          </span>
        </div>
        <span className="text-xs text-slate-500 font-medium">
          {STATUS_LABELS[entry.status]}
        </span>
      </div>

      <div className="font-mono text-sm text-slate-200 mb-2">
        {entry.instruction.raw.trim()}
      </div>

      <div className="flex items-center gap-3 text-xs">
        {entry.destination && (
          <div className="flex items-center gap-1">
            <ArrowRight className="w-3 h-3 text-slate-500" />
            <span className="text-slate-400">目标: <span className="text-cyan-400">{entry.destination}</span></span>
          </div>
        )}
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-500" />
          <span className="text-slate-500">
            发射: {entry.cycleIssued}
            {entry.cycleExecuted !== undefined && (
              <span className="text-slate-400"> → 完成: {entry.cycleExecuted}</span>
            )}
            {entry.cycleCommitted !== undefined && (
              <span className="text-emerald-400"> → 提交: {entry.cycleCommitted}</span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
};
