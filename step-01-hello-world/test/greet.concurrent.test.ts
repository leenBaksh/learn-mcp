import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

interface JsonRpcMessage {
  jsonrpc: "2.0";
  id: number;
  result?: { content?: { type: string; text: string }[]; isError?: boolean };
  error?: { code: number; message: string };
}

const REQUEST_COUNT = 20;
const names = Array.from(
  { length: REQUEST_COUNT },
  (_, i) => `Tester-${String(i + 1).padStart(2, "0")}`,
);

// The server may answer with plain JSON or an event stream; handle both.
// For a stream, look at every `data:` line and keep the JSON-RPC message
// whose id matches the request we sent.
async function readJsonRpc(
  response: Response,
  expectedId: number,
): Promise<JsonRpcMessage> {
  const raw = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/event-stream")) {
    return JSON.parse(raw) as JsonRpcMessage;
  }

  const messages = raw
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .filter((payload) => payload.length > 0)
    .map((payload) => JSON.parse(payload) as JsonRpcMessage);

  const match = messages.find((message) => message.id === expectedId);
  if (!match) {
    throw new Error(`No response with id ${expectedId} in event stream: ${raw}`);
  }
  return match;
}

async function callGreet(name: string, id: number) {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": "greet",
      "Host": "localhost",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name: "greet",
        arguments: { name },
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": { name: "vitest", version: "1.0.0" },
        },
      },
    }),
  });
  return { response, message: await readJsonRpc(response, id) };
}

describe("greet keeps no state between concurrent requests", () => {
  it("returns each caller's own name and no one else's", async () => {
    // All 20 requests start together, so they overlap in time.
    const results = await Promise.all(
      names.map((name, index) => callGreet(name, index + 1)),
    );

    results.forEach(({ response, message }, index) => {
      const myName = names[index];
      expect(response.status).toBe(200);
      expect(message.error).toBeUndefined();
      expect(message.id).toBe(index + 1);
      expect(message.result?.isError).not.toBe(true);

      const text = message.result?.content?.[0]?.text ?? "";
      expect(text).toBe(`Hello, ${myName}! Welcome to Stockroom.`);
      for (const otherName of names.filter((n) => n !== myName)) {
        expect(text).not.toContain(otherName);
      }
    });
  });
});
