import { UploadCloud } from 'lucide-react';
import { DragEvent, useRef } from 'react';

export function UploadDropzone({
  onFileSelected,
}: {
  onFileSelected: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      className="group rounded-[28px] border border-dashed border-copper/50 bg-[linear-gradient(135deg,_rgba(208,123,55,0.09),_rgba(58,116,141,0.08))] p-10 text-center transition hover:-translate-y-1 hover:border-copper hover:shadow-panel"
    >
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-ink text-mist group-hover:bg-copper group-hover:text-ink">
        <UploadCloud className="h-6 w-6" />
      </div>
      <h4 className="font-display text-2xl font-semibold">Drop CSV/XLSX payload here</h4>
      <p className="mt-3 text-sm text-ash/70 dark:text-mist/70">
        Multipart upload streams directly to object storage. Click or drag a file to begin.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.xlsx"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            onFileSelected(file);
          }
        }}
      />
    </div>
  );
}
