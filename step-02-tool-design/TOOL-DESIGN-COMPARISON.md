# Tool Design: Bad vs Good

## Deliberately bad example

The file `src/bad-tool-example.ts` contains a tool named `do_stuff`.

Problems:

- **Vague name:** `do_stuff` does not explain what action the tool performs.
- **Loose schema:** `z.any()` accepts almost any input, so invalid or irrelevant data can reach the handler.
- **Missing description:** The model cannot reliably determine when this tool should be selected or what it does.
- **Unclear result:** A generic `Done` response does not clearly communicate the outcome or provide useful next-step guidance.

This example is intentionally kept separate and is not registered by the production server.

## Good example: `create_note`

The production `create_note` tool demonstrates a clearer design:

- **Specific name:** `create_note` identifies the exact action.
- **Clear description:** Explains that it creates a note, what information it accepts, and that the server generates the ID and timestamps.
- **Tight schema:** Requires a non-empty title and content, with explicit length limits and parameter descriptions.
- **Useful output:** Returns structured note data and a short confirmation containing the generated note ID.

## Why the good design is better

MCP clients and AI models use tool names, descriptions, and input schemas to decide which tool matches a user's request and how to construct its arguments.

Specific names reduce ambiguity. Clear descriptions distinguish similar actions. Strict schemas prevent malformed calls before they reach the handler. Structured results and useful text confirmations make follow-up actions more reliable.

**Conclusion:** Good tool design improves tool selection, argument accuracy, validation, and recoverability. The bad example illustrates what happens when these design signals are missing.
