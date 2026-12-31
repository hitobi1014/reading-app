import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoginGuard, type LoginRequest } from '../auth/login.guard.js';
import { UUID } from '../client-id.js';
import { Employment, type Goal } from '../generated/prisma/client.js';
import { processTitle } from '../goals/goals.controller.js';
import { PrismaService } from '../prisma.service.js';
import { processDate, processToday } from '../tasks/task-date.js';
import { processMonths } from './career-months.js';

const MAX_NAME_LENGTH = 100;
const MAX_LOG_TITLE_LENGTH = 200;
const MAX_LOG_LENGTH = 2000;
const MAX_SKILL_COUNT = 30;
const MAX_SKILL_LENGTH = 50;

const processName = (value: unknown, name: string, maxLength = MAX_NAME_LENGTH) => {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength) {
    throw new BadRequestException(`${name}: 1자부터 ${maxLength}자까지 쓸 수 있습니다`);
  }
  return value.trim();
};

const processText = (value: unknown, name: string, maxLength: number) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new BadRequestException(`${name}: ${maxLength}자까지 쓸 수 있습니다`);
  }
  return value.trim() || null;
};

const processSkills = (value: unknown) => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_SKILL_COUNT) {
    throw new BadRequestException(`기술은 ${MAX_SKILL_COUNT}개까지 쓸 수 있습니다`);
  }
  const skills = value.map((skill) => processName(skill, '기술', MAX_SKILL_LENGTH));
  // java와 Java는 같은 기술이다
  return skills.filter((skill, index) => skills.findIndex((item) => item.toLowerCase() === skill.toLowerCase()) === index);
};

const processCareerInput = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const employment = Object.values(Employment).find((value) => value === input.employment);
  if (!employment) throw new BadRequestException('고용 형태가 올바르지 않습니다');
  const startOn = processDate(input.startOn);
  const endOn = input.endOn === undefined || input.endOn === null ? null : processDate(input.endOn);
  if (startOn > processToday()) throw new BadRequestException('시작일은 오늘까지 고를 수 있습니다');
  if (endOn && endOn < startOn) throw new BadRequestException('종료일은 시작일보다 빠를 수 없습니다');
  return { company: processName(input.company, '회사'), employment, role: processName(input.role, '역할'), startOn, endOn };
};

const processWorkInput = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const startOn = processDate(input.startOn);
  const endOn = processDate(input.endOn);
  if (endOn <= startOn) throw new BadRequestException('끝나는 날은 시작일보다 뒤여야 합니다');
  return {
    goal: { title: processTitle(input.title), startOn },
    endOn,
    work: {
      role: processText(input.role, '역할과 규모', 200),
      summary: processText(input.summary, '개요', 1000),
      duties: processText(input.duties, '주요 업무', 3000),
      results: processText(input.results, '주요 성과', 3000),
      skills: processSkills(input.skills),
    },
  };
};

/** 프로젝트를 실제로 끝낸 날. 진행 중이면 비어 있다 */
const processWorkEnd = ({ status, doneOn, dueOn }: Goal) => {
  if (status === 'DONE') return doneOn ?? dueOn;
  return status === 'DROPPED' ? dueOn : null;
};

const processDateText = (date: Date) => date.toISOString().slice(0, 10);

@Controller('careers')
@UseGuards(LoginGuard)
export class CareersController {
  constructor(private readonly prisma: PrismaService) {}

  private async processCheckCareer(id: string, userId: string) {
    if (!(await this.prisma.career.findUnique({ where: { id, userId } }))) throw new NotFoundException('경력이 없습니다');
  }

