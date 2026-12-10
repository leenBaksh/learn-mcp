# Step 02: Realistic MCP Tool Test Prompts

Use these prompts in Claude and ChatGPT to verify natural-language tool selection.

## Prompt 1  Create a note

Save a note titled "Sprint Planning" with this content: "Review the project backlog, assign task owners, and confirm the Friday release scope."

**Expected behavior:** The assistant creates a note and reports its generated ID.

## Prompt 2  List saved notes

Show me a concise list of all my saved notes, including their titles and IDs.

**Expected behavior:** The assistant lists note summaries and indicates whether another page is available.

## Prompt 3  Retrieve complete note content

Find the note titled "Sprint Planning" and show me its complete content.

**Expected behavior:** The assistant identifies the note and retrieves its full content.

## Prompt 4  Test pagination

Show me my saved notes two at a time. Tell me whether there are more notes on the next page.

**Expected behavior:** The assistant requests a page with a limit of two and handles the returned cursor when another page exists.

## Prompt 5  Safe deletion

I want to permanently remove the note titled "Sprint Planning". First identify the exact note and ask me to confirm before deleting it.

**Expected behavior:** The assistant identifies the intended note, requests confirmation, and deletes it only after explicit approval.
