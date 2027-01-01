import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Button } from '@/components/ui/button';
import { AdminPage } from './admin/AdminPage';
import { BodyPage } from './body/BodyPage';
import { BookPage } from './books/BookPage';
import { BookSearchPage } from './books/BookSearchPage';
import { LibraryPage } from './books/LibraryPage';
import { CareerDetailPage } from './careers/CareerDetailPage';
import { CareerPage } from './careers/CareerPage';
import { CareerPromptPage } from './careers/CareerPromptPage';
import { CollectionPage } from './collections/CollectionPage';
import { CollectionsPage } from './collections/CollectionsPage';
import { SearchPage } from './search/SearchPage';
import { FeedbackPage } from './feedback/FeedbackPage';
import { GoalPage } from './goals/GoalPage';
import { GoalsPage } from './goals/GoalsPage';
import { HabitPage } from './habits/HabitPage';
import { InviteCodeForm } from './InviteCodeForm';
import { BadgesPage } from './level/BadgesPage';
import { MePage } from './MePage';
import { CalendarPage } from './plans/CalendarPage';
import { MonthPage } from './plans/MonthPage';
import { PlanFindPage } from './plans/PlanFindPage';
import { TimelinePage } from './plans/TimelinePage';
import { WeekPage } from './plans/WeekPage';
import { YearPage } from './plans/YearPage';
import { processPushRenew } from './settings/push';
import { SettingsPage } from './settings/SettingsPage';
import { Shortcuts } from './shortcuts/Shortcuts';
import { StatsPage } from './stats/StatsPage';
import { StudiesPage } from './studies/StudiesPage';
import { StudyHistoryPage } from './studies/StudyHistoryPage';
import { StudyAddPage } from './studies/StudyAddPage';
import { StudyPage } from './studies/StudyPage';
import type { Book } from './books/book';
import type { Theme } from './settings/ThemeSettings';
import { processFlush } from './offline';
import { Shell } from './Shell';
import { TasksPage } from './tasks/TasksPage';
import { TodayPage } from './TodayPage';
import { NewUpdateNotice } from './updates/NewUpdateNotice';
import { UpdatePage } from './updates/UpdatePage';
import { processSkipOldUpdates } from './updates/updates';
import { UpdatesPage } from './updates/UpdatesPage';

export type Me = Theme & {
  id: string;
  nickname: string;
  role: 'ADMIN' | 'MEMBER';
  /** 책을 추가할 때 먼저 골라 둘 종류. API가 화면보다 늦게 배포되는 동안에는 없을 수 있다 */
  defaultFormat?: Book['format'];
  /** 아직 확인하지 않은 의견의 수. 관리자에게만 있다 */
  newFeedbackCount?: number;
  /** 보낸 의견 가운데 반영됐고 아직 확인하지 않은 수 */
  doneFeedbackCount?: number;
};

const LOGIN_MESSAGE: Record<string, string> = {
  invite_required: '아직 가입하지 않은 계정이에요. 초대 코드를 먼저 확인해 주세요.',
  invite_unavailable: '이미 사용했거나 기간이 지난 초대 코드예요. 초대한 사람에게 새 코드를 받아 주세요.',
  cancelled: '로그인을 취소했어요.',
  expired: '로그인 시간이 지났어요. 다시 로그인해 주세요.',
  failed: '구글 로그인에 실패했어요. 잠시 뒤 다시 로그인해 주세요.',
};

const VERIFY_MESSAGE: Record<number, string> = {
  400: '쓸 수 없는 코드예요. 코드를 다시 확인하거나 초대한 사람에게 새 코드를 받아 주세요.',
  429: '코드를 여러 번 잘못 넣었어요. 10분 뒤에 다시 넣어 주세요.',
};

const CONNECTION_MESSAGE = '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';

// 구글은 카카오톡 안의 브라우저에서 로그인을 막는다
const isKakaoBrowser = /KAKAOTALK/i.test(navigator.userAgent);
const externalBrowserUrl = `kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}`;

