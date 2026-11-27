<div align="center">

# KRONVEX Official MCP Server (`kronvex-mcp`)

**Code-Mode Model Context Protocol Server · 98.4% Token Reduction · Zero Dependencies**

[![CI](https://github.com/KRONVEX/kronvex-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/KRONVEX/kronvex-mcp/actions/workflows/ci.yml)
[![Endpoint](https://img.shields.io/badge/Live%20MCP-mcp.kronvex.org%2Fmcp-10B981?style=flat-square)](https://mcp.kronvex.org/mcp)
[![Security Audit](https://img.shields.io/badge/NexusMCP%20Audit-100%2F100-00D4FF?style=flat-square)](https://kronvex.org/mcp)
[![Dependencies](https://img.shields.io/badge/dependencies-0-22E53A?style=flat-square)](package.json)
[![License](https://img.shields.io/badge/license-Apache%202.0-FFE024?style=flat-square)](LICENSE)

[Interactive MCP Playground](https://kronvex.org/mcp) · [Discovery Manifest](https://kronvex.org/.well-known/mcp.json) · [Public REST API](https://github.com/KRONVEX/kronvex-api) · [Official CLI](https://github.com/KRONVEX/kronvex-cli)

</div>

---

## Why Code Mode?

Traditional MCP servers inject 50–400 bloated tool JSON schemas (~42,000+ tokens) into every prompt. **KRONVEX MCP** applies the **NexusMCP Code Mode** pattern, collapsing all apps, local WebGPU AI models, `SKILL.md` workflows, Top 21 frontier research papers, services, and case studies into **2 read-only tools (~650 tokens total — 98.4% reduction)**:

| Mode | Tools Exposed | Approx. Prompt Cost |
| :--- | :--- | :---: |
| **Code Mode (Default)** | `kronvex_search`, `kronvex_execute` (or `kronvex_query` on Edge) | **~650 tokens** |
| **Classic Mode (`--mode classic`)** | 6 individual read-only `kronvex_*` tools | ~1,900 tokens |

## Instant Remote Connection (Zero Install)

Live public Streamable HTTP endpoint: **`https://mcp.kronvex.org/mcp`** (stateless Dual-Era `2025-03-26` + `2026-07-28 server/discover`).

### Antigravity / Claude Desktop / Cursor / Windsurf / Cline
```json
{
  "mcpServers": {
    "kronvex": {
      "type": "http",
      "url": "https://mcp.kronvex.org/mcp"
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)
```json
{
  "servers": {
    "kronvex": {
      "type": "http",
      "url": "https://mcp.kronvex.org/mcp"
    }
  }
}
```

### Claude Code CLI
```bash
claude mcp add --transport http kronvex https://mcp.kronvex.org/mcp
```

### Local `stdio` Mode (Zero Dependencies)
```bash
node bin/kronvex-mcp.mjs
# Or Classic Mode:
node bin/kronvex-mcp.mjs --mode classic
```

## 4-Layer Security Architecture

1. **Isolated `node:vm` Sandbox:** `Object.create(null)` context with zero access to `process`, `require`, `Buffer`, `fetch`, or environment variables.
2. **Per-Call Random UUID Data Boundaries:** Every upstream payload is wrapped in `<untrusted-data-UUID>` with an instruction sandwich against indirect prompt injection.
3. **Strict Read-Only Surface:** Every tool enforces `readOnlyHint: true`, `destructiveHint: false`, and `idempotentHint: true`.
4. **FilteredStdio & Origin/SSRF Guards:** Pure newline-delimited JSON-RPC `stdout` framing, 4 MiB body cap, Origin CSRF validation, retired `/sse` (`410 Gone`), and allowlisted `https://kronvex.org/api/*` upstream fetches.

## Testing

```bash
npm test
```

## License & Security

- Licensed under [Apache-2.0](LICENSE).
- Security disclosures: [KRONVEX Security Policy](https://github.com/KRONVEX/.github/blob/main/SECURITY.md).
