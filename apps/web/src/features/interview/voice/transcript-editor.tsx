"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface TranscriptEditorProps {
  transcript: string;
  /** Follow-up answers are stored with the conversation and cannot be changed. */
  canEdit: boolean;
  onSave: (text: string) => Promise<void>;
}

/** Lets the candidate fix words that speech-to-text misheard, before the answer is scored. */
export function TranscriptEditor({ transcript, canEdit, onSave }: TranscriptEditorProps) {
  const [saved, setSaved] = useState(transcript);
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  const save = async () => {
    const text = draft?.trim();
    if (!text) return;
    setStatus('saving');
    try {
      await onSave(text);
      setSaved(text);
      setDraft(null);
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  };

  if (draft === null) {
    return (
      <>
        <p className="text-sm mt-1">{saved || '(no speech detected)'}</p>
        {canEdit && (
          <Button variant="link" size="sm" className="h-auto px-0" onClick={() => setDraft(saved)}>
            Fix a misheard word
          </Button>
        )}
      </>
    );
  }
  return (
    <div className="mt-1 space-y-2">
      <Textarea aria-label="Your transcript" rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={save} disabled={!draft.trim() || status === 'saving'}>Save</Button>
        <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
        {status === 'failed' && <p role="alert" className="text-xs text-destructive">The change was not saved. Try again.</p>}
      </div>
    </div>
  );
}
