
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

interface JsonRpcMessage {
  jsonrpc: "2.0";
  id: number;
  result?: {
    content?: { type: string; text: string }[];
    structuredContent?: Record<string, unknown>;
    isError?: boolean;
    tools?: {
      name: string;
      title?: string;
      annotations?: {
        title?: string;
        readOnlyHint?: boolean;
        destructiveHint?: boolean;
      };
    }[];
    resources?: {
      uri: string;
      name: string;
      mimeType?: string;
    }[];
    contents?: {
      uri: string;
      mimeType?: string;
      text?: string;
    }[];
    prompts?: {
      name: string;
      title?: string;
      arguments?: { name: string; required?: boolean }[];
    }[];
    messages?: {
      role: string;
      content: { type: string; text?: string };
    }[];
  };
  error?: { code: number; message: string };
}

let requestId = 0;

let mcpSessionId: string | undefined;
let initializationPromise: Promise<string> | undefined;

async function ensureMcpSession(): Promise<string> {
  if (mcpSessionId) {
    return mcpSessionId;
  }

  if (!initializationPromise) {
    initializationPromise = (async () => {
      const id = ++requestId;

      const response = await exports.default.fetch(
        "http://localhost/mcp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            Host: "localhost",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id,
            method: "initialize",
            params: {
              protocolVersion: "2026-07-28",
              capabilities: {},
              clientInfo: {
                name: "vitest",
                version: "1.0.0",
              },
            },
          }),
        },
      );

      if (!response.ok) {
        throw new Error(
          `MCP initialization failed: ${response.status} ${await response.text()}`,
        );
      }

      const sessionId = response.headers.get("mcp-session-id");
      
      if (!sessionId) {
        throw new Error("MCP initialization did not return a session ID.");
      }

      const message = await readJsonRpc(response, id);

      if (message.error) {
        throw new Error(`MCP initialization error: ${message.error.message}`);
      }

      const initializedResponse = await exports.default.fetch(
        "http://localhost/mcp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            "MCP-Protocol-Version": "2026-07-28",
            "Mcp-Method": "notifications/initialized",
            "Mcp-Session-Id": sessionId,
            Host: "localhost",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            method: "notifications/initialized",
          }),
        },
      );

      if (!initializedResponse.ok) {
        throw new Error(
          `MCP initialized notification failed: ${initializedResponse.status}`,
        );
      }

      return sessionId;
    })();
  }

  try {
    mcpSessionId = await initializationPromise;
    return mcpSessionId;
  } catch (error) {
    initializationPromise = undefined;
    throw error;
  }
}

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
    .filter(Boolean)
    .map((payload) => JSON.parse(payload) as JsonRpcMessage);

  const match = messages.find((message) => message.id === expectedId);

  if (!match) {
    throw new Error(`No JSON-RPC response found for ID ${expectedId}`);
  }

  return match;
}

async function callTool(name: string, args: Record<string, unknown>) {
  const id = ++requestId;

  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": name,
      Host: "localhost",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: {
        name,
        arguments: args,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": {
            name: "vitest",
            version: "1.0.0",
          },
        },
      },
    }),
  });

  return {
    response,
    message: await readJsonRpc(response, id),
  };
}

async function listTools() {
  const id = ++requestId;

  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/list",
      Host: "localhost",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/list",
      params: {
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": {
            name: "vitest",
            version: "1.0.0",
          },
        },
      },
    }),
  });

  return {
    response,
    message: await readJsonRpc(response, id),
  };
}



async function callMcpMethod(
  method: string,
  params: Record<string, unknown> = {},
) {
  const id = ++requestId;

  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": method,
      "Mcp-Name":
        method === "resources/read" ? String(params.uri) :
        method === "prompts/get" ? String(params.name) : "",
      Host: "localhost",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": {
            name: "vitest",
            version: "1.0.0",
          },
        },
      },
    }),
  });

  return {
    response,
    message: await readJsonRpc(response, id),
  };
}


function expectSuccess(message: JsonRpcMessage) {
  expect(message.error).toBeUndefined();
  expect(message.result?.isError).not.toBe(true);
}

