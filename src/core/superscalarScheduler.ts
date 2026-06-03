import type {
  Instruction,
  SuperscalarState,
  SuperscalarConfig,
  ROBEntry,
  IssueQueueEntry,
  ExecutionPort,
  Hazard
} from './types';
import { getOpExecutionType, getInstructionLatency } from './types';
import { getSourceRegisters, getDestinationRegister } from './hazardDetector';

function generatePortId(type: string, index: number): string {
  return `${type}_${index}_${Date.now()}`;
}

export function createInitialSuperscalarState(
  config: SuperscalarConfig,
  instructions: Instruction[]
): SuperscalarState {
  const executionPorts: ExecutionPort[] = config.executionPorts.map((type, i) => ({
    id: generatePortId(type, i),
    type,
    busy: false,
    instruction: null,
    cycle: 0
  }));

  return {
    config,
    issueQueue: [],
    rob: [],
    robHead: 0,
    robTail: 0,
    executionPorts,
    pendingInstructions: [...instructions],
    registerStatusTable: new Map<string, number | null>(),
    nextRobId: 0
  };
}

function allocateROBEntry(
  state: SuperscalarState,
  instruction: Instruction,
  cycle: number
): ROBEntry | null {
  const activeEntries = state.rob.filter(e => e.status !== 'COMMITTED').length;
  if (activeEntries >= state.config.robSize) {
    return null;
  }

  const destReg = getDestinationRegister(instruction);
  const entry: ROBEntry = {
    id: state.nextRobId,
    instruction,
    status: 'ISSUED',
    destination: destReg || undefined,
    cycleIssued: cycle
  };

  state.nextRobId++;
  return entry;
}

function checkDataDependencies(
  instruction: Instruction,
  state: SuperscalarState
): { ready: string[]; pending: string[]; canIssue: boolean } {
  const sources = getSourceRegisters(instruction);
  const ready: string[] = [];
  const pending: string[] = [];

  for (const reg of sources) {
    const robId = state.registerStatusTable.get(reg);
    if (robId !== null && robId !== undefined) {
      const robEntry = state.rob.find(e => e.id === robId);
      if (robEntry && robEntry.status === 'EXECUTED') {
        ready.push(reg);
      } else if (robEntry && robEntry.status === 'COMMITTED') {
        ready.push(reg);
      } else {
        pending.push(reg);
      }
    } else {
      ready.push(reg);
    }
  }

  return {
    ready,
    pending,
    canIssue: true
  };
}

function updateRegisterStatusTable(
  state: SuperscalarState,
  instruction: Instruction,
  robId: number
): void {
  const destReg = getDestinationRegister(instruction);
  if (destReg && destReg !== '$zero') {
    state.registerStatusTable.set(destReg, robId);
  }
}

export function issueInstructions(
  state: SuperscalarState,
  cycle: number
): {
  state: SuperscalarState;
  issuedCount: number;
  hazards: Hazard[];
} {
  const newState: SuperscalarState = {
    ...state,
    rob: [...state.rob],
    issueQueue: [...state.issueQueue],
    registerStatusTable: new Map(state.registerStatusTable)
  };

  let issuedCount = 0;
  const hazards: Hazard[] = [];
  const toIssue: Instruction[] = [];

  for (const inst of newState.pendingInstructions) {
    if (issuedCount >= newState.config.issueWidth) {
      break;
    }

    if (newState.issueQueue.length >= newState.config.issueQueueSize) {
      break;
    }

    const robEntry = allocateROBEntry(newState, inst, cycle);
    if (!robEntry) {
      hazards.push({
        type: 'data',
        description: 'ROB已满，指令无法发射',
        cycle,
        affectedInstructionId: inst.id,
        resolved: false
      });
      break;
    }

    const depCheck = checkDataDependencies(inst, newState);

    newState.rob.push(robEntry);
    updateRegisterStatusTable(newState, inst, robEntry.id);

    const queueEntry: IssueQueueEntry = {
      instruction: inst,
      operandsReady: depCheck.ready,
      operandsPending: depCheck.pending,
      cycleDispatched: cycle,
      robId: robEntry.id
    };

    newState.issueQueue.push(queueEntry);
    toIssue.push(inst);
    issuedCount++;
  }

  newState.pendingInstructions = newState.pendingInstructions.slice(issuedCount);

  return { state: newState, issuedCount, hazards };
}

