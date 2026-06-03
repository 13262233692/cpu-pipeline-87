import React from 'react';
import { List, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import type { IssueQueueEntry, SuperscalarState } from '../core/types';

interface IssueQueueProps {
  superscalarState: SuperscalarState | undefined;
}

export const IssueQueue: React.FC<IssueQueueProps> = ({ superscalarState }) => {
  if (!superscalarState) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-900 rounded-xl border border-slate-700 p-8">
        <List className="w-12 h-12 text-slate-600 mb-3" />
        <p className="text-slate-500 text-center text-sm">
          启用超标量模式后<br />将显示发射队列
        </p>
      </div>
    );
  }

  const { issueQueue, pendingInstructions, config } = superscalarState;

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <List className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-semibold text-white">发射队列</h2>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">
              队列: <span className="text-cyan-400 font-mono">{issueQueue.length}/{config.issueQueueSize}</span>
            </span>
            <span className="text-slate-400">
              待发射: <span className="text-amber-400 font-mono">{pendingInstructions.length}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {issueQueue.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <CheckCircle className="w-10 h-10 text-emerald-600/30 mx-auto mb-2" />
              <p className="text-slate-600 text-sm">发射队列为空</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {issueQueue.map((entry, index) => (
              <IssueQueueEntry
                key={entry.robId}
                entry={entry}
                index={index}
              />
            ))}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-700">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">操作数就绪</span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400">等待操作数</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">分派周期</span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface IssueQueueEntryProps {
  entry: IssueQueueEntry;
  index: number;
}

const IssueQueueEntry: React.FC<IssueQueueEntryProps> = ({ entry, index }) => {
  const isReady = entry.operandsPending.length === 0;
  const execType = entry.instruction.opcode === 'lw' || entry.instruction.opcode === 'sw'
    ? 'MEM'
    : ['beq', 'bne', 'j', 'jal', 'jr'].includes(entry.instruction.opcode)
    ? 'BRANCH'
    : 'INT';

  return (
    <div
      className={`p-3 rounded-lg border transition-all duration-300 ${
        isReady
          ? 'bg-emerald-900/20 border-emerald-500/40 hover:border-emerald-400'
          : 'bg-amber-900/20 border-amber-500/40 hover:border-amber-400'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
            isReady ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'
          }`}>
            {index + 1}
          </span>
          <span className="font-mono text-sm text-white">
            {entry.instruction.raw.trim()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${
            execType === 'INT' ? 'bg-blue-500/20 text-blue-400' :
            execType === 'MEM' ? 'bg-violet-500/20 text-violet-400' :
            'bg-rose-500/20 text-rose-400'
          }`}>
            {execType}
          </span>
          <span className="flex items-center gap-1 text-xs text-slate-400">
            <Clock className="w-3 h-3" />
            {entry.cycleDispatched}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="flex items-center gap-1">
          {entry.operandsReady.length > 0 && (
            <div className="flex items-center gap-1">
              <CheckCircle className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-300">
                {entry.operandsReady.map(r => (
                  <span key={r} className="inline-block bg-emerald-900/40 px-1.5 py-0.5 rounded mr-1">
                    {r}
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          {entry.operandsPending.length > 0 && (
            <div className="flex items-center gap-1">
              <AlertCircle className="w-3 h-3 text-amber-400" />
              <span className="text-amber-300">
                {entry.operandsPending.map(r => (
                  <span key={r} className="inline-block bg-amber-900/40 px-1.5 py-0.5 rounded mr-1">
                    {r}
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>
        {entry.operandsReady.length === 0 && entry.operandsPending.length === 0 && (
          <span className="text-slate-500">无寄存器依赖</span>
        )}
      </div>
    </div>
  );
};
