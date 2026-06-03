import type { Instruction, Hazard, ForwardingPath } from './types';

export function getDestinationRegister(inst: Instruction): string | null {
  switch (inst.opcode) {
    case 'add':
    case 'sub':
    case 'and':
    case 'or':
    case 'slt':
      return inst.rd || null;
    case 'addi':
    case 'li':
    case 'lw':
    case 'jal':
      return inst.rt || null;
    default:
      return null;
  }
}

export function getSourceRegisters(inst: Instruction): string[] {
  const sources: string[] = [];
  
  switch (inst.opcode) {
    case 'add':
    case 'sub':
    case 'and':
    case 'or':
    case 'slt':
      if (inst.rs) sources.push(inst.rs);
      if (inst.rt) sources.push(inst.rt);
      break;
    case 'addi':
    case 'lw':
    case 'sw':
      if (inst.rs) sources.push(inst.rs);
      break;
    case 'beq':
    case 'bne':
      if (inst.rs) sources.push(inst.rs);
      if (inst.rt) sources.push(inst.rt);
      break;
    case 'jr':
      if (inst.rs) sources.push(inst.rs);
      break;
  }
  
  return sources.filter(r => r !== '$zero');
}

interface PipelineRegisters {
  id: Instruction | null;
  ex: Instruction | null;
  mem: Instruction | null;
  wb: Instruction | null;
}

interface DataHazardResult {
  hazard: Hazard | null;
  forwardingPath: ForwardingPath | null;
  needsStall: boolean;
}

export function detectDataHazards(
  registers: PipelineRegisters,
  cycle: number,
  forwardingEnabled: boolean
): DataHazardResult[] {
  const results: DataHazardResult[] = [];
  
  if (!registers.ex) {
    return results;
  }

  const exSources = getSourceRegisters(registers.ex);
  
  for (const sourceReg of exSources) {
    if (registers.mem) {
      const memDest = getDestinationRegister(registers.mem);
      if (memDest === sourceReg) {
        const isMemLoad = registers.mem.opcode === 'lw';
        if (forwardingEnabled && !isMemLoad) {
          results.push({
            hazard: {
              type: 'data',
              description: `数据冒险：EX/MEM转发 ${sourceReg} 寄存器`,
              cycle,
              affectedInstructionId: registers.ex.id,
              sourceInstructionId: registers.mem.id,
              resolved: true,
              forwardingUsed: true
            },
            forwardingPath: {
              id: `fw_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              from: 'EX/MEM',
              to: 'EX',
              register: sourceReg,
              cycle,
              sourceInstructionId: registers.mem.id,
              targetInstructionId: registers.ex.id
            },
            needsStall: false
          });
        } else if (forwardingEnabled && isMemLoad) {
          results.push({
            hazard: {
              type: 'data',
              subType: 'load-use',
              description: `Load-Use冒险：MEM阶段lw指令的 ${sourceReg} 寄存器数据尚未就绪，需停顿后从MEM/WB转发`,
              cycle,
              affectedInstructionId: registers.ex.id,
              sourceInstructionId: registers.mem.id,
              resolved: false,
              forwardingUsed: false
            },
            forwardingPath: null,
            needsStall: true
          });
        } else {
          results.push({
            hazard: {
              type: 'data',
              description: `数据冒险：需要 ${sourceReg} 寄存器值`,
              cycle,
              affectedInstructionId: registers.ex.id,
              sourceInstructionId: registers.mem.id,
              resolved: false,
              forwardingUsed: false
            },
            forwardingPath: null,
            needsStall: true
          });
        }
        continue;
      }
    }

    if (registers.wb) {
      const wbDest = getDestinationRegister(registers.wb);
      if (wbDest === sourceReg) {
        if (forwardingEnabled) {
          results.push({
            hazard: {
              type: 'data',
              description: `数据冒险：MEM/WB转发 ${sourceReg} 寄存器`,
              cycle,
              affectedInstructionId: registers.ex.id,
              sourceInstructionId: registers.wb.id,
              resolved: true,
              forwardingUsed: true
            },
            forwardingPath: {
              id: `fw_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              from: 'MEM/WB',
              to: 'EX',
              register: sourceReg,
              cycle,
              sourceInstructionId: registers.wb.id,
              targetInstructionId: registers.ex.id
            },
            needsStall: false
          });
        } else {
          results.push({
            hazard: {
              type: 'data',
              description: `数据冒险：需要 ${sourceReg} 寄存器值`,
              cycle,
              affectedInstructionId: registers.ex.id,
              sourceInstructionId: registers.wb.id,
              resolved: false,
              forwardingUsed: false
            },
            forwardingPath: null,
            needsStall: true
          });
        }
      }
    }
  }

  return results;
}

