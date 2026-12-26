import { BadRequestException } from '@nestjs/common';

export const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** 기기에서 만들어 보낸 고유 번호. 응답을 못 받아 같은 기록을 다시 보내도 한 번만 저장하는 데 쓴다. 없으면 서버가 만든다 */
export const processClientId = (body: unknown) => {
  const { id } = (body ?? {}) as { id?: unknown };
  if (id === undefined) return undefined;
  if (typeof id !== 'string' || !UUID.test(id)) throw new BadRequestException('기록의 고유 번호가 올바르지 않습니다');
  return id.toLowerCase();
};

/** 인터넷이 없을 때 한 일을 나중에 보낼 때 함께 오는, 실제로 한 시각. 기기의 시계가 빠르면 지금으로 본다 */
export const processClientTime = (value: unknown) => {
  const now = new Date();
  if (value === undefined) return now;
  const time = new Date(typeof value === 'string' ? value : NaN);
  if (Number.isNaN(time.getTime())) throw new BadRequestException('시각이 올바르지 않습니다');
  return time > now ? now : time;
};
