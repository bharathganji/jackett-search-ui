import { ExternalLink, MessageSquare, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface TorrentExternalLinksProps {
  imdbUrl: string | null;
  normalizedImdb: string | null;
  tmdb: number | null;
  tvdb: number | null;
  isTv: boolean;
  commentsUrl: string;
  genres: string[];
  tags: string[];
  onPivotMediaSearch?: (() => void) | undefined;
  onFilterGenre?: ((genre: string) => void) | undefined;
  onFilterTag?: ((tag: string) => void) | undefined;
  onClose?: (() => void) | undefined;
}

export function TorrentExternalLinks({
  imdbUrl,
  normalizedImdb,
  tmdb,
  tvdb,
  isTv,
  commentsUrl,
  genres,
  tags,
  onPivotMediaSearch,
  onFilterGenre,
  onFilterTag,
  onClose,
}: TorrentExternalLinksProps) {
  const linkCls =
    "inline-flex items-center gap-1 rounded-full border border-control-border bg-secondary/30 hover:bg-secondary/70 px-2.5 py-1 text-xs font-semibold text-foreground transition-colors";

  return (
    <>
      {(imdbUrl || tmdb !== null || tvdb !== null || commentsUrl !== "#") && (
        <div className="flex flex-wrap items-center gap-2">
          {imdbUrl && (
            <a
              href={imdbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={linkCls}
            >
              IMDb
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {tmdb !== null && (
            <a
              href={`https://www.themoviedb.org/${isTv ? "tv" : "movie"}/${tmdb}`}
              target="_blank"
              rel="noopener noreferrer"
              className={linkCls}
            >
              TMDb
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {tvdb !== null && (
            <a
              href={`https://thetvdb.com/dereferrer/series/${tvdb}`}
              target="_blank"
              rel="noopener noreferrer"
              className={linkCls}
            >
              TVDB
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {commentsUrl !== "#" && (
            <a
              href={commentsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={linkCls}
            >
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              Comments
            </a>
          )}
          {onPivotMediaSearch &&
            (normalizedImdb || tmdb !== null || tvdb !== null) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onPivotMediaSearch}
                className="h-7 rounded-full px-2.5 text-xs font-semibold border-control-border-primary text-primary hover:bg-primary/10"
              >
                <Search className="h-3 w-3 mr-1" aria-hidden="true" />
                Find all releases
              </Button>
            )}
        </div>
      )}

      {(genres.length > 0 || tags.length > 0) && (
        <div className="space-y-2 rounded-xl border border-border/60 bg-secondary/20 p-3">
          {genres.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                Genres:
              </span>
              {genres.map((g) =>
                onFilterGenre ? (
                  <button
                    key={g}
                    type="button"
                    aria-label={`Filter by genre ${g}`}
                    title={`Filter results by genre "${g}"`}
                    onClick={() => {
                      onFilterGenre(g);
                      onClose?.();
                    }}
                    className="inline-flex items-center rounded-full border border-control-border bg-secondary/70 hover:bg-primary/15 hover:border-control-border-primary hover:text-primary px-2 py-0.5 text-[10px] font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {g}
                  </button>
                ) : (
                  <Badge key={g} variant="secondary" className="text-[10px]">
                    {g}
                  </Badge>
                )
              )}
            </div>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                Tags:
              </span>
              {tags.map((t) =>
                onFilterTag ? (
                  <button
                    key={t}
                    type="button"
                    aria-label={`Filter by tag ${t}`}
                    title={`Filter results by tag "${t}"`}
                    onClick={() => {
                      onFilterTag(t);
                      onClose?.();
                    }}
                    className="inline-flex items-center rounded-full border border-control-border bg-background hover:bg-primary/15 hover:border-control-border-primary hover:text-primary px-2 py-0.5 text-[10px] font-semibold text-foreground/85 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t}
                  </button>
                ) : (
                  <Badge key={t} variant="outline" className="text-[10px]">
                    {t}
                  </Badge>
                )
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
