Live MCP endpoint: [https://learn-mcp-step-01.sandleenbakshi.workers.dev/mcp](https://learn-mcp-step-01.sandleenbakshi.workers.dev/mcp)

# Step 01 — Hello World MCP Server

A minimal stateless remote MCP server running on Cloudflare Workers.

## Requirements

- Node.js `>=24.22.1 <25`
- npm
- Cloudflare account
- Wrangler CLI (included as a project dependency)

## Install dependencies

From the `step-01-hello-world` directory:

```
npm install
```

## Run locally

```
npm run dev
```

Wrangler starts the local development server. The MCP endpoint is:

```
http://localhost:8787/mcp
```

## Run tests

```
npm test
```

The concurrency test checks that simultaneous `greet` requests return the correct name for each caller without mixing request data.

## Typecheck

```
npm run typecheck
```

This runs `wrangler types` followed by TypeScript's compiler.

Note: `wrangler types` may update the generated `worker-configuration.d.ts` file.

## Deploy

Make sure Wrangler is authenticated with your Cloudflare account, then run:

```
npm run deploy
```

The deployed MCP endpoint is:

```
https://learn-mcp-step-01.sandleenbakshi.workers.dev/mcp
```

## Available tools

### greet

Accepts a person's name and returns a welcome message.

Example response:

```
Hello, Stockroom! Welcome to Stockroom.
```

### get_time

Returns the current date and time in an IANA timezone.

Defaults to `Asia/Karachi` when no timezone is supplied.

## Security

Step 01 requires no secrets.

If secrets are introduced later, store local values in `.dev.vars`. Do not commit `.dev.vars` or other real environment files. The `.dev.vars.example` file is safe to commit.

## Reflection

- **What I learned:** I learned how to build a stateless remote MCP server using TypeScript, Cloudflare Workers, and MCP SDK v2. I also learned how to connect and test it with Claude and ChatGPT.
- **What was hard and how I got past it:** Understanding MCP requests, fixing testing issues, and configuring the server connections was challenging. I worked through the errors step by step and verified the tools in both clients.
- **What I will learn next on my own:** I will learn how to design better MCP tools with clear descriptions, typed input schemas, and proper error handling in Step 02.