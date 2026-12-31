import { Controller, Get, Header, Req, UseGuards } from '@nestjs/common';
import { LoginGuard, type LoginRequest } from './auth/login.guard.js';
import { PrismaService } from './prisma.service.js';

@Controller('export')
@UseGuards(LoginGuard)
export class ExportController {
  constructor(private readonly prisma: PrismaService) {}

  /** 내가 남긴 모든 기록. 다시 계산할 수 있는 집계(ActivityEvent)와 로그인, 알림 정보는 뺀다 */
  @Get()
  @Header('Content-Type', 'application/json; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async exportMine(@Req() req: LoginRequest) {
    const records = await this.prisma.user.findUniqueOrThrow({
      where: { id: req.user.id },
      select: {
        nickname: true,
        createdAt: true,
        goals: {
          include: { milestones: { orderBy: { dueOn: 'asc' } }, logs: { orderBy: { date: 'asc' } } },
          orderBy: { createdAt: 'asc' },
        },
        tasks: { include: { tags: { select: { name: true } } }, orderBy: { createdAt: 'asc' } },
        // 할 일에 붙이지 않은 태그도 남긴다
        tags: { select: { name: true }, orderBy: { name: 'asc' } },
        habits: {
          include: { targets: { orderBy: { weekStartOn: 'asc' } }, logs: { orderBy: { date: 'asc' } } },
          orderBy: { createdAt: 'asc' },
        },
        ddays: { orderBy: { createdAt: 'asc' } },
        plans: { orderBy: { startOn: 'asc' } },
        bodyLogs: { orderBy: { date: 'asc' } },
        books: {
          include: { logs: { orderBy: { startValue: 'asc' } }, notes: { orderBy: { createdAt: 'asc' } } },
          orderBy: { createdAt: 'asc' },
        },
        // 책은 위에 모두 있으므로 어떤 책이 들어 있는지만 적는다
        collections: { include: { books: { select: { id: true, title: true } } }, orderBy: { createdAt: 'asc' } },
        studies: { include: { logs: { orderBy: { date: 'asc' } } }, orderBy: { createdAt: 'asc' } },
        // 맡은 프로젝트의 이름과 기간은 goals에 있다
        careers: { include: { works: true, logs: { orderBy: { date: 'asc' } } }, orderBy: { startOn: 'asc' } },
        badges: { orderBy: { createdAt: 'asc' } },
        feedbacks: { orderBy: { createdAt: 'asc' } },
      },
    });

    return JSON.stringify(
      { exportedAt: new Date(), ...records },
      (key, value) => {
        if (key === 'userId') return undefined;
        // 시각이 없는 날짜 칸은 2026-12-27처럼 날짜만 쓴다
        return typeof value === 'string' && (key === 'date' || key.endsWith('On')) ? value.slice(0, 10) : value;
      },
      2,
    );
  }
}
