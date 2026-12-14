Live MCP URL: https://learn-mcp-step-03.sandleenbakshi.workers.dev/mcp

# Step 03: Notes MCP Server - Resources and Prompts

## Project overview

Built an MCP server that manages notes using Cloudflare Workers, Cloudflare KV, MCP tools, resources, and prompts.

## Tools implemented

| Tool | Purpose |
|---|---|
| `list_notes` | Lists note summaries with cursor-based pagination. |
| `get_note` | Retrieves a complete note by UUID. |
| `create_note` | Creates a note with a generated UUID and timestamps. |
| `delete_note` | Deletes a note by UUID. |

## Resources implemented

- Exposed individual notes through resource URIs using the `note://{id}` format.
- Implemented `resources/list` to discover saved notes.
- Implemented `resources/read` to retrieve note content by URI.
- Added resource metadata, descriptions, and JSON MIME types.

## Prompts implemented

- Added the `summarize_notes` prompt.
- Added an optional `tag` argument to focus on matching notes.
- The prompt instructs the AI to read relevant resources and summarize themes, facts, and actionable items without inventing information.

## Resource change notifications

- Added resource-list change notifications after note creation and deletion.
- Used `handler.notify.resourcesChanged()` to publish changes.
- Verified the `subscriptions/listen` SSE stream.
- Successfully received `notifications/resources/list_changed` after creating a note.

## Prompts vs. MCP Skills

- MCP Prompts are reusable message templates controlled by the user. The host can display them as menu items or slash commands, and the user explicitly selects a prompt and supplies its arguments.
- Prompts are less commonly used than tools because many integrations mainly need model-controlled tool calls, and prompt discovery or user-facing prompt interfaces are not equally supported by every client. Prompts are most useful for repeatable, user-initiated workflows.
- MCP Skills provide reusable instructions and domain-specific guidance. Unlike prompts, a compatible agent can discover or select a relevant skill based on the task and load its instructions when needed.
- A prompt is explicitly selected by the user; a skill is generally selected by the agent according to the task and its available capabilities.
- Skills can provide reusable guidance across different workflows and compatible clients, while prompt availability and presentation depend on client support.
- Skills served over MCP (as explored in Step 10) help make reusable instructions available through an MCP integration rather than requiring every workflow to be written as a separate prompt.

## Feature classification

| Feature | MCP primitive | Why |
|---|---|---|
| `list_notes` | Tool | The model requests a list and can choose when to retrieve it. |
| `get_note` | Tool | The model supplies a note ID to retrieve a specific note. |
| `create_note` | Tool | Creating a note changes stored data, so it is an operation with a side effect. |
| `delete_note` | Tool | Deleting a note changes stored data, so it is an operation with a side effect. |
| `note://{id}` | Resource template | It exposes individual notes as readable data identified by URIs. |
| `resources/list` | Resource capability | The host discovers the available note resources. |
| `resources/read` | Resource capability | The host reads note content using its resource URI. |
| `summarize_notes` | Prompt | It provides a reusable, user-invoked workflow for summarizing notes. |
| Resource-list change notification | Resource notification | It informs subscribed clients that the available resource list has changed. |

The server does not need to move any of these features: tools handle note operations, resources expose note data, and the prompt provides a reusable summarization workflow.
## Local verification

- TypeScript check: `npm run typecheck` passed.
- Automated tests: `npm test` passed (7/7).
- Verified all four tools and their safety annotations.
- Verified resource listing and resource reading.
- Verified the `summarize_notes` prompt with an optional keyword.
- Verified resource-change notifications through an active SSE subscription.
- Successfully tested note creation using the modern MCP protocol locally.

## Deployment and client verification

- Deployed successfully to Cloudflare Worker: `learn-mcp-step-03`.
- Live MCP endpoint: `https://learn-mcp-step-03.sandleenbakshi.workers.dev/mcp`.
- Remote `tools/list`: HTTP 200; all four tools registered.
- Remote `resources/list`: HTTP 200; successfully discovered the saved note.
- Remote `resources/read`: HTTP 200; successfully retrieved the note content.
- Remote `prompts/list` and `prompts/get`: HTTP 200; verified `summarize_notes` and its optional `tag` argument.
- Remote `create_note`: HTTP 200; successfully created a deployment verification note.
- Local resource-change notification verified through an active SSE subscription.
- MCP Inspector: successfully connected and tested resources, resource templates, and the `summarize_notes` prompt.
- ChatGPT custom MCP: successfully connected to the Step 03 server.
- ChatGPT `list_notes` and `get_note`: successfully tested.
- ChatGPT prompt interface: `summarize_notes` was not exposed as a selectable prompt; the summary was prepared manually.
- Claude custom MCP connector: successfully connected to the Step 03 server.
- Claude `list_notes` and `get_note`: successfully tested; both returned the expected saved note data.
- Claude Resources interface: `resources/list` and `resources/read` were not exposed in the connected chat interface; resources were independently verified using MCP Inspector.
- Claude Prompts interface: `summarize_notes` was not exposed as a selectable prompt; the prompt was independently verified using MCP Inspector.
- Claude evidence: saved `Claude list_notes.png` and `Claude get_note.png`.
- Remote resource-change notification: pending; local SSE notification verified.

## Personal reflections

1. I learned how MCP tools, resources, and prompts work together in an MCP server. I understood how to expose individual notes as resources using `note://{id}`, retrieve them through `resources/list` and `resources/read`, and create reusable prompt templates with `summarize_notes`. I also learned the difference between MCP Prompts and MCP Skills, including their use cases. Finally, I gained practical experience verifying the implementation through TypeScript checks, seven automated tests, and local MCP protocol testing, including resource-change notifications.

2. One of the most challenging parts of Step 03 was implementing and testing resource-change notifications. I initially faced difficulties understanding the `subscriptions/listen` protocol, request headers, and the required modern protocol metadata. I overcame these challenges by inspecting the MCP SDK implementation, correcting the request format, and testing with multiple PowerShell windows. I successfully verified that creating a note triggers the `notifications/resources/list_changed` event on an active SSE subscription.

3. In my next MCP project, I would like to implement stronger authentication and security, explore advanced resource capabilities, improve error handling, and integrate multiple data sources. I also want to build more advanced and reliable MCP applications that solve practical problems and provide better experiences for AI-powered systems.




