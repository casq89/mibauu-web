'use client';

import React from 'react';
import { Progress } from '@/components/progress';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { CloseIcon } from './ui';

type FormDrawerProps = {
  title: string;
  subtitle?: string;
  /** Unsaved changes: closing asks for confirmation. */
  isDirty: boolean;
  /** A request is in flight: closing and buttons are disabled. */
  isBusy: boolean;
  isSubmitting: boolean;
  submitLabel: string;
  submitDisabled?: boolean;
  onSubmit: (event?: React.FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  /** Optional delete handler (edit mode); shows an "Eliminar" button. */
  onDelete?: () => void;
  /** Text of the delete button (default "Eliminar"). */
  deleteLabel?: string;
  /** Text of the close button (default "Cancelar"). */
  closeLabel?: string;
  children: React.ReactNode;
};

/** Right-side panel with a form: Escape / overlay close, scroll lock, sticky footer. */
export const FormDrawer = ({
  title,
  subtitle,
  isDirty,
  isBusy,
  isSubmitting,
  submitLabel,
  submitDisabled,
  onSubmit,
  onClose,
  onDelete,
  deleteLabel = 'Eliminar',
  closeLabel = 'Cancelar',
  children,
}: FormDrawerProps) => {
  const { handleConfirmAlert } = useConfirmAlert();

  const requestClose = React.useCallback(() => {
    if (isBusy) return;
    if (!isDirty) return onClose();
    handleConfirmAlert({
      title: 'Descartar cambios',
      message: 'Tienes cambios sin guardar. ¿Quieres descartarlos?',
      onclick: async () => onClose(),
    });
  }, [isDirty, handleConfirmAlert, isBusy, onClose]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [requestClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="form-drawer-title">
      <div className="absolute inset-0 bg-black/60" onClick={requestClose} aria-hidden />

      <form
        onSubmit={onSubmit}
        noValidate
        className="relative flex h-full w-full max-w-lg flex-col bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h2 id="form-drawer-title" className="text-lg font-semibold text-gray-900">
              {title}
            </h2>
            {subtitle ? <p className="text-sm text-gray-500">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Cerrar"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">{children}</div>

        <footer className="flex items-center justify-between gap-3 border-t border-gray-200 px-6 py-4">
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              disabled={isBusy}
              className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              {deleteLabel}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={requestClose}
              disabled={isBusy}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {closeLabel}
            </button>
            <button
              type="submit"
              disabled={isBusy || submitDisabled}
              className="flex min-w-28 items-center justify-center rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-on-secondary hover:bg-secondary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? <Progress color="bg-on-secondary" /> : submitLabel}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
};
