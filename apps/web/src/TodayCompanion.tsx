import { useEffect, useRef, useState } from 'react';
import { HOLD_MS } from './components/useHeld';
import { processVibrate } from './vibration';
import { BookshopScene } from './BookshopScene';
import { type Habit, processIsDue, processLog, processWeekCount } from './habits/habit';
import { Raccoon } from './Raccoon';
import { processIsDoneToday, processToday, type Task } from './tasks/task';

type Props = {
  /** 불러오기 전이면 null */
  tasks: Task[] | null;
  habits: Habit[] | null;
  level?: number;
  /** 시작하기 안내가 있으면 가장 먼저 할 말 */
  startLine: string | null;
};

const CHEER_MS = 2500;

// 줄이 바뀔 때 ‘부터’만 다음 줄로 떨어지지 않게 끝에 보이지 않는 이음표를 붙인다
const processShortTitle = (title: string) => `‘${title.length > 20 ? `${title.slice(0, 20)}…` : title}’\u2060`;

/** 지금 할 말을 급한 것부터 고른다. 단추를 누르면 다음 말로 넘어간다 */
const processLines = (tasks: Task[], habits: Habit[]) => {
  const today = processToday();
  const hour = Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul', hour: 'numeric', hourCycle: 'h23' }));
  const todayTasks = tasks.filter(({ date, doneAt }) => date === today && !doneAt);
  const lateCount = tasks.filter(({ date, doneAt }) => date && date < today && !doneAt).length;
  // 이번 주 목표를 채운 습관은 오늘 더 하지 않아도 된다
  const leftHabits = habits.filter(
    (habit) =>
      !habit.isPaused &&
      processIsDue(habit, today) &&
      !processLog(habit, today)?.isDone &&
      processWeekCount(habit) < habit.weekTarget,
  );
  const leftCount = todayTasks.length + leftHabits.length;
  const doneCount = tasks.filter(processIsDoneToday).length + habits.filter((habit) => processLog(habit, today)?.isDone).length;
  const longest = habits
    .filter(({ isPaused, streakWeeks }) => !isPaused && streakWeeks > 1)
    .toSorted((a, b) => b.streakWeeks - a.streakWeeks)[0];

  const lines: string[] = [];
  if (!leftCount && doneCount) lines.push('오늘 할 일을 모두 끝냈어요. 이제 마음 편히 쉬어요.');
  if (leftCount && hour >= 22) lines.push(`할 일과 습관이 ${leftCount}개 남았지만 늦었어요. 내일로 옮겨도 괜찮아요.`);
  if (todayTasks.length)
    lines.push(`오늘 할 일이 ${todayTasks.length}개 남았어요. ${processShortTitle(todayTasks[0].title)}부터 해 볼까요?`);
  if (leftHabits.length) lines.push(`${processShortTitle(leftHabits[0].title)}, 오늘도 잊지 않았죠?`);
  if (lateCount) lines.push(`지난 할 일이 ${lateCount}개 있어요. 꼭 할 것만 남기고 옮겨 볼까요?`);
  if (longest) lines.push(`${processShortTitle(longest.title)}, ${longest.streakWeeks}주째 이어 가고 있어요. 꾸준함이 보여요.`);
  if (!leftCount && !doneCount) lines.push('오늘은 비어 있네요. 하고 싶은 일을 하나만 적어 볼까요?');
  lines.push(
    doneCount ? `오늘 끝낸 일이 제 옆에 책 ${doneCount}권으로 쌓였어요.` : '할 일이나 습관을 끝내면 제 옆에 책이 한 권씩 쌓여요.',
  );
  return { lines, leftCount, doneCount };
};

