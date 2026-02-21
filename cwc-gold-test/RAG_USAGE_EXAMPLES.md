# RAG System Usage Examples

This document demonstrates how to use the RAG (Retrieval-Augmented Generation) system and web scraping features.

---

## Basic Usage

### 1. First Workflow (No Context)

```bash
# First time running a workflow - no context available yet
cwc "Create a REST API with Express" --plan --auto-approve

# Output:
# 🧠 Querying knowledge base for similar workflows...
# ℹ️  No similar workflows found in knowledge base
# 📋 Phase A: Planning with Haiku...
# ✅ Generated plan with 5 steps
# ...
# 💾 Workflow results stored in knowledge base
```

### 2. Similar Workflow (With Context)

```bash
# Second time - RAG finds similar workflow
cwc "Build an Express REST API" --plan --auto-approve

# Output:
# 🧠 Querying knowledge base for similar workflows...
# ✅ Found 1 similar workflow(s)
# 📋 Phase A: Planning with Haiku...
# ✅ Generated plan with 5 steps (improved with context!)
# ...
```

### 3. With Web Scraping

```bash
# Enable web scraping in .env
export ANTHROPIC_API_KEY=your_key_here
export ENABLE_WEB_SCRAPING=true

# Run workflow that mentions a technology
cwc "Create a React app with TypeScript" --plan --auto-approve

# Output:
# 🧠 Querying knowledge base for similar workflows...
# ℹ️  No similar workflows found
# 🌐 Searching for react documentation...
# ✅ Documentation found
# 📋 Phase A: Planning with Haiku...
# ✅ Generated plan with context from docs
```

---

## Example Workflows

### Example 1: Simple API (First Run)

```bash
# Run the example workflow
cwc examples/rag-test-api.yaml

# This will:
# 1. Execute the workflow
# 2. Store results in knowledge base
# 3. Create .cwc/knowledge/knowledge.json
```

### Example 2: Similar API (Second Run)

```bash
# Run a similar workflow using natural language
cwc "Create a Node.js REST API" --plan --auto-approve

# This will:
# 1. Query knowledge base
# 2. Find the previous API workflow
# 3. Use that context for better planning
# 4. Generate improved plan
```

### Example 3: With URL Scraping

```bash
# Mention a URL in your request
cwc "Create an API following https://expressjs.com/en/starter/hello-world.html" --plan --auto-approve

# This will:
# 1. Detect the URL
# 2. Scrape the Express documentation
# 3. Use scraped content for planning
# 4. Generate plan based on official docs
```

---

## Testing the Knowledge Base

### Check Knowledge Base Stats

```typescript
// test-kb.ts
import { SimpleKnowledgeBase } from './src/rag/simple-knowledge-base';

const kb = new SimpleKnowledgeBase();
await kb.connect();

const stats = await kb.getStats();
console.log('Knowledge Base Stats:', stats);
// Output:
// {
//   totalEntries: 5,
//   byType: { workflow: 3, error: 1, 'web-scraped': 1 },
//   successRate: 0.8
// }

await kb.disconnect();
```

### Query for Similar Workflows

```typescript
// query-kb.ts
import { SimpleKnowledgeBase } from './src/rag/simple-knowledge-base';

const kb = new SimpleKnowledgeBase();
await kb.connect();

const results = await kb.queryContext('Create REST API', {
  limit: 5,
  threshold: 0.3
});

console.log('Similar workflows:', results);
// Output:
// [
//   {
//     content: 'Workflow: Create Simple REST API\nSuccess: true\n...',
//     similarity: 0.85,
//     metadata: { type: 'workflow', success: true, ... }
//   }
// ]

await kb.disconnect();
```

---

## Web Scraping Examples

### Scrape Documentation

```typescript
// scrape-docs.ts
import { ClaudeScraper } from './src/scraping/claude-scraper';

const scraper = new ClaudeScraper();

// Scrape Express.js docs
const docs = await scraper.scrapeDocumentation(
  'https://expressjs.com/en/starter/hello-world.html',
  'getting started'
);

console.log('Scraped docs:', docs);
// Output:
// {
//   title: 'Hello world',
//   description: 'Create a basic Express application',
//   examples: ['const express = require("express")...'],
//   url: 'https://expressjs.com/...',
//   scrapedAt: Date
// }
```

### Search Stack Overflow

```typescript
// search-so.ts
import { ClaudeScraper } from './src/scraping/claude-scraper';

const scraper = new ClaudeScraper();

// Search for error solutions
const solutions = await scraper.searchStackOverflow(
  'TypeError: Cannot read property of undefined'
);

console.log('Solutions:', solutions);
// Output:
// [
//   {
//     question: 'How to fix Cannot read property...',
//     answer: 'Use optional chaining (?.) or check if...',
//     votes: 1234,
//     link: 'https://stackoverflow.com/...',
//     accepted: true
//   }
// ]
```

