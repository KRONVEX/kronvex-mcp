import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleEdgeRequest } from '../worker/worker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(__dirname, '../bin/kronvex-mcp.mjs');
const FIXTURES = path.resolve(__dirname, './fixtures');

async function mockFetchJson(relPath) {
  const file = path.basename(relPath);
  return JSON.parse(fs.readFileSync(path.join(FIXTURES, file), 'utf-8'));
}

function runStdio(messages, extraArgs = []) {
  const input = messages.map((m) => JSON.stringify(m)).join('\n') + '\n';
  const r = spawnSync(process.execPath, [BIN, ...extraArgs], { input, encoding: 'utf-8', timeout: 10_000 });
  assert.equal(r.status, 0);
  return r.stdout.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

test('Stdio Code Mode: initialize, 2026-07-28 server/discover, 2 read-only tools & resources/prompts', () => {
  const replies = runStdio([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
    { jsonrpc: '2.0', id: 2, method: 'server/discover', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 4, method: 'resources/list', params: {} },
    { jsonrpc: '2.0', id: 5, method: 'prompts/list', params: {} },
  ]);

  assert.equal(replies.length, 5);
  assert.equal(replies[0].result.serverInfo.name, 'kronvex-mcp');
  assert.equal(replies[1].result.protocolVersion, '2026-07-28');
  assert.equal(replies[1].result.readOnly, true);
  assert.equal(replies[2].result.tools.length, 2);
  assert.deepEqual(replies[2].result.tools.map((t) => t.name), ['kronvex_search', 'kronvex_execute']);
  assert.ok(replies[2].result.tools.every((t) => t.annotations.readOnlyHint === true));
  assert.equal(replies[3].result.resources.length, 3);
  assert.equal(replies[4].result.prompts.length, 1);
});

test('Stdio Classic Mode exposes 6 individual read-only tools', () => {
  const [reply] = runStdio([{ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }], ['--mode', 'classic']);
  assert.equal(reply.result.tools.length, 6);
  assert.ok(reply.result.tools.every((t) => t.annotations.readOnlyHint === true));
});

test('Remote Streamable HTTP Worker handles /mcp JSON-RPC, UUID boundaries & retires /sse (410)', async () => {
  const sseRes = await handleEdgeRequest(new Request('https://mcp.kronvex.org/sse'), mockFetchJson);
  assert.equal(sseRes.status, 410);

  const callRes = await handleEdgeRequest(
    new Request('https://mcp.kronvex.org/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'kronvex_search', arguments: { query: 'webgpu', limit: 2 } } }),
    }),
    mockFetchJson
  );
  assert.equal(callRes.status, 200);
  const body = await callRes.json();
  assert.ok(body.result.structuredContent.totalMatches >= 1);
  assert.match(body.result.content[0].text, /<untrusted-data-[0-9a-f-]+>/);
});
