import { Injectable, Logger } from '@nestjs/common';
import { generateRequestDetails } from 'web-push';
import type { PushDevice } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';

/** url은 알림을 눌렀을 때 열 화면. 없으면 보던 화면을 그대로 연다 */
export type Message = { title: string; body: string; url?: string };

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** 보냈으면 true. 폰이 꺼져 있었으면 waitHours시간까지만 기다렸다가 보낸다 */
  async processSend(
    { endpoint, p256dh, auth }: Pick<PushDevice, 'endpoint' | 'p256dh' | 'auth'>,
    message: Message,
    waitHours: number,
  ) {
    try {
      const { method, headers, body } = generateRequestDetails({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
        vapidDetails: {
          // 알림 서버가 문제를 알릴 때 쓰는 주소. https만 받는다
          subject: process.env.APP_URL!.replace(/^http:/, 'https:'),
          publicKey: process.env.VAPID_PUBLIC_KEY!,
          privateKey: process.env.VAPID_PRIVATE_KEY!,
        },
        TTL: waitHours * 60 * 60,
      });
      const response = await fetch(endpoint, {
        method,
        headers: headers as Record<string, string>,
        body: new Uint8Array(body),
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) return true;
      // 브라우저에서 알림을 껐거나 앱을 지운 기기다
      if (response.status === 404 || response.status === 410) {
        this.logger.warn(`더는 쓸 수 없는 알림 주소를 지웁니다 (${response.status}, ${new URL(endpoint).host})`);
        await this.prisma.pushDevice.deleteMany({ where: { endpoint } });
      } else {
        this.logger.error(`알림을 보내지 못했습니다 (${response.status}): ${(await response.text()).slice(0, 300)}`);
      }
    } catch (error) {
      this.logger.error('알림을 보내지 못했습니다', error);
    }
    return false;
  }
}
