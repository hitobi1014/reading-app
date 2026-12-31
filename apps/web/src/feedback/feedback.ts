export type FeedbackType = 'BUG' | 'IMPROVEMENT' | 'IDEA';
export type FeedbackStatus = 'NEW' | 'CHECKED' | 'DONE';

/** 쓰고 있는 의견. 창을 닫아도 남겨 둔다 */
export type FeedbackDraft = { type: FeedbackType; content: string };

export const EMPTY_DRAFT: FeedbackDraft = { type: 'BUG', content: '' };

export type Feedback = { id: string; type: FeedbackType; content: string; status: FeedbackStatus; updateId: string | null; createdAt: string };

export const FEEDBACK_TYPES: { value: FeedbackType; label: string; placeholder: string; color: string }[] = [
  {
    value: 'BUG',
    label: '버그',
    placeholder: '어떤 화면에서 무엇을 눌렀을 때 어떻게 됐는지 적어 주세요.',
    color: 'text-p1',
  },
  { value: 'IMPROVEMENT', label: '개선사항', placeholder: '어떤 점이 불편했는지 적어 주세요.', color: 'text-p2' },
  { value: 'IDEA', label: '아이디어', placeholder: '어떤 것이 있으면 좋을지 적어 주세요.', color: 'text-p3' },
];

export const processType = (type: FeedbackType) => FEEDBACK_TYPES.find(({ value }) => value === type)!;
