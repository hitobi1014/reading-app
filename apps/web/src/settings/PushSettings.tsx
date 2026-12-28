import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { processRequest } from '@/offline';
import { LoadState } from '@/tasks/LoadState';
import { processClockText, processPushOff, processPushWorker, processTypedTime, type PushSettings as Settings } from './push';

const DENIED_MESSAGE = '브라우저가 이 앱의 알림을 막고 있어요. 브라우저의 사이트 설정에서 알림을 허용한 뒤 다시 켜 주세요.';
const FAILED_MESSAGE = '저장하지 못했어요. 연결을 확인하고 다시 해 주세요.';

/** 이 기기에서 알림을 받을 수 없는 이유. 받을 수 있으면 빈 글자 */
const processBlockedText = (hasWorker: boolean, { publicKey }: Settings) => {
  if (!publicKey) return '아직 알림을 준비하고 있어요.';
  if (hasWorker) return '';
  return /iPhone|iPad/.test(navigator.userAgent)
    ? '아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요. 사파리의 공유 버튼에서 ‘홈 화면에 추가’를 누르고, 그 앱에서 켜 주세요.'
    : '이 브라우저에서는 알림을 받을 수 없어요. 크롬이나 삼성 인터넷에서 열어 주세요.';
};

export const PushSettings = () => {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [worker, setWorker] = useState<ServiceWorkerRegistration>();
  const [isOn, setIsOn] = useState(false);
  const [time, setTime] = useState('21:00');
  /** 시각 칸에 쓰고 있는 글자 */
  const [timeText, setTimeText] = useState(processClockText('21:00'));
  const card = useRef<HTMLElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState('');
  const [sentText, setSentText] = useState('');

  const processLoad = async () => {
    const [response, registration] = await Promise.all([processRequest('GET', '/api/push'), processPushWorker()]);
    setIsFailed(!response?.ok);
    if (!response?.ok) return;
    const loaded: Settings = await response.json();
    const subscription = await registration?.pushManager.getSubscription();
    setWorker(registration);
    setIsOn(!!subscription && loaded.endpoints.includes(subscription.endpoint));
    if (loaded.remindAt) {
      setTime(loaded.remindAt);
      setTimeText(processClockText(loaded.remindAt));
    }
    setSettings(loaded);
  };

  useEffect(() => {
    void processLoad();
    // 시작하기 안내의 ‘알림 켜기’로 왔으면 바로 보이게 한다
    if (location.hash === '#push') card.current!.scrollIntoView();
  }, []);

  const processSave = async (remindAt: string, subscription: PushSubscription) =>
    (await processRequest('PUT', '/api/push', { ...subscription.toJSON(), remindAt }))?.ok;

  const handleOn = async () => {
    setIsSending(true);
    setMessage('');
    try {
      // 사파리는 누른 직후에만 물어볼 수 있어서 가장 먼저 부른다
      if ((await Notification.requestPermission()) !== 'granted') {
        setMessage(DENIED_MESSAGE);
        return;
      }
      // 다른 사람이 켰거나 열쇠가 바뀐 주소가 남아 있으면 새로 받는다
      await (await worker!.pushManager.getSubscription())?.unsubscribe();
      const subscription = await worker!.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: settings!.publicKey,
      });
      const isSaved = await processSave(time, subscription);
      if (!isSaved) await subscription.unsubscribe();
      setIsOn(!!isSaved);
      setMessage(isSaved ? '' : FAILED_MESSAGE);
    } catch {
      setMessage('알림을 켜지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
    } finally {
      setIsSending(false);
    }
  };

  const handleOff = async () => {
    setIsSending(true);
    setMessage('');
    setSentText('');
    await processPushOff();
    setIsOn(false);
    setIsSending(false);
  };

  const handleTest = async () => {
    setIsSending(true);
    setMessage('');
    setSentText('');
    const subscription = await worker!.pushManager.getSubscription();
    const response = await processRequest('POST', '/api/push/test', { endpoint: subscription?.endpoint });
    if (response?.ok)
      setSentText('테스트 알림을 보냈어요. 몇 초 안에 오지 않으면 기기 설정에서 브라우저의 알림이 켜져 있는지 확인해 주세요.');
    else
      setMessage(
        response
          ? '테스트 알림을 보내지 못했어요. 알림을 껐다가 다시 켜 주세요.'
          : '테스트 알림을 보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.',
      );
    setIsSending(false);
  };

  const handleTime = async (remindAt: string) => {
    setTimeText(processClockText(remindAt));
    if (remindAt === time) return;
    setTime(remindAt);
    setMessage('');
    setSentText('');
    if (!isOn) return;
    const subscription = await worker!.pushManager.getSubscription();
    if (subscription && (await processSave(remindAt, subscription))) {
      return setSentText(`${processClockText(remindAt)}으로 바꿨어요.`);
    }
    setTime(time);
    setTimeText(processClockText(time));
    setMessage(FAILED_MESSAGE);
  };

  const typedTime = processTypedTime(timeText);
  const blockedText = settings && processBlockedText(!!worker, settings);
  return (
    <Card ref={card} className="scroll-mt-4">
      <CardHeader>
        <CardTitle>알림</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">
          끝내지 못한 할 일과 오늘의 독서, 디데이의 특별한 날을 하루 한 번 모아서 알려 드려요. 알릴 것이 없으면 보내지 않아요. 시각을 정한 할 일은 그
          시각에 따로 알려 드려요.
        </p>
        <LoadState name="알림 설정을" isLoaded={!!settings} isFailed={isFailed} onRetry={processLoad} />
        {blockedText && <p>{blockedText}</p>}
        {blockedText === '' && (
          <>
            <div className="flex items-end justify-between gap-3">
              <div className="grid gap-1">
                <label htmlFor="remind-at" className="text-sm text-muted-foreground">
                  알릴 시각
                </label>
                <span className="relative flex">
                  <Input
                    id="remind-at"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="831"
                    aria-invalid={!typedTime || undefined}
                    aria-describedby="remind-at-help"
                    value={timeText}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => setTimeText(event.target.value)}
                    onBlur={() => typedTime && handleTime(typedTime)}
                    onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                    className="w-40 pr-12 tabular-nums"
                  />
                  {/* 보이는 칸은 숫자만 써도 되게 하고, 고르는 창은 브라우저의 것을 빌려 연다 */}
                  <input
                    ref={picker}
                    type="time"
                    tabIndex={-1}
                    aria-hidden="true"
                    value={time}
                    onChange={(event) => event.target.value && handleTime(event.target.value)}
                    className="pointer-events-none absolute inset-0 opacity-0"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute inset-y-0 right-0 size-12"
                    aria-label="시각 고르기"
                    onClick={() => picker.current!.showPicker()}
                  >
                    <Clock aria-hidden="true" />
                  </Button>
                </span>
              </div>
              <Button
                type="button"
                variant={isOn ? 'outline' : 'default'}
                disabled={isSending || (!isOn && !typedTime)}
                onClick={isOn ? handleOff : handleOn}
              >
                {isOn ? '알림 끄기' : '알림 켜기'}
              </Button>
            </div>
            <p id="remind-at-help" className={`text-sm ${typedTime ? 'text-muted-foreground' : 'text-destructive'}`}>
              {typedTime ? '831은 08:31 AM, 1632는 04:32 PM으로 바뀌어요.' : '831이나 1632처럼 시각을 숫자로 써 주세요.'}
            </p>
            <p className="text-sm text-muted-foreground">
              {isOn ? '이 기기에서 알림을 받고 있어요. ' : '알림은 켠 기기에만 와요. '}
              시각은 모든 기기에 함께 적용돼요.
            </p>
          </>
        )}
        {isOn && (
          <Button type="button" variant="outline" disabled={isSending} onClick={handleTest}>
            테스트 알림 보내기
          </Button>
        )}
        <p role="status" className="empty:hidden">
          {sentText}
        </p>
        <p role="alert" className="text-destructive empty:hidden">
          {message}
        </p>
      </CardContent>
    </Card>
  );
};