---

## Knowledge Base File Structure

The simple knowledge base stores data in `.cwc/knowledge/knowledge.json`:

```json
[
  {
    "id": "workflow-1707304821234-abc123",
    "content": "Workflow: Create Simple REST API\nSuccess: true\nSteps: 4\nDuration: 12000ms",
    "metadata": {
      "type": "workflow",
      "source": "Create Simple REST API",
      "timestamp": "2026-02-07T10:00:21.234Z",
      "tags": ["workflow", "success", "create", "simple", "rest", "medium"],
      "success": true,
      "confidence": 1
    }
  },
  {
    "id": "web-1707304921456-def456",
    "content": "{\"title\":\"Express - Hello World\",\"description\":\"...\"}",
    "metadata": {
      "type": "web-scraped",
      "source": "https://expressjs.com/...",
      "timestamp": "2026-02-07T10:02:01.456Z",
      "tags": ["express", "documentation", "web-scraped"],
      "confidence": 0.85
    }
  }
]
```

---

## Workflow Execution Flow with RAG

```
User Request
    ↓
┌─────────────────────────────────┐
│ 1. Query Knowledge Base         │
│    - Search for similar         │
│    - Calculate similarity       │
│    - Return top 3 matches       │
└─────────────────────────────────┘
    ↓
┌─────────────────────────────────┐
│ 2. Web Scraping (if needed)     │
│    - Detect URL/technology      │
│    - Scrape documentation       │
│    - Extract relevant info      │
└─────────────────────────────────┘
    ↓
┌─────────────────────────────────┐
│ 3. Planning with Context        │
│    - Architect uses context     │
│    - Better quality plan        │
│    - Fewer errors               │
└─────────────────────────────────┘
    ↓
┌─────────────────────────────────┐
│ 4. Execution                    │
│    - Builder executes plan      │
│    - Safety checks applied      │
│    - Results tracked            │
└─────────────────────────────────┘
    ↓
┌─────────────────────────────────┐
│ 5. Store Results                │
│    - Save to knowledge base     │
│    - Update statistics          │
│    - Ready for next workflow    │
└─────────────────────────────────┘
```

---

## Tips and Best Practices

### 1. Build Up Context Gradually

```bash
# Start simple
cwc "Create a basic API" --plan --auto-approve

# Then build on it
cwc "Add authentication to the API" --plan --auto-approve

# The second workflow will use context from the first
```

### 2. Use Descriptive Names

```bash
# Good - descriptive
cwc "Create Express REST API with JWT authentication" --plan

# Less good - vague
cwc "Make an API" --plan
```

### 3. Enable Web Scraping for New Technologies

```bash
# Set in .env
ENABLE_WEB_SCRAPING=true
ANTHROPIC_API_KEY=your_key_here

# Now workflows can fetch latest docs
cwc "Create app with Next.js 14" --plan --auto-approve
```

### 4. Check Knowledge Base Periodically

```bash
# View knowledge base file
cat .cwc/knowledge/knowledge.json | jq '.'

# Count entries
cat .cwc/knowledge/knowledge.json | jq 'length'

# Filter by type
cat .cwc/knowledge/knowledge.json | jq '[.[] | select(.metadata.type == "workflow")]'
```

---

## Troubleshooting

### Knowledge Base Not Working

```bash
# Check if directory exists
ls -la .cwc/knowledge/

# Check if file exists
cat .cwc/knowledge/knowledge.json

# If missing, run a workflow to create it
cwc examples/rag-test-api.yaml
```

### Web Scraping Not Working

```bash
# Check environment variable
echo $ANTHROPIC_API_KEY

# Test manually
bun run test-scraper.ts

# Check logs
DEBUG=true cwc "Create API" --plan
```

### No Similar Workflows Found

This is normal for:
- First-time workflows
- Very specific/unique requests
- Empty knowledge base

Solution: Run more workflows to build up context!

---

## Performance Tips

### 1. Similarity Threshold

Lower threshold = more results, less relevant  
Higher threshold = fewer results, more relevant

Default: 0.3 (30% similarity)

### 2. Result Limit

Default: 3 similar workflows

More results = more context but slower planning

### 3. Cache Management

Web scraper caches results automatically.

To clear cache:
```typescript
const scraper = new ClaudeScraper();
scraper.clearCache();
```

---

## Next Steps

1. ✅ Run example workflows to populate knowledge base
2. ✅ Test similar workflows to see RAG in action
3. ✅ Enable web scraping for real-time docs
4. ✅ Monitor knowledge base growth
5. ✅ Upgrade to PostgreSQL for production (optional)

---

**Happy workflow composing with RAG! 🚀**
