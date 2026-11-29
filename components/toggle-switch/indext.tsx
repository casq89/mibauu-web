import React from 'react';

type ToggleSwitchProps = {
  enabled: boolean;
  onToggle?: (enabled: boolean) => void;
  /** Accessible name (read by screen readers). */
  label?: string;
  disabled?: boolean;
  id?: string;
};

export const ToggleSwitch = ({
  enabled,
  onToggle,
  label,
  disabled = false,
  id,
}: ToggleSwitchProps) => {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onToggle) onToggle(!enabled);
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 ${
        enabled ? 'bg-green-500' : 'bg-gray-300'
      } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
};