describe("Step 03 Notes MCP resources and prompts", () => {
  it("registers exactly four tools with correct safety annotations", async () => {
    const result = await listTools();

    expect(result.response.status).toBe(200);
    expectSuccess(result.message);

    const tools = result.message.result?.tools ?? [];

    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "create_note",
      "delete_note",
      "get_note",
      "list_notes",
    ]);

    const expected = {
      list_notes: { title: "List notes", readOnlyHint: true, destructiveHint: false },
      get_note: { title: "Get note", readOnlyHint: true, destructiveHint: false },
      create_note: { title: "Create note", readOnlyHint: false, destructiveHint: false },
      delete_note: { title: "Delete note", readOnlyHint: false, destructiveHint: true },
    };

    for (const [name, annotations] of Object.entries(expected)) {
      const tool = tools.find((item) => item.name === name);

      expect(tool?.title).toBe(annotations.title);
      expect(tool?.annotations).toMatchObject(annotations);
    }
  }, 10000);

  it("creates, retrieves, lists and deletes a note", async () => {
    const title = `Integration test ${crypto.randomUUID()}`;
    const content = "Testing the complete Notes lifecycle.";

    const created = await callTool("create_note", { title, content });

    expect(created.response.status).toBe(200);
    expectSuccess(created.message);

    const note = created.message.result?.structuredContent?.note as {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
    };

    expect(note.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(note.title).toBe(title);
    expect(note.content).toBe(content);
    expect(note.createdAt).toBe(note.updatedAt);

    const retrieved = await callTool("get_note", { id: note.id });

    expect(retrieved.response.status).toBe(200);
    expectSuccess(retrieved.message);

    const retrievedNote =
      retrieved.message.result?.structuredContent?.note as typeof note;

    expect(retrievedNote.id).toBe(note.id);
    expect(retrievedNote.content).toBe(content);

    const listed = await callTool("list_notes", { limit: 50 });

    expect(listed.response.status).toBe(200);
    expectSuccess(listed.message);

    const listData = listed.message.result?.structuredContent as {
      notes: { id: string; title: string; summary: string }[];
      nextCursor: string | null;
    };

    expect(listData.notes.some((item) => item.id === note.id)).toBe(true);

    const deleted = await callTool("delete_note", { id: note.id });

    expect(deleted.response.status).toBe(200);
    expectSuccess(deleted.message);

    expect(deleted.message.result?.structuredContent).toMatchObject({
      deleted: true,
      id: note.id,
      title,
    });

    const missing = await callTool("get_note", { id: note.id });

    expect(missing.message.result?.isError).toBe(true);
  });

  it("rejects invalid note input", async () => {
    const invalid = await callTool("create_note", {
      title: "   ",
      content: "This should not be saved.",
    });

    expect(
      Boolean(invalid.message.error) ||
        invalid.message.result?.isError === true,
    ).toBe(true);
  });


  it("supports cursor-based pagination and exposes the cursor in text", async () => {
    await callTool("create_note", {
      title: `Pagination A ${crypto.randomUUID()}`,
      content: "First pagination test note.",
    });

    await callTool("create_note", {
      title: `Pagination B ${crypto.randomUUID()}`,
      content: "Second pagination test note.",
    });

    const firstPage = await callTool("list_notes", { limit: 1 });

    expect(firstPage.response.status).toBe(200);
    expectSuccess(firstPage.message);

    const firstData = firstPage.message.result?.structuredContent as {
      notes: { id: string }[];
      nextCursor: string | null;
    };

    expect(firstData.notes).toHaveLength(1);
    expect(firstData.nextCursor).toEqual(expect.any(String));

    const firstText = (firstPage.message.result?.content ?? [])
      .map((item) => item.text)
      .join("\n");

    expect(firstText).toContain(
      `Next cursor: ${firstData.nextCursor}`,
    );

    const secondPage = await callTool("list_notes", {
      limit: 1,
      cursor: firstData.nextCursor!,
    });

    expect(secondPage.response.status).toBe(200);
    expectSuccess(secondPage.message);

    const secondData = secondPage.message.result?.structuredContent as {
      notes: { id: string }[];
      nextCursor: string | null;
    };

    expect(secondData.notes).toHaveLength(1);
    expect(secondData.notes[0].id).not.toBe(firstData.notes[0].id);
  });


  it("lists saved note resources and reads a note by resource URI", async () => {
    const title = `Resource test ${crypto.randomUUID()}`;
    const content = "This note must be available through note:// resources.";

    const created = await callTool("create_note", { title, content });
    expect(created.response.status).toBe(200);
    expectSuccess(created.message);

    const note = created.message.result?.structuredContent?.note as {
      id: string;
      title: string;
      content: string;
    };

    const uri = `note://${note.id}`;

    const listed = await callMcpMethod("resources/list");

    expect(listed.response.status).toBe(200);
    expectSuccess(listed.message);
    expect(listed.message.result?.resources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          uri,
          name: title,
          mimeType: "application/json",
        }),
      ]),
    );

    const read = await callMcpMethod("resources/read", { uri });

    expect(read.response.status).toBe(200);
    expectSuccess(read.message);

    const resourceContent = read.message.result?.contents?.[0];

    expect(resourceContent?.uri).toBe(uri);
    expect(resourceContent?.mimeType).toBe("application/json");

    const resourceNote = JSON.parse(resourceContent?.text ?? "{}");

    expect(resourceNote).toMatchObject({
      id: note.id,
      title,
      content,
    });

    const deleted = await callTool("delete_note", { id: note.id });
    expectSuccess(deleted.message);
  });

  it("lists and gets the summarize_notes prompt with an optional keyword", async () => {
    const keyword = `MCPKEYWORD${crypto.randomUUID().replace(/-/g, "")}`;
    const title = `Prompt test ${keyword}`;

    const created = await callTool("create_note", {
      title,
      content: `This note contains ${keyword} for prompt filtering.`,
    });

    expect(created.response.status).toBe(200);
    expectSuccess(created.message);

    const note = created.message.result?.structuredContent?.note as {
      id: string;
    };

    const listed = await callMcpMethod("prompts/list");

    expect(listed.response.status).toBe(200);
    expectSuccess(listed.message);
    expect(listed.message.result?.prompts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "summarize_notes",
          title: "Summarize notes",
        }),
      ]),
    );

    const prompt = await callMcpMethod("prompts/get", {
      name: "summarize_notes",
      arguments: { tag: keyword },
    });

    expect(prompt.response.status).toBe(200);
    expectSuccess(prompt.message);

    const promptText = prompt.message.result?.messages?.[0]?.content?.text;

    expect(promptText).toContain(keyword);
    expect(promptText).toContain(`note://${note.id}`);
    expect(promptText).toContain("key themes");

    const deleted = await callTool("delete_note", { id: note.id });
    expectSuccess(deleted.message);
  });
  it("handles concurrent note creation without ID collisions", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        callTool("create_note", {
          title: `Concurrent test ${index} ${crypto.randomUUID()}`,
          content: `Concurrent request number ${index}.`,
        }),
      ),
    );

    const ids: string[] = [];

    for (const { response, message } of results) {
      expect(response.status).toBe(200);
      expectSuccess(message);

      const note = message.result?.structuredContent?.note as {
        id: string;
      };

      ids.push(note.id);
    }

    expect(new Set(ids).size).toBe(10);
  });
});

