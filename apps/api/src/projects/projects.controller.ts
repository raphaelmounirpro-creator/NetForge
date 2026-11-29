import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from "@nestjs/common";
import {
  createProjectRequestSchema,
  configureProjectRequestSchema,
  createProjectShareSchema,
  publishShowcaseSchema,
  updateProjectRequestSchema,
  type DoneResponse,
  type ProjectListResponse,
  type ProjectResponse,
  type ProjectShareDto,
  type ProjectSharesResponse,
  type ReceivedProjects,
  type OwnerShowcase,
  type ShowcaseCard,
  type ShowcaseList,
  type SaveResponse,
} from "@netforge/contracts";
import { AccountGuard, CurrentUser } from "../auth/account.guard.js";
import { parseBody } from "../common/api-error.js";
import type { User } from "../generated/prisma/client.js";
import { ProjectsService } from "./projects.service.js";

/** Projets privés du compte connecté (adresse validée exigée par AccountGuard). */
@Controller("projects")
@UseGuards(AccountGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  async list(@CurrentUser() user: User): Promise<ProjectListResponse> {
    return { projects: await this.projects.list(user.id) };
  }

  @Get("recus")
  async received(@CurrentUser() user: User): Promise<ReceivedProjects> {
    return { projects: await this.projects.listReceived(user.emailKey) };
  }

  @Get("recus/:id")
  receivedProject(@CurrentUser() user: User, @Param("id") id: string): Promise<ProjectResponse> {
    return this.projects.getReceived(user.emailKey, id);
  }

  @Get(":id/partages")
  async shares(@CurrentUser() user: User, @Param("id") id: string): Promise<ProjectSharesResponse> {
    return { shares: await this.projects.listShares(user.id, id) };
  }

  @Post(":id/partages")
  grant(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<ProjectShareDto> {
    const { email, canEdit } = parseBody(createProjectShareSchema, body);
    return this.projects.grant(user.id, user.emailKey, id, email, canEdit);
  }

  @Delete(":id/partages/:shareId")
  @HttpCode(HttpStatus.OK)
  async revoke(@CurrentUser() user: User, @Param("id") id: string, @Param("shareId") shareId: string): Promise<DoneResponse> {
    await this.projects.revoke(user.id, id, shareId);
    return { status: "done" };
  }

  @Get(":id/fiche-publique")
  async ownerShowcase(@CurrentUser() user: User, @Param("id") id: string): Promise<OwnerShowcase> {
    return { card: await this.projects.ownerShowcase(user.id, id) };
  }

  @Post(":id/fiche-publique")
  publishShowcase(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<ShowcaseCard> {
    return this.projects.publishShowcase(user.id, id, parseBody(publishShowcaseSchema, body).title);
  }

  @Delete(":id/fiche-publique")
  @HttpCode(HttpStatus.OK)
  async removeShowcase(@CurrentUser() user: User, @Param("id") id: string): Promise<DoneResponse> {
    await this.projects.removeShowcase(user.id, id);
    return { status: "done" };
  }

  @Get(":id")
  get(@CurrentUser() user: User, @Param("id") id: string): Promise<ProjectResponse> {
    return this.projects.get(user.id, user.emailKey, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: User, @Body() body: unknown): Promise<SaveResponse> {
    return this.projects.create(user.id, parseBody(createProjectRequestSchema, body).document);
  }

  @Put(":id")
  update(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<SaveResponse> {
    const { document, expectedRevision } = parseBody(updateProjectRequestSchema, body);
    return this.projects.update(user.id, user.emailKey, id, document, expectedRevision);
  }

  @Post(":id/configuration")
  @HttpCode(HttpStatus.OK)
  configure(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<SaveResponse> {
    const { batch, expectedRevision } = parseBody(configureProjectRequestSchema, body);
    return this.projects.configure(user.id, user.emailKey, id, batch, expectedRevision);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  async remove(@CurrentUser() user: User, @Param("id") id: string): Promise<DoneResponse> {
    await this.projects.remove(user.id, id);
    return { status: "done" };
  }
}

@Controller("galerie")
export class GalleryController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  async list(): Promise<ShowcaseList> {
    return { cards: await this.projects.gallery() };
  }
}
