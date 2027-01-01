import { useEffect, useRef, useState } from 'react';
import { useHeld } from '@/components/useHeld';
import { processVibrate } from '@/vibration';
import type { NoticeContent } from './Notice';
import { processPendingTasks, processSendDone, processTaskRequest, type Task } from './task';

export const useTasks = () => {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);
  const [notice, setNotice] = useState<NoticeContent | null>(null);
  const { heldIds, handleHold } = useHeld();
  // 여러 개를 빠르게 체크할 때, 먼저 보낸 요청의 옛 목록이 화면을 되돌리지 않게 마지막 요청만 반영한다
  const lastRequest = useRef(0);

  const processLoad = async () => {
    const request = ++lastRequest.current;
    const response = await processTaskRequest('GET');
    const loaded: Task[] | null = response?.ok ? await response.json() : null;
    if (request !== lastRequest.current) return;
    setIsFailed(!loaded);
    if (loaded) setTasks(processPendingTasks(loaded, () => true));
  };

  useEffect(() => {
    void processLoad();
    // 앱을 다시 열었을 때 날짜가 바뀌었거나 다른 기기에서 고쳤을 수 있다
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void processLoad();
    };
    document.addEventListener('visibilitychange', handleVisible);
    return () => document.removeEventListener('visibilitychange', handleVisible);
  }, []);

  const handleCheck = async (task: Task, isDone: boolean) => {
    const request = ++lastRequest.current;
    // 완료를 취소했다가 되돌리면 처음 끝낸 때를 그대로 쓴다
    const doneAt = isDone ? (task.doneAt ?? new Date().toISOString()) : null;
    setTasks((current) => current && current.map((item) => (item.id === task.id ? { ...item, doneAt } : item)));
    if (isDone) {
      handleHold(task.id);
      processVibrate('check');
    }
    setNotice(isDone ? { text: `‘${task.title}’ 끝냈어요.`, onUndo: () => handleCheck(task, false) } : null);

    const response = await processSendDone(task, doneAt);
    if (!response?.ok) setNotice({ text: '저장하지 못했어요. 연결을 확인하고 다시 체크해 주세요.' });
    if (request === lastRequest.current) await processLoad();
  };

  // ids는 한 묶음의 할 일을 새 순서로 늘어놓은 것이다
  const handleReorder = async (ids: string[]) => {
    const request = ++lastRequest.current;
    setTasks((current) => {
      if (!current) return current;
      const moved = ids.flatMap((id) => current.find((task) => task.id === id) ?? []);
      return current.map((task) => (ids.includes(task.id) ? moved.shift()! : task));
    });
    const response = await processTaskRequest('PUT', '/order', { ids });
    if (response?.ok) return;
    setNotice({ text: '순서를 저장하지 못했어요. 연결을 확인하고 다시 옮겨 주세요.' });
    if (request === lastRequest.current) await processLoad();
  };

  return { tasks, heldIds, isFailed, notice, setNotice, processLoad, handleCheck, handleReorder };
};
