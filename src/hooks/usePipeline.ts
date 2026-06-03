import { useState, useRef, useCallback, useEffect } from 'react';
import type { Instruction, PipelineState, SimulatorStats, SimulatorStatus, ParseError, SuperscalarConfig } from '../core/types';
import { parseAssembly } from '../core/parser';
import { createInitialPipelineState, stepPipeline, resetPipeline, runToCompletion } from '../core/simulator';
import { DEFAULT_SUPERSCALAR_CONFIG } from '../core/types';

export interface UsePipelineReturn {
  code: string;
  setCode: (code: string) => void;
  instructions: Instruction[];
  parseErrors: ParseError[];
  pipelineState: PipelineState | null;
  stats: SimulatorStats;
  status: SimulatorStatus;
  speed: number;
  setSpeed: (speed: number) => void;
  forwardingEnabled: boolean;
  setForwardingEnabled: (enabled: boolean) => void;
  superscalarEnabled: boolean;
  setSuperscalarEnabled: (enabled: boolean) => void;
  issueWidth: number;
  setIssueWidth: (width: number) => void;
  outOfOrderEnabled: boolean;
  setOutOfOrderEnabled: (enabled: boolean) => void;
  parseCode: () => void;
  run: () => void;
  pause: () => void;
  step: () => void;
  reset: () => void;
  runFull: () => void;
}

export function usePipeline(): UsePipelineReturn {
  const [code, setCode] = useState<string>('');
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
  const [pipelineState, setPipelineState] = useState<PipelineState | null>(null);
  const [stats, setStats] = useState<SimulatorStats>({
    totalCycles: 0,
    totalInstructions: 0,
    completedInstructions: 0,
    ipc: 0,
    dataHazards: 0,
    controlHazards: 0,
    stalls: 0,
    forwardingUsed: 0,
    loadUseHazards: 0
  });
  const [status, setStatus] = useState<SimulatorStatus>('idle');
  const [speed, setSpeed] = useState<number>(500);
  const [forwardingEnabled, setForwardingEnabled] = useState<boolean>(true);
  const [superscalarEnabled, setSuperscalarEnabled] = useState<boolean>(false);
  const [issueWidth, setIssueWidth] = useState<number>(2);
  const [outOfOrderEnabled, setOutOfOrderEnabled] = useState<boolean>(true);

  const animationRef = useRef<number | null>(null);
  const lastStepRef = useRef<number>(0);

  const getSuperscalarConfig = useCallback((): SuperscalarConfig => {
    return {
      ...DEFAULT_SUPERSCALAR_CONFIG,
      enabled: superscalarEnabled,
      issueWidth,
      outOfOrder: outOfOrderEnabled
    };
  }, [superscalarEnabled, issueWidth, outOfOrderEnabled]);

  const parseCode = useCallback(() => {
    const result = parseAssembly(code);
    setInstructions(result.instructions);
    setParseErrors(result.errors);

    if (result.errors.length === 0 && result.instructions.length > 0) {
      const config = getSuperscalarConfig();
      const initialState = createInitialPipelineState(result.instructions, forwardingEnabled, config);
      setPipelineState(initialState);
      setStats({
        totalCycles: 0,
        totalInstructions: result.instructions.length,
        completedInstructions: 0,
        ipc: 0,
        dataHazards: 0,
        controlHazards: 0,
        stalls: 0,
        forwardingUsed: 0,
        loadUseHazards: 0
      });
      setStatus('idle');
    } else {
      setPipelineState(null);
      setStatus('error');
    }
  }, [code, forwardingEnabled, getSuperscalarConfig]);

  const reset = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    if (instructions.length > 0) {
      const config = getSuperscalarConfig();
      const initialState = resetPipeline(instructions, forwardingEnabled, config);
      setPipelineState(initialState);
      setStats({
        totalCycles: 0,
        totalInstructions: instructions.length,
        completedInstructions: 0,
        ipc: 0,
        dataHazards: 0,
        controlHazards: 0,
        stalls: 0,
        forwardingUsed: 0,
        loadUseHazards: 0
      });
      setStatus('idle');
    }
  }, [instructions, forwardingEnabled, getSuperscalarConfig]);

  const step = useCallback(() => {
    if (!pipelineState || status === 'running') return;

    const result = stepPipeline(pipelineState);
    setPipelineState(result.state);
    setStats(result.stats);

    if (result.isComplete) {
      setStatus('completed');
    } else {
      setStatus('paused');
    }
  }, [pipelineState, status]);

  const runFull = useCallback(() => {
    if (!pipelineState) return;

    const results = runToCompletion(pipelineState);
    if (results.length > 0) {
      const finalResult = results[results.length - 1];
      setPipelineState(finalResult.state);
      setStats(finalResult.stats);
      setStatus('completed');
    }
  }, [pipelineState]);

  const run = useCallback(() => {
    if (!pipelineState || status === 'running') return;

    setStatus('running');
    lastStepRef.current = Date.now();

    const animate = () => {
      const now = Date.now();
      if (now - lastStepRef.current >= speed) {
        setPipelineState(prevState => {
          if (!prevState) return null;

          const result = stepPipeline(prevState);
          setStats(result.stats);

          if (result.isComplete) {
            setStatus('completed');
            return result.state;
          }

          lastStepRef.current = now;
          return result.state;
        });
      }
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);
  }, [pipelineState, status, speed]);

  const pause = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (status === 'running') {
      setStatus('paused');
    }
  }, [status]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (status !== 'running' && instructions.length > 0) {
      reset();
    }
  }, [forwardingEnabled, superscalarEnabled, issueWidth, outOfOrderEnabled]);

  return {
    code,
    setCode,
    instructions,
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
  };
}
