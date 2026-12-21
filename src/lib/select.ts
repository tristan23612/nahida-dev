export type SelectOption = {
  label: string;
  /** 없으면 선택값이 되지 않는 동작용 항목이다. */
  value?: string;
  disabled?: boolean;
};