  private async processLogInput(body: unknown, userId: string) {
    const input = (body ?? {}) as Record<string, unknown>;
    const { careerId, workId = null, isInResume = false } = input;
    const career =
      typeof careerId === 'string' && UUID.test(careerId)
        ? await this.prisma.career.findUnique({ where: { id: careerId, userId }, include: { works: { select: { goalId: true } } } })
        : null;
    if (!career) throw new BadRequestException('경력이 없습니다');
    const work = career.works.find(({ goalId }) => goalId === workId);
    if (workId !== null && !work) throw new BadRequestException('이 경력에서 맡은 프로젝트가 아닙니다');
    const date = processDate(input.date);
    if (date > processToday()) throw new BadRequestException('아직 오지 않은 날에는 기록할 수 없습니다');
    if (typeof isInResume !== 'boolean') throw new BadRequestException('이력서에 넣을지가 올바르지 않습니다');
    return {
      careerId: career.id,
      workId: work?.goalId ?? null,
      title: processName(input.title, '한 일', MAX_LOG_TITLE_LENGTH),
      date,
      situation: processText(input.situation, '상황', MAX_LOG_LENGTH),
      solution: processText(input.solution, '해결', MAX_LOG_LENGTH),
      result: processText(input.result, '결과', MAX_LOG_LENGTH),
      isInResume,
    };
  }

