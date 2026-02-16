'use client';

import styles from './DurationPicker.module.css';

type Option = {
  value: string;
  label: string;
};

interface Props {
  value: string;
  onChange: (value: string) => void;
  options?: Option[];
  label?: string;
}

export default function DurationPicker({
  value,
  onChange,
  options = [],
  label = '',
}: Props) {
  return (
    <div className={styles.container}>
      {label && <label className={styles.label}>{label}</label>}
      <select
        className={styles.select}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
