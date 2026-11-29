import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { GalleryController, ProjectsController } from "./projects.controller.js";
import { ProjectsService } from "./projects.service.js";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ProjectsController, GalleryController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
