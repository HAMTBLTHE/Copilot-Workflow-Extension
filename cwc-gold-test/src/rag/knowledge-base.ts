/**
 * RAG Knowledge Base
 * 
 * Manages vector embeddings and similarity search for workflow context.
 * Uses PostgreSQL with pgvector for efficient vector operations.
 */

import { Client } from 'pg';
import type { WorkflowExecutionResult } from '../types/index.js';

export interface KnowledgeEntry {
    id: string;
    content: string;
    embedding: number[];
    metadata: {
        type: 'workflow' | 'error' | 'documentation' | 'tool' | 'web-scraped';
        source: string;
        timestamp: Date;
        tags: string[];
        confidence?: number;
        success?: boolean;
    };
}

export interface QueryResult {
    content: string;
    similarity: number;
    metadata: KnowledgeEntry['metadata'];
}

export class KnowledgeBase {
    private client: Client;
    private embeddingCache: Map<string, number[]>;

    constructor(connectionString?: string) {
        this.client = new Client({
            connectionString: connectionString || process.env.DATABASE_URL || 'postgresql://localhost:5432/cwc_knowledge'
        });
        this.embeddingCache = new Map();
    }

    async connect(): Promise<void> {
        await this.client.connect();
        await this.ensureSchema();
    }

    async disconnect(): Promise<void> {
        await this.client.end();
    }

