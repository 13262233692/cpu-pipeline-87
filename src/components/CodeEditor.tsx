import React, { useState, useCallback } from 'react';
import { Play, AlertCircle, Code2 } from 'lucide-react';
import { EXAMPLE_CODES } from '../core/parser';
import type { ParseError } from '../core/types';

interface CodeEditorProps {
  code: string;
  onChange: (code: string) => void;
  onParse: () => void;
  errors: ParseError[];
  disabled?: boolean;
}

const EXAMPLES = [
  { key: 'simple', label: '简单算术' },
  { key: 'dataHazard', label: '数据冒险' },
  { key: 'loadUseHazard', label: 'Load-Use冒险' },
  { key: 'controlHazard', label: '控制冒险' },
  { key: 'fullPipeline', label: '完整流水线' }
];

export const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  onChange,
  onParse,
  errors,
  disabled = false
}) => {
  const [activeExample, setActiveExample] = useState<string | null>(null);

  const handleExampleClick = useCallback((key: string) => {
    setActiveExample(key);
    onChange(EXAMPLE_CODES[key as keyof typeof EXAMPLE_CODES]);
  }, [onChange]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target as HTMLTextAreaElement;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const newCode = code.substring(0, start) + '  ' + code.substring(end);
      onChange(newCode);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  }, [code, onChange]);

  return (
    <div className="h-full flex flex-col bg-slate-900 rounded-xl overflow-hidden border border-slate-700">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-semibold text-white">汇编代码</h2>
          </div>
          <button
            onClick={onParse}
            disabled={disabled || !code.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-all duration-200 hover:shadow-lg hover:shadow-cyan-500/20"
          >
            <Play className="w-4 h-4" />
            解析代码
          </button>
        </div>
        
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <button
              key={example.key}
              onClick={() => handleExampleClick(example.key)}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-all duration-200 ${
                activeExample === example.key
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30'
                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600 hover:text-white'
              }`}
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden">
        <div className="absolute left-0 top-0 bottom-0 w-12 bg-slate-800 border-r border-slate-700 overflow-hidden">
          <div className="pt-3 pb-3">
            {code.split('\n').map((_, i) => (
              <div
                key={i}
                className="h-6 flex items-center justify-end pr-3 text-xs text-slate-500 font-mono"
              >
                {i + 1}
              </div>
            ))}
          </div>
        </div>
        
        <textarea
          value={code}
          onChange={(e) => {
            onChange(e.target.value);
            setActiveExample(null);
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          className="w-full h-full pl-14 pt-3 pb-3 pr-4 bg-transparent text-slate-100 font-mono text-sm resize-none focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed leading-6"
          placeholder="# 输入MIPS汇编代码...
# 示例:
# addi $t0, $zero, 5
# add $t1, $t0, $t2"
          spellCheck={false}
        />
      </div>

      {errors.length > 0 && (
        <div className="p-4 border-t border-slate-700 bg-red-900/30">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <span className="text-red-400 font-medium">解析错误</span>
          </div>
          <div className="space-y-1">
            {errors.map((error, i) => (
              <div key={i} className="text-sm text-red-300">
                第 {error.line} 行: {error.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
