import { Compass, Loader2, Search } from "lucide-react";

import { Button } from "@/components/ui/button";

interface SearchSubmitButtonProps {
  loading: boolean;
  isBrowseAction: boolean;
  onCancel: () => void;
}

export function SearchSubmitButton({
  loading,
  isBrowseAction,
  onCancel,
}: SearchSubmitButtonProps) {
  if (loading) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={(e) => {
          e.preventDefault();
          onCancel();
        }}
        className="w-full sm:w-auto h-14 px-8 border-control-border-destructive text-destructive bg-destructive/5 hover:bg-destructive/10 transition-all duration-300 rounded-full shadow-sm"
      >
        <Loader2 className="w-5 h-5 mr-3 animate-spin" aria-hidden="true" />
        Cancel
      </Button>
    );
  }

  return (
    <Button
      variant="default"
      type="submit"
      className={`w-full sm:w-auto h-14 ${isBrowseAction ? "px-6" : "px-8"} transition-all duration-300 hover:scale-105 active:scale-95 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-full shadow-md`}
    >
      {isBrowseAction ? (
        <>
          <Compass className="w-5 h-5 mr-2.5" aria-hidden="true" />
          Browse Latest
        </>
      ) : (
        <>
          <Search className="w-5 h-5 mr-3" aria-hidden="true" />
          Search
        </>
      )}
    </Button>
  );
}