/** 오프라인에서 보려고 기기에 남겨 둔 서버의 응답을 지운다. 이름은 vite.config.ts에서 정한다. http 주소에서는 caches가 없다 */
const processClearCache = async () => window.caches?.delete('api');

export const App = () => {
  const [me, setMe] = useState<Me | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [code, setCode] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [message, setMessage] = useState(
    () => LOGIN_MESSAGE[new URLSearchParams(location.search).get('login') ?? ''] ?? '',
  );

  const handleVerify = async (value: string) => {
    setIsSending(true);
    setMessage('');
    const response = await fetch('/api/invites/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: value }),
    }).catch(() => null);
    if (response?.ok) {
      // 나중에 다시 들어와도 코드를 다시 넣지 않게 한다
      localStorage.setItem('invite', value);
      setIsVerified(true);
    } else {
      if (response?.status === 400) localStorage.removeItem('invite');
      setMessage(VERIFY_MESSAGE[response?.status ?? 0] ?? CONNECTION_MESSAGE);
    }
    setIsSending(false);
  };

  const processStart = async () => {
    const params = new URLSearchParams(location.search);
    const invite = params.get('invite') ?? localStorage.getItem('invite');
    // 새로고침했을 때 같은 안내가 다시 나오지 않게 한다. 보던 주나 탭 같은 나머지 값은 남긴다
    params.delete('invite');
    params.delete('login');
    history.replaceState(history.state, '', `${location.pathname}${params.size ? `?${params}` : ''}`);

    const response = await fetch('/api/me').catch(() => null);
    if (response?.ok) {
      localStorage.removeItem('invite');
      const loaded: Me = await response.json();
      // 한 기기에서 다른 사람이 로그인하면 앞사람의 내용이 오프라인에서 보이지 않게 지운다
      if (localStorage.getItem('userId') !== loaded.id) await processClearCache();
      if (!localStorage.getItem('userId')) processSkipOldUpdates();
      localStorage.setItem('userId', loaded.id);
      void processPushRenew();
      setMe(loaded);
    } else if (response?.status !== 401) {
      setMessage(CONNECTION_MESSAGE);
    } else if (invite) {
      setCode(invite);
      await handleVerify(invite);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (isKakaoBrowser) location.href = externalBrowserUrl;
    else void processStart();
  }, []);

  useEffect(() => {
    if (!me) return;
    // 다음에 열 때 index.html이 이 값을 먼저 읽는다
    for (const key of ['themeColor', 'themeMode'] as const) {
      document.documentElement.dataset[key] = me[key];
      localStorage.setItem(key, me[key]);
    }
  }, [me]);

  useEffect(() => {
    // 화면을 옮기지 않아도 연결되면 바로 못 보낸 기록을 보낸다
    const handleOnline = () => void processFlush();
    addEventListener('online', handleOnline);
    return () => removeEventListener('online', handleOnline);
  }, []);

  const handleLogout = (text: string) => {
    void processClearCache();
    localStorage.removeItem('userId');
    setMe(null);
    setIsVerified(false);
    setCode('');
    setMessage(text);
  };

  if (isKakaoBrowser) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 py-10">
        <h1 className="text-4xl">또바기</h1>
        <p>카카오톡 안에서는 구글 로그인을 할 수 없어요. 다른 브라우저에서 이어서 진행해 주세요.</p>
        <Button asChild>
          <a href={externalBrowserUrl}>브라우저로 열기</a>
        </Button>
        <p className="text-sm text-muted-foreground">
          열리지 않으면 카카오톡 화면의 메뉴에서 ‘다른 브라우저로 열기’를 선택해 주세요.
        </p>
      </main>
    );
  }

  if (me) {
    return (
      <Shell me={me}>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/plan" element={<WeekPage />} />
          <Route path="/plan/month" element={<MonthPage />} />
          <Route path="/plan/year" element={<YearPage />} />
          <Route path="/plan/calendar" element={<CalendarPage />} />
          <Route path="/plan/find" element={<PlanFindPage />} />
          <Route path="/plan/timeline" element={<TimelinePage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/body" element={<BodyPage />} />
          <Route path="/goals/:id" element={<GoalPage />} />
          <Route path="/career" element={<CareerPage />} />
          <Route path="/career/prompt" element={<CareerPromptPage />} />
          <Route path="/career/:id" element={<CareerDetailPage />} />
          <Route path="/habits/:id" element={<HabitPage />} />
          <Route path="/studies" element={<StudiesPage />} />
          <Route path="/studies/logs" element={<StudyHistoryPage />} />
          <Route path="/studies/add" element={<StudyAddPage />} />
          <Route path="/studies/:id" element={<StudyPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route
            path="/library/add"
            element={
              <BookSearchPage
                defaultFormat={me.defaultFormat ?? 'PAPER'}
                onDefaultFormatChange={(defaultFormat) => setMe((current) => current && { ...current, defaultFormat })}
              />
            }
          />
          <Route path="/library/collections" element={<CollectionsPage />} />
          <Route path="/library/collections/:id" element={<CollectionPage />} />
          <Route path="/library/stats" element={<StatsPage />} />
          <Route path="/library/:id" element={<BookPage />} />
          <Route
            path="/settings"
            element={
              <SettingsPage
                me={me}
                onChange={(change) => setMe((current) => current && { ...current, ...change })}
                onLogout={handleLogout}
              />
            }
          />
          <Route path="/updates" element={<UpdatesPage />} />
          <Route path="/updates/:id" element={<UpdatePage />} />
          <Route path="/badges" element={<BadgesPage />} />
          {/* 전에 저장해 둔 주소로 들어와도 열리게 한다 */}
          <Route path="/stats" element={<Navigate to="/library/stats" replace />} />
          <Route
            path="/me"
            element={
              <MePage me={me} onNicknameChange={(nickname) => setMe((current) => current && { ...current, nickname })} />
            }
          />
          <Route
            path="/feedback"
            element={
              <FeedbackPage onSeen={() => setMe((current) => current && { ...current, doneFeedbackCount: 0 })} />
            }
          />
          {me.role === 'ADMIN' && (
            <Route
              path="/admin"
              element={
                <AdminPage
                  onNewCountChange={(newFeedbackCount) => setMe((current) => current && { ...current, newFeedbackCount })}
                />
              }
            />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <NewUpdateNotice />
        <Shortcuts isAdmin={me.role === 'ADMIN'} />
      </Shell>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-10">
      <h1 className="text-4xl">또바기</h1>
      {isLoading && <p className="text-muted-foreground">불러오는 중이에요</p>}
      {!isLoading && !isVerified && (
        <InviteCodeForm
          code={code}
          isSending={isSending}
          isInvalid={message === VERIFY_MESSAGE[400]}
          onChange={setCode}
          onVerify={handleVerify}
        />
      )}
      {!isLoading && isVerified && (
        <div className="grid gap-2">
          <h2 className="text-2xl">초대를 확인했어요</h2>
          <p className="text-muted-foreground">구글 계정으로 가입하면 바로 시작할 수 있어요.</p>
        </div>
      )}
      <p role="status" className="empty:hidden">
        {message}
      </p>
      {!isLoading && (
        <div className="grid gap-3">
          {!isVerified && <p className="text-sm text-muted-foreground">이미 가입했다면 코드 없이 로그인하세요.</p>}
          <Button asChild className="border border-input bg-white text-[#1f1f1f] hover:bg-white/90">
            <a href="/api/auth/google">
              <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              {isVerified ? 'Google로 가입' : 'Google로 로그인'}
            </a>
          </Button>
        </div>
      )}
    </main>
  );
};
