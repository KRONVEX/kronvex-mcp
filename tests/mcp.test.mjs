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
  assert.equal(replies[0].result.serverInfo.version, '2.2.0');
  assert.equal(replies[1].result.protocolVersion, '2026-07-28');
  assert.equal(replies[1].result.readOnly, true);
  assert.equal(replies[2].result.tools.length, 2);
  assert.deepEqual(replies[2].result.tools.map((t) => t.name), ['kronvex_search', 'kronvex_execute']);
  assert.ok(replies[2].result.tools.every((t) => t.annotations.readOnlyHint === true));
  assert.equal(replies[3].result.resources.length, 5);
  assert.ok(replies[3].result.resources.some((r) => r.uri === 'kronvex://blog'));
  assert.ok(replies[3].result.resources.some((r) => r.uri === 'kronvex://markets'));
  assert.equal(replies[4].result.prompts.length, 2);
});

test('Stdio Classic Mode exposes 9 individual read-only tools including projects, blog and markets', () => {
  const [reply] = runStdio([{ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }], ['--mode', 'classic']);
  assert.equal(reply.result.tools.length, 9);
  assert.ok(reply.result.tools.some((t) => t.name === 'kronvex_list_projects'));
  assert.ok(reply.result.tools.some((t) => t.name === 'kronvex_list_blog'));
  assert.ok(reply.result.tools.some((t) => t.name === 'kronvex_get_markets'));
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

  const blogSearchRes = await handleEdgeRequest(
    new Request('https://mcp.kronvex.org/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'kronvex_search', arguments: { query: 'python', category: 'blog', limit: 5 } } }),
    }),
    mockFetchJson
  );
  assert.equal(blogSearchRes.status, 200);
  assert.ok((await blogSearchRes.json()).result.structuredContent.totalMatches >= 1);

  const blogResourceRes = await handleEdgeRequest(
    new Request('https://mcp.kronvex.org/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'resources/read', params: { uri: 'kronvex://blog' } }),
    }),
    mockFetchJson
  );
  assert.equal(blogResourceRes.status, 200);
  assert.equal((await blogResourceRes.json()).result.contents[0].uri, 'kronvex://blog');

  const marketsSearchRes = await handleEdgeRequest(
    new Request('https://mcp.kronvex.org/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'kronvex_search', arguments: { query: 'NVDA', category: 'markets', limit: 3 } } }),
    }),
    mockFetchJson
  );
  assert.equal(marketsSearchRes.status, 200);
  assert.ok((await marketsSearchRes.json()).result.structuredContent.totalMatches >= 1);

  const marketsResourceRes = await handleEdgeRequest(
    new Request('https://mcp.kronvex.org/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 13, method: 'resources/read', params: { uri: 'kronvex://markets' } }),
    }),
    mockFetchJson
  );
  assert.equal(marketsResourceRes.status, 200);
  assert.equal((await marketsResourceRes.json()).result.contents[0].uri, 'kronvex://markets');
});
