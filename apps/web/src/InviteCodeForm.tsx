import { type FormEvent, useState } from 'react';

const VERIFY_MESSAGE: Record<number, string> = {
  400: '쓸 수 없는 코드예요. 코드를 다시 확인하거나 초대한 사람에게 새 코드를 받아 주세요.',
  429: '코드를 여러 번 잘못 넣었어요. 10분 뒤에 다시 넣어 주세요.',
};

type Props = { onVerified: () => void; onMessage: (message: string) => void };

export const InviteCodeForm = ({ onVerified, onMessage }: Props) => {
  const [code, setCode] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    onMessage('');
    const response = await fetch('/api/invites/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    setIsSending(false);
    if (response?.ok) onVerified();
    else onMessage(VERIFY_MESSAGE[response?.status ?? 0] ?? '코드를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  };

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="invite-code">초대 코드</label>
      <input
        id="invite-code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="ABCD-EFGH-JKMN"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        required
      />
      <button type="submit" disabled={isSending}>
        코드 확인
      </button>
    </form>
  );
};
