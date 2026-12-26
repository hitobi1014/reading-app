import { HelpButton } from '@/components/HelpButton';
import { PACES } from './goal';

const RULES = [
  { pace: 'ON_TRACK', text: '진행률이 지난 기간과 비슷하거나 앞서요. 10%p까지 뒤처져도 괜찮아요.' },
  { pace: 'LATE', text: '10%p 넘게 뒤처졌어요.' },
  { pace: 'VERY_LATE', text: '25%p 넘게 뒤처졌어요.' },
  { pace: 'STOPPED', text: '14일 동안 한 일이 없어요.' },
  { pace: 'EARLY', text: '시작한 지 7일이 안 돼서 아직 판단하지 않아요.' },
];

export const GoalHelp = () => (
  <HelpButton name="진행률">
    <p>막대를 채운 만큼이 진행률이고, 세로선은 지난 기간이에요. 둘을 비교해 잘 가고 있는지 알려 드려요.</p>
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2">
      {RULES.map(({ pace, text }) => (
        <div key={pace} className="contents">
          <dt className={`font-semibold ${PACES[pace].color}`}>{PACES[pace].label}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  </HelpButton>
);