  /** 상세, 이력서용 복사, 프롬프트가 모두 같은 내용을 쓰므로 한 번에 넘긴다 */
  @Get()
  async getCareers(@Req() req: LoginRequest) {
    const today = processToday();
    const careers = await this.prisma.career.findMany({
      where: { userId: req.user.id },
      include: { works: { include: { goal: true } }, logs: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] } },
      // 재직 중인 곳이 먼저, 그다음은 최근에 끝난 곳
      orderBy: [{ endOn: { sort: 'desc', nulls: 'first' } }, { startOn: 'desc' }],
    });
    const works = careers.flatMap((career) =>
      career.works.map(({ goal, ...work }) => ({ ...work, goal, startOn: goal.startOn, endOn: processWorkEnd(goal) })),
    );
    const skills = new Map<string, { name: string; periods: typeof works }>();
    for (const work of works) {
      for (const name of work.skills) {
        const key = name.toLowerCase();
        const skill = skills.get(key) ?? { name, periods: [] };
        skill.periods.push(work);
        skills.set(key, skill);
      }
    }
    return {
      /** 겹친 기간은 한 번만 센 총 경력 */
      months: processMonths(careers, today),
      careers: careers.map(({ id, company, employment, role, startOn, endOn, logs }) => ({
        id,
        company,
        employment,
        role,
        startOn: processDateText(startOn),
        endOn: endOn && processDateText(endOn),
        months: processMonths([{ startOn, endOn }], today),
        works: works
          .filter(({ careerId }) => careerId === id)
          .sort((a, b) => (b.endOn?.getTime() ?? Infinity) - (a.endOn?.getTime() ?? Infinity) || b.startOn.getTime() - a.startOn.getTime())
          .map((work) => ({
            id: work.goalId,
            title: work.goal.title,
            startOn: processDateText(work.startOn),
            endOn: work.endOn && processDateText(work.endOn),
            dueOn: processDateText(work.goal.dueOn),
            months: processMonths([work], today),
            role: work.role,
            summary: work.summary,
            duties: work.duties,
            results: work.results,
            skills: work.skills,
          })),
        logs: logs.map((log) => ({
          id: log.id,
          workId: log.workId,
          title: log.title,
          date: processDateText(log.date),
          situation: log.situation,
          solution: log.solution,
          result: log.result,
          isInResume: log.isInResume,
        })),
      })),
      /** 오래 쓴 것부터 */
      skills: [...skills.values()]
        .map(({ name, periods }) => ({ name, months: processMonths(periods, today) }))
        .sort((a, b) => b.months - a.months || a.name.localeCompare(b.name)),
    };
  }

  @Post()
  async createCareer(@Req() req: LoginRequest, @Body() body: unknown) {
    const { id } = await this.prisma.career.create({ data: { ...processCareerInput(body), userId: req.user.id } });
    return { id };
  }

  @Post('logs')
  async createLog(@Req() req: LoginRequest, @Body() body: unknown) {
    const { id } = await this.prisma.careerLog.create({ data: await this.processLogInput(body, req.user.id) });
    return { id };
  }

  @Put('logs/:logId')
  @HttpCode(204)
  async updateLog(@Req() req: LoginRequest, @Param('logId', ParseUUIDPipe) logId: string, @Body() body: unknown) {
    const where = { id: logId, career: { userId: req.user.id } };
    if (!(await this.prisma.careerLog.findUnique({ where }))) throw new NotFoundException('한 일이 없습니다');
    await this.prisma.careerLog.update({ where, data: await this.processLogInput(body, req.user.id) });
  }

  @Delete('logs/:logId')
  @HttpCode(204)
  async deleteLog(@Req() req: LoginRequest, @Param('logId', ParseUUIDPipe) logId: string) {
    const { count } = await this.prisma.careerLog.deleteMany({ where: { id: logId, career: { userId: req.user.id } } });
    if (count === 0) throw new NotFoundException('한 일이 없습니다');
  }

  @Put(':id')
  @HttpCode(204)
  async updateCareer(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    await this.processCheckCareer(id, req.user.id);
    await this.prisma.career.update({ where: { id }, data: processCareerInput(body) });
  }

  // 맡은 프로젝트는 연결만 풀리고 목표에 남는다
  @Delete(':id')
  @HttpCode(204)
  async deleteCareer(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) id: string) {
    const { count } = await this.prisma.career.deleteMany({ where: { id, userId: req.user.id } });
    if (count === 0) throw new NotFoundException('경력이 없습니다');
  }

  /** 새 프로젝트를 만들어 경력에 잇는다. 이미 끝난 일이면 끝난 날에 완료한 프로젝트로 넣는다 */
  @Post(':id/works')
  async createWork(@Req() req: LoginRequest, @Param('id', ParseUUIDPipe) careerId: string, @Body() body: unknown) {
    const userId = req.user.id;
    await this.processCheckCareer(careerId, userId);
    const { goal, endOn, work } = processWorkInput(body);
    const isDone = endOn < processToday();
    const { id } = await this.prisma.goal.create({
      data: {
        ...goal,
        userId,
        dueOn: endOn,
        status: isDone ? 'DONE' : 'ACTIVE',
        doneOn: isDone ? endOn : null,
        careerWork: { create: { ...work, careerId } },
      },
    });
    return { id };
  }

  /** 이미 있는 프로젝트를 경력에 잇거나, 이은 프로젝트의 내용을 고친다 */
  @Put(':id/works/:goalId')
  @HttpCode(204)
  async saveWork(
    @Req() req: LoginRequest,
    @Param('id', ParseUUIDPipe) careerId: string,
    @Param('goalId', ParseUUIDPipe) goalId: string,
    @Body() body: unknown,
  ) {
    const userId = req.user.id;
    await this.processCheckCareer(careerId, userId);
    const goal = await this.prisma.goal.findUnique({ where: { id: goalId, userId }, include: { careerWork: true } });
    if (!goal) throw new NotFoundException('프로젝트가 없습니다');
    if (goal.careerWork && goal.careerWork.careerId !== careerId) {
      throw new BadRequestException('다른 경력에 이은 프로젝트입니다');
    }
    const { goal: data, endOn, work } = processWorkInput(body);
    const isDone = goal.status === 'DONE';
    if (isDone && endOn > processToday()) throw new BadRequestException('완료한 프로젝트의 끝난 날은 오늘까지 고를 수 있습니다');
    // 완료한 프로젝트는 끝난 날을 고친다. 목표일은 따로 정한 것이면 그대로 둔다
    const isDueKept = isDone && goal.dueOn.getTime() !== goal.doneOn?.getTime() && goal.dueOn > data.startOn;
    await this.prisma.goal.update({
      where: { id: goalId },
      data: {
        ...data,
        dueOn: isDueKept ? goal.dueOn : endOn,
        doneOn: isDone ? endOn : null,
        careerWork: { upsert: { create: { ...work, careerId }, update: work } },
      },
    });
  }

  // 프로젝트는 목표에 그대로 남고, 한 일도 경력에 남는다
  @Delete(':id/works/:goalId')
  @HttpCode(204)
  async deleteWork(
    @Req() req: LoginRequest,
    @Param('id', ParseUUIDPipe) careerId: string,
    @Param('goalId', ParseUUIDPipe) goalId: string,
  ) {
    const { count } = await this.prisma.careerWork.deleteMany({ where: { goalId, careerId, career: { userId: req.user.id } } });
    if (count === 0) throw new NotFoundException('맡은 프로젝트가 없습니다');
  }
}
