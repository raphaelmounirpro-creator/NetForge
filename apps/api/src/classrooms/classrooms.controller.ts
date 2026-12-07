import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from "@nestjs/common";
import {
  classAssignmentRequestSchema, classMemberRequestSchema, createClassSchema,
  type ClassDetail, type ClassList, type ClassSummary, type DoneResponse, type TrainerCases,
} from "@netforge/contracts";
import { AccountGuard, CurrentUser } from "../auth/account.guard.js";
import { parseBody } from "../common/api-error.js";
import type { User } from "../generated/prisma/client.js";
import { ClassroomsService } from "./classrooms.service.js";

@Controller("classes")
@UseGuards(AccountGuard)
export class ClassroomsController {
  constructor(private readonly service: ClassroomsService) {}

  @Get()
  async list(@CurrentUser() user: User): Promise<ClassList> {
    return { classes: await this.service.list(user) };
  }

  @Post()
  create(@CurrentUser() user: User, @Body() body: unknown): Promise<ClassSummary> {
    return this.service.create(user, parseBody(createClassSchema, body).name);
  }

  @Get(":id")
  detail(@CurrentUser() user: User, @Param("id") id: string): Promise<ClassDetail> {
    return this.service.detail(user, id);
  }

  @Get(":id/fiches-formateur")
  teacherCases(@CurrentUser() user: User, @Param("id") id: string): Promise<TrainerCases> {
    return this.service.teacherCases(user, id);
  }

  @Post(":id/membres")
  async grant(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<DoneResponse> {
    await this.service.member(user, id, parseBody(classMemberRequestSchema, body).email, true);
    return { status: "done" };
  }

  @Post(":id/membres/revocation")
  @HttpCode(HttpStatus.OK)
  async revoke(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<DoneResponse> {
    await this.service.member(user, id, parseBody(classMemberRequestSchema, body).email, false);
    return { status: "done" };
  }

  @Post(":id/attributions")
  async assign(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown): Promise<DoneResponse> {
    await this.service.assign(user, id, parseBody(classAssignmentRequestSchema, body).code);
    return { status: "done" };
  }
}
