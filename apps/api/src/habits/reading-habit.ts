import type { Prisma } from '../generated/prisma/client.js';
import { processToday, processWeekStart } from '../tasks/task-date.js';

/** 가입할 때 함께 만드는 독서 습관 */
export const processReadingHabit = () => {
  const today = processToday();
  return {
    title: '독서',
    isReading: true,
    startOn: today,
    targets: { create: { weekStartOn: processWeekStart(today), frequency: 'WEEKLY', weeklyCount: 3 } },
  } satisfies Prisma.HabitCreateWithoutUserInput;
};

/** 독서 기록을 바꾼 뒤에 부른다. 그날 기록이 하나라도 있으면 독서 습관을 한 날로 남긴다 */
export const processReadingDay = async (tx: Prisma.TransactionClient, userId: string, date: Date) => {
  const habit = await tx.habit.findFirst({ where: { userId, isReading: true } });
  if (!habit) return;
  const where = { habitId_date: { habitId: habit.id, date } };

  if (await tx.readingLog.count({ where: { userId, date } })) {
    const log = await tx.habitLog.upsert({ where, create: { habitId: habit.id, date }, update: {} });
    await tx.activityEvent.upsert({
      where: { type_refId: { type: 'HABIT_LOG', refId: log.id } },
      create: { userId, type: 'HABIT_LOG', date, refId: log.id, goalId: habit.goalId },
      update: {},
    });
    if (date < habit.startOn) await tx.habit.update({ where: { id: habit.id }, data: { startOn: date } });
    return;
  }
  const log = await tx.habitLog.findUnique({ where });
  if (!log) return;
  await tx.habitLog.delete({ where: { id: log.id } });
  await tx.activityEvent.deleteMany({ where: { userId, type: 'HABIT_LOG', refId: log.id } });
};
