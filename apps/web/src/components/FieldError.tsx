import { processShake } from './motion';

type Props = {
  /** 입력 칸의 aria-describedby와 잇는다 */
  id: string;
  text: string | false;
};

/** 입력 칸 바로 아래에 무엇을 고쳐야 하는지 알린다. 알릴 것이 없으면 자리도 차지하지 않는다 */
export const FieldError = ({ id, text }: Props) => (
  <p id={id} role="alert" className="text-sm text-destructive empty:hidden">
    {text}
  </p>
);

/**
 * 비어 있는 첫 필수 칸으로 옮긴다. 긴 창에서는 저장 버튼을 누른 자리에서 그 칸이 보이지 않는다.
 * 창이 열려 있으면 뒤 화면은 aria-hidden이라 건너뛴다
 */
export const processFocusMissing = () =>
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLElement>(
      ':is(input, textarea, [role=textbox])[aria-invalid="true"]:not([aria-hidden="true"] *)',
    );
    if (!field) return;
    field.focus();
    processShake(field);
  });
