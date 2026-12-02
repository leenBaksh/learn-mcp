import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server";

// Created ONCE when the Worker starts. We pass the factory function itself
// (not a server instance), so the handler builds a fresh server per request.
const handler = createMcpHandler(createServer);

export default {
  fetch(request, env, ctx) {
    return handler(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
