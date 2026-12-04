import { McpServer } from "@modelcontextprotocol/server";
import {
  findPeople,
  findPeopleInputSchema,
  findPeopleResultSchema,
  type FindPeopleResult,
} from "@/lib/people/find-people";
import { registerDeductionTools } from "@/mcp/register-deduction-tools";
import { runTool } from "@/mcp/tool-result";
import {
  getPostcardTranscripts,
  postcardTranscriptInputSchema,
  postcardTranscriptResultSchema,
} from "@/lib/postcards/transcript-lookup";
import {
  savePostcardTranscript,
  updatePostcardTranscriptInputSchema,
  updatePostcardTranscriptResultSchema,
} from "@/lib/postcards/transcript-update";
import {
  getPostcardLocations,
  postcardLocationInputSchema,
  postcardLocationResultSchema,
  savePostcardLocation,
  updatePostcardLocationInputSchema,
  postcardLocationCardSchema,
} from "@/lib/postcards/location";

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

  server.registerTool(
    "get_postcard_transcript",
    {
      title: "Postcard transcript",
      description: [
        "Read the stored handwriting transcript for one or more postcards.",
        "Pass Immich asset ids of either side, or pair ids YYYY-MM-DD_HH-mm-ss.",
        "Each card returns transcribed and sections.",
        "transcribed is true only when the message, address, other handwriting, postmark, or stamp has readable text.",
        "Attribution, location, posting date, date basis, and review notes do not make transcribed true on their own.",
        "sections is the ten transcript fields, including attribution as one name per line and location as where the card was sent from.",
        "A card with no stored transcript has transcribed false and sections null.",
        "The Gramps note is the transcript the curator shows. A completed attempt supplies the fields when that note has not been written yet.",
      ].join(" "),
      inputSchema: postcardTranscriptInputSchema,
      outputSchema: postcardTranscriptResultSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => runTool(() => getPostcardTranscripts(args.ids)),
  );

  server.registerTool(
    "update_postcard_transcript",
    {
      title: "Update postcard transcript",
      description: [
        "Curate a stored postcard transcript by replacing one or more sections.",
        "Pass an Immich asset id of either side, or a pair id YYYY-MM-DD_HH-mm-ss, and only the sections to change.",
        "Omitted sections stay as they are. A blank section is stored as Not present.",
        "The status line on the note stays as it was. A changed posting date updates the Gramps media date: a complete YYYY-MM-DD is stored, and any other value clears it.",
        "This edits the note the curator shows. It does not create a transcript, and it does not send the card for handwriting recognition.",
        "A card with no stored note returns an error and is left unchanged.",
        "The result is the stored card: transcribed and the ten sections.",
      ].join(" "),
      inputSchema: updatePostcardTranscriptInputSchema,
      outputSchema: updatePostcardTranscriptResultSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => runTool(() => savePostcardTranscript(args)),
  );

  server.registerTool(
    "get_postcard_location",
    {
      title: "Postcard sent-from location",
      description: [
        "Read where a postcard was sent from.",
        "This is the Location field, the place of sending. It is not the address the card was sent to, and it is not the full postmark.",
        "Pass Immich asset ids of either side, or pair ids YYYY-MM-DD_HH-mm-ss.",
        "Each card returns location and known.",
        "known is true when a place of sending was recorded, including a tentative place such as [Torquay?].",
        "Not present, Unreadable, and unknown have known false.",
        "A card with no stored transcript has location null and known false.",
      ].join(" "),
      inputSchema: postcardLocationInputSchema,
      outputSchema: postcardLocationResultSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => runTool(() => getPostcardLocations(args.ids)),
  );

  server.registerTool(
    "update_postcard_location",
    {
      title: "Update postcard sent-from location",
      description: [
        "Set where a postcard was sent from.",
        "Pass an Immich asset id of either side, or a pair id YYYY-MM-DD_HH-mm-ss, and the place as written.",
        "Keep a tentative place as [Place?]. Do not add a county or country that is not written.",
        "A blank value is stored as Not present.",
        "The address the card was sent to, the postmark, and every other transcript section stay unchanged.",
        "This edits the stored note. It does not create a transcript.",
        "A card with no stored note returns an error and is left unchanged.",
        "The result is the stored location and whether a place of sending is known.",
      ].join(" "),
      inputSchema: updatePostcardLocationInputSchema,
      outputSchema: postcardLocationCardSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => runTool(() => savePostcardLocation(args)),
  );

  return server;
}
