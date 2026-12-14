
import { env } from "cloudflare:workers";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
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
  return `${normalized.slice(0, SUMMARY_LENGTH - 3)}...`;
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}


// Reads every note across KV pages. Used by resource listing and prompts.
async function listAllNotes(): Promise<Note[]> {
  const notes: Note[] = [];
  let cursor: string | undefined;

  do {
    const page = await env.NOTES.list({
      prefix: NOTE_PREFIX,
      limit: 1000,
      ...(cursor ? { cursor } : {}),
    });

    const storedNotes = await Promise.all(
      page.keys.map((key) => env.NOTES.get<unknown>(key.name, "json")),
    );

    for (const stored of storedNotes) {
      const parsed = NoteSchema.safeParse(stored);

      if (parsed.success) {
        notes.push(parsed.data);
      }
    }

    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return notes;
}
export function createServer(onResourcesChanged: () => void = () => {}): McpServer {
  const server = new McpServer({
    name: "learn-mcp-step-03",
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

        onResourcesChanged();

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

        onResourcesChanged();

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


  // Each saved note is exposed as a note://{id} MCP resource.
  const noteTemplate = new ResourceTemplate("note://{id}", {
    list: async () => {
      const notes = await listAllNotes();

      return {
        resources: notes.map((note) => ({
          uri: `note://${note.id}`,
          name: note.title,
          title: note.title,
          description: `Saved note created ${note.createdAt}.`,
          mimeType: "application/json",
        })),
      };
    },
  });

  server.registerResource(
    "note",
    noteTemplate,
    {
      title: "Saved note",
      description: "Read the complete JSON content of a saved note by UUID.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const idResult = z.string().uuid().safeParse(variables.id);

      if (!idResult.success) {
        throw new Error("Invalid note resource ID.");
      }

      const stored = await env.NOTES.get<unknown>(
        `${NOTE_PREFIX}${idResult.data}`,
        "json",
      );
      const parsed = NoteSchema.safeParse(stored);

      if (!parsed.success) {
        throw new Error(`Note ${idResult.data} was not found.`);
      }

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(parsed.data, null, 2),
          },
        ],
      };
    },
  );

  // This prompt is user-invoked. The optional tag is a keyword filter
  // against note titles and content; notes do not have a separate tags field.
  server.registerPrompt(
    "summarize_notes",
    {
      title: "Summarize notes",
      description:
        "Creates a reusable instruction to summarize saved notes. Optionally focus on a keyword found in note titles or content.",
      argsSchema: z.object({
        tag: z.string().trim().min(1).max(80).optional()
          .describe("Optional keyword to find in note titles or content."),
      }),
    },
    async ({ tag }) => {
      const allNotes = await listAllNotes();
      const matchingNotes = tag
        ? allNotes.filter((note) => {
            const searchText = `${note.title} ${note.content}`.toLowerCase();
            return searchText.includes(tag.toLowerCase());
          })
        : allNotes;

      const resourceList = matchingNotes.length > 0
        ? matchingNotes
            .map((note) => `- ${note.title}: note://${note.id}`)
            .join("\n")
        : "No matching saved notes were found.";

      const focusInstruction = tag
        ? `Focus on notes containing the keyword "${tag}" in their title or content.`
        : "Consider all saved notes.";

      return {
        description: "Instructions for summarizing saved notes.",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Please summarize my saved notes.",
                focusInstruction,
                "",
                "Read the following note resources before preparing the summary:",
                resourceList,
                "",
                "Organize the summary into key themes, important facts, and actionable items.",
                "Do not invent information that is not present in the notes.",
                "If no matching notes exist, say so clearly.",
              ].join("\n"),
            },
          },
        ],
      };
    },
  );
  return server;
}



