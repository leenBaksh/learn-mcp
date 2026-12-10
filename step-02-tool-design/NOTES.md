https://learn-mcp-step-02.sandleenbakshi.workers.dev/mcp

# Step 02  Notes MCP Server

## Project overview

Built an MCP server that manages notes using Cloudflare Workers and Cloudflare KV.

## Tools implemented

| Tool | Purpose |
|---|---|
| `list_notes` | Lists note summaries with cursor-based pagination. |
| `get_note` | Retrieves the complete content of a note by UUID. |
| `create_note` | Creates a note with a generated UUID and timestamps. |
| `delete_note` | Permanently deletes a note by UUID. |

## Tool design and safety

- Explicit input and output schemas using Zod.
- Structured results and human-readable text responses.
- Read-only annotations on retrieval tools.
- Destructive annotation on the deletion tool.
- Recoverable errors for missing notes and invalid input.
- A separate deliberately bad tool example and design comparison.

## Storage

Notes are stored in Cloudflare Workers KV using the `NOTES` binding.

## Local verification

- TypeScript check: `npm run typecheck` passed.
- Automated tests: `npm test` passed (5/5).
- Verified tool registration and safety annotations.
- Verified note creation, retrieval, listing, deletion, invalid input, pagination, and concurrent creation.

## Natural-language testing

See `TEST-PROMPTS.md` for five realistic prompts to verify tool selection in Claude and ChatGPT.

## Deployment and client verification

The Cloudflare Worker is deployed. Live API tests passed for tool registration, CRUD operations, deletion verification, missing-note errors, and invalid-input validation. Claude Desktop and ChatGPT integrations were successfully verified for all four tools.

## Personal reflections

1. I learned that clear tool names, detailed descriptions, and strict input schemas help AI models select and use the correct tools reliably. I also learned how to connect a free remote MCP server to Claude Desktop and ChatGPT, and how to use its tools through natural-language instructions.
2. I faced challenges with cursor-based pagination and tool responses in Step 02. Initially, pagination did not expose the cursor clearly, and retrieval responses did not display the complete note content. I solved these issues by improving the tool response messages, exposing the next-page cursor, and testing the tools again in Claude Desktop and ChatGPT.
3. In a future MCP project, I would improve authentication and security, build more advanced tools, strengthen error handling, and integrate multiple data sources to create a more reliable and capable MCP server.
