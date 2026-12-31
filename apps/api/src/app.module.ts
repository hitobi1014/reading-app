import { Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller.js';
import { BodyController } from './body/body.controller.js';
import { BooksController } from './books/books.controller.js';
import { CollectionsController } from './books/collections.controller.js';
import { ExportController } from './export.controller.js';
import { LevelController } from './level/level.controller.js';
import { NotesController } from './books/notes.controller.js';
import { ReadingLogsController } from './books/reading-logs.controller.js';
import { CareersController } from './careers/careers.controller.js';
import { DdaysController } from './ddays/ddays.controller.js';
import { AdminFeedbackController } from './feedback/admin-feedback.controller.js';
import { FeedbackController } from './feedback/feedback.controller.js';
import { GoalsController } from './goals/goals.controller.js';
import { HabitsController } from './habits/habits.controller.js';
import { HealthController } from './health/health.controller.js';
import { AdminInvitesController } from './invites/admin-invites.controller.js';
import { InvitesController } from './invites/invites.controller.js';
import { MeController } from './me.controller.js';
import { PlansController } from './plans/plans.controller.js';
import { PrismaService } from './prisma.service.js';
import { PushController } from './push/push.controller.js';
import { PushService } from './push/push.service.js';
import { SearchController } from './search/search.controller.js';
import { StatsController } from './stats/stats.controller.js';
import { StudiesController } from './studies/studies.controller.js';
import { TagsController } from './tasks/tags.controller.js';
import { TasksController } from './tasks/tasks.controller.js';

@Module({
  controllers: [
    HealthController,
    AuthController,
    InvitesController,
    AdminInvitesController,
    MeController,
    ExportController,
    TasksController,
    TagsController,
    GoalsController,
    BodyController,
    HabitsController,
    DdaysController,
    PlansController,
    BooksController,
    ReadingLogsController,
    NotesController,
    CollectionsController,
    StudiesController,
    CareersController,
    StatsController,
    LevelController,
    PushController,
    FeedbackController,
    AdminFeedbackController,
    SearchController,
  ],
  providers: [PrismaService, PushService],
})
export class AppModule {}
