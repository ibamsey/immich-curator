import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { hostHeaderValidation, toNodeHandler } from "@modelcontextprotocol/node";
import { MCP_ALLOWED_HOSTS, MCP_BIND, MCP_PATH, MCP_PORT, bearerMatches } from "@/mcp/auth";
import { createCuratorMcpServer } from "@/mcp/server";

const token = process.env.CURATOR_MCP_TOKEN?.trim();
if (!token) {
  console.error("CURATOR_MCP_TOKEN is required");
  process.exit(1);
}

const allowHost = hostHeaderValidation(MCP_ALLOWED_HOSTS);
const handleMcp = toNodeHandler(createMcpHandler(() => createCuratorMcpServer()));

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function sendText(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  res.end(body);
}

function pathOf(url: string | undefined): string {
  return (url ?? "").split("?")[0] || "/";
}

const server = createServer((req: IncomingMessage, res: ServerResponse) => {
  if (pathOf(req.url) !== MCP_PATH) {
    sendText(res, 404, "Not found");
    return;
  }
  if (!allowHost(req, res)) return;
  if (!bearerMatches(headerValue(req.headers.authorization), token)) {
    sendText(res, 401, "Unauthorized");
    return;
  }
  void handleMcp(req, res).catch((error: unknown) => {
    console.error(error);
    if (!res.headersSent) sendText(res, 500, "MCP request failed");
  });
});

server.listen(MCP_PORT, MCP_BIND, () => {
  console.error(`immich-curator MCP listening on http://${MCP_BIND}:${MCP_PORT}${MCP_PATH}`);
});
