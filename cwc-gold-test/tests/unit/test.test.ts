/**
 * Unit tests for core Copilot Workflow Composer components
 * Tests Context Manager, Variable Resolver, and Parser logic
 */

import { describe, it, expect, beforeEach } from 'bun:test';
import { generateRunId, initializeContext } from './src/context/context-manager.js';
import {
  scanPrompt,
  parseReference,
  validateAndResolve,
  resolvePrompt,
  buildDependencyGraph,
  validateDependencyOrder,
  ForwardReferenceError,
  VariableNotFoundError,
} from './src/execution/variable-resolver.js';
import { validateWorkflowSafely } from './src/parsers/workflow-parser.js';
import type { Workflow, ExecutionContext } from './src/types/index.js';

describe('Context Manager', () => {
  it('should generate unique runIds with consistent format', () => {
    const runId1 = generateRunId('test-workflow');
    const runId2 = generateRunId('test-workflow');

    // Format: test-workflow-timestamp-hash
    expect(runId1).toMatch(/^test-workflow-\d{4}-\d{2}-\d{2}T\d{6}\d+Z-[a-f0-9]{6}$/);
    expect(runId2).toMatch(/^test-workflow-\d{4}-\d{2}-\d{2}T\d{6}\d+Z-[a-f0-9]{6}$/);
    expect(runId1).not.toEqual(runId2); // Should be unique
  });

  it('should initialize context with empty variables and results', () => {
    const workflow: Workflow = {
      version: '1.0',
      name: 'Test',
      steps: [],
      config: { timeout: 5000, retries: 1 },
    };

    const context = initializeContext(workflow);

    expect(context.runId).toBeDefined();
    expect(context.variables.size).toBe(0);
    expect(context.results.length).toBe(0);
    expect(context.config.timeout).toBe(5000);
  });
});

describe('Variable Resolver - Pattern Scanning', () => {
  it('should detect variable references in prompts', () => {
    const patterns = scanPrompt('Use ${steps.step1.output} and ${steps.step2.data}');
    expect(patterns.length).toBe(2);
    expect(patterns[0]).toBe('${steps.step1.output}');
    expect(patterns[1]).toBe('${steps.step2.data}');
  });

  it('should return empty array when no variables present', () => {
    const patterns = scanPrompt('No variables here');
    expect(patterns.length).toBe(0);
  });
});

describe('Variable Resolver - Reference Parsing', () => {
  it('should parse valid reference patterns', () => {
    const ref = parseReference('${steps.step1.output}');
    expect(ref.reference).toBe('steps.step1.output');
    expect(ref.path).toEqual(['steps', 'step1', 'output']);
  });

  it('should parse nested property references', () => {
    const ref = parseReference('${steps.step2.result.suggestions[0]}');
    expect(ref.path).toEqual(['steps', 'step2', 'result', 'suggestions[0]']);
  });

  it('should throw error for invalid pattern format', () => {
    expect(() => parseReference('invalid')).toThrow();
    expect(() => parseReference('${foo}')).toThrow();
  });
});

describe('Variable Resolver - Resolution & Validation', () => {
  let context: ExecutionContext;

  beforeEach(() => {
    context = {
      runId: 'test-run',
      variables: new Map([['output', 'step1 result']]),
      results: [
        {
          stepId: 'step1',
          success: true,
          output: 'step1 result',
          duration: 100,
          timestamp: new Date(),
          retriesAttempted: 0,
        },
      ],
      config: { timeout: 5000, retries: 1 },
      startTime: new Date(),
    };
  });

  it('should resolve variables from successful steps', () => {
    const reference = parseReference('${steps.step1.output}');
    const value = validateAndResolve(reference, context);
    expect(value).toBe('step1 result');
  });

  it('should throw ForwardReferenceError for non-executed steps', () => {
    const reference = parseReference('${steps.step2.output}');
    expect(() => validateAndResolve(reference, context)).toThrow(ForwardReferenceError);
  });

  it('should throw VariableNotFoundError for missing variables', () => {
    const reference = parseReference('${steps.step1.missing}');
    expect(() => validateAndResolve(reference, context)).toThrow(VariableNotFoundError);
  });

  it('should substitute variables in prompts', () => {
    const prompt = 'Result: ${steps.step1.output}';
    const resolved = resolvePrompt(prompt, context);
    expect(resolved).toBe('Result: step1 result');
  });

  it('should handle multiple variable substitutions', () => {
    context.variables.set('other', 'data');
    context.results.push({
      stepId: 'step2',
      success: true,
      output: 'data',
      duration: 100,
      timestamp: new Date(),
      retriesAttempted: 0,
    });

    const prompt = '${steps.step1.output} and ${steps.step2.other}';
    const resolved = resolvePrompt(prompt, context);
    expect(resolved).toBe('step1 result and data');
  });
});

describe('Variable Resolver - Dependency Analysis', () => {
  it('should build dependency graph from workflow steps', () => {
    const steps = [
      { id: 'step1', prompt: 'initial' },
      { id: 'step2', prompt: 'use ${steps.step1.output}' },
      { id: 'step3', prompt: 'use ${steps.step1.output} and ${steps.step2.output}' },
    ];

    const deps = buildDependencyGraph(steps);
    expect(deps['step2']).toEqual(['step1']);
    expect(deps['step3']).toContain('step1');
    expect(deps['step3']).toContain('step2');
  });

  it('should detect forward references during validation', () => {
    const steps = [
      { id: 'step1', prompt: 'use ${steps.step2.output}' }, // Forward reference!
      { id: 'step2', prompt: 'initial' },
    ];

    expect(() => validateDependencyOrder(steps)).toThrow(ForwardReferenceError);
  });

  it('should pass validation for correct dependency order', () => {
    const steps = [
      { id: 'step1', prompt: 'initial' },
      { id: 'step2', prompt: 'use ${steps.step1.output}' },
    ];

    expect(() => validateDependencyOrder(steps)).not.toThrow();
  });
});

describe('YAML Parser - Integration', () => {
  it('should validate correct workflow YAML', () => {
    const yaml = `
version: '1.0'
name: Test Workflow
steps:
  - id: step1
    agent: suggest
    prompt: Initial prompt
    output:
      type: variable
      name: result
`;

    const result = validateWorkflowSafely(yaml, 'test.yaml');
    expect(result.success).toBe(true);
    expect(result.workflow?.name).toBe('Test Workflow');
  });

  it('should reject workflow without step name for variable output', () => {
    const yaml = `
version: '1.0'
name: Test Workflow
steps:
  - id: step1
    agent: suggest
    prompt: Initial prompt
    output:
      type: variable
`;

    const result = validateWorkflowSafely(yaml, 'test.yaml');
    expect(result.success).toBe(false);
    expect(result.error).toContain('variable');
  });

  it('should reject invalid agent types', () => {
    const yaml = `
version: '1.0'
name: Test Workflow
steps:
  - id: step1
    agent: invalid-agent
    prompt: Prompt
    output:
      type: variable
      name: result
`;

    const result = validateWorkflowSafely(yaml, 'test.yaml');
    expect(result.success).toBe(false);
  });

  it('should detect and allow variable references in prompts', () => {
    const yaml = `
version: '1.0'
name: Test Workflow
steps:
  - id: step1
    agent: suggest
    prompt: Initial
    output:
      type: variable
      name: result1
  - id: step2
    agent: suggest
    prompt: Use \${steps.step1.result1}
    output:
      type: variable
      name: result2
`;

    const result = validateWorkflowSafely(yaml, 'test.yaml');
    expect(result.success).toBe(true);
  });
});

console.log('✅ All tests completed!');
