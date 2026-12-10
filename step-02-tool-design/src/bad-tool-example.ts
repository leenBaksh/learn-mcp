import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Deliberately poor example: vague name, loose schema, no description.
export function registerBadToolExample(server: McpServer) {
  server.registerTool(
    "do_stuff",
    {
      inputSchema: z.object({
        input: z.any(),
      }),
    },
    async ({ input }) => ({
      content: [
        {
          type: "text" as const,
          text: `Done: ${JSON.stringify(input)}`,
        },
      ],
    }),
  );
}
