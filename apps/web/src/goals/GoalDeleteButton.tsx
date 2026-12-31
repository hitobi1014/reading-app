import { Trash2 } from 'lucide-react';
import { CodeDeleteDialog } from '@/components/CodeDeleteDialog';
import { Button } from '@/components/ui/button';
import { type GoalDetail, processGoalRequest } from './goal';

type Props = { goal: GoalDetail; onDeleted: () => void };

export const GoalDeleteButton = ({ goal, onDeleted }: Props) => {
  const deletedTogether = [goal.milestones.length > 0 && '중간 목표', goal.measure === 'NUMBER' && '숫자 기록']
    .filter(Boolean)
    .join('와 ');

  const childCount = goal.children?.length ?? 0;

  const handleDelete = async () => {
    const response = await processGoalRequest('DELETE', `/${goal.id}`);
    // 다른 기기에서 이미 지웠어도 바라던 결과와 같다
    if (!response?.ok && response?.status !== 404) return false;
    onDeleted();
    return true;
  };

  return (
    <CodeDeleteDialog
      trigger={
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-12 text-destructive hover:border-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label="프로젝트 삭제"
          title="프로젝트 삭제"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      }
      title="프로젝트를 삭제할까요?"
      name={goal.title}
      description={
        <>
          {childCount > 0 && (
            <strong className="mb-3 block text-foreground">
              하위 프로젝트 {childCount}개는 지우지 않고 따로 있는 프로젝트로 남겨요.
            </strong>
          )}
          {deletedTogether && `${deletedTogether}도 함께 삭제돼요. `}
          {goal.career && '이력서에 쓸 내용도 함께 삭제돼요. '}
          연결한 할 일, 습관, 책, 공부는 지우지 않고 남겨요. 삭제한 프로젝트는 되돌릴 수 없어요.
        </>
      }
      onDelete={handleDelete}
    />
  );
};
