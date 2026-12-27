import { useRef } from "react";

import { RotateCcw, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ScrollableRegion } from "@/components/ui/scrollable-region";
import { Select } from "@/components/ui/select";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { DownloadClientInfo } from "@/lib/api";
import {
  type ClientRoutingRules,
  type DownloadRoutingRule,
  countRoutingRules,
} from "@/lib/downloadRouting";
import { TORZNAB_CATEGORY_GROUPS } from "@/lib/torznabCategories";

export interface DownloadRoutingRulesEditorProps {
  activeClient: DownloadClientInfo;
  routingRules: ClientRoutingRules;
  onSetRoutingRule: (
    parentGroupId: number,
    rule: DownloadRoutingRule | null
  ) => void;
  onClearAllRoutingRules?: (() => void) | undefined;
}

export function DownloadRoutingRulesEditor({
  activeClient,
  routingRules,
  onSetRoutingRule,
  onClearAllRoutingRules,
}: DownloadRoutingRulesEditorProps) {
  const configuredCount = countRoutingRules(routingRules);
  const categories = activeClient.categories ?? [];
  const categoryControlRefs = useRef<Record<number, HTMLElement | null>>({});
  const savePathControlRefs = useRef<Record<number, HTMLElement | null>>({});
  const pausedControlRefs = useRef<Record<number, HTMLElement | null>>({});
  const { restoreFocus } = useFocusRestoration();

  const focusGroupControl = (groupId: number) => {
    restoreFocus(() => [
      categoryControlRefs.current[groupId],
      savePathControlRefs.current[groupId],
      pausedControlRefs.current[groupId],
    ]);
  };

  const updateGroupField = (
    groupId: number,
    patch: Partial<DownloadRoutingRule>
  ) => {
    const current = routingRules[String(groupId)] ?? {};
    onSetRoutingRule(groupId, { ...current, ...patch });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground leading-snug">
          Auto-route Torznab categories to client destinations. Unmapped groups
          use global defaults.
        </p>
        {configuredCount > 0 && onClearAllRoutingRules && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onClearAllRoutingRules();
              const firstGroup = TORZNAB_CATEGORY_GROUPS[0];
              if (firstGroup) {
                focusGroupControl(firstGroup.id);
              }
            }}
            className="h-6 px-2 text-[11px] text-muted-foreground hover:text-destructive shrink-0"
          >
            <RotateCcw className="h-3 w-3 mr-1" aria-hidden="true" />
            Reset all
          </Button>
        )}
      </div>

      <ScrollableRegion
        aria-label="Torznab category routing rules"
        className="space-y-2 max-h-72 overflow-y-auto pr-0.5"
      >
        {TORZNAB_CATEGORY_GROUPS.map((group) => {
          const rule = routingRules[String(group.id)];
          const hasRule = Boolean(rule);
          const categoryValue = rule?.category ?? "";
          const savePathValue = rule?.savePath ?? "";
          const pausedValue =
            rule?.paused === true
              ? "true"
              : rule?.paused === false
                ? "false"
                : "";
          const resolvedCategoryPath =
            (categoryValue &&
              activeClient.category_save_paths?.[categoryValue]) ||
            activeClient.default_save_path ||
            "/downloads";

          return (
            <fieldset
              key={group.id}
              className={`relative rounded-lg border p-2.5 space-y-2 ${
                hasRule
                  ? "border-control-border-primary bg-primary/5"
                  : "border-border/60 bg-secondary/15"
              }`}
            >
              <legend className="float-left w-full mb-1.5 pr-7">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-foreground">
                    {group.label}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {group.id}
                  </span>
                  {hasRule && (
                    <Badge
                      as="span"
                      variant="info"
                      className="text-[10px] px-1.5 py-0"
                    >
                      Custom
                    </Badge>
                  )}
                </span>
              </legend>
              {hasRule && (
                <Button
                  type="button"
                  variant="ghost"
                  size="minIcon"
                  aria-label={`Clear ${group.label} routing rule`}
                  onClick={() => {
                    onSetRoutingRule(group.id, null);
                    focusGroupControl(group.id);
                  }}
                  className="absolute top-2 right-2 h-6 w-6 rounded-full text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </Button>
              )}

              <div className="clear-both grid grid-cols-1 gap-2">
                {activeClient.supports_categories && (
                  <FormField label="Category" density="compact">
                    {({ id }) =>
                      categories.length > 0 ? (
                        <Select
                          ref={(el) => {
                            categoryControlRefs.current[group.id] = el;
                          }}
                          id={id}
                          size="sm"
                          value={categoryValue}
                          onChange={(e) =>
                            updateGroupField(group.id, {
                              category: e.target.value,
                            })
                          }
                          className="w-full"
                        >
                          <option value="">Use global default category</option>
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Input
                          ref={(el) => {
                            categoryControlRefs.current[group.id] = el;
                          }}
                          id={id}
                          size="sm"
                          type="text"
                          value={categoryValue}
                          onChange={(e) =>
                            updateGroupField(group.id, {
                              category: e.target.value,
                            })
                          }
                          placeholder="Global default"
                        />
                      )
                    }
                  </FormField>
                )}

                {activeClient.supports_save_path && (
                  <FormField label="Save path" density="compact">
                    {({ id }) => (
                      <Input
                        ref={(el) => {
                          savePathControlRefs.current[group.id] = el;
                        }}
                        id={id}
                        size="sm"
                        type="text"
                        value={savePathValue}
                        onChange={(e) =>
                          updateGroupField(group.id, {
                            savePath: e.target.value,
                          })
                        }
                        placeholder={resolvedCategoryPath}
                        className="font-mono text-[11px]"
                      />
                    )}
                  </FormField>
                )}

                {activeClient.supports_paused && (
                  <FormField label="Start state" density="compact">
                    {({ id }) => (
                      <Select
                        ref={(el) => {
                          pausedControlRefs.current[group.id] = el;
                        }}
                        id={id}
                        size="sm"
                        value={pausedValue}
                        onChange={(e) =>
                          updateGroupField(group.id, {
                            paused:
                              e.target.value === "true"
                                ? true
                                : e.target.value === "false"
                                  ? false
                                  : null,
                          })
                        }
                        className="w-full"
                      >
                        <option value="">Global default</option>
                        <option value="false">Start immediately</option>
                        <option value="true">Start paused</option>
                      </Select>
                    )}
                  </FormField>
                )}
              </div>
            </fieldset>
          );
        })}
      </ScrollableRegion>
    </div>
  );
}
