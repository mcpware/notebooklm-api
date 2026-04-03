import { existsSync } from "node:fs";
import { basename, extname } from "node:path";
import { getClient } from "../client.js";
import { pollOperation } from "../polling.js";

const MIME_OVERRIDES: Record<string, string> = {
  ".md": "text/markdown",
  ".markdown": "text/markdown",
  ".mdown": "text/markdown",
  ".ts": "text/x-typescript",
  ".tsx": "text/x-typescript",
  ".jsx": "text/jsx",
  ".yml": "text/yaml",
  ".yaml": "text/yaml",
  ".toml": "text/plain",
  ".env": "text/plain",
  ".sh": "application/x-sh",
  ".zsh": "application/x-zsh",
};

export async function uploadDocument(
  storeName: string,
  filePath: string,
  displayName?: string
): Promise<string> {
  if (!existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const ai = getClient();
  const name = displayName ?? basename(filePath);
  const ext = extname(filePath).toLowerCase();
  const mimeType = MIME_OVERRIDES[ext];

  const config: Record<string, any> = { displayName: name };
  if (mimeType) config.mimeType = mimeType;

  let operation = await ai.fileSearchStores.uploadToFileSearchStore({
    file: filePath,
    fileSearchStoreName: storeName,
    config,
  });

  operation = await pollOperation(ai, operation);

  return JSON.stringify(
    {
      status: "ready",
      display_name: name,
      store_name: storeName,
    },
    null,
    2
  );
}

export async function listDocuments(storeName: string): Promise<string> {
  const ai = getClient();
  const docs: any[] = [];

  const pager = await ai.fileSearchStores.documents.list({
    parent: storeName,
  });
  for await (const doc of pager) {
    docs.push({
      name: doc.name,
      display_name: doc.displayName,
      state: doc.state,
      size_bytes: doc.sizeBytes,
      mime_type: doc.mimeType,
    });
  }

  return JSON.stringify({ documents: docs, count: docs.length }, null, 2);
}

export async function deleteDocument(documentName: string): Promise<string> {
  const ai = getClient();
  await ai.fileSearchStores.documents.delete({ name: documentName });
  return JSON.stringify(
    { deleted: true, document_name: documentName },
    null,
    2
  );
}
