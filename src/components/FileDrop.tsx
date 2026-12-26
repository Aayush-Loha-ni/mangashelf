import { useState, type DragEvent, type ReactNode } from 'react';
import { cx } from '../lib/format';

interface FileDropProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel: string;
  children: ReactNode;
}

export function FileDrop({
  onFiles,
  accept = 'image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif',
  multiple = true,
  disabled = false,
  className,
  ariaLabel,
  children,
}: FileDropProps) {
  const [dragging, setDragging] = useState(false);

  const emit = (files: File[]) => {
    if (disabled || files.length === 0) return;
    onFiles(multiple ? files : files.slice(0, 1));
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    emit(Array.from(event.dataTransfer.files || []));
  };

  return (
    <label
      className={cx('dropzone', dragging && 'is-dragging', disabled && 'is-disabled', className)}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <input
        className="dropzone-input"
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          event.target.value = '';
          emit(files);
        }}
      />
      {children}
    </label>
  );
}
