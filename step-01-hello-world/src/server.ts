
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// A fixed setting that never changes. It is not request data.
const DEFAULT_TIMEZONE = "Asia/Karachi";

// Formats date and time for the requested IANA timezone.
function formatTime(timeZone: string, date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "00";

  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")} (${timeZone})`;
}

// Builds a fresh MCP server for every request.
export function createServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-01",
    version: "1.0.0",
  });

  server.registerTool(
    "greet",
    {
      title: "Greet",
      description:
        "Greets a person by name with a friendly welcome message.",
      inputSchema: z.object({
        name: z.string().min(1).describe("The name of the person to greet."),
      }),
    },
    async ({ name }) => ({
      content: [
        { type: "text", text: `Hello, ${name}! Welcome to Stockroom.` },
      ],
    }),
  );

  server.registerTool(
    "get_time",
    {
      title: "Get current time",
      description:
        "Returns the current date and time in an IANA timezone. Defaults to Asia/Karachi.",
      inputSchema: z.object({
        timezone: z
          .string()
          .optional()
          .describe("An IANA timezone such as Asia/Karachi or Europe/London."),
      }),
    },
    async ({ timezone }) => {
      const zone = timezone ?? DEFAULT_TIMEZONE;

      try {
        return {
          content: [
            { type: "text", text: formatTime(zone, new Date()) },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Invalid timezone "${zone}". Please use a valid IANA timezone.`,
            },
          ],
        };
      }
    },
  );

  return server;
}
