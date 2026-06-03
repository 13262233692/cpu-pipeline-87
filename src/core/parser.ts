import type { Instruction, ParseResult, ParseError, OpcodeType, InstructionType } from './types';

const R_TYPE_OPCODES: OpcodeType[] = ['add', 'sub', 'and', 'or', 'slt', 'jr'];
const I_TYPE_OPCODES: OpcodeType[] = ['addi', 'lw', 'sw', 'beq', 'bne', 'li'];
const J_TYPE_OPCODES: OpcodeType[] = ['j', 'jal'];

const ALL_OPCODES = [...R_TYPE_OPCODES, ...I_TYPE_OPCODES, ...J_TYPE_OPCODES];

function generateId(): string {
  return `inst_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function getInstructionType(opcode: OpcodeType): InstructionType {
  if (R_TYPE_OPCODES.includes(opcode)) return 'R';
  if (I_TYPE_OPCODES.includes(opcode)) return 'I';
  if (J_TYPE_OPCODES.includes(opcode)) return 'J';
  throw new Error(`Unknown opcode: ${opcode}`);
}

function isValidRegister(reg: string): boolean {
  const validRegisters = [
    '$zero', '$at', '$v0', '$v1',
    '$a0', '$a1', '$a2', '$a3',
    '$t0', '$t1', '$t2', '$t3', '$t4', '$t5', '$t6', '$t7',
    '$s0', '$s1', '$s2', '$s3', '$s4', '$s5', '$s6', '$s7',
    '$t8', '$t9',
    '$k0', '$k1',
    '$gp', '$sp', '$fp', '$ra'
  ];
  if (validRegisters.includes(reg)) return true;
  if (/^\$\d+$/.test(reg)) {
    const num = parseInt(reg.slice(1));
    return num >= 0 && num <= 31;
  }
  return false;
}

function parseImmediate(value: string): number | null {
  if (/^-?\d+$/.test(value)) {
    return parseInt(value);
  }
  if (/^0x[0-9a-fA-F]+$/.test(value)) {
    return parseInt(value, 16);
  }
  return null;
}

function parseLabel(line: string): string | null {
  const labelMatch = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*):/);
  return labelMatch ? labelMatch[1] : null;
}

function removeComments(line: string): string {
  const commentIndex = line.indexOf('#');
  return commentIndex !== -1 ? line.slice(0, commentIndex) : line;
}

function parseInstructionLine(
  line: string,
  lineNumber: number,
  labels: Map<string, number>
): { instruction: Instruction | null; error: ParseError | null; hasLabel: boolean; label?: string } {
  const trimmedLine = line.trim();
  
  if (!trimmedLine) {
    return { instruction: null, error: null, hasLabel: false };
  }

  let processedLine = trimmedLine;
  let label: string | undefined;
  
  const labelMatch = parseLabel(trimmedLine);
  if (labelMatch) {
    label = labelMatch;
    processedLine = trimmedLine.replace(/^[a-zA-Z_][a-zA-Z0-9_]*:/, '').trim();
  }

  if (!processedLine) {
    return { instruction: null, error: null, hasLabel: true, label };
  }

  const parts = processedLine.split(/[\s,]+/).filter(Boolean);
  
  if (parts.length === 0) {
    return { instruction: null, error: null, hasLabel: !!label, label };
  }

  const opcode = parts[0].toLowerCase() as OpcodeType;
  
  if (!ALL_OPCODES.includes(opcode)) {
    return {
      instruction: null,
      error: {
        line: lineNumber,
        message: `Unknown opcode: ${opcode}`,
        raw: line
      },
      hasLabel: !!label,
      label
    };
  }

  const type = getInstructionType(opcode);
  const instruction: Instruction = {
    id: generateId(),
    raw: line,
    type,
    opcode,
    lineNumber,
    label
  };

  try {
    switch (opcode) {
      case 'add':
      case 'sub':
      case 'and':
      case 'or':
      case 'slt':
        if (parts.length !== 4) {
          throw new Error(`Expected 3 operands for ${opcode}, got ${parts.length - 1}`);
        }
        if (!isValidRegister(parts[1])) throw new Error(`Invalid destination register: ${parts[1]}`);
        if (!isValidRegister(parts[2])) throw new Error(`Invalid source register: ${parts[2]}`);
        if (!isValidRegister(parts[3])) throw new Error(`Invalid source register: ${parts[3]}`);
        instruction.rd = parts[1];
        instruction.rs = parts[2];
        instruction.rt = parts[3];
        break;

      case 'jr':
        if (parts.length !== 2) {
          throw new Error(`Expected 1 operand for jr, got ${parts.length - 1}`);
        }
        if (!isValidRegister(parts[1])) throw new Error(`Invalid register: ${parts[1]}`);
        instruction.rs = parts[1];
        break;

      case 'addi':
        if (parts.length !== 4) {
          throw new Error(`Expected 3 operands for addi, got ${parts.length - 1}`);
        }
        if (!isValidRegister(parts[1])) throw new Error(`Invalid destination register: ${parts[1]}`);
        if (!isValidRegister(parts[2])) throw new Error(`Invalid source register: ${parts[2]}`);
        const addiImm = parseImmediate(parts[3]);
        if (addiImm === null) throw new Error(`Invalid immediate: ${parts[3]}`);
        instruction.rt = parts[1];
        instruction.rs = parts[2];
        instruction.imm = addiImm;
        break;

      case 'li':
        if (parts.length !== 3) {
          throw new Error(`Expected 2 operands for li, got ${parts.length - 1}`);
        }
        if (!isValidRegister(parts[1])) throw new Error(`Invalid destination register: ${parts[1]}`);
        const liImm = parseImmediate(parts[2]);
        if (liImm === null) throw new Error(`Invalid immediate: ${parts[2]}`);
        instruction.rt = parts[1];
        instruction.imm = liImm;
        break;

      case 'lw':
      case 'sw':
        if (parts.length !== 3) {
          throw new Error(`Expected 2 operands for ${opcode}, got ${parts.length - 1}`);
        }
        if (!isValidRegister(parts[1])) throw new Error(`Invalid register: ${parts[1]}`);
        const memMatch = parts[2].match(/^(-?\d+)\((\$\w+)\)$/);
        if (!memMatch) throw new Error(`Invalid memory format: ${parts[2]}. Use format: offset($reg)`);
        const offset = parseImmediate(memMatch[1]);
        if (offset === null) throw new Error(`Invalid offset: ${memMatch[1]}`);
        if (!isValidRegister(memMatch[2])) throw new Error(`Invalid base register: ${memMatch[2]}`);
        instruction.rt = parts[1];
        instruction.rs = memMatch[2];
        instruction.imm = offset;
        break;

      case 'beq':
      case 'bne':
        if (parts.length !== 4) {
          throw new Error(`Expected 3 operands for ${opcode}, got ${parts.length - 1}`);
        }
        if (!isValidRegister(parts[1])) throw new Error(`Invalid register: ${parts[1]}`);
        if (!isValidRegister(parts[2])) throw new Error(`Invalid register: ${parts[2]}`);
        instruction.rs = parts[1];
        instruction.rt = parts[2];
        instruction.targetLabel = parts[3];
        break;

      case 'j':
      case 'jal':
        if (parts.length !== 2) {
          throw new Error(`Expected 1 operand for ${opcode}, got ${parts.length - 1}`);
        }
        instruction.targetLabel = parts[1];
        break;
    }

    return { instruction, error: null, hasLabel: !!label, label };
  } catch (e) {
    return {
      instruction: null,
      error: {
        line: lineNumber,
        message: e instanceof Error ? e.message : 'Parse error',
        raw: line
      },
      hasLabel: !!label,
      label
    };
  }
}

export function parseAssembly(code: string): ParseResult {
  const lines = code.split('\n');
  const instructions: Instruction[] = [];
  const errors: ParseError[] = [];
  const labels = new Map<string, number>();
  
  const instructionLines: { line: string; lineNumber: number; label?: string }[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = removeComments(lines[i]);
    const result = parseInstructionLine(line, i + 1, labels);
    
    if (result.error) {
      errors.push(result.error);
    }
    
    if (result.label) {
      labels.set(result.label, instructionLines.length);
    }
    
    if (result.instruction || result.hasLabel) {
      instructionLines.push({
        line: lines[i],
        lineNumber: i + 1,
        label: result.label
      });
    }
  }
  
  for (let i = 0; i < instructionLines.length; i++) {
    const { line, lineNumber } = instructionLines[i];
    const cleanLine = removeComments(line);
    const result = parseInstructionLine(cleanLine, lineNumber, labels);
    
    if (result.instruction) {
      const inst = result.instruction;
      
      if (inst.targetLabel && labels.has(inst.targetLabel)) {
        inst.address = labels.get(inst.targetLabel);
      } else if (inst.targetLabel && (inst.opcode === 'beq' || inst.opcode === 'bne')) {
        const targetAddr = parseImmediate(inst.targetLabel);
        if (targetAddr !== null) {
          inst.address = targetAddr;
        }
      } else if (inst.targetLabel && (inst.opcode === 'j' || inst.opcode === 'jal')) {
        const targetAddr = parseImmediate(inst.targetLabel);
        if (targetAddr !== null) {
          inst.address = targetAddr;
        }
      }
      
      instructions.push(inst);
    }
  }
  
  return { instructions, errors, labels };
}

export const EXAMPLE_CODES = {
  simple: `# Simple arithmetic example
addi $t0, $zero, 5
addi $t1, $zero, 10
add $t2, $t0, $t1
sub $t3, $t1, $t0`,

  dataHazard: `# Data hazard with forwarding example
add $t0, $t1, $t2
sub $t3, $t0, $t4
and $t5, $t0, $t6
or $t7, $t0, $t8`,

  loadUseHazard: `# Load-use hazard example
lw $t0, 0($sp)
add $t1, $t0, $t2
sub $t3, $t4, $t5`,

  controlHazard: `# Control hazard (branch) example
addi $t0, $zero, 1
addi $t1, $zero, 2
beq $t0, $t1, equal
add $t2, $t0, $t1
j end
equal:
sub $t2, $t0, $t1
end:`,

  fullPipeline: `# Full pipeline demonstration
addi $s0, $zero, 0
addi $s1, $zero, 10
addi $s2, $zero, 0
loop:
add $s2, $s2, $s0
addi $s0, $s0, 1
bne $s0, $s1, loop
sw $s2, 0($sp)`
};
