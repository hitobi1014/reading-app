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
};

export const CalendarGrid = ({ plan, selected, onSelect, onMove }: Props) => {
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
    ...plan.tasks.map(({ id, title, date, doneAt }, index) => ({
      id,
      title,
      start: date!,
      order: index + 2,
      kind: doneAt ? 'DONE' : 'TASK',
      editable: !doneAt,
    })),
  ];

  return (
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
      dayHeaderClass="border-border"
      dayHeaderInnerClass="w-9 py-2 text-center text-sm text-muted-foreground"
      dayHeaderDividerClass="border-b"
      dayRowClass="border border-border"
      dayCellClass={({ date, isOther }) =>
        `min-h-20 cursor-pointer border border-border sm:min-h-28 ${isOther ? 'text-muted-foreground' : ''} ${date.toISOString().startsWith(selected) ? 'bg-accent/60' : ''}`
      }
      dayCellTopClass="p-1"
      dayCellTopInnerClass={({ isToday }) =>
        `grid size-7 place-items-center rounded-sm text-sm tabular-nums outline-ring focus-visible:outline-3 ${isToday ? 'bg-primary font-bold text-primary-foreground' : ''}`
      }
      dayCellTopContent={({ date }) => date.getUTCDate()}
      dayCellBottomClass="min-h-1"
      eventClass={({ event, isSelected, isDragging }) =>
        `mb-0.5 rounded-[2px] outline-ring focus-visible:outline-3 ${isSelected || isDragging ? 'shadow-md' : ''} ${EVENT_CLASSES[event.extendedProps.kind]}`
      }
      eventInnerClass="overflow-clip px-1 py-0.5"
      eventTitleClass="overflow-hidden text-xs whitespace-nowrap"
      rowEventClass={({ isStart, isEnd }) => `${isStart ? 'ml-0.5' : 'rounded-l-none'} ${isEnd ? 'mr-0.5' : 'rounded-r-none'}`}
    />
  );
};