export function detectLoadUseHazard(
  registers: PipelineRegisters,
  cycle: number
): DataHazardResult | null {
  if (!registers.ex || !registers.id) {
    return null;
  }

  if (registers.ex.opcode !== 'lw') {
    return null;
  }

  const lwDest = getDestinationRegister(registers.ex);
  if (!lwDest) {
    return null;
  }

  const idSources = getSourceRegisters(registers.id);
  if (idSources.includes(lwDest)) {
    return {
      hazard: {
        type: 'data',
        subType: 'load-use',
        description: `Load-use冒险：lw指令后立即使用 ${lwDest}`,
        cycle,
        affectedInstructionId: registers.id.id,
        sourceInstructionId: registers.ex.id,
        resolved: false,
        forwardingUsed: false
      },
      forwardingPath: null,
      needsStall: true
    };
  }

  return null;
}

interface ControlHazardResult {
  hazard: Hazard | null;
  needsFlush: boolean;
  targetAddress: number | null;
}

export function detectControlHazard(
  registers: PipelineRegisters,
  cycle: number,
  pc: number
): ControlHazardResult {
  if (!registers.id) {
    return { hazard: null, needsFlush: false, targetAddress: null };
  }

  const inst = registers.id;

  if (inst.opcode === 'j' || inst.opcode === 'jal') {
    if (inst.address !== undefined) {
      return {
        hazard: {
          type: 'control',
          subType: 'jump',
          description: `控制冒险：跳转指令`,
          cycle,
          affectedInstructionId: inst.id,
          resolved: true,
          forwardingUsed: false
        },
        needsFlush: true,
        targetAddress: inst.address
      };
    }
  }

  if (inst.opcode === 'beq' || inst.opcode === 'bne') {
    return {
      hazard: {
        type: 'control',
        subType: 'branch',
        description: `控制冒险：分支指令 ${inst.opcode}`,
        cycle,
        affectedInstructionId: inst.id,
        resolved: false,
        forwardingUsed: false
      },
      needsFlush: true,
      targetAddress: inst.address !== undefined ? inst.address : null
    };
  }

  if (inst.opcode === 'jr') {
    return {
      hazard: {
        type: 'control',
        subType: 'jump',
        description: `控制冒险：寄存器跳转指令 jr`,
        cycle,
        affectedInstructionId: inst.id,
        resolved: true,
        forwardingUsed: false
      },
      needsFlush: true,
      targetAddress: null
    };
  }

  return { hazard: null, needsFlush: false, targetAddress: null };
}

export function evaluateBranchCondition(
  inst: Instruction,
  registerValues: Map<string, number>
): { taken: boolean; targetAddress: number | null } {
  if (inst.opcode !== 'beq' && inst.opcode !== 'bne') {
    return { taken: false, targetAddress: inst.address || null };
  }

  const rsValue = registerValues.get(inst.rs || '') || 0;
  const rtValue = registerValues.get(inst.rt || '') || 0;

  let taken = false;
  if (inst.opcode === 'beq') {
    taken = rsValue === rtValue;
  } else if (inst.opcode === 'bne') {
    taken = rsValue !== rtValue;
  }

  return {
    taken,
    targetAddress: taken ? (inst.address || null) : null
  };
}

export function countHazardStats(hazards: Hazard[]): {
  totalDataHazards: number;
  totalControlHazards: number;
  resolvedByForwarding: number;
  loadUseHazards: number;
} {
  let totalDataHazards = 0;
  let totalControlHazards = 0;
  let resolvedByForwarding = 0;
  let loadUseHazards = 0;

  for (const hazard of hazards) {
    if (hazard.type === 'data') {
      totalDataHazards++;
      if (hazard.subType === 'load-use') {
        loadUseHazards++;
      }
      if (hazard.forwardingUsed) {
        resolvedByForwarding++;
      }
    } else if (hazard.type === 'control') {
      totalControlHazards++;
    }
  }

  return { totalDataHazards, totalControlHazards, resolvedByForwarding, loadUseHazards };
}