export function scheduleToExecutionPorts(
  state: SuperscalarState,
  cycle: number
): {
  state: SuperscalarState;
  scheduledCount: number;
  hazards: Hazard[];
} {
  const newState: SuperscalarState = {
    ...state,
    rob: [...state.rob],
    issueQueue: [...state.issueQueue],
    executionPorts: state.executionPorts.map(p => ({ ...p }))
  };

  let scheduledCount = 0;
  const hazards: Hazard[] = [];
  const scheduledIndices: number[] = [];

  const sortedQueue = newState.config.outOfOrder
    ? [...newState.issueQueue].sort((a, b) => {
        const aPending = a.operandsPending.length;
        const bPending = b.operandsPending.length;
        if (aPending !== bPending) return aPending - bPending;
        return a.cycleDispatched - b.cycleDispatched;
      })
    : [...newState.issueQueue];

  for (const queueEntry of sortedQueue) {
    if (queueEntry.operandsPending.length > 0) {
      continue;
    }

    const execType = getOpExecutionType(queueEntry.instruction.opcode);
    const availablePort = newState.executionPorts.find(
      p => p.type === execType && !p.busy
    );

    if (availablePort) {
      availablePort.busy = true;
      availablePort.instruction = queueEntry.instruction;
      availablePort.cycle = getInstructionLatency(queueEntry.instruction.opcode);

      const robEntry = newState.rob.find(e => e.id === queueEntry.robId);
      if (robEntry) {
        robEntry.status = 'EXECUTING';
      }

      const originalIndex = newState.issueQueue.findIndex(
        e => e.robId === queueEntry.robId
      );
      if (originalIndex !== -1) {
        scheduledIndices.push(originalIndex);
      }

      scheduledCount++;
    } else {
      hazards.push({
        type: 'data',
        description: `无可用${execType}执行端口，指令等待`,
        cycle,
        affectedInstructionId: queueEntry.instruction.id,
        resolved: false
      });
    }
  }

  newState.issueQueue = newState.issueQueue.filter(
    (_, i) => !scheduledIndices.includes(i)
  );

  return { state: newState, scheduledCount, hazards };
}

export function advanceExecutionPorts(
  state: SuperscalarState,
  cycle: number
): {
  state: SuperscalarState;
  completedInstructions: Instruction[];
  hazards: Hazard[];
} {
  const newState: SuperscalarState = {
    ...state,
    rob: [...state.rob],
    executionPorts: state.executionPorts.map(p => ({ ...p })),
    registerStatusTable: new Map(state.registerStatusTable)
  };

  const completedInstructions: Instruction[] = [];
  const hazards: Hazard[] = [];

  for (const port of newState.executionPorts) {
    if (port.busy && port.instruction) {
      port.cycle--;

      if (port.cycle <= 0) {
        completedInstructions.push(port.instruction);

        const robEntry = newState.rob.find(
          e => e.instruction.id === port.instruction!.id
        );
        if (robEntry) {
          robEntry.status = 'EXECUTED';
          robEntry.cycleExecuted = cycle;
        }

        const destReg = getDestinationRegister(port.instruction);
        if (destReg) {
          for (const entry of newState.issueQueue) {
            const pendingIndex = entry.operandsPending.indexOf(destReg);
            if (pendingIndex !== -1) {
              entry.operandsPending.splice(pendingIndex, 1);
              entry.operandsReady.push(destReg);
            }
          }
        }

        port.busy = false;
        port.instruction = null;
      }
    }
  }

  return { state: newState, completedInstructions, hazards };
}

