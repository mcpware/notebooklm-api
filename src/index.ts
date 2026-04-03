#!/usr/bin/env node

/**
 * NotebookLM API — MCP server for document Q&A with per-passage citations.
 *
 * Wraps Google's Gemini File Search API to provide NotebookLM-quality
 * grounded answers. Every claim in the answer cites the exact source
 * passage from your documents.
 *
 * Environment variables:
 *   GEMINI_API_KEY — Google Gemini API key (required)
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { createStore, listStores, deleteStore } from "./tools/store-tools.js";
import {
  uploadDocument,
  listDocuments,
  deleteDocument,
} from "./tools/document-tools.js";
import { ask } from "./tools/ask.js";

// ─── Tool Definitions ────────────────────────────────────────────────

const TOOLS = [
  {
    name: "create_store",
    description:
      "Create a new document store for uploading and searching files.",
    inputSchema: {
      type: "object" as const,
      properties: {
        display_name: {
          type: "string",
          description:
            'Human-readable name for the store (e.g. "Legal Documents Q1")',
        },
      },
    },
  },
  {
    name: "list_stores",
    description: "List all document stores.",
    inputSchema: {
      type: "object" as const,
      properties: {},
    },
  },
  {
    name: "upload_document",
    description:
      "Upload a document to a store. Supports PDF, DOCX, TXT, HTML, CSV, and more. Waits for processing to complete before returning.",
    inputSchema: {
      type: "object" as const,
      properties: {
        store_name: {
          type: "string",
          description: "Store resource name (from create_store)",
        },
        file_path: {
          type: "string",
          description: "Absolute path to the file on disk",
        },
        display_name: {
          type: "string",
          description: "Display name for the document (defaults to filename)",
        },
      },
      required: ["store_name", "file_path"],
    },
  },
  {
    name: "list_documents",
    description: "List all documents in a store.",
    inputSchema: {
      type: "object" as const,
      properties: {
        store_name: {
          type: "string",
          description: "Store resource name",
        },
      },
      required: ["store_name"],
    },
  },
  {
    name: "ask",
    description:
      "Ask a question about your documents. Returns an answer with per-passage citations mapping every claim to its source document and exact passage. This is the core tool — use it after uploading documents to a store.",
    inputSchema: {
      type: "object" as const,
      properties: {
        store_names: {
          type: "array",
          items: { type: "string" },
          description: "One or more store resource names to search across",
        },
        question: {
          type: "string",
          description: "Your question about the documents",
        },
        model: {
          type: "string",
          description:
            "Gemini model to use (default: gemini-2.5-flash)",
        },
      },
      required: ["store_names", "question"],
    },
  },
  {
    name: "delete_document",
    description: "Delete a document from a store.",
    inputSchema: {
      type: "object" as const,
      properties: {
        document_name: {
          type: "string",
          description: "Document resource name (from list_documents)",
        },
      },
      required: ["document_name"],
    },
  },
  {
    name: "delete_store",
    description: "Delete a store and optionally all its documents.",
    inputSchema: {
      type: "object" as const,
      properties: {
        store_name: {
          type: "string",
          description: "Store resource name",
        },
        force: {
          type: "boolean",
          description:
            "Delete even if documents remain (default: false)",
        },
      },
      required: ["store_name"],
    },
  },
];

// ─── Tool Handler ────────────────────────────────────────────────────

async function handleTool(
  name: string,
  args: Record<string, any>
): Promise<string> {
  switch (name) {
    case "create_store":
      return createStore(args.display_name);

    case "list_stores":
      return listStores();

    case "upload_document":
      return uploadDocument(
        args.store_name,
        args.file_path,
        args.display_name
      );

    case "list_documents":
      return listDocuments(args.store_name);

    case "ask":
      return ask(args.store_names, args.question, args.model);

    case "delete_document":
      return deleteDocument(args.document_name);

    case "delete_store":
      return deleteStore(args.store_name, args.force ?? false);

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// ─── MCP Server ──────────────────────────────────────────────────────

const server = new Server(
  { name: "notebooklm-api", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    const result = await handleTool(name, args ?? {});
    return { content: [{ type: "text" as const, text: result }] };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text" as const, text: `Error: ${message}` }],
      isError: true,
    };
  }
});

// ─── Start ───────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("notebooklm-api server running");
}

main().catch((error) => {
  console.error("Fatal:", error);
  process.exit(1);
});
