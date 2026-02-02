'use client';

/**
 * CSV File Upload Step
 */

import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface UploadStepProps {
  onUpload: (content: string) => void;
  loading?: boolean;
  error?: string | null;
}

export function UploadStep({ onUpload, loading, error }: UploadStepProps) {
  const [fileName, setFileName] = useState<string | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setFileName(file.name);

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        if (content) {
          onUpload(content);
        }
      };
      reader.readAsText(file);
    },
    [onUpload]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'text/plain': ['.txt'],
    },
    multiple: false,
    disabled: loading,
  });

  return (
    <div className="space-y-6">
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-lg p-12 text-center cursor-pointer
          transition-colors
          ${isDragActive ? 'border-primary bg-primary/5' : 'border-border'}
          ${loading ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary hover:bg-accent/50'}
        `}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-4">
          {fileName ? (
            <>
              <FileText className="h-12 w-12 text-primary" />
              <div>
                <p className="font-medium">{fileName}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Click or drag to replace
                </p>
              </div>
            </>
          ) : (
            <>
              <Upload className="h-12 w-12 text-muted-foreground" />
              <div>
                <p className="font-medium">
                  {isDragActive ? 'Drop your CSV file here' : 'Drag and drop your CSV file'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  or click to browse
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="bg-muted/50 rounded-lg p-4">
        <h4 className="font-medium mb-2">CSV Format Requirements</h4>
        <ul className="text-sm text-muted-foreground space-y-1">
          <li>• Must include separate Credit and Debit columns</li>
          <li>• Required columns: Merchant/Description, Date, Credit, Debit</li>
          <li>• Optional columns: Category, Notes</li>
          <li>• First row should contain column headers</li>
        </ul>
      </div>
    </div>
  );
}
