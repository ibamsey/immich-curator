import { z } from "zod";

const optionalStringList = z.array(z.string()).optional();

export const scopeBriefSchema = z.object({
  title: z.string().trim().min(1),
  families: z
    .array(
      z.object({
        surname: z.string().min(1),
        anchors: optionalStringList,
      }),
    )
    .optional(),
  places: z
    .array(
      z.object({
        name: z.string().min(1),
        includes: optionalStringList,
      }),
    )
    .optional(),
  dates: z
    .object({
      from: z.number().int().optional(),
      to: z.number().int().optional(),
    })
    .optional(),
  collections: z
    .object({
      albumIds: optionalStringList,
      tagValues: optionalStringList,
      assetIds: optionalStringList,
    })
    .optional(),
  custodians: z
    .array(
      z.object({
        container: z.string().min(1),
        keptBy: z.string().optional(),
        annotatedBy: z.string().optional(),
        note: z.string().optional(),
      }),
    )
    .optional(),
  correspondence: z
    .object({
      include: z.boolean().optional(),
      documentTags: optionalStringList,
      knownCorrespondents: optionalStringList,
      keptBy: z.string().optional(),
      transcripts: z.string().optional(),
    })
    .optional(),
  names: z
    .object({
      typedBy: z.string().optional(),
      knownForms: z
        .array(z.object({ form: z.string(), person: z.string() }))
        .optional(),
      bareBracket: z.enum(["nickname", "maiden", "uncertain", "flag"]).optional(),
      trailingQuestionMark: z.enum(["identity", "spelling", "flag"]).optional(),
    })
    .optional(),
  exclude: z
    .object({
      assetIds: optionalStringList,
      personIds: optionalStringList,
      maxFacesPerAsset: z.number().int().positive().optional(),
    })
    .optional(),
  policy: z
    .object({
      livingPeople: z.string().optional(),
      letters: z.string().optional(),
      privatePeople: z.string().optional(),
      externalImageUpload: z.boolean().optional(),
      createTreeRecordsFor: z.string().optional(),
    })
    .optional(),
  notes: z.string().optional(),
});

export const createInvestigationSchema = z.object({
  brief: scopeBriefSchema,
  activate: z.boolean().optional(),
});

export const updateInvestigationSchema = z
  .object({
    brief: scopeBriefSchema.optional(),
    activate: z.boolean().optional(),
  })
  .refine((value) => value.brief != null || value.activate != null, {
    message: "Provide brief and/or activate",
  });
