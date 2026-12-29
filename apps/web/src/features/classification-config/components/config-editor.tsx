import {
  type ClassificationConfig,
  type ColorModel,
  type ConfigVersion,
  type RuleGroup,
  classificationConfig,
  type SubRule,
  wholeScale,
} from "@color-bank-hub/contracts/color-classification";
import { useState } from "react";
import { useBlocker } from "@tanstack/react-router";
import { Import } from "lucide-react";
import { toast } from "sonner";
import type { MapView } from "@/components/shared/shade-map";
import { PageToolbar } from "@/components/shared/workspace-components";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiError, apiErrorReason } from "@/lib/api-error";
import { formatDate } from "@/lib/date";
import { useCreateConfigVersion } from "../hooks/config-version-mutations";
import { ConfigVersions } from "./config-versions";
import { ConfigPreview } from "./config-preview";
import { ImportRulesDialog } from "./import-rules-dialog";
import { RuleTable } from "./rule-table";

const tabs: { view: MapView; label: string }[] = [
  { view: "season", label: "By season" },
  { view: "color_family", label: "By color family" },
  { view: "hue_circle", label: "Hue circle" },
];

const groups = [
  { tab: "season", key: "season", title: "Season", hint: "The seasons are fixed. Change their cut-offs and their order, or turn Neutral off." },
  {
    tab: "season",
    key: "undertone",
    title: "Undertone",
    hint: "Not drawn on the map. The undertones are fixed. Change their cut-offs and their order, or turn Neutral off.",
  },
  {
    tab: "color_family",
    key: "colorFamily",
    title: "Color family",
    hint: "Columns of the map, in this order. The last rule must cover every hue, lightness and saturation: it takes the shades no other rule matched.",
  },
  {
    tab: "color_family",
    key: "valueClass",
    title: "Lightness rows",
    hint: "Rows of the map. A row starts where the row below ends (0–37, then 37–40). Shades in a gap between two rows get the last rule.",
  },
  { tab: "color_family", key: "chromaClass", title: "Chroma", hint: "Not drawn on the map." },
  { tab: "hue_circle", key: "hueMunsell", title: "Hue Munsell", hint: "Areas of the hue circle." },
] as const;

const models: Record<ColorModel, string> = { hsl: "HSL", lch: "LCh" };

/** The same group with every range written out: a range a rule leaves out becomes its whole scale, so the form has no empty box. */
function explicit(group: RuleGroup): RuleGroup {
  return { ...group, rules: group.rules.map((rule) => ({ ...wholeScale(group.model), ...rule })) };
}

/** Stored rules as the form shows them. Sub rules are read in the color family's model. */
function formOf(config: ClassificationConfig): ClassificationConfig {
  return {
    season: explicit(config.season),
    undertone: explicit(config.undertone),
    colorFamily: explicit(config.colorFamily),
    colorSub: (config.colorSub ?? []).map((rule) => ({ ...wholeScale(config.colorFamily.model), ...rule })),
    valueClass: explicit(config.valueClass),
    chromaClass: explicit(config.chromaClass),
    hueMunsell: explicit(config.hueMunsell),
  };
}

interface Problem {
  group: keyof ClassificationConfig;
  /** Position of the rule; absent when the whole group is wrong. */
  index?: number;
  message: string;
}

/** What the API would refuse about the shape of the rules, e.g. a missing label. */
function shapeProblems(draft: ClassificationConfig): Problem[] {
  const parsed = classificationConfig.safeParse(draft);
  if (parsed.success) return [];
  return parsed.error.issues.map(({ path, message }) => ({
    group: path[0] as Problem["group"],
    index: path.find((part) => typeof part === "number"),
    message: path.at(-1) === "label" ? "Enter a label" : message,
  }));
}

/** The rule group an API error is about, or undefined when the error is not about the rules (e.g. the server is down). */
function ruleErrorGroup(error: unknown) {
  const reason = apiErrorReason(error);
  if (reason === "CATCH_ALL_REQUIRED") return "colorFamily";
  if (reason === "UNKNOWN_FAMILY" || reason === "SUB_OUTSIDE_FAMILY") return "colorSub";
  return undefined;
}

