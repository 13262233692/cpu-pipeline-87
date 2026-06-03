import type {
  Instruction,
  PipelineState,
  PipelineStage,
  PipelineStageName,
  Hazard,
  ForwardingPath,
  SimulatorStats,
  TimelineEntry
} from './types';
import {
  detectDataHazards,
  detectLoadUseHazard,
  detectControlHazard,
  evaluateBranchCondition,
  countHazardStats
} from './hazardDetector';
import {
  createInitialSuperscalarState,
  stepSuperscalar,
  calculateSuperscalarStats
} from './superscalarScheduler';
import type {
  SuperscalarConfig,
  SuperscalarState,
  DEFAULT_SUPERSCALAR_CONFIG
} from './types';
import { SINGLE_ISSUE_CONFIG } from './types';

const STAGE_NAMES: PipelineStageName[] = ['IF', 'ID', 'EX', 'MEM', 'WB'];

export function createInitialPipelineState(
  instructions: Instruction[],
  forwardingEnabled: boolean = true,
  superscalarConfig?: SuperscalarConfig
): PipelineState {
  const stages: PipelineStage[] = STAGE_NAMES.map(name => ({
    name,
    instruction: null,
    cycle: 0,
    stalled: false,
    bubble: false
  }));

  const timeline: TimelineEntry[] = instructions.map(inst => ({
    instructionId: inst.id,
    stages: []
  }));

  let superscalar: SuperscalarState | undefined;
  if (superscalarConfig && superscalarConfig.enabled) {
    superscalar = createInitialSuperscalarState(superscalarConfig, instructions);
  }

  return {
    stages,
    cycle: 0,
    instructions,
    pc: 0,
    completedInstructions: [],
    hazards: [],
    currentHazards: [],
    forwardingPaths: [],
    timeline,
    stallCount: 0,
    isForwardingEnabled: forwardingEnabled,
    superscalar
  };
}

function updateTimeline(
  timeline: TimelineEntry[],
  instructionId: string,
  stageName: PipelineStageName,
  cycle: number,
  stalled: boolean = false
): TimelineEntry[] {
  return timeline.map(entry => {
    if (entry.instructionId !== instructionId) {
      return entry;
    }

    const existingStage = entry.stages.find(s => s.name === stageName);
    if (existingStage) {
      if (stalled) {
        existingStage.endCycle = cycle;
        existingStage.stalled = true;
      }
      return entry;
    }

    return {
      ...entry,
      stages: [
        ...entry.stages,
        {
          name: stageName,
          startCycle: cycle,
          endCycle: cycle,
          stalled: false
        }
      ]
    };
  });
}

export interface StepResult {
  state: PipelineState;
  stats: SimulatorStats;
  isComplete: boolean;
}

function stepSuperscalarPipeline(state: PipelineState): StepResult {
  if (!state.superscalar) {
    return { state, stats: getStats(state), isComplete: false };
  }

  const { superscalar, instructions, hazards, cycle } = state;
  const nextCycle = cycle + 1;

  const superscalarResult = stepSuperscalar(superscalar, nextCycle);
  const {
    state: newSuperscalar,
    hazards: newHazards,
    completedThisCycle
  } = superscalarResult;

  const allHazards = [...hazards, ...newHazards];
  const hazardStats = countHazardStats(allHazards);
  const superscalarStats = calculateSuperscalarStats(newSuperscalar, nextCycle);

  const completedInstructions = [
    ...state.completedInstructions,
    ...completedThisCycle.filter(
      (inst, index, self) =>
        index === self.findIndex(t => t.id === inst.id) &&
        !state.completedInstructions.some(c => c.id === inst.id)
    )
  ];

  const newStages: PipelineStage[] = state.stages.map(s => ({ ...s }));
  if (newSuperscalar.executionPorts.length > 0) {
    const busyPorts = newSuperscalar.executionPorts.filter(p => p.busy && p.instruction);
    if (busyPorts.length > 0) {
      newStages[2] = {
        name: 'EX',
        instruction: busyPorts[0].instruction,
        cycle: nextCycle,
        stalled: false,
        bubble: false
      };
    }
  }

  const isComplete =
    completedInstructions.length >= instructions.length &&
    newSuperscalar.issueQueue.length === 0 &&
    newSuperscalar.pendingInstructions.length === 0 &&
    newSuperscalar.executionPorts.every(p => !p.busy) &&
    newSuperscalar.rob.every(e => e.status === 'COMMITTED');

  const stats: SimulatorStats = {
    totalCycles: nextCycle,
    totalInstructions: instructions.length,
    completedInstructions: completedInstructions.length,
    ipc: completedInstructions.length / nextCycle,
    dataHazards: hazardStats.totalDataHazards,
    controlHazards: hazardStats.totalControlHazards,
    stalls: state.stallCount,
    forwardingUsed: hazardStats.resolvedByForwarding,
    loadUseHazards: hazardStats.loadUseHazards,
    superscalar: superscalarStats
  };

  return {
    state: {
      ...state,
      stages: newStages,
      cycle: nextCycle,
      completedInstructions,
      hazards: allHazards,
      currentHazards: newHazards,
      superscalar: newSuperscalar
    },
    stats,
    isComplete
  };
}

