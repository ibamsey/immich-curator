import { McpServer } from "@modelcontextprotocol/server";
import {
  findPeople,
  findPeopleInputSchema,
  findPeopleResultSchema,
  type FindPeopleResult,
} from "@/lib/people/find-people";
import { registerDeductionTools } from "@/mcp/register-deduction-tools";

const FIND_PEOPLE_DESCRIPTION = [
  "Find people in the curator target's Immich library and in Gramps.",
  "Pass either name or id, not both.",
  "name is parsed by the Immich name convention before matching, so short forms such as Ned find Edward and (nee …) is not treated as a given name.",
  "name searches both systems and reports people that are already linked or that share one display name but are not linked.",
  "id is an Immich person UUID, a Gramps handle, or a Gramps ID such as I0042.",
  "Each result includes Immich and Gramps identifiers when those records exist.",
  "link is linked, unlinked-pair, immich-only, or gramps-only.",
].join(" ");

export type FindPeopleFn = typeof findPeople;

/** Tool result used by the MCP handler. Extra tools should follow this shape. */
export async function runFindPeopleTool(
  args: { name?: string; id?: string },
  find: FindPeopleFn = findPeople,
): Promise<{
  content: [{ type: "text"; text: string }];
  structuredContent?: FindPeopleResult;
  isError?: boolean;
}> {
  try {
    const result = await find(args);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: message }],
      isError: true,
    };
  }
}

/**
 * Curator MCP server. Register further Immich/Gramps tools on this instance.
 * The factory must return a new server for each request.
 */
export function createCuratorMcpServer(): McpServer {
  const server = new McpServer({
    name: "immich-curator",
    version: "0.1.0",
  });

  server.registerTool(
    "find_people",
    {
      title: "Find people",
      description: FIND_PEOPLE_DESCRIPTION,
      inputSchema: findPeopleInputSchema,
      outputSchema: findPeopleResultSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => runFindPeopleTool(args),
  );

  registerDeductionTools(server);

  return server;
}