/** 홈 맨 위에서 오늘의 상황을 말해 주는 단추 */
export const TodayCompanion = ({ tasks, habits, level, startLine }: Props) => {
  const [index, setIndex] = useState(0);
  /** 방금 하나를 끝냈을 때의 칭찬. 다음에 단추를 누를 때까지 보인다 */
  const [praise, setPraise] = useState<string | null>(null);
  /** 폴짝 뛸 때마다 늘린다 */
  const [hopCount, setHopCount] = useState(0);
  const [isCheering, setIsCheering] = useState(false);
  /** 화면을 내려 단추가 보이지 않을 때 끝냈으면 아래에서 고개를 내민다 */
  const [isPeeking, setIsPeeking] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const {
    lines: todayLines,
    leftCount,
    doneCount,
  } = tasks && habits ? processLines(tasks, habits) : { lines: [], leftCount: 0, doneCount: null };
  const lines = startLine && todayLines.length ? [startLine, ...todayLines] : todayLines;
  const lastDoneCount = useRef(doneCount);

  useEffect(() => {
    const before = lastDoneCount.current;
    lastDoneCount.current = doneCount;
    if (before === null || doneCount === null || doneCount === before) return;
    setIndex(0);
    if (doneCount < before) return setPraise(null);
    // 체크한 줄이 접히고 책이 떨어질 때 함께 기뻐한다
    const timer = setTimeout(() => {
      setPraise(
        leftCount
          ? `하나 끝냈네요, 잘했어요! 이제 할 일과 습관이 ${leftCount}개 남았어요.`
          : '해냈어요! 오늘 할 일을 모두 끝냈어요.',
      );
      setHopCount((count) => count + 1);
      setIsCheering(true);
      setIsPeeking(scene.current!.getBoundingClientRect().bottom < 0);
      if (!leftCount) processVibrate('goal');
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [doneCount]);

  useEffect(() => {
    if (!isCheering) return;
    const timer = setTimeout(() => setIsCheering(false), CHEER_MS);
    return () => clearTimeout(timer);
  }, [isCheering, hopCount]);

  const line = praise ?? lines[index % lines.length] ?? '잠깐만요, 오늘 기록을 살펴볼게요.';

  const handleNext = () => {
    setPraise(null);
    setIndex(praise ? 0 : index + 1);
    setHopCount(hopCount + 1);
  };

  return (
    <div ref={scene} className="relative">
      {/* 불러온 뒤에 새로 그려, 이미 쌓인 책이 떨어지거나 등불이 다시 켜지지 않게 한다 */}
      <BookshopScene key={String(doneCount === null)} bookCount={doneCount ?? 0} isBright={!!doneCount && !leftCount}>
        <button
          type="button"
          aria-label="단추의 다음 말 듣기"
          disabled={!lines.length}
          onClick={handleNext}
          className="block rounded-md outline-ring focus-visible:outline-3"
        >
          <span key={hopCount} className={`block ${hopCount ? 'raccoon-hop' : ''}`}>
            <Raccoon level={level} isHappy={isCheering || (!!doneCount && !leftCount)} className="h-25" />
          </span>
        </button>
      </BookshopScene>
      {/* 할 일이 아래로 밀리지 않게 말풍선을 그림 안에 둔다 */}
      <p
        aria-live="polite"
        className="absolute top-3 right-32 left-5 rounded-md border bg-card px-3 py-2 text-sm md:top-auto md:right-40 md:bottom-11 md:left-auto md:max-w-sm md:px-4 md:py-3 md:text-base"
      >
        <span
          aria-hidden="true"
          className="absolute top-1/2 -right-[7px] size-3 -translate-y-1/2 rotate-45 border-t border-r bg-card"
        />
        <span key={line} className="block motion-safe:animate-in motion-safe:fade-in">
          {line}
        </span>
      </p>
      {/* 끝냈다는 알림 위에 올라선다 */}
      {isCheering && isPeeking && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-4 bottom-33 z-10 mx-auto max-w-md motion-safe:animate-in motion-safe:slide-in-from-bottom-16 md:bottom-19"
        >
          <Raccoon level={level} isHappy className="ml-auto h-24" />
        </div>
      )}
    </div>
  );
};
