import { Fragment, memo, useMemo } from "react";

import { tokenizeHighlight } from "@/lib/searchDisplay";

interface HighlightedTitleProps {
  title: string;
  searchQuery?: string | undefined;
  filterQuery?: string | undefined;
}

export const HighlightedTitle = memo(function HighlightedTitle({
  title,
  searchQuery,
  filterQuery,
}: HighlightedTitleProps) {
  const segments = useMemo(
    () => tokenizeHighlight(title, [searchQuery, filterQuery]),
    [title, searchQuery, filterQuery]
  );

  return (
    <>
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark
            key={index}
            className="bg-amber-200/80 dark:bg-amber-500/30 text-foreground rounded-sm px-0.5 font-semibold"
          >
            {segment.text}
          </mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        )
      )}
    </>
  );
});
