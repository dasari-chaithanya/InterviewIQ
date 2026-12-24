"use client";

import ReactMarkdown from "react-markdown";
import { AlertCircle, Lightbulb } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ProblemDetail } from "@/services/coding/coding.types";

/** The full problem text, shared by the details page and the workspace. */
export function ProblemContent({ problem }: { problem: ProblemDetail }) {
  return (
    <div className="space-y-8 mt-6">
      <div className="space-y-4 text-foreground/90 leading-relaxed [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm">
        <ReactMarkdown>{problem.description}</ReactMarkdown>
      </div>

      <section className="space-y-4">
        <h3 className="text-xl font-bold">Examples</h3>
        {problem.examples.map((example, index) => (
          <div key={index} className="space-y-2">
            <p className="font-semibold text-sm">Example {index + 1}</p>
            <dl className="bg-muted/50 p-4 rounded-lg text-sm border border-border/50 space-y-2 [&_dt]:text-muted-foreground [&_dt]:font-semibold [&_dd]:whitespace-pre-wrap [&_dd]:break-words">
              <div className="flex gap-2 font-mono"><dt>Input:</dt><dd>{example.input}</dd></div>
              <div className="flex gap-2 font-mono"><dt>Output:</dt><dd>{example.output}</dd></div>
              {example.explanation && (
                <div className="pt-2 border-t border-border/50"><dt>Explanation:</dt><dd>{example.explanation}</dd></div>
              )}
            </dl>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold flex items-center gap-2">
          <AlertCircle className="size-5 text-muted-foreground" /> Constraints
        </h3>
        <ul className="list-disc list-inside space-y-2 text-sm marker:text-muted-foreground">
          {problem.constraints.map((constraint) => (
            <li key={constraint}>
              <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">{constraint}</code>
            </li>
          ))}
        </ul>
      </section>

      {problem.hints.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-xl font-bold flex items-center gap-2">
            <Lightbulb className="size-5 text-yellow-500" /> Hints
          </h3>
          <Accordion>
            {problem.hints.map((hint, index) => (
              <AccordionItem key={index} value={`hint-${index}`}>
                <AccordionTrigger>Hint {index + 1}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">{hint}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      )}
    </div>
  );
}
