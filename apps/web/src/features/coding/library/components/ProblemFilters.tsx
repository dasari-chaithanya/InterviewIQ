"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter } from "lucide-react";
import { Problem } from "@/services/coding/coding.types";

export type FilterState = {
  difficulty: string;
  topic: string;
  company: string;
  status: string;
};

interface ProblemFiltersProps {
  problems: Problem[];
  filters: FilterState;
  onFilterChange: (key: keyof FilterState, value: string) => void;
}

export function ProblemFilters({ problems, filters, onFilterChange }: ProblemFiltersProps) {
  const selects: { key: keyof FilterState; allLabel: string; values: string[] }[] = [
    { key: "difficulty", allLabel: "All difficulties", values: ["Easy", "Medium", "Hard"] },
    { key: "status", allLabel: "Any status", values: ["Solved", "Attempted", "Todo", "Bookmarked"] },
    // Topics and companies offer only values that some problem has.
    { key: "topic", allLabel: "All topics", values: [...new Set(problems.flatMap((p) => p.topics))] },
    { key: "company", allLabel: "All companies", values: [...new Set(problems.flatMap((p) => p.companies))] },
  ];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Filter className="size-4 text-muted-foreground" />
      {selects.map(({ key, allLabel, values }) => {
        const items = [{ value: "All", label: allLabel }, ...values.map((value) => ({ value, label: value }))];
        return (
          <Select key={key} items={items} value={filters[key]} onValueChange={(value) => onFilterChange(key, value || "All")}>
            <SelectTrigger className="w-[150px] h-9 bg-card" aria-label={`Filter by ${key}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        );
      })}
    </div>
  );
}
