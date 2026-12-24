"use client";

import { useCallback } from "react";
import { formatDistanceToNow } from "date-fns";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useResumeFile } from "@/hooks/resume/use-resume";
import { Resume } from "@/services/resume/resume.types";

interface ResumePreviewModalProps {
  resume: Resume | null;
  onClose: () => void;
}

export function ResumePreviewModal({ resume, onClose }: ResumePreviewModalProps) {
  return (
    <Dialog open={!!resume} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl h-[80vh] flex flex-col p-0 overflow-hidden gap-0">
        {resume && (
          <>
            <DialogHeader className="p-6 pb-4 border-b shrink-0">
              <DialogTitle className="flex items-center gap-2 pr-8">
                <FileText className="size-5 text-primary shrink-0" />
                <span className="truncate">{resume.filename}</span>
              </DialogTitle>
              <DialogDescription>
                Version {resume.version} · {(resume.fileSize / 1024).toFixed(0)} KB · uploaded{" "}
                {formatDistanceToNow(new Date(resume.uploadDate), { addSuffix: true })}
              </DialogDescription>
            </DialogHeader>
            <ResumeFile resume={resume} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ResumeFile({ resume }: { resume: Resume }) {
  const { data: file, isError } = useResumeFile(resume.id);
  const showFile = useCallback((element: HTMLIFrameElement | HTMLAnchorElement | null) => {
    if (!element || !file) return;
    const url = URL.createObjectURL(file);
    if (element instanceof HTMLIFrameElement) element.src = url;
    else element.href = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (isError) return <p className="p-6 text-sm text-destructive">The file could not be loaded.</p>;
  if (!file) return <p className="p-6 text-sm text-muted-foreground">Loading the file</p>;
  // Browsers can show a PDF, but not a Word document.
  if (resume.mimeType === "application/pdf") {
    return <iframe ref={showFile} title={resume.filename} className="flex-1 w-full" />;
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-sm text-muted-foreground">Word documents cannot be shown here.</p>
      <Button asChild><a ref={showFile} download={resume.filename}>Download</a></Button>
    </div>
  );
}
