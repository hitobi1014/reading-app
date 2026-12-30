import { OPTION_CLASS } from '@/components/option';
import { type Study, STUDY_TYPES } from './study';

type Props = { type: Study['type']; onChange: (type: Study['type']) => void };

export const StudyTypePicker = ({ type, onChange }: Props) => (
  <fieldset className="grid grid-cols-3 gap-1">
    <legend className="sr-only">공부 종류</legend>
    {STUDY_TYPES.map(({ value, label }) => (
      <label key={value} className={OPTION_CLASS}>
        <input
          type="radio"
          name="study-type"
          className="sr-only"
          checked={type === value}
          onChange={() => onChange(value)}
        />
        {label}
      </label>
    ))}
  </fieldset>
);
