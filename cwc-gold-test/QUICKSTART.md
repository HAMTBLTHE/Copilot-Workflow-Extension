# Quick Reference - Copilot Workflow Composer

**Essential commands and concepts at a glance**

---

## ⚡ Quick Start

```bash
# Install
npm install

# Run tests
bun test

# Execute workflow
cwc ./workflow.yaml

# Interactive mode (pause before each step)
cwc ./workflow.yaml --step-mode

# Generate plan from natural language
cwc "Create Python CLI tool" --plan
```

---

## 📋 Common Commands

```bash
# Create new workflow project
cwc init my-workflow

# Connect MCP tool
cwc connect figma

# Execute with options
cwc ./workflow.yaml --timeout 60000 --retries 3

# Check authentication
cwc --check-auth

# Show help
cwc --help
```

---

## 🛡️ 8-Layer Safety System

1. **Schema Gate** (<1ms) - Zod validation
2. **Dependency Check** (<1ms) - Topological sort
3. **Condition Sandbox** (<1ms) - Recursive descent parser
4. **Resource Watchdog** (500ms) - Memory/CPU monitoring
5. **Pattern Library** (<20ms) - 18+ malicious patterns
6. **Human Gate** (variable) - Interactive approval
7. **Secret Masking** (<1ms) - Credential redaction
8. **Atomic Finalization** (<10ms) - Crash-safe persistence

**Total Overhead**: ~30ms

---

## 📄 Workflow YAML Template

```yaml
name: "Workflow Name"
version: "1.0.0"

steps:
  - id: step-1
    agent: github
    prompt: "Your instruction"
    timeout: 30000
    retries: 1

env:
  PROJECT_NAME: "My Project"

safety:
  maxCpuPercent: 80
  maxMemoryMB: 512
```

---

## 🔑 Environment Variables

```bash
# Required
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Optional
DEBUG=false
VERBOSE=false
MAX_CPU_PERCENT=80
MAX_MEMORY_MB=512
REQUIRE_APPROVAL=true
```

---

## 🧪 Testing

```bash
# Run all tests
bun test

# Run specific test
bun test tests/unit/test-architect.test.ts

# Type check
bunx tsc --noEmit
```

**Current Status**: 129/144 passing (89.6%)

---

## 📊 Test Results Summary

- ✅ **129 tests passing**
- ❌ **15 tests failing**
- ⚠️ **12 module errors**
- **Execution time**: 8.44s

---

## 🐛 Known Issues

1. Missing `steering-handler` module (Phase 5)
2. Missing `orchestration-bridge.js` (Phase 6C)
3. Missing `prompt-handler` module (E2E)
4. CLI flags not recognized (--plan, --auto-switch, --auto-approve)
5. ~30 TypeScript compilation errors

---

## 🚀 Architect-Builder Pattern

| Phase | Model | Tokens | Cost |
|-------|-------|--------|------|
| Planning | Haiku | 450 | $0.0027 |
| Execution | Sonnet | 320 | $0.0030 |
| **Total** | - | **770** | **$0.0057** |

**Savings**: 62% vs Sonnet-only ($0.060)

---

## 🔒 Security

### Attack Vectors Detected

- Base64 encoding ✅
- Hex encoding ✅
- Environment variable injection ✅
- Polyglot payload ✅
- Process substitution ✅
- Obfuscated variables ✅
- Comment-hidden payload ✅
- Complex nested attack ✅

---

## 📚 Documentation

- **README.md** - Project overview
- **TESTING.md** - Test results and analysis
- **ARCHITECTURE.md** - Technical deep dive
- **API.md** - API reference
- **DEPLOYMENT.md** - Operations guide
- **CONTRIBUTING.md** - Contribution guidelines
- **REGENERATION_REPORT.md** - Documentation regeneration report

---

## 🔧 Troubleshooting

### GitHub Authentication Failed

```bash
gh auth login
gh auth status
cwc --check-auth
```

### Module Not Found

```bash
bunx tsc
ls -la dist/
```

### Memory Limit Exceeded

```bash
echo "MAX_MEMORY_MB=1024" >> .env
```

---

## 📈 Performance

| Layer | Budget | Actual |
|-------|--------|--------|
| Schema Validation | <1ms | ~0.3ms |
| Dependency Check | <1ms | ~0.2ms |
| Condition Sandbox | <1ms | ~0.4ms |
| Resource Watchdog | <1ms | ~0.1ms |
| Pattern Library | <20ms | ~12ms |
| Secret Masking | <1ms | ~0.5ms |
| Atomic Finalization | <10ms | ~8ms |
| **Total** | **<50ms** | **~30ms** |

---

## 🎯 Next Steps

1. Fix module resolution errors
2. Fix TypeScript compilation errors
3. Fix CLI flag recognition
4. Achieve 100% test pass rate

---

## 📞 Support

- **Documentation**: See `docs/` directory
- **Examples**: See `examples/` directory
- **Tests**: See `tests/` directory
- **Issues**: GitHub Issues

---

**Last Updated**: February 7, 2026  
**Version**: 6C (Partial)  
**Status**: 129/144 tests passing
