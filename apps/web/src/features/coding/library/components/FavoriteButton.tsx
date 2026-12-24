"use client";

import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSetFavorite } from "@/services/coding/use-coding";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  isFavorite: boolean;
  problemId: string;
  withText?: boolean;
}

export function FavoriteButton({ isFavorite, problemId, withText }: FavoriteButtonProps) {
  const setFavorite = useSetFavorite(problemId);
  // Shows the new state while it is being saved.
  const shown = setFavorite.isPending ? setFavorite.variables : isFavorite;

  return (
    <Button
      variant={withText ? "outline" : "ghost"}
      size={withText ? "default" : "icon"}
      className={shown ? "text-yellow-500 hover:text-yellow-600" : "text-muted-foreground"}
      disabled={setFavorite.isPending}
      onClick={() => setFavorite.mutate(!isFavorite)}
      aria-label={shown ? "Remove bookmark" : "Add bookmark"}
      aria-pressed={shown}
    >
      <Bookmark className={cn("size-4", withText && "mr-2", shown && "fill-current")} />
      {withText && (shown ? "Saved" : "Save")}
    </Button>
  );
}
