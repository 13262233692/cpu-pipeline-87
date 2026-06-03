export type InstructionType = 'R' | 'I' | 'J';

export type OpcodeType =
  | 'add' | 'sub' | 'and' | 'or' | 'slt'
  | 'addi' | 'lw' | 'sw' | 'beq' | 'bne' | 'li'
  | 'j' | 'jal' | 'jr';

export interface Instruction {
  id: string;
  raw: string;
  type: InstructionType;
  opcode: OpcodeType;
  rs?: string;
  rt?: string;
  rd?: string;
  imm?: number;
  address?: number;
  label?: string;
  targetLabel?: string;
  lineNumber: number;
}

export type PipelineStageName = 'IF' | 'ID' | 'EX' | 'MEM' | 'WB';

export interface PipelineStage {
  name: PipelineStageName;
  instruction: Instruction | null;
  cycle: number;
  stalled: boolean;
  bubble: boolean;
}

export interface Hazard {
  type: 'data' | 'control';
  subType?: 'load-use' | 'branch' | 'jump';
  description: string;
  cycle: number;
  affectedInstructionId: string;
  sourceInstructionId?: string;
  resolved: boolean;
  forwardingUsed?: boolean;
}

export interface ForwardingPath {
  id: string;
  from: 'EX/MEM' | 'MEM/WB';
  to: 'EX';
  register: string;
  cycle: number;
  sourceInstructionId: string;
  targetInstructionId: string;
}

export interface TimelineEntry {
  instructionId: string;
  stages: {
    name: PipelineStageName;
    startCycle: number;
    endCycle: number;
    stalled?: boolean;
  }[];
}

export interface PipelineState {
  stages: PipelineStage[];
  cycle: number;
  instructions: Instruction[];
  pc: number;
  completedInstructions: Instruction[];
  hazards: Hazard[];
  currentHazards: Hazard[];
  forwardingPaths: ForwardingPath[];
  timeline: TimelineEntry[];
  stallCount: number;
  isForwardingEnabled: boolean;
}

export interface SimulatorStats {
  totalCycles: number;
  totalInstructions: number;
  completedInstructions: number;
  ipc: number;
  dataHazards: number;
  controlHazards: number;
  stalls: number;
  forwardingUsed: number;
  loadUseHazards: number;
}

export type SimulatorStatus = 'idle' | 'running' | 'paused' | 'completed' | 'error';

export interface ParseError {
  line: number;
  message: string;
  raw: string;
}

export interface ParseResult {
  instructions: Instruction[];
  errors: ParseError[];
  labels: Map<string, number>;
}

export type ExecutionPortType = 'INT' | 'MEM' | 'BRANCH';

export interface ExecutionPort {
  id: string;
  type: ExecutionPortType;
  busy: boolean;
  instruction: Instruction | null;
  cycle: number;
}

export type ROBEntryStatus = 'ISSUED' | 'EXECUTING' | 'EXECUTED' | 'COMMITTED';

export interface ROBEntry {
  id: number;
  instruction: Instruction;
  status: ROBEntryStatus;
  destination?: string;
  value?: number;
  exception?: boolean;
  cycleIssued: number;
  cycleExecuted?: number;
  cycleCommitted?: number;
}

export interface IssueQueueEntry {
  instruction: Instruction;
  operandsReady: string[];
  operandsPending: string[];
  cycleDispatched: number;
  robId: number;
}

export interface SuperscalarConfig {
  enabled: boolean;
  issueWidth: number;
  executionPorts: ExecutionPortType[];
  robSize: number;
  issueQueueSize: number;
  outOfOrder: boolean;
}

export interface SuperscalarState {
  config: SuperscalarConfig;
  issueQueue: IssueQueueEntry[];
  rob: ROBEntry[];
  robHead: number;
  robTail: number;
  executionPorts: ExecutionPort[];
  pendingInstructions: Instruction[];
  registerStatusTable: Map<string, number | null>;
  nextRobId: number;
}

export interface SuperscalarStats {
  instructionsIssued: number;
  instructionsExecuted: number;
  instructionsCommitted: number;
  issueRate: number;
  avgInstructionsPerCycle: number;
  robUtilization: number;
  issueQueueUtilization: number;
}

declare module './types' {
  interface PipelineState {
    superscalar?: SuperscalarState;
  }
  
  interface SimulatorStats {
    superscalar?: SuperscalarStats;
  }
}

export const DEFAULT_SUPERSCALAR_CONFIG: SuperscalarConfig = {
  enabled: false,
  issueWidth: 2,
  executionPorts: ['INT', 'INT', 'MEM', 'BRANCH'],
  robSize: 16,
  issueQueueSize: 8,
  outOfOrder: true
};

export const SINGLE_ISSUE_CONFIG: SuperscalarConfig = {
  enabled: false,
  issueWidth: 1,
  executionPorts: ['INT', 'MEM', 'BRANCH'],
  robSize: 4,
  issueQueueSize: 2,
  outOfOrder: false
};

export function getOpExecutionType(opcode: OpcodeType): ExecutionPortType {
  switch (opcode) {
    case 'lw':
    case 'sw':
      return 'MEM';
    case 'beq':
    case 'bne':
    case 'j':
    case 'jal':
    case 'jr':
      return 'BRANCH';
    default:
      return 'INT';
  }
}

export function getInstructionLatency(opcode: OpcodeType): number {
  switch (opcode) {
    case 'lw':
      return 2;
    case 'sw':
      return 1;
    case 'add':
    case 'sub':
    case 'and':
    case 'or':
    case 'slt':
    case 'addi':
    case 'li':
      return 1;
    case 'beq':
    case 'bne':
    case 'j':
    case 'jal':
    case 'jr':
      return 1;
    default:
      return 1;
  }
}
