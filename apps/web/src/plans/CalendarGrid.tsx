import { useSyncExternalStore } from 'react';
import FullCalendar, { type EventInput } from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import koLocale from '@fullcalendar/react/locales/ko';
import '@fullcalendar/react/skeleton.css';
import { processAddDays, processToday } from '@/tasks/task';
import type { CalendarPlan } from './plan';

type Props = {
  plan: CalendarPlan;
  selected: string;
  onSelect: (date: string) => void;
  onMove: (taskId: string, date: string) => void;
};

const EVENT_CLASSES: Record<string, string> = {
  // 기간 막대가 날짜 칸을 많이 가려서, 누르면 막대 대신 그 날짜가 눌리게 한다
  GOAL: 'pointer-events-none bg-secondary text-secondary-foreground',
  MILESTONE: 'border border-primary bg-card text-primary',
  TASK: 'bg-primary text-primary-foreground',
  DONE: 'bg-muted text-muted-foreground line-through',
  RECORD: 'text-muted-foreground',
};

const wideScreen = matchMedia('(min-width: 40rem)');

const processSubscribe = (onChange: () => void) => {
  wideScreen.addEventListener('change', onChange);
  return () => wideScreen.removeEventListener('change', onChange);
};

/** 폰의 날짜 칸에는 제목을 쓸 자리가 없어 할 일과 기록을 이 표시로만 보여 준다 */
const MARK_CLASSES = {
  TASK: 'rounded-[1px] bg-primary',
  DONE: 'rounded-[1px] border-[1.5px] border-primary',
  RECORD: 'rounded-full bg-p2',
};
const MAX_MARK_COUNT = 3;

const Mark = ({ kind }: { kind: keyof typeof MARK_CLASSES }) => (
  <span aria-hidden="true" className={`size-1.75 shrink-0 ${MARK_CLASSES[kind]}`} />
);

export const CalendarGrid = ({ plan, selected, onSelect, onMove }: Props) => {
  const isWide = useSyncExternalStore(processSubscribe, () => wideScreen.matches);
  const recordCounts = new Map<string, number>();
  for (const { date } of plan.records ?? []) recordCounts.set(date, (recordCounts.get(date) ?? 0) + 1);

  const processDayMarks = (date: string) => {
    const tasks = plan.tasks.filter((task) => task.date === date);
    return (
      <span className="flex h-2 items-center gap-0.5">
        {tasks
          .toSorted((a, b) => Number(!!a.doneAt) - Number(!!b.doneAt))
          .slice(0, MAX_MARK_COUNT)
          .map(({ id, doneAt }) => (
            <Mark key={id} kind={doneAt ? 'DONE' : 'TASK'} />
          ))}
        {recordCounts.has(date) && <Mark kind="RECORD" />}
      </span>
    );
  };

  const events: EventInput[] = [
    ...plan.goals.flatMap(({ id, title, startOn, dueOn, milestones }) => [
      // 끝나는 날은 막대에 들어가지 않아서 하루를 더한다
      { id, title, start: startOn, end: processAddDays(dueOn, 1), order: 0, kind: 'GOAL', editable: false, interactive: false },
      ...milestones.map((item) => ({
        id: item.id,
        title: item.title,
        start: item.dueOn,
        order: 1,
        kind: 'MILESTONE',
        editable: false,
      })),
    ]),
    ...(isWide ? plan.tasks : []).map(({ id, title, date, doneAt }, index) => ({
      id,
      title,
      start: date!,
      order: index + 2,
      kind: doneAt ? 'DONE' : 'TASK',
      editable: !doneAt,
    })),
    ...(isWide ? [...recordCounts] : []).map(([date, count]) => ({
      id: `기록 ${date}`,
      title: `기록 ${count}`,
      start: date,
      // 할 일이 아무리 많아도 맨 아래에 둔다
      order: plan.tasks.length + 2,
      kind: 'RECORD',
      editable: false,
    })),
  ];

  return (
    <>
    <FullCalendar
      plugins={[dayGridPlugin, interactionPlugin]}
      initialView="dayGridMonth"
      initialDate={plan.startOn}
      // 날짜만 쓰므로 기기 시간대와 상관없이 UTC로 맞춘다
      timeZone="UTC"
      now={processToday()}
      locale={koLocale}
      firstDay={1}
      headerToolbar={false}
      fixedWeekCount={false}
      height="auto"
      events={events}
      eventOrder="order"
      eventDisplay="block"
      eventInteractive
      eventDurationEditable={false}
      longPressDelay={300}
      navLinks
      navLinkDayClick={(date) => onSelect(date.toISOString().slice(0, 10))}
      dateClick={({ dateStr }) => onSelect(dateStr)}
      eventClick={({ event }) => onSelect(event.startStr)}
      eventDrop={({ event }) => onMove(event.id, event.startStr)}
      dayHeaderAlign="center"
      dayHeaderClass="border-border"
      dayHeaderInnerClass="w-9 py-2 text-center text-sm text-muted-foreground"
      dayHeaderDividerClass="border-b"
      dayRowClass="border border-border"
      dayCellClass={({ date, isOther }) =>
        `min-h-13 cursor-pointer border border-border max-sm:border-x-transparent sm:min-h-28 ${isOther ? 'text-muted-foreground' : ''} ${date.toISOString().startsWith(selected) ? 'bg-accent/60 outline-2 -outline-offset-2 outline-primary' : ''}`
      }
      dayCellTopClass="p-1 max-sm:justify-center max-sm:px-0"
      dayCellTopInnerClass="grid min-w-7 justify-items-center gap-1 rounded-sm text-sm tabular-nums outline-ring focus-visible:outline-3"
      dayCellTopContent={({ date, isToday }) => (
        <>
          <span
            className={`grid size-7 place-items-center rounded-sm ${isToday ? 'bg-primary font-bold text-primary-foreground' : ''}`}
          >
            {date.getUTCDate()}
          </span>
          {!isWide && processDayMarks(date.toISOString().slice(0, 10))}
        </>
      )}
      dayCellBottomClass="min-h-1"
      eventClass={({ event, isSelected, isDragging }) =>
        `mb-0.5 rounded-[2px] outline-ring focus-visible:outline-3 ${isSelected || isDragging ? 'shadow-md' : ''} ${EVENT_CLASSES[event.extendedProps.kind]}`
      }
      eventInnerClass="overflow-clip px-1 py-0.5"
      eventContent={({ event }) => (
        <span className="flex items-center gap-1 overflow-hidden text-xs whitespace-nowrap">
          {event.extendedProps.kind === 'RECORD' && <Mark kind="RECORD" />}
          {event.title}
        </span>
      )}
      rowEventClass={({ isStart, isEnd }) => `${isStart ? 'ml-0.5' : 'rounded-l-none'} ${isEnd ? 'mr-0.5' : 'rounded-r-none'}`}
    />
      {!isWide && (
        <p aria-hidden="true" className="flex flex-wrap gap-x-4 border-t px-3 py-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Mark kind="TASK" />
            남은 할 일
          </span>
          <span className="flex items-center gap-1.5">
            <Mark kind="DONE" />
            끝낸 할 일
          </span>
          <span className="flex items-center gap-1.5">
            <Mark kind="RECORD" />
            기록
          </span>
        </p>
      )}
    </>
  );
};
