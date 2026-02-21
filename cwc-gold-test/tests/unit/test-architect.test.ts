import { describe, it, expect } from 'bun:test';
import { ToolPruner } from './src/optimization/tool-pruner.js';
import { ArchitectAgent } from './src/agents/architect.js';
import { ArchitectService } from './src/services/architect-service.js';
import type { PrunedToolIndex } from './src/types/architect.js';

describe('Phase 6: Architect-Builder Pattern', () => {
  describe('ToolPruner', () => {
    it('should load and prune catalog', () => {
      const pruner = new ToolPruner({
        max_relevant_tools: 20,
        min_relevance_score: 1,
        selection_strategy: 'hybrid',
      });

      const pruned = pruner.pruneCatalog();
      expect(pruned.pruned_count).toBeGreaterThan(0);
      expect(pruned.total_tools_available).toBe(1241);
      expect(pruned.token_estimate).toBeGreaterThan(0);
      expect(pruned.pruned_tools[0]).toHaveProperty('id');
      expect(pruned.pruned_tools[0]).toHaveProperty('name');
      expect(pruned.pruned_tools[0]).toHaveProperty('description');
    });

    it('should select relevant tools by keyword', () => {
      const pruner = new ToolPruner({
        max_relevant_tools: 20,
        min_relevance_score: 1,
        selection_strategy: 'keyword',
      });

      const result = pruner.selectRelevantTools('I need to work with databases');
      expect(result.selected_tools.length).toBeGreaterThan(0);
      expect(result.execution_time_ms).toBeGreaterThan(0);
    });

    it('should validate tool IDs', () => {
      const pruner = new ToolPruner({
        max_relevant_tools: 20,
        min_relevance_score: 1,
        selection_strategy: 'hybrid',
      });

      const catalog = pruner.pruneCatalog();
      const firstToolId = catalog.pruned_tools[0]?.id;
      expect(pruner.validateToolId(firstToolId || '')).toBe(true);
      expect(pruner.validateToolId('nonexistent-tool-xyz')).toBe(false);
    });
  });

  describe('ArchitectAgent', () => {
    it('should create an architect instance', () => {
      const agent = new ArchitectAgent();
      const config = agent.getConfig();
      expect(config.model_tier).toBe('haiku');
      expect(config.max_input_tokens).toBe(2000);
    });

    it('should reject empty requests', async () => {
      const agent = new ArchitectAgent();
      const pruner = new ToolPruner({
        max_relevant_tools: 20,
        min_relevance_score: 1,
        selection_strategy: 'hybrid',
      });

      const index = pruner.pruneCatalog();
      const response = await agent.plan('', index);

      expect('error_code' in response).toBe(true);
      if ('error_code' in response) {
        expect(response.error_code).toBe('INVALID_REQUEST');
      }
    });

    it('should generate a valid plan', async () => {
      const agent = new ArchitectAgent();
      const pruner = new ToolPruner({
        max_relevant_tools: 20,
        min_relevance_score: 1,
        selection_strategy: 'hybrid',
      });

      const index = pruner.pruneCatalog();
      const response = await agent.plan('I need to set up a database', index);

      expect('plan' in response).toBe(true);
      if ('plan' in response) {
        expect(response.plan.length).toBeGreaterThan(0);
        expect(response.total_steps).toBeGreaterThan(0);
        expect(response.estimated_tokens).toBeGreaterThan(0);
      }
    });

    it('should validate plans correctly', () => {
      const agent = new ArchitectAgent();
      const pruner = new ToolPruner({
        max_relevant_tools: 20,
        min_relevance_score: 1,
        selection_strategy: 'hybrid',
      });

      const index = pruner.pruneCatalog();
      const mockPlan = {
        request_summary: 'Test request',
        plan: [
          {
            step_id: 1,
            step_name: 'Do something',
            tool_needed: index.pruned_tools[0]?.id || 'test-tool',
            reasoning: 'Test reasoning',
            expected_output: 'Test output',
            dependencies: [],
          },
        ],
        total_steps: 1,
        estimated_tokens: 100,
        approval_required: false,
        confidence_score: 0.8,
        risks: [],
        execution_order: [1],
        timestamp: new Date().toISOString(),
      };

      const validation = agent.validatePlan(mockPlan, index);
      expect(validation.is_valid).toBe(true);
    });
  });

  describe('ArchitectService', () => {
    it('should create a service', () => {
      const service = new ArchitectService();
      const config = service.getConfig();
      expect(config.model_tier).toBe('haiku');
    });

    it('should generate plans end-to-end', async () => {
      const service = new ArchitectService();
      const response = await service.createPlanFromRequest('I need to work with design and database');

      expect(response).toBeDefined();
      if ('plan' in response) {
        expect(response.plan.length).toBeGreaterThan(0);
        expect(response.total_steps).toBeGreaterThan(0);
      }
    });

    it('should validate tools', () => {
      const service = new ArchitectService();
      const catalog = service.getPrunedCatalog();
      const firstToolId = catalog.pruned_tools[0]?.id;

      expect(service.validateTool(firstToolId || '')).toBe(true);
      expect(service.validateTool('fake-tool-123')).toBe(false);
    });
  });
});