    private async ensureSchema(): Promise<void> {
        // Create extension if not exists
        await this.client.query('CREATE EXTENSION IF NOT EXISTS vector;');

        // Create table if not exists
        await this.client.query(`
      CREATE TABLE IF NOT EXISTS knowledge_base (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        content TEXT NOT NULL,
        embedding vector(1536),
        metadata JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

        // Create index for vector similarity search
        await this.client.query(`
      CREATE INDEX IF NOT EXISTS knowledge_base_embedding_idx 
      ON knowledge_base USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100);
    `);

        // Create function for similarity search
        await this.client.query(`
      CREATE OR REPLACE FUNCTION match_documents(
        query_embedding vector(1536),
        match_threshold float,
        match_count int
      )
      RETURNS TABLE (
        id uuid,
        content text,
        metadata jsonb,
        similarity float
      )
      LANGUAGE plpgsql
      AS $$
      BEGIN
        RETURN QUERY
        SELECT
          knowledge_base.id,
          knowledge_base.content,
          knowledge_base.metadata,
          1 - (knowledge_base.embedding <=> query_embedding) as similarity
        FROM knowledge_base
        WHERE 1 - (knowledge_base.embedding <=> query_embedding) > match_threshold
        ORDER BY knowledge_base.embedding <=> query_embedding
        LIMIT match_count;
      END;
      $$;
    `);
    }

    /**
     * Add a workflow execution to the knowledge base
     */
    async addWorkflow(
        workflowName: string,
        result: WorkflowExecutionResult,
        additionalContext?: string
    ): Promise<void> {
        const content = this.formatWorkflowContent(workflowName, result, additionalContext);
        const embedding = await this.generateEmbedding(content);

        await this.client.query(
            `INSERT INTO knowledge_base (content, embedding, metadata) VALUES ($1, $2, $3)`,
            [
                content,
                JSON.stringify(embedding),
                JSON.stringify({
                    type: 'workflow',
                    source: workflowName,
                    timestamp: new Date(),
                    tags: this.extractTags(workflowName, result),
                    success: result.success,
                    confidence: result.stats?.successfulSteps / result.stats?.totalSteps || 0
                })
            ]
        );
    }

    /**
     * Add error resolution to the knowledge base
     */
    async addErrorResolution(
        error: string,
        resolution: string,
        context?: string
    ): Promise<void> {
        const content = `Error: ${error}\nResolution: ${resolution}\nContext: ${context || 'N/A'}`;
        const embedding = await this.generateEmbedding(content);

        await this.client.query(
            `INSERT INTO knowledge_base (content, embedding, metadata) VALUES ($1, $2, $3)`,
            [
                content,
                JSON.stringify(embedding),
                JSON.stringify({
                    type: 'error',
                    source: 'error-resolution',
                    timestamp: new Date(),
                    tags: ['error', 'resolution'],
                    confidence: 0.9
                })
            ]
        );
    }

    /**
     * Add web-scraped documentation to the knowledge base
     */
    async addWebScrapedDocs(
        url: string,
        topic: string,
        content: string
    ): Promise<void> {
        const embedding = await this.generateEmbedding(content);

        await this.client.query(
            `INSERT INTO knowledge_base (content, embedding, metadata) VALUES ($1, $2, $3)`,
            [
                content,
                JSON.stringify(embedding),
                JSON.stringify({
                    type: 'web-scraped',
                    source: url,
                    timestamp: new Date(),
                    tags: [topic, 'documentation', 'web-scraped'],
                    confidence: 0.85
                })
            ]
        );
    }

    /**
     * Query the knowledge base for relevant context
     */
    async queryContext(
        query: string,
        options: {
            limit?: number;
            threshold?: number;
            type?: KnowledgeEntry['metadata']['type'];
        } = {}
    ): Promise<QueryResult[]> {
        const { limit = 5, threshold = 0.7, type } = options;

        // Generate query embedding
        const queryEmbedding = await this.generateEmbedding(query);

        // Search for similar documents
        const result = await this.client.query(
            `SELECT * FROM match_documents($1::vector, $2, $3)`,
            [JSON.stringify(queryEmbedding), threshold, limit]
        );

        // Filter by type if specified
        let results = result.rows;
        if (type) {
            results = results.filter((row: any) => row.metadata.type === type);
        }

        return results.map((row: any) => ({
            content: row.content,
            similarity: row.similarity,
            metadata: row.metadata
        }));
    }

    /**
     * Generate embedding for text using OpenAI
     * Falls back to simple hash if OpenAI is not available
     */
    private async generateEmbedding(text: string): Promise<number[]> {
        // Check cache first
        if (this.embeddingCache.has(text)) {
            return this.embeddingCache.get(text)!;
        }

        // Try OpenAI if available
        if (process.env.OPENAI_API_KEY) {
            try {
                const OpenAI = (await import('openai')).default;
                const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

                const response = await openai.embeddings.create({
                    model: 'text-embedding-3-small',
                    input: text.slice(0, 8000) // Limit to 8K chars
                });

                const embedding = response.data[0].embedding;
                this.embeddingCache.set(text, embedding);
                return embedding;
            } catch (error) {
                console.warn('OpenAI embedding failed, using fallback:', error);
            }
        }

        // Fallback: Simple hash-based embedding (for development)
        return this.generateFallbackEmbedding(text);
    }

    /**
     * Generate a simple fallback embedding (for development without OpenAI)
     */
    private generateFallbackEmbedding(text: string): number[] {
        const embedding = new Array(1536).fill(0);

        // Simple hash-based approach
        for (let i = 0; i < text.length; i++) {
            const charCode = text.charCodeAt(i);
            const index = (charCode * (i + 1)) % 1536;
            embedding[index] += charCode / 1000;
        }

        // Normalize
        const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
        return embedding.map(val => val / (magnitude || 1));
    }

    /**
     * Format workflow content for storage
     */
    private formatWorkflowContent(
        workflowName: string,
        result: WorkflowExecutionResult,
        additionalContext?: string
    ): string {
        const parts = [
            `Workflow: ${workflowName}`,
            `Success: ${result.success}`,
            `Steps: ${result.stats?.totalSteps || 0}`,
            `Duration: ${result.executionTime || 0}ms`
        ];

        if (result.summary) {
            parts.push(`Summary: ${result.summary}`);
        }

        if (additionalContext) {
            parts.push(`Context: ${additionalContext}`);
        }

        if (result.errors && result.errors.length > 0) {
            parts.push(`Errors: ${result.errors.map(e => e.message).join(', ')}`);
        }

        return parts.join('\n');
    }

    /**
     * Extract tags from workflow name and result
     */
    private extractTags(workflowName: string, result: WorkflowExecutionResult): string[] {
        const tags = ['workflow'];

        // Add success/failure tag
        tags.push(result.success ? 'success' : 'failure');

        // Extract keywords from workflow name
        const keywords = workflowName.toLowerCase().match(/\b\w+\b/g) || [];
        tags.push(...keywords.filter(k => k.length > 3));

        // Add step count category
        const stepCount = result.stats?.totalSteps || 0;
        if (stepCount <= 3) tags.push('simple');
        else if (stepCount <= 10) tags.push('medium');
        else tags.push('complex');

        return [...new Set(tags)]; // Remove duplicates
    }

    /**
     * Get statistics about the knowledge base
     */
    async getStats(): Promise<{
        totalEntries: number;
        byType: Record<string, number>;
        successRate: number;
    }> {
        const totalResult = await this.client.query('SELECT COUNT(*) FROM knowledge_base');
        const total = parseInt(totalResult.rows[0].count);

        const typeResult = await this.client.query(`
      SELECT metadata->>'type' as type, COUNT(*) as count
      FROM knowledge_base
      GROUP BY metadata->>'type'
    `);

        const byType: Record<string, number> = {};
        typeResult.rows.forEach((row: any) => {
            byType[row.type] = parseInt(row.count);
        });

        const successResult = await this.client.query(`
      SELECT COUNT(*) as count
      FROM knowledge_base
      WHERE metadata->>'success' = 'true'
    `);
        const successCount = parseInt(successResult.rows[0].count);

        return {
            totalEntries: total,
            byType,
            successRate: total > 0 ? successCount / total : 0
        };
    }
}
