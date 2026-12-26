import { type DndContextProps, KeyboardSensor, type Modifier, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

/** 세로 목록에서 순서를 바꿀 때 함께 쓰는 설정 */
export const useSortSensors = () =>
  useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

export const processVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export const processSortAccessibility = (items: { id: string; title: string }[]): DndContextProps['accessibility'] => {
  const processName = (id: string | number) => items.find((item) => item.id === id)?.title;
  return {
    screenReaderInstructions: {
      draggable: '스페이스 키로 집고, 위아래 방향키로 옮긴 뒤, 스페이스 키로 놓으세요. 취소하려면 Esc 키를 누르세요.',
    },
    announcements: {
      onDragStart: ({ active }) => `‘${processName(active.id)}’ 집었어요.`,
      onDragOver: ({ over }) => (over ? `‘${processName(over.id)}’ 자리예요.` : undefined),
      onDragEnd: ({ active }) => `‘${processName(active.id)}’ 놓았어요.`,
      onDragCancel: () => '옮기지 않았어요.',
    },
  };
};
