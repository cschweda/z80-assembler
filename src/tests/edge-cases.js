/**
 * @fileoverview Edge Case Tests - Tests for error conditions and boundary cases
 *
 * Validates assembler behavior with:
 * - Invalid syntax
 * - Out-of-range relative jumps
 * - Circular label references
 * - Overflow conditions
 * - Undefined symbols
 *
 * @module tests/edge-cases
 * @requires ../assembler
 */

import { Z80Assembler } from "../assembler.js";

/**
 * Edge case test cases
 */
export const EDGE_CASE_TESTS = [
  {
    id: "invalid-syntax-1",
    name: "Invalid Syntax - Unknown Instruction",
    description: "Tests handling of unknown instruction mnemonic",
    source: `.ORG $4200
START:  INVALID_INSTRUCTION A, 5
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Unknown|Invalid|Unsupported/,
  },
  {
    id: "invalid-syntax-2",
    name: "Invalid Syntax - Missing Operand",
    description: "Tests handling of missing required operands",
    source: `.ORG $4200
START:  LD A
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Expected|Missing|Unexpected/,
  },
  {
    id: "invalid-syntax-3",
    name: "Invalid Syntax - Invalid Register",
    description: "Tests handling of invalid register names",
    source: `.ORG $4200
START:  LD X, 5
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Invalid|Unknown|Unsupported/,
  },
  {
    id: "out-of-range-jr-1",
    name: "Out of Range - JR Forward Too Far",
    description: "Tests JR instruction with target beyond +127 bytes",
    source: `.ORG $4200
START:  JR TARGET
        .DS 200
TARGET: HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /out of range|Relative jump|offset/,
  },
  {
    id: "out-of-range-jr-2",
    name: "Out of Range - JR Backward Too Far",
    description: "Tests JR instruction with target beyond -128 bytes",
    source: `.ORG $4200
TARGET: HALT
        .DS 200
START:  JR TARGET
.END`,
    shouldFail: true,
    expectedErrorPattern: /out of range|Relative jump|offset/,
  },
  {
    id: "out-of-range-djnz",
    name: "Out of Range - DJNZ Too Far",
    description: "Tests DJNZ instruction with target out of range",
    source: `.ORG $4200
START:  DJNZ TARGET
        .DS 200
TARGET: HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /out of range|Relative jump|offset/,
  },
  {
    id: "undefined-symbol-1",
    name: "Undefined Symbol - Forward Reference in EQU",
    description: "Tests .EQU with undefined forward reference",
    source: `.ORG $4200
CONST  .EQU  UNDEFINED + 10
START: LD    A, CONST
       HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Undefined|symbol|label/,
  },
  {
    id: "undefined-symbol-2",
    name: "Undefined Symbol - Label Never Defined",
    description: "Tests use of label that is never defined",
    source: `.ORG $4200
START:  LD    A, (NEVER_DEFINED)
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Undefined|symbol|label/,
  },
  {
    id: "circular-reference-1",
    name: "Circular Reference - EQU Chain",
    description: "Tests circular reference in EQU definitions",
    source: `.ORG $4200
A      .EQU  B + 1
B      .EQU  A + 1
START: LD    A, A
       HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Circular|Undefined|symbol/,
  },
  {
    id: "overflow-1",
    name: "Overflow - 16-bit Address",
    description: "Tests handling of address overflow (beyond 16-bit)",
    source: `.ORG $FFFF
START:  LD    A, 5
        HALT
        .DS   10
.END`,
    shouldFail: false, // May or may not fail depending on implementation
    note: "Address wraps around in 16-bit space",
  },
  {
    id: "invalid-directive",
    name: "Invalid Directive",
    description: "Tests handling of unknown directive",
    source: `.ORG $4200
        .INVALID_DIRECTIVE
START:  HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Unknown|Invalid|Unexpected/,
  },
  {
    id: "malformed-number",
    name: "Malformed Number",
    description: "Tests handling of invalid number formats",
    source: `.ORG $4200
START:  LD    A, $GG
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Invalid|Unexpected|number/,
  },
  {
    id: "unclosed-string",
    name: "Unclosed String",
    description: "Tests handling of unclosed string literals",
    source: `.ORG $4200
START:  .DB   "Hello
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /String|Unexpected|EOF/,
  },
  {
    id: "invalid-rst",
    name: "Invalid RST Address",
    description: "Tests RST with invalid restart address",
    source: `.ORG $4200
START:  RST   9
        HALT
.END`,
    shouldFail: true,
    expectedErrorPattern: /Invalid|RST|address/,
  },
];

/**
 * Runs edge case tests
 *
 * @returns {Object} Test results with pass/fail counts
 */
export function runEdgeCaseTests() {
  const assembler = new Z80Assembler();
  const results = [];

  console.log("\n" + "=".repeat(70));
  console.log("                    EDGE CASE TESTS");
  console.log("=".repeat(70) + "\n");

  for (const test of EDGE_CASE_TESTS) {
    const result = assembler.assemble(test.source);
    const passed = test.shouldFail
      ? !result.success &&
        (test.expectedErrorPattern
          ? test.expectedErrorPattern.test(result.errors[0]?.message || "")
          : result.errors.length > 0)
      : result.success;

    results.push({
      id: test.id,
      name: test.name,
      passed,
      shouldFail: test.shouldFail,
      actualFailed: !result.success,
      errors: result.errors,
      note: test.note,
    });

    const status = passed ? "✓ PASS" : "✗ FAIL";
    const color = passed ? "\x1b[32m" : "\x1b[31m";
    const reset = "\x1b[0m";

    console.log(`${color}[${status}]${reset} ${test.name}`);
    console.log(`  Expected: ${test.shouldFail ? "FAIL" : "PASS"}`);
    console.log(`  Actual: ${result.success ? "PASS" : "FAIL"}`);

    if (!passed) {
      if (result.errors.length > 0) {
        console.log(`  Error: ${result.errors[0].message}`);
      }
      if (test.note) {
        console.log(`  Note: ${test.note}`);
      }
    }
    console.log();
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const total = results.length;

  console.log("=".repeat(70));
  console.log(`Total: ${total} | Passed: ${passed} | Failed: ${failed}`);
  console.log("=".repeat(70) + "\n");

  return {
    total,
    passed,
    failed,
    results,
  };
}

// Edge case tests are run separately - not automatically with main test suite
// Run with: node src/tests/edge-cases.js
// Or import and call: import('./edge-cases.js').then(m => m.runEdgeCaseTests());
