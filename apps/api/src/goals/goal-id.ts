import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma.service.js';
import { UUID } from '../tasks/tasks.controller.js';

/** 요청에 담긴 프로젝트가 내 것인지 확인한다. 보내지 않으면 undefined라서 전에 연결한 프로젝트가 그대로 남는다 */
export const processGoalId = async (prisma: PrismaService, body: unknown, userId: string) => {
  const { goalId } = (body ?? {}) as Record<string, unknown>;
  if (goalId === undefined || goalId === null) return goalId;
  const goal =
    typeof goalId === 'string' && UUID.test(goalId) ? await prisma.goal.findUnique({ where: { id: goalId, userId } }) : null;
  if (!goal) throw new BadRequestException('프로젝트가 없습니다');
  return goal.id;
};