export function stepPipeline(state: PipelineState): StepResult {
  const { stages, instructions, pc, cycle, timeline, hazards, forwardingPaths, superscalar } = state;

  if (superscalar && superscalar.config.enabled) {
    return stepSuperscalarPipeline(state);
  }

  let newPc = pc;
  let shouldStall = false;
  let shouldFlush = false;
  let flushTarget: number | null = null;
  const newHazards: Hazard[] = [];
  const newForwardingPaths: ForwardingPath[] = [];
  let newTimeline = [...timeline];

  const registers = {
    id: stages[1].instruction,
    ex: stages[2].instruction,
    mem: stages[3].instruction,
    wb: stages[4].instruction
  };

  const registerValues = new Map<string, number>();

  if (state.isForwardingEnabled) {
    const dataHazardResults = detectDataHazards(registers, cycle + 1, true);
    for (const result of dataHazardResults) {
      if (result.hazard) {
        newHazards.push(result.hazard);
      }
      if (result.forwardingPath) {
        newForwardingPaths.push(result.forwardingPath);
      }
      if (result.needsStall) {
        shouldStall = true;
      }
    }
  } else {
    const dataHazardResults = detectDataHazards(registers, cycle + 1, false);
    for (const result of dataHazardResults) {
      if (result.hazard) {
        newHazards.push(result.hazard);
      }
      if (result.needsStall) {
        shouldStall = true;
      }
    }
  }

  const loadUseHazard = detectLoadUseHazard(registers, cycle + 1);
  if (loadUseHazard) {
    if (loadUseHazard.hazard) {
      newHazards.push(loadUseHazard.hazard);
    }
    shouldStall = true;
  }

  const controlHazardResult = detectControlHazard(registers, cycle + 1, pc);
  if (controlHazardResult.hazard) {
    newHazards.push(controlHazardResult.hazard);
  }
  if (controlHazardResult.needsFlush) {
    if (controlHazardResult.targetAddress !== null) {
      const idInst = stages[1].instruction;
      if (idInst && (idInst.opcode === 'j' || idInst.opcode === 'jal')) {
        shouldFlush = true;
        flushTarget = controlHazardResult.targetAddress;
        newPc = flushTarget;
      } else if (idInst && (idInst.opcode === 'beq' || idInst.opcode === 'bne')) {
        const branchResult = evaluateBranchCondition(idInst, registerValues);
        if (branchResult.taken && branchResult.targetAddress !== null) {
          shouldFlush = true;
          flushTarget = branchResult.targetAddress;
          newPc = flushTarget;
        } else {
          newPc = pc + 1;
        }
      } else {
        newPc = pc + 1;
      }
    } else {
      newPc = pc + 1;
    }
  } else {
    newPc = pc + 1;
  }

  const newStages: PipelineStage[] = stages.map(s => ({ ...s }));
  const completedInstructions = [...state.completedInstructions];

  if (newStages[4].instruction && !newStages[4].bubble) {
    completedInstructions.push(newStages[4].instruction);
  }

  newStages[4] = {
    ...newStages[3],
    name: 'WB',
    cycle: cycle + 1
  };
  if (newStages[3].instruction && !newStages[3].bubble) {
    newTimeline = updateTimeline(newTimeline, newStages[3].instruction.id, 'WB', cycle + 1);
  }

  newStages[3] = {
    ...newStages[2],
    name: 'MEM',
    cycle: cycle + 1
  };
  if (newStages[2].instruction && !newStages[2].bubble) {
    newTimeline = updateTimeline(newTimeline, newStages[2].instruction.id, 'MEM', cycle + 1);
  }

  if (!shouldStall) {
    newStages[2] = {
      ...newStages[1],
      name: 'EX',
      cycle: cycle + 1,
      stalled: false,
      bubble: shouldFlush
    };

    if (newStages[1].instruction && !newStages[1].bubble && !shouldFlush) {
      newTimeline = updateTimeline(newTimeline, newStages[1].instruction.id, 'EX', cycle + 1);
    }
  } else {
    newStages[2] = {
      name: 'EX',
      instruction: null,
      cycle: cycle + 1,
      stalled: false,
      bubble: true
    };
  }

  if (!shouldStall && !shouldFlush) {
    newStages[1] = {
      ...newStages[0],
      name: 'ID',
      cycle: cycle + 1
    };

    if (newStages[0].instruction && !newStages[0].bubble) {
      newTimeline = updateTimeline(newTimeline, newStages[0].instruction.id, 'ID', cycle + 1);
    }
  } else if (shouldFlush) {
    newStages[1] = {
      name: 'ID',
      instruction: null,
      cycle: cycle + 1,
      stalled: false,
      bubble: true
    };
  } else {
    newStages[1] = {
      ...newStages[1],
      cycle: cycle + 1,
      stalled: true
    };
    if (newStages[1].instruction) {
      newTimeline = updateTimeline(newTimeline, newStages[1].instruction.id, 'ID', cycle + 1, true);
    }
  }

  if (!shouldStall && !shouldFlush) {
    const nextInstruction = newPc >= 0 && newPc < instructions.length ? instructions[newPc] : null;
    
    newStages[0] = {
      name: 'IF',
      instruction: nextInstruction,
      cycle: cycle + 1,
      stalled: false,
      bubble: false
    };

    if (nextInstruction) {
      newTimeline = updateTimeline(newTimeline, nextInstruction.id, 'IF', cycle + 1);
    }
  } else {
    newStages[0] = {
      ...newStages[0],
      cycle: cycle + 1,
      stalled: true
    };
    if (newStages[0].instruction) {
      newTimeline = updateTimeline(newTimeline, newStages[0].instruction.id, 'IF', cycle + 1, true);
    }
  }

  if (shouldStall) {
    newPc = pc;
  }

  const allHazards = [...hazards, ...newHazards];
  const hazardStats = countHazardStats(allHazards);
  
  const stats: SimulatorStats = {
    totalCycles: cycle + 1,
    totalInstructions: instructions.length,
    completedInstructions: completedInstructions.length,
    ipc: completedInstructions.length / (cycle + 1),
    dataHazards: hazardStats.totalDataHazards,
    controlHazards: hazardStats.totalControlHazards,
    stalls: state.stallCount + (shouldStall ? 1 : 0),
    forwardingUsed: hazardStats.resolvedByForwarding,
    loadUseHazards: hazardStats.loadUseHazards
  };

  const isComplete =
    completedInstructions.length === instructions.length &&
    newStages.every(s => !s.instruction || s.bubble);

  return {
    state: {
      ...state,
      stages: newStages,
      cycle: cycle + 1,
      pc: shouldStall ? pc : newPc,
      completedInstructions,
      hazards: allHazards,
      currentHazards: newHazards,
      forwardingPaths: [...forwardingPaths, ...newForwardingPaths],
      timeline: newTimeline,
      stallCount: state.stallCount + (shouldStall ? 1 : 0)
    },
    stats,
    isComplete
  };
}

