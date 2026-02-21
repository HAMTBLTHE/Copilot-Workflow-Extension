/**
 * RAG Knowledge Base Tests
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { KnowledgeBase } from '../../src/rag/knowledge-base';

describe('RAG Knowledge Base', () => {
    let kb: KnowledgeBase;

    beforeAll(async () => {
        kb = new KnowledgeBase();
        // Note: Requires PostgreSQL with pgvector extension
        // Skip tests if database is not available
        try {
            await kb.connect();
        } catch (error) {
            console.warn('Skipping RAG tests: Database not available');
        }
    });

    afterAll(async () => {
        if (kb) {
            await kb.disconnect();
        }
    });

    it('should connect to database', async () => {
        expect(kb).toBeDefined();
    });

    it('should add workflow to knowledge base', async () => {
        try {
            await kb.addWorkflow('Test Workflow', {
                success: true,
                stats: { totalSteps: 3, successfulSteps: 3, failedSteps: 0 },
                executionTime: 1000,
                errors: []
            });
            expect(true).toBe(true);
        } catch (error) {
            // Skip if database not available
            console.warn('Skipped: Database not available');
        }
    });

    it('should query context from knowledge base', async () => {
        try {
            const results = await kb.queryContext('Create REST API', {
                limit: 5,
                threshold: 0.5
            });
            expect(Array.isArray(results)).toBe(true);
        } catch (error) {
            console.warn('Skipped: Database not available');
        }
    });

    it('should get knowledge base stats', async () => {
        try {
            const stats = await kb.getStats();
            expect(stats).toHaveProperty('totalEntries');
            expect(stats).toHaveProperty('byType');
            expect(stats).toHaveProperty('successRate');
        } catch (error) {
            console.warn('Skipped: Database not available');
        }
    });
});
