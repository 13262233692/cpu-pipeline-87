import React from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement } from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';
import { BarChart3, PieChart, Activity, Clock, Zap, AlertTriangle } from 'lucide-react';
import type { SimulatorStats } from '../core/types';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

interface StatsPanelProps {
  stats: SimulatorStats;
}

export const StatsPanel: React.FC<StatsPanelProps> = ({ stats }) => {
  const pieData = {
    labels: ['数据冒险', '控制冒险', 'Load-Use冒险'],
    datasets: [
      {
        data: [
          stats.dataHazards - stats.loadUseHazards,
          stats.controlHazards,
          stats.loadUseHazards
        ],
        backgroundColor: ['#f97316', '#ef4444', '#8b5cf6'],
        borderColor: ['#fdba74', '#fca5a5', '#c4b5fd'],
        borderWidth: 2
      }
    ]
  };

  const pieOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: '#94a3b8',
          font: { size: 11 }
        }
      }
    }
  };

  const barData = {
    labels: ['总周期', '停顿周期'],
    datasets: [
      {
        label: '周期数',
        data: [stats.totalCycles, stats.stalls],
        backgroundColor: ['#06b6d4', '#f59e0b'],
        borderRadius: 6
      }
    ]
  };

  const barOptions = {
    responsive: true,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { color: '#94a3b8' },
        grid: { color: '#334155' }
      },
      x: {
        ticks: { color: '#94a3b8' },
        grid: { display: false }
      }
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-semibold text-white">统计信息</h2>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="grid grid-cols-2 gap-3 mb-6">
          <StatCard
            icon={<Clock className="w-5 h-5" />}
            label="总周期数"
            value={stats.totalCycles.toString()}
            color="cyan"
          />
          <StatCard
            icon={<Zap className="w-5 h-5" />}
            label="IPC"
            value={stats.ipc.toFixed(2)}
            color="emerald"
          />
          <StatCard
            icon={<BarChart3 className="w-5 h-5" />}
            label="已完成指令"
            value={`${stats.completedInstructions}/${stats.totalInstructions}`}
            color="violet"
          />
          <StatCard
            icon={<AlertTriangle className="w-5 h-5" />}
            label="总停顿数"
            value={stats.stalls.toString()}
            color="amber"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-800/50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <PieChart className="w-4 h-4 text-slate-400" />
              <span className="text-sm text-slate-400">冒险类型分布</span>
            </div>
            <div className="h-40">
              {stats.dataHazards + stats.controlHazards > 0 ? (
                <Pie data={pieData} options={pieOptions} />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  暂无冒险数据
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-800/50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-4 h-4 text-slate-400" />
              <span className="text-sm text-slate-400">周期统计</span>
            </div>
            <div className="h-40">
              {stats.totalCycles > 0 ? (
                <Bar data={barData} options={barOptions} />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  暂无统计数据
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 rounded-xl p-4">
          <h3 className="text-sm font-medium text-slate-300 mb-3">详细统计</h3>
          <div className="space-y-2">
            <DetailRow label="数据冒险次数" value={stats.dataHazards} color="orange" />
            <DetailRow label="控制冒险次数" value={stats.controlHazards} color="red" />
            <DetailRow label="Load-Use冒险次数" value={stats.loadUseHazards} color="violet" />
            <DetailRow label="转发解决冒险" value={stats.forwardingUsed} color="cyan" />
            <DetailRow 
              label="流水线效率" 
              value={`${stats.totalCycles > 0 ? ((stats.completedInstructions * 5 / stats.totalCycles) * 100).toFixed(1) : 0}%`}
              color="emerald"
              isPercentage
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: 'cyan' | 'emerald' | 'violet' | 'amber';
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, color }) => {
  const colorClasses: Record<string, string> = {
    cyan: 'text-cyan-400 bg-cyan-500/10',
    emerald: 'text-emerald-400 bg-emerald-500/10',
    violet: 'text-violet-400 bg-violet-500/10',
    amber: 'text-amber-400 bg-amber-500/10'
  };

  return (
    <div className="bg-slate-800/50 rounded-xl p-4">
      <div className={`w-10 h-10 rounded-lg ${colorClasses[color]} flex items-center justify-center mb-2`}>
        {icon}
      </div>
      <div className="text-xl font-bold text-white font-mono">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
};

interface DetailRowProps {
  label: string;
  value: number | string;
  color: string;
  isPercentage?: boolean;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, color, isPercentage = false }) => {
  const colorClasses: Record<string, string> = {
    orange: 'text-orange-400',
    red: 'text-red-400',
    violet: 'text-violet-400',
    cyan: 'text-cyan-400',
    emerald: 'text-emerald-400'
  };

  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-slate-400">{label}</span>
      <span className={`font-mono font-medium ${colorClasses[color]}`}>
        {isPercentage ? value : value}
      </span>
    </div>
  );
};
