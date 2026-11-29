import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { ClassroomsController } from "./classrooms.controller.js";
import { ClassroomsService } from "./classrooms.service.js";

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ClassroomsController],
  providers: [ClassroomsService],
})
export class ClassroomsModule {}
