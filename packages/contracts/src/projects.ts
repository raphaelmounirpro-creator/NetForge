import { z } from "zod";

/**
 * Projets privés enregistrés dans un compte. Le contenu est un document
 * .nfg.json validé côté serveur (et relu comme donnée externe par le client).
 */
export const MAX_ACCOUNT_PROJECTS = 200;

export const projectSummarySchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  revision: z.int().min(1),
  savedAt: z.iso.datetime(),
  deviceCount: z.int().min(0),
  linkCount: z.int().min(0),
});
export type ProjectSummaryDto = z.infer<typeof projectSummarySchema>;

export const projectListResponseSchema = z.strictObject({ projects: z.array(projectSummarySchema).max(MAX_ACCOUNT_PROJECTS) });
export type ProjectListResponse = z.infer<typeof projectListResponseSchema>;

export const projectResponseSchema = z.strictObject({
  id: z.uuid(),
  revision: z.int().min(1),
  savedAt: z.iso.datetime(),
  document: z.unknown(),
});
export type ProjectResponse = z.infer<typeof projectResponseSchema>;

/** Création (import volontaire d'un projet local) : l'identifiant est celui du document. */
export const createProjectRequestSchema = z.strictObject({ document: z.unknown() });
/** Enregistrement d'une nouvelle révision : refusé si la révision enregistrée a changé. */
export const updateProjectRequestSchema = z.strictObject({ document: z.unknown(), expectedRevision: z.int().min(1) });
export const configureProjectRequestSchema = z.strictObject({ batch: z.string(), expectedRevision: z.int().min(1) });

export const saveResponseSchema = z.strictObject({ revision: z.int().min(1), savedAt: z.iso.datetime() });
export type SaveResponse = z.infer<typeof saveResponseSchema>;

export const MAX_PROJECT_SHARES = 20;
export const createProjectShareSchema = z.strictObject({ email: z.string().trim().min(3).max(254), canEdit: z.boolean().default(false) });
export const projectShareSchema = z.strictObject({ id: z.uuid(), email: z.string(), canEdit: z.boolean() });
export const projectSharesSchema = z.strictObject({ shares: z.array(projectShareSchema).max(MAX_PROJECT_SHARES) });
export const receivedProjectsSchema = z.strictObject({ projects: z.array(projectSummarySchema.extend({ canEdit: z.boolean() })).max(MAX_ACCOUNT_PROJECTS) });
export type ProjectShareDto = z.infer<typeof projectShareSchema>;
export type ProjectSharesResponse = z.infer<typeof projectSharesSchema>;
export type ReceivedProjects = z.infer<typeof receivedProjectsSchema>;

export const publishShowcaseSchema = z.strictObject({ title: z.string().trim().min(1).max(120) });
export const showcaseCardSchema = z.strictObject({
  projectId: z.uuid(), title: z.string(), deviceCount: z.int().min(0), linkCount: z.int().min(0),
});
export const ownerShowcaseSchema = z.strictObject({ card: showcaseCardSchema.nullable() });
export const showcaseListSchema = z.strictObject({ cards: z.array(showcaseCardSchema).max(100) });
export type ShowcaseCard = z.infer<typeof showcaseCardSchema>;
export type OwnerShowcase = z.infer<typeof ownerShowcaseSchema>;
export type ShowcaseList = z.infer<typeof showcaseListSchema>;
