import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma.service.js';
import { UUID } from '../client-id.js';

/** 연결한 프로젝트를 이름으로 보여 줄 때 쓰는 값 */
export const GOAL_SELECT = { id: true, title: true, parent: { select: { title: true } } } as const;

/** 하위 프로젝트는 어느 프로젝트의 하위인지 함께 쓴다 */
export const processGoalTitle = ({ title, parent }: { title: string; parent: { title: string } | null }) =>
  parent ? `${parent.title} › ${title}` : title;

/** 요청에 담긴 프로젝트가 내 것인지 확인한다. 보내지 않으면 undefined라서 전에 연결한 프로젝트가 그대로 남는다 */
export const processGoalId = async (prisma: PrismaService, body: unknown, userId: string) => {
  const { goalId } = (body ?? {}) as Record<string, unknown>;
  if (goalId === undefined || goalId === null) return goalId;
  const goal =
    typeof goalId === 'string' && UUID.test(goalId) ? await prisma.goal.findUnique({ where: { id: goalId, userId } }) : null;
  if (!goal) throw new BadRequestException('프로젝트가 없습니다');
  return goal.id;
};
