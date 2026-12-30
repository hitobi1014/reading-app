import { SortableList } from '@/components/SortableList';
import type { Study } from './study';
import { StudyCover } from './StudyCover';
import { StudySummary } from './StudySummary';

type Props = { studies: Study[]; onReorder: (ids: string[]) => void };

/** 예정인 공부. 손잡이를 끌어 공부할 순서를 바꾼다 */
export const PlannedStudies = ({ studies, onReorder }: Props) => (
  <SortableList
    items={studies}
    path="/studies"
    back={{ to: '/studies?status=PLANNED', label: '공부' }}
    onReorder={onReorder}
  >
    {(study) => (
      <>
        <StudyCover study={study} />
        <StudySummary study={study} />
      </>
    )}
  </SortableList>
);
