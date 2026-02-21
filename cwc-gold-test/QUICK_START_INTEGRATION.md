# Quick Start: RAG + Mastra + Temporal Integration

**Fast-track guide to get started immediately**

---

## 🚀 Quick Setup (30 minutes)

### Step 1: Install Dependencies

```bash
# Core dependencies
bun add @mastra/core @mastra/rag
bun add @temporalio/client @temporalio/worker @temporalio/workflow @temporalio/activity
bun add @supabase/supabase-js
bun add openai @anthropic-ai/sdk
bun add pgvector

# Dev dependencies
bun add -D @types/pg
```

### Step 2: Set Up PostgreSQL + pgvector

```bash
# Install PostgreSQL (if not already installed)
brew install postgresql@15

# Start PostgreSQL
brew services start postgresql@15

# Create database
createdb cwc_knowledge

# Enable pgvector extension
psql cwc_knowledge -c "CREATE EXTENSION vector;"

# Create knowledge base table
psql cwc_knowledge << EOF
CREATE TABLE knowledge_base (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  embedding vector(1536),
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ON knowledge_base USING ivfflat (embedding vector_cosine_ops);
EOF
```

### Step 3: Set Up Temporal (Local Dev)

```bash
# Using Docker
docker run -d -p 7233:7233 -p 8233:8233 --name temporal temporalio/auto-setup:latest

# Verify Temporal is running
curl http://localhost:8233

# Open Temporal UI
open http://localhost:8233
```

### Step 4: Environment Variables

```bash
# Add to .env
cat >> .env << EOF

# RAG Configuration
DATABASE_URL=postgresql://localhost:5432/cwc_knowledge
OPENAI_API_KEY=your_openai_key_here

# Temporal Configuration
TEMPORAL_ADDRESS=localhost:7233

# Web Scraping
ANTHROPIC_API_KEY=your_anthropic_key_here
EOF
```

---

## 📝 Proof of Concept Code

### 1. RAG Knowledge Base (`src/rag/knowledge-base.ts`)

```typescript
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';

export class KnowledgeBase {
  private supabase;
  private openai;

  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_KEY!
    );
    this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  async addWorkflow(workflow: any, result: any) {
    // Generate embedding
    const text = `${workflow.name}: ${JSON.stringify(result)}`;
    const embedding = await this.generateEmbedding(text);

    // Store in vector DB
    await this.supabase.from('knowledge_base').insert({
      content: text,
      embedding,
      metadata: {
        type: 'workflow',
        name: workflow.name,
        success: result.success,
        timestamp: new Date().toISOString()
      }
    });
  }

  async queryContext(request: string, limit = 5) {
    // Generate query embedding
    const embedding = await this.generateEmbedding(request);

    // Search similar workflows
    const { data } = await this.supabase.rpc('match_documents', {
      query_embedding: embedding,
      match_threshold: 0.7,
      match_count: limit
    });

    return data;
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text
    });
    return response.data[0].embedding;
  }
}
```

### 2. Web Scraper (`src/scraping/claude-scraper.ts`)

```typescript
import Anthropic from '@anthropic-ai/sdk';

export class ClaudeScraper {
  private anthropic;

  constructor() {
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });
  }

  async scrapeDocumentation(url: string, topic: string): Promise<any> {
    // Fetch HTML
    const response = await fetch(url);
    const html = await response.text();

    // Extract with Claude Haiku
    const message = await this.anthropic.messages.create({
      model: 'claude-haiku-4.5',
      max_tokens: 4096,
      messages: [{
        role: 'user',
        content: `Extract ${topic} documentation from this HTML:\n\n${html.slice(0, 50000)}\n\nReturn as JSON with: {title, description, examples, apiReference}`
      }]
    });

    return JSON.parse(message.content[0].text);
  }

  async searchStackOverflow(errorMessage: string): Promise<any> {
    const searchUrl = `https://stackoverflow.com/search?q=${encodeURIComponent(errorMessage)}`;
    const response = await fetch(searchUrl);
    const html = await response.text();

    const message = await this.anthropic.messages.create({
      model: 'claude-haiku-4.5',
      max_tokens: 2048,
      messages: [{
        role: 'user',
        content: `Extract top 3 solutions for this error from Stack Overflow HTML:\n\n${html.slice(0, 30000)}\n\nReturn as JSON array: [{question, answer, votes, link}]`
      }]
    });

    return JSON.parse(message.content[0].text);
  }
}
```

### 3. Temporal Workflow (`src/temporal/workflows/execute-workflow.ts`)

```typescript
import { proxyActivities } from '@temporalio/workflow';
import type * as activities from '../activities';

