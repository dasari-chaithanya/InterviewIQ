"use client";

import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeReview } from "@/services/coding/coding.types";
import { isReviewRunning, useCodeReview, useRequestReview } from "@/services/coding/use-coding";

export function CodeReviewCard({ submissionId }: { submissionId: string }) {
  const { data: review, isLoading, isError } = useCodeReview(submissionId);
  const { mutate: request, isPending } = useRequestReview(submissionId);

  return (
    <Card>
      <CardHeader><CardTitle>AI code review</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading</p>
        ) : isPending || isReviewRunning(review) ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> The model is reading your code. This can take a minute.
          </p>
        ) : review?.status === "COMPLETED" ? (
          <Review review={review} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {isError
                ? "The review could not be loaded."
                : review?.status === "FAILED"
                  ? "The review did not finish. Check that Ollama is running, then try again."
                  : "Get comments on readability, complexity and style. The test results above decide what is correct."}
            </p>
            <Button onClick={() => request()}>
              <Sparkles className="mr-2 size-4" /> {review ? "Try again" : "Review my code"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Review({ review }: { review: CodeReview }) {
  const lists = [
    { title: "Strengths", items: review.strengths },
    { title: "Weaknesses", items: review.weaknesses },
    { title: "Suggestions", items: review.suggestions },
    { title: "Code smells", items: review.codeSmells },
  ].filter((list) => list.items.length > 0);

  return (
    <div className="space-y-5 text-sm leading-relaxed">
      <p>{review.summary}</p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[{ name: "Overall", value: review.overallScore }, ...review.scores].map(({ name, value }) => (
          <div key={name} className="rounded-md border p-3">
            <dt className="text-xs text-muted-foreground">{name}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p><span className="font-medium">Complexity:</span> {review.complexity}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        {lists.map(({ title, items }) => (
          <div key={title}>
            <h3 className="font-medium mb-1">{title}</h3>
            <ul className="list-disc space-y-1 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Written by a small local model, so check its advice before you follow it.</p>
    </div>
  );
}
