
import { env } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const NOTE_PREFIX = "note:";
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
const SUMMARY_LENGTH = 160;

const NoteSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  content: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

type Note = z.infer<typeof NoteSchema>;

const NoteSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  summary: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

function summarize(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();

  if (normalized.length <= SUMMARY_LENGTH) {
    return normalized;
  }

  return `${normalized.slice(0, SUMMARY_LENGTH - 1)}…`;
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-02",
    version: "1.0.0",
  });

  server.registerTool(
    "list_notes",
    {
      title: "List notes",
      description:
        "Lists saved notes as short summaries. Supports pagination using the cursor returned by the previous call. Use get_note to retrieve a note's full content.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT)
          .describe("Maximum number of notes to return. Defaults to 20; maximum 50."),
        cursor: z.string().min(1).max(2048).optional()
          .describe("Opaque pagination cursor returned by a previous list_notes call."),
      }),
      outputSchema: z.object({
        notes: z.array(NoteSummarySchema),
        nextCursor: z.string().nullable(),
      }),
      annotations: {
        title: "List notes",
        readOnlyHint: true,
        destructiveHint: false,
      },
    },
    async ({ limit, cursor }) => {
      try {
        const page = await env.NOTES.list({
          prefix: NOTE_PREFIX,
          limit,
          ...(cursor ? { cursor } : {}),
        });

        const storedNotes = await Promise.all(
          page.keys.map(async (key) => {
            return env.NOTES.get<Note>(key.name, "json");
          }),
        );

        const notes = storedNotes
          .filter((note): note is Note => note !== null)
          .map((note) => ({
            id: note.id,
            title: note.title,
            summary: summarize(note.content),
            createdAt: note.createdAt,
            updatedAt: note.updatedAt,
          }));

        const nextCursor = page.list_complete ? null : page.cursor ?? null;

        const structuredContent = { notes, nextCursor };

        return {
          structuredContent,
          content: [
            {
              type: "text" as const,
              text:
                notes.length === 0
                  ? "No notes found."
                  : [
                      `Found ${notes.length} note(s).`,
                      ...notes.map(
                        (note) =>
                          `Title: ${note.title}\nID: ${note.id}\nSummary: ${note.summary}`,
                      ),
                      nextCursor
                      ? `More notes are available on the next page.\nNext cursor: ${nextCursor}`
                      : "This is the last page.",
                    ].join("\n\n"),
            },
          ],
        };
      } catch {
        return errorResult(
          "Could not list notes. Please try again. If the pagination cursor is invalid or expired, restart without a cursor.",
        );
      }
    },
  );

  server.registerTool(
    "get_note",
    {
      title: "Get note",
      description:
        "Retrieves the complete content of one saved note by its UUID. Use list_notes first if you do not know the note ID.",
      inputSchema: z.object({
        id: z.string().uuid().describe("UUID of the note to retrieve."),
      }),
      outputSchema: z.object({
        note: NoteSchema,
      }),

      annotations: {
        title: "Get note",
        readOnlyHint: true,
        destructiveHint: false,
      },
    },
    async ({ id }) => {
      try {
        const note = await env.NOTES.get<Note>(`${NOTE_PREFIX}${id}`, "json");

        if (!note) {
          return errorResult(
            `Note ${id} was not found. Use list_notes to find existing notes.`,
          );
        }

        return {
          structuredContent: { note },
          content: [
            {
              type: "text" as const,
              text: [
                `Retrieved note "${note.title}".`,
                `ID: ${note.id}`,
                `Created: ${note.createdAt}`,
                `Updated: ${note.updatedAt}`,
                "",
                "Full content:",
                note.content,
              ].join("\n"),
            },
          ],
        };
      } catch {
        return errorResult("Could not retrieve this note. Please try again.");
      }
    },
  );

  server.registerTool(
    "create_note",
    {
      title: "Create note",
      description:
        "Creates a new note with a title and content. The server generates its UUID and timestamps. Returns the saved note.",
      inputSchema: z.object({
        title: z.string().trim().min(1).max(120)
          .describe("Note title, between 1 and 120 characters."),
        content: z.string().min(1).max(5000)
          .refine((value) => value.trim().length > 0, "Content cannot be blank.")
          .describe("Note content, between 1 and 5000 characters."),
      }),
      outputSchema: z.object({
        note: NoteSchema,
      }),
      annotations: {
        title: "Create note",
        readOnlyHint: false,
        destructiveHint: false,
      },
    },
    async ({ title, content }) => {
      try {
        const now = new Date().toISOString();

        const note: Note = {
          id: crypto.randomUUID(),
          title,
          content,
          createdAt: now,
          updatedAt: now,
        };

        await env.NOTES.put(
          `${NOTE_PREFIX}${note.id}`,
          JSON.stringify(note),
        );

        return {
          structuredContent: { note },
          content: [
            {
              type: "text" as const,
              text: `Created note "${note.title}" with ID ${note.id}.`,
            },
          ],
        };
      } catch {
        return errorResult("Could not create the note. Please try again.");
      }
    },
  );

  server.registerTool(
    "delete_note",
    {
      title: "Delete note",
      description:
        "Permanently deletes one saved note by UUID. This action cannot be undone. Confirm the intended note before deletion.",
      inputSchema: z.object({
        id: z.string().uuid().describe("UUID of the note to delete."),
      }),
      outputSchema: z.object({
        deleted: z.boolean(),
        id: z.string().uuid(),
        title: z.string(),
      }),
      annotations: {
        title: "Delete note",
        readOnlyHint: false,
        destructiveHint: true,
      },
    },
    async ({ id }) => {
      try {
        const key = `${NOTE_PREFIX}${id}`;
        const note = await env.NOTES.get<Note>(key, "json");

        if (!note) {
          return errorResult(
            `Note ${id} was not found. Use list_notes to find existing notes.`,
          );
        }

        await env.NOTES.delete(key);

        return {
          structuredContent: {
            deleted: true,
            id: note.id,
            title: note.title,
          },
          content: [
            {
              type: "text" as const,
              text: `Deleted note "${note.title}" (${note.id}).`,
            },
          ],
        };
      } catch {
        return errorResult("Could not delete the note. Please try again.");
      }
    },
  );

  return server;
}