const { generatePlan, queryRAG, executeStep, storeResults } = proxyActivities<typeof activities>({
  startToCloseTimeout: '10 minutes',
  retry: {
    initialInterval: '1s',
    backoffCoefficient: 2,
    maximumInterval: '1m',
    maximumAttempts: 5
  }
});

export async function executeWorkflowDurable(
  request: string,
  options: any
): Promise<any> {
  // Query RAG for context
  const context = await queryRAG(request);

  // Generate plan with context
  const plan = await generatePlan(request, context);

  // Execute steps
  const results = [];
  for (const step of plan.steps) {
    const result = await executeStep(step);
    results.push(result);
  }

  // Store results for learning
  await storeResults({ plan, results });

  return { plan, results };
}
```

### 4. Temporal Activities (`src/temporal/activities/index.ts`)

```typescript
import { KnowledgeBase } from '../../rag/knowledge-base';
import { ArchitectAgent } from '../../agents/architect';
import { BuilderAgent } from '../../agents/builder';

const knowledgeBase = new KnowledgeBase();
const architect = new ArchitectAgent();
const builder = new BuilderAgent();

export async function queryRAG(request: string) {
  return await knowledgeBase.queryContext(request);
}

export async function generatePlan(request: string, context: any) {
  return await architect.plan(request, context);
}

export async function executeStep(step: any) {
  return await builder.executeStep(step);
}

export async function storeResults(data: any) {
  await knowledgeBase.addWorkflow(data.plan, data.results);
}
```

### 5. Temporal Worker (`src/temporal/worker.ts`)

```typescript
import { Worker } from '@temporalio/worker';
import * as activities from './activities';

async function run() {
  const worker = await Worker.create({
    workflowsPath: require.resolve('./workflows'),
    activities,
    taskQueue: 'cwc-workflows'
  });

  await worker.run();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

### 6. Temporal Client (`src/temporal/client.ts`)

```typescript
import { Client } from '@temporalio/client';
import { executeWorkflowDurable } from './workflows/execute-workflow';

export async function startWorkflow(request: string, options: any) {
  const client = new Client({
    connection: {
      address: process.env.TEMPORAL_ADDRESS || 'localhost:7233'
    }
  });

  const handle = await client.workflow.start(executeWorkflowDurable, {
    args: [request, options],
    taskQueue: 'cwc-workflows',
    workflowId: `workflow-${Date.now()}`
  });

  return await handle.result();
}
```

---

## 🧪 Test It Out

### Test 1: RAG Knowledge Base

```typescript
// test-rag.ts
import { KnowledgeBase } from './src/rag/knowledge-base';

const kb = new KnowledgeBase();

// Add a workflow
await kb.addWorkflow(
  { name: 'Create REST API' },
  { success: true, steps: 5, duration: 120 }
);

// Query for similar workflows
const context = await kb.queryContext('Build an API with Express');
console.log('Similar workflows:', context);
```

### Test 2: Web Scraping

```typescript
// test-scraper.ts
import { ClaudeScraper } from './src/scraping/claude-scraper';

const scraper = new ClaudeScraper();

// Scrape Express.js docs
const docs = await scraper.scrapeDocumentation(
  'https://expressjs.com/en/starter/hello-world.html',
  'getting started'
);
console.log('Scraped docs:', docs);
```

### Test 3: Temporal Workflow

```bash
# Terminal 1: Start worker
bun src/temporal/worker.ts

# Terminal 2: Start workflow
bun src/temporal/client.ts
```

---

## 📊 Verify Everything Works

```bash
# 1. Check PostgreSQL
psql cwc_knowledge -c "SELECT COUNT(*) FROM knowledge_base;"

# 2. Check Temporal
curl http://localhost:8233/api/v1/namespaces/default/workflows

# 3. Run tests
bun test

# 4. Check logs
tail -f logs/cwc.log
```

---

## 🎯 Next Steps

1. ✅ Run the quick setup
2. ✅ Test each component individually
3. ✅ Integrate with existing CLI
4. ✅ Update tests
5. ✅ Deploy to production

---

**Estimated Time**: 30 minutes setup + 2 hours integration  
**Difficulty**: Medium  
**Impact**: High
