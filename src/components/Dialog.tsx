import React, { useEffect } from 'react';

export interface DialogProps {
  title: string;
  children?: React.ReactNode;
  okLabel?: string;
  cancelLabel?: string;
  okDisabled?: boolean;
  hideCancel?: boolean;
  onOk: () => void;
  onCancel: () => void;
}

/** Reusable modal with OK / Cancel acknowledgement buttons. */
export default function Dialog({
  title,
  children,
  okLabel = 'OK',
  cancelLabel = 'Cancel',
  okDisabled = false,
  hideCancel = false,
  onOk,
  onCancel,
}: DialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
      else if (e.key === 'Enter' && !okDisabled) onOk();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOk, onCancel, okDisabled]);

  return (
    <div className="overlay" onMouseDown={onCancel}>
      <div className="dialog" onMouseDown={(e) => e.stopPropagation()}>
        <div className="dialog-head">{title}</div>
        <div className="dialog-body">{children}</div>
        <div className="dialog-actions">
          {!hideCancel && (
            <button className="btn btn-cancel" onClick={onCancel}>
              {cancelLabel}
            </button>
          )}
          <button className="btn btn-ok" onClick={onOk} disabled={okDisabled}>
            {okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
