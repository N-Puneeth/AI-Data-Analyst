import { useState, type DragEvent } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { fileError, MAX_UPLOAD_MB } from '../../lib/files';
import { toApiError } from '../../services/errors';
import StartingUp from '../StartingUp';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { buttonStyle } from '../ui/styles';

/** The start of a new chat: drop a file, choose one, or use the sample. */
export default function UploadPanel({ onUpload }: { onUpload: (file: File) => Promise<void> }) {
  const [uploading, setUploading] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [problem, setProblem] = useState('');

  const upload = async (file: File) => {
    const error = fileError(file);
    setProblem(error ?? '');
    if (error) return;
    setUploading(file.name);
    try {
      await onUpload(file);
    } catch (error) {
      setProblem(toApiError(error).message);
      setUploading(null);
    }
  };

  const useSample = async () => {
    try {
      const response = await fetch('/sample-sales.csv');
      if (!response.ok) throw new Error();
      await upload(new File([await response.blob()], 'sample-sales.csv', { type: 'text/csv' }));
    } catch {
      setProblem('The sample file could not be loaded. Check your connection and try again.');
    }
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    const files = event.dataTransfer.files;
    if (files.length > 1) setProblem('Add one file at a time.');
    else if (files[0] && !uploading) upload(files[0]);
  };

  return (
    <div className="flex-1 overflow-y-auto flex flex-col">
      <div className="m-auto w-full max-w-xl px-5 py-10">
        <h2 className="text-xl font-semibold">Add a file to start</h2>
        <p className="mt-1.5 text-muted">Then ask questions about it in plain English.</p>

        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false); }}
          onDrop={handleDrop}
          className={`mt-6 px-5 py-10 flex flex-col items-center text-center rounded-lg border border-dashed transition-colors ${isDragging ? 'border-link bg-accent-soft' : 'border-field bg-surface'}`}
        >
          {uploading ? (
            <div role="status" className="flex flex-col items-center gap-3 py-6">
              <Spinner className="size-6 text-link" />
              <p className="font-medium break-all">Reading {uploading}</p>
            </div>
          ) : (
            <>
              <FileSpreadsheet aria-hidden="true" strokeWidth={1.5} className="size-9 text-muted" />
              <p className="mt-3 font-medium">{isDragging ? 'Drop the file here' : 'Drag a file here'}</p>
              <p className="mt-0.5 text-sm text-muted">CSV or Excel (.xlsx), up to {MAX_UPLOAD_MB} MB</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <label className={buttonStyle('primary', 'md', 'cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-link')}>
                  Choose a file
                  <input
                    type="file" accept=".csv,.xlsx" className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = ''; // allows choosing the same file again
                      if (file) upload(file);
                    }}
                  />
                </label>
                <Button variant="secondary" onClick={useSample}>Try sample data</Button>
              </div>
            </>
          )}
        </div>
        <div className="mt-4 space-y-3">
          {problem && <Alert kind="error">{problem}</Alert>}
          <StartingUp pending={uploading !== null} />
        </div>
      </div>
    </div>
  );
}