interface Props {
  productFormatId: number;
  /** Name of the product format, to say what Save applies to. */
  formatName: string;
  /** Sub-categories of the category, for the preview. */
  items: { id: number; name: string }[];
  versions: ConfigVersion[];
  /** Every other product format, for "Import rules". */
  otherFormats: { id: number; name: string }[];
}

/** Edits a copy of the active cut-offs. Saving adds a version; old versions are never changed. */
export function ConfigEditor({ productFormatId, formatName, items, versions, otherFormats }: Props) {
  const active = versions.find((version) => version.isActive) ?? versions[0];
  const saved = active && formOf(active.config);
  const [draft, setDraft] = useState(saved);
  const [view, setView] = useState<MapView>("season");
  const [note, setNote] = useState("");
  // The checked rules waiting for the user's confirmation; null while the dialog is closed.
  const [pending, setPending] = useState<ClassificationConfig | null>(null);
  const [importing, setImporting] = useState(false);
  const create = useCreateConfigVersion();
  // Shape problems appear after the first try to save, then follow every edit.
  const [triedToSave, setTriedToSave] = useState(false);
  // Rule objects are rebuilt on every edit with the same key order, so comparing their JSON is enough.
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  // Another format, another page or closing the tab: all of them ask first.
  const blocker = useBlocker({ shouldBlockFn: () => dirty, enableBeforeUnload: dirty, withResolver: true });
  if (!draft || !active) return <p className="p-5 text-xs text-muted-foreground">This product format has no rules yet.</p>;

  const problems = triedToSave ? shapeProblems(draft) : [];
  const refusedGroup = ruleErrorGroup(create.error);
  if (refusedGroup) problems.push({ group: refusedGroup, message: apiError(create.error) });

  const errorsOf = (group: Problem["group"]) =>
    new Map(
      problems.flatMap((problem) => (problem.group === group && problem.index !== undefined ? [[problem.index, problem.message] as const] : [])),
    );

  function edit(next: ClassificationConfig) {
    // The API's answer was about the rules before this edit.
    create.reset();
    setDraft(next);
  }

  /** Opens the tab that holds the group, so its message is on screen. */
  function showGroup(group: Problem["group"]) {
    const key = group === "colorSub" ? "colorFamily" : group;
    const tab = groups.find((entry) => entry.key === key)?.tab;
    if (tab) setView(tab);
  }

  function review() {
    if (!draft) return;
    setTriedToSave(true);
    const [first] = shapeProblems(draft);
    if (first) return showGroup(first.group);
    setPending(classificationConfig.parse(draft));
  }

  function importFrom(config: ClassificationConfig, keys: (keyof ClassificationConfig)[], sourceName: string) {
    if (!draft) return;
    const imported = formOf(config);
    edit({ ...draft, ...Object.fromEntries(keys.map((key) => [key, imported[key]])) });
    setImporting(false);
    toast.success(`Rules imported from ${sourceName}. Check the preview, then save.`);
  }

  function discard() {
    create.reset();
    setTriedToSave(false);
    setDraft(saved);
  }

  function save() {
    if (!pending) return;
    create.mutate(
      { productFormatId, config: pending, note: note || undefined },
      {
        onSuccess: () => {
          setNote("");
          setPending(null);
        },
        onError: (error) => {
          const group = ruleErrorGroup(error);
          if (!group) {
            toast.error(apiError(error));
            return;
          }
          setPending(null);
          showGroup(group);
        },
      },
    );
  }

  return (
    <>
      <div className="sticky top-0 z-20 border-b bg-background">
        <PageToolbar
          title={`${formatName} rules`}
          description={`Version ${active.version} active, saved ${formatDate(active.createdAt)}. Saving re-classifies every ${formatName} shade.`}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5">
          <div className="flex">
            {tabs.map((tab, index) => (
              <Button
                key={tab.view}
                size="sm"
                variant={view === tab.view ? "default" : "outline"}
                aria-pressed={view === tab.view}
                className={index === 0 ? "rounded-r-none" : index === tabs.length - 1 ? "-ml-px rounded-l-none" : "-ml-px rounded-none"}
                onClick={() => setView(tab.view)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={!otherFormats.length} onClick={() => setImporting(true)}>
              <Import /> Import rules
            </Button>
          </div>
        </div>
      </div>
      {importing && <ImportRulesDialog formats={otherFormats} onClose={() => setImporting(false)} onImport={importFrom} />}

      {/* Side by side, so a changed number shows on the map right away. 40rem is what the widest rule table needs. */}
      <div className="grid gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_40rem]">
        <div className="xl:sticky xl:top-34 xl:self-start">
          <ConfigPreview items={items} view={view} draft={draft} active={active.config} dirty={dirty} />
        </div>
        <div className="space-y-5">
          {groups
            .filter((group) => group.tab === view)
            .map(({ key, title, hint }) => (
              <section key={key} className="overflow-hidden rounded-md border bg-card">
                <header className="flex items-center justify-between gap-4 border-b px-4 py-2">
                  <div>
                    <h3 className="text-sm font-medium">{title}</h3>
                    <p className="text-[11px] text-muted-foreground">{hint}</p>
                  </div>
                  <Select value={draft[key].model} onValueChange={(model) => model && edit({ ...draft, [key]: { ...draft[key], model } })}>
                    <SelectTrigger size="sm" className="w-24 shrink-0" aria-label={`${title} color model`}>
                      <SelectValue>{() => models[draft[key].model]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(models).map(([model, name]) => (
                        <SelectItem key={model} value={model}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </header>
                <GroupProblems problems={problems} group={key} />
                <RuleTable
                  title={title}
                  model={draft[key].model}
                  fixed={key === "season" || key === "undertone"}
                  errors={errorsOf(key)}
                  rules={draft[key].rules}
                  onChange={(rules) => edit({ ...draft, [key]: { ...draft[key], rules } })}
                />
                {key === "colorFamily" && (
                  <div className="border-t">
                    <p className="px-4 pt-3 text-[11px] text-muted-foreground">
                      Sub-columns (optional). Read in the color family model. A family without sub rules stays one column.
                    </p>
                    <GroupProblems problems={problems} group="colorSub" />
                    <RuleTable
                      title="Color sub"
                      errors={errorsOf("colorSub")}
                      model={draft.colorFamily.model}
                      families={[...new Set(draft.colorFamily.rules.map((rule) => rule.label))]}
                      rules={draft.colorSub ?? []}
                      onChange={(rules) => edit({ ...draft, colorSub: rules as SubRule[] })}
                    />
                  </div>
                )}
              </section>
            ))}
          {/* End of the form. Sticks to the bottom of the screen while a long list of rules scrolls. */}
          <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t bg-background py-3">
            {dirty && (
              <span className="mr-auto flex items-center gap-1.5 text-[11px] text-warning-foreground">
                <span className="size-1.5 rounded-full bg-current" /> Unsaved changes
              </span>
            )}
            <Button variant="outline" disabled={!dirty} onClick={discard}>
              Discard
            </Button>
            <Button onClick={review} disabled={!dirty}>
              Save rules
            </Button>
          </div>
        </div>
      </div>

      <div className="px-5 pb-5">
        <ConfigVersions formatName={formatName} versions={versions} hasUnsavedChanges={dirty} />
      </div>

      {/* Saving re-labels every shade of the format, so it is confirmed first. */}
      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save rules for {formatName}?</DialogTitle>
            <DialogDescription>What happens when you save:</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>All {formatName} shades are re-classified.</li>
            <li>Color Database and Shade Mapping show the new labels right away.</li>
            <li>Saved mappings do not change.</li>
            <li>To undo, activate an older version.</li>
          </ul>
          <div className="grid gap-1.5">
            <p className="text-xs font-medium">Note (optional)</p>
            <Input
              aria-label="Version note"
              placeholder="What changed and why"
              maxLength={255}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={create.isPending}>
              Save and re-classify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={blocker.status === "blocked"} onOpenChange={(open) => !open && blocker.reset?.()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>Your changes to the {formatName} rules are not saved. Leaving discards them.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => blocker.proceed?.()}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Problems of a whole rule group, above its table. Those of one rule are shown in its row. */
function GroupProblems({ problems, group }: { problems: Problem[]; group: Problem["group"] }) {
  return problems
    .filter((problem) => problem.group === group && problem.index === undefined)
    .map((problem) => (
      <p key={problem.message} role="alert" className="border-b bg-destructive/5 px-4 py-2 text-[11px] text-destructive">
        {problem.message}
      </p>
    ));
}