export function runToCompletion(
  state: PipelineState,
  maxCycles: number = 1000
): StepResult[] {
  const results: StepResult[] = [];
  let currentResult: StepResult = { state, stats: getStats(state), isComplete: false };

  while (!currentResult.isComplete && currentResult.state.cycle < maxCycles) {
    currentResult = stepPipeline(currentResult.state);
    results.push(currentResult);
  }

  return results;
}

function getStats(state: PipelineState): SimulatorStats {
  const hazardStats = countHazardStats(state.hazards);
  
  return {
    totalCycles: state.cycle,
    totalInstructions: state.instructions.length,
    completedInstructions: state.completedInstructions.length,
    ipc: state.cycle > 0 ? state.completedInstructions.length / state.cycle : 0,
    dataHazards: hazardStats.totalDataHazards,
    controlHazards: hazardStats.totalControlHazards,
    stalls: state.stallCount,
    forwardingUsed: hazardStats.resolvedByForwarding,
    loadUseHazards: hazardStats.loadUseHazards
  };
}

export function resetPipeline(
  instructions: Instruction[],
  forwardingEnabled: boolean,
  superscalarConfig?: SuperscalarConfig
): PipelineState {
  return createInitialPipelineState(instructions, forwardingEnabled, superscalarConfig);
}