export function commitROBEntries(
  state: SuperscalarState,
  cycle: number
): {
  state: SuperscalarState;
  committedCount: number;
  committedInstructions: Instruction[];
} {
  const newState: SuperscalarState = {
    ...state,
    rob: [...state.rob],
    registerStatusTable: new Map(state.registerStatusTable)
  };

  let committedCount = 0;
  const committedInstructions: Instruction[] = [];

  let commitIndex = 0;
  while (commitIndex < newState.rob.length) {
    const entry = newState.rob[commitIndex];
    
    if (entry.status === 'EXECUTED') {
      entry.status = 'COMMITTED';
      entry.cycleCommitted = cycle;
      committedCount++;
      committedInstructions.push(entry.instruction);

      if (entry.destination && entry.destination !== '$zero') {
        const currentRobId = newState.registerStatusTable.get(entry.destination);
        if (currentRobId === entry.id) {
          newState.registerStatusTable.set(entry.destination, null);
        }
      }
    } else if (entry.status === 'ISSUED' || entry.status === 'EXECUTING') {
      break;
    }
    
    commitIndex++;
  }

  const maxRetained = 8;
  const committedEntries = newState.rob.filter(e => e.status === 'COMMITTED');
  if (committedEntries.length > maxRetained) {
    const toRemove = committedEntries.length - maxRetained;
    newState.rob = newState.rob.slice(toRemove);
  }

  return { state: newState, committedCount, committedInstructions };
}

export function stepSuperscalar(
  state: SuperscalarState,
  cycle: number
): {
  state: SuperscalarState;
  issuedCount: number;
  scheduledCount: number;
  committedCount: number;
  hazards: Hazard[];
  completedThisCycle: Instruction[];
} {
  let currentState = { ...state };
  let totalHazards: Hazard[] = [];
  let totalIssued = 0;
  let totalScheduled = 0;
  let totalCommitted = 0;
  let completedThisCycle: Instruction[] = [];

  const issueResult = issueInstructions(currentState, cycle);
  currentState = issueResult.state;
  totalIssued = issueResult.issuedCount;
  totalHazards = [...totalHazards, ...issueResult.hazards];

  const scheduleResult = scheduleToExecutionPorts(currentState, cycle);
  currentState = scheduleResult.state;
  totalScheduled = scheduleResult.scheduledCount;
  totalHazards = [...totalHazards, ...scheduleResult.hazards];

  const execResult = advanceExecutionPorts(currentState, cycle);
  currentState = execResult.state;
  completedThisCycle = execResult.completedInstructions;
  totalHazards = [...totalHazards, ...execResult.hazards];

  const commitResult = commitROBEntries(currentState, cycle);
  currentState = commitResult.state;
  totalCommitted = commitResult.committedCount;
  completedThisCycle = [...completedThisCycle, ...commitResult.committedInstructions];

  return {
    state: currentState,
    issuedCount: totalIssued,
    scheduledCount: totalScheduled,
    committedCount: totalCommitted,
    hazards: totalHazards,
    completedThisCycle
  };
}

export function calculateSuperscalarStats(
  state: SuperscalarState,
  totalCycles: number
) {
  const totalIssued = state.rob.length;
  const totalExecuted = state.rob.filter(e => e.status === 'EXECUTED' || e.status === 'COMMITTED').length;
  const totalCommitted = state.rob.filter(e => e.status === 'COMMITTED').length;
  const activeROBEntries = state.rob.filter(e => e.status !== 'COMMITTED').length;

  return {
    instructionsIssued: totalIssued,
    instructionsExecuted: totalExecuted,
    instructionsCommitted: totalCommitted,
    issueRate: totalCycles > 0 ? totalIssued / totalCycles : 0,
    avgInstructionsPerCycle: totalCycles > 0 ? totalCommitted / totalCycles : 0,
    robUtilization: state.config.robSize > 0 ? (activeROBEntries / state.config.robSize) * 100 : 0,
    issueQueueUtilization: state.config.issueQueueSize > 0 ? (state.issueQueue.length / state.config.issueQueueSize) * 100 : 0
  };
}
