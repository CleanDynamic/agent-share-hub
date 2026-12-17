/* UX-05 Part 3, CM-10 Part 3, CM-11 (Miles' answer 5): a space's Settings, on the space's own page as its Settings tab. The publish
   screen is for posting a build, so they no longer borrow its window (`PublishFrame`); the fields keep the modal recipes' rows.

   SETTINGS SHOW ONLY TO THE ROLES THAT CAN CHANGE THEM (Decision 9), and nobody sees a read-only copy:
   - moderators keep Space information (up to three lines, each with an optional link);
   - runners keep that, and what the space is for (purpose, examples, what doesn't belong), its rules, who can post, its moderators,
     and can hand the space over to another member (recorded).
   Examples, Not for, Space information and Hand over need the CM-10 migration; before it they are not drawn, and the creator runs the
   space as the database already lets them. "Make a space" went with CM-10 Part 4: a space is proposed (Find spaces).
   CM-11 (Miles' answer 3): private spaces are out of scope (Decision 11), so Invite only is offered only to a space that already is. */

import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Avatar } from "@/components/brand/Avatar";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { PostControl } from "@/components/post/postControls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useAuth } from "@/contexts/AuthContext";
import { reportError } from "@/lib/errors/report";
import { addModeratorByHandle, getSpaceCrowd, handOverSpace, listMySpaces, listSpaces, personByHandle, setSpaceInfo, updateSpace, updateSpacePurpose, type SpaceInfoLine, type SpaceWhoCanPost } from "@/lib/openbuilds";
import { SPACE_INFO_MAX } from "@/lib/openbuilds/spaceRoles";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { FOOT_NOTE, FieldArea, FieldInput, RecipeButton, Row, SUBTITLE, SegmentedField } from "../compose/modalRecipes";
import { DESCRIPTION_MAX, RULES_MAX, copySettings, settingsOf, spaceChoicesKey, spaceCrowdKey, type SettingsDraft } from "./spaceModel";
import { SHARED_WORK_COPY } from "./sharedWork";
import { screenError } from "@/lib/auth/authMessages";
import { SAVE_FAILED } from "@/lib/copy/copy";

const WHO: readonly { value: SpaceWhoCanPost; label: string }[] = [
  { value: "anyone", label: "Anyone" },
  { value: "members", label: "Members" },
];
/** Only a space that is already invite only sees the choice, so it can leave it; none can take it up. */
const INVITE = { value: "invite" as const, label: "Invite only" };

export const SETTINGS_COPY = {
  title: "Settings",
  runner: "You run this space. Its moderators keep the space information.",
  moderator: "You moderate this space. The people who run it keep its purpose and rules.",
  purpose: "What it's for",
  examples: "Examples",
  examplesHint: "Separate them with commas",
  notFor: "Not for",
  info: "Space information",
  infoHint: "Up to three lines above the posts",
  infoLine: (n: number) => `Line ${n}`,
  infoLink: (n: number) => `Link for line ${n}`,
  linkPlaceholder: "Optional link",
  moderators: "Moderators",
  add: "Add",
  handOver: "Hand over",
  handOverHint: "They run it from then on; you stay on as a moderator. It's recorded.",
  handOverDone: (handle: string) => `@${handle} runs this space now.`,
  addFailed: "Couldn't add them. Try again.",
  saved: "Settings saved.",
  save: "Save",
  discard: "Discard changes",
} as const;

function WhoCanPost({ value, stored, onChange, phone }: { value: SpaceWhoCanPost; stored: SpaceWhoCanPost; onChange: (value: SpaceWhoCanPost) => void; phone: boolean }) {
  const options = stored === "invite" ? [...WHO, INVITE] : WHO;
  return (
    <Row label="Who can post" id="space-who" group phone={phone} top>
      <RadioGroup aria-labelledby="space-who" value={value} onValueChange={(next) => onChange(next as SpaceWhoCanPost)} style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: "8px 16px" }}>
        {options.map((option) => (
          <label key={option.value} style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: phone ? 44 : 24, fontFamily: FIGTREE, fontSize: 13, color: t.text }}>
            <RadioGroupItem value={option.value} aria-label={option.label} />
            {option.label}
          </label>
        ))}
      </RadioGroup>
    </Row>
  );
}

const blankInfo = (): SpaceInfoLine[] => Array.from({ length: SPACE_INFO_MAX }, () => ({ text: "", href: null }));
const infoDraft = (lines: readonly SpaceInfoLine[]): SpaceInfoLine[] => blankInfo().map((blank, index) => lines[index] ?? blank);
const examplesOf = (value: string): string[] => value.split(",").map((entry) => entry.trim()).filter(Boolean);

export function SpaceSettings({ slug }: { slug: string }) {
  const phone = useIsPhone();
  const qc = useQueryClient();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;

  const crowd = useQuery({ queryKey: spaceCrowdKey(slug, viewerId), queryFn: () => getSpaceCrowd(slug, viewerId), enabled: Boolean(slug) });
  const runs = crowd.data?.runs ?? false;
  const choices = useQuery({
    queryKey: spaceChoicesKey,
    queryFn: async () => {
      const [mine, everyone] = await Promise.all([listMySpaces().catch(() => []), listSpaces({ limit: 50 })]);
      const seen = new Set<string>();
      return [...mine, ...everyone.spaces].filter((space) => (seen.has(space.id) ? false : (seen.add(space.id), true)));
    },
    enabled: runs,
  });

  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const [purpose, setPurpose] = useState("");
  const [examples, setExamples] = useState("");
  const [notFor, setNotFor] = useState("");
  const [info, setInfo] = useState<SpaceInfoLine[]>(blankInfo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handle, setHandle] = useState("");
  const [heir, setHeir] = useState("");
  const [added, setAdded] = useState<{ id: string; handle: string }[]>([]);

  const space = crowd.data?.space ?? null;
  const about = crowd.data?.about ?? null;
  useEffect(() => {
    if (crowd.data && draft === null) {
      setDraft(settingsOf(crowd.data.space));
      setPurpose(crowd.data.space.description);
      setExamples((crowd.data.about?.examples ?? []).join(", "));
      setNotFor(crowd.data.about?.notFor ?? "");
      setInfo(infoDraft(crowd.data.about?.info ?? []));
    }
  }, [crowd.data, draft]);

  const set = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => setDraft((current) => (current ? { ...current, [key]: value } : current));
  const setLine = (index: number, patch: Partial<SpaceInfoLine>) => setInfo((lines) => lines.map((line, at) => (at === index ? { ...line, ...patch } : line)));
  const refresh = () => {
    if (!space) return;
    void qc.invalidateQueries({ queryKey: spaceCrowdKey(space.slug, viewerId) });
    void qc.invalidateQueries({ queryKey: ["posts", "listFoundSpaces"] });
  };

  const save = async () => {
    if (!space || !draft) return;
    setError(null);
    setBusy(true);
    try {
      if (runs) {
        await updateSpace(space.id, { description: purpose.trim(), whoCanPost: draft.whoCanPost, rules: draft.rules, defaultView: draft.defaultView });
        if (about) await updateSpacePurpose(space.id, { examples: examplesOf(examples), notFor: notFor.trim() });
      }
      if (about) await setSpaceInfo(space.id, info.map((line) => ({ text: line.text.trim(), href: line.href?.trim() || null })).filter((line) => line.text));
      refresh();
      void qc.invalidateQueries({ queryKey: ["posts", "listPostCards"] });
      toast(SETTINGS_COPY.saved);
    } catch (failure) {
      reportError(failure, { source: "openbuilds", context: "updateSpace" });
      setError(screenError(failure, SAVE_FAILED, false));
    } finally {
      setBusy(false);
    }
  };

  const addModerator = async () => {
    if (!space || !handle.trim()) return;
    try {
      const person = await addModeratorByHandle(space.id, handle);
      setAdded((current) => [...current, person]);
      setHandle("");
      refresh();
    } catch (failure) {
      toast.error(screenError(failure, SETTINGS_COPY.addFailed, { source: "openbuilds", context: "addModerator" }));
    }
  };

  const handOver = async () => {
    if (!space || !heir.trim()) return;
    try {
      const person = await personByHandle(heir, "handOverSpace");
      await handOverSpace(space.id, person.id);
      toast(SETTINGS_COPY.handOverDone(person.username));
      setHeir("");
      refresh();
    } catch (failure) {
      toast.error(screenError(failure, SAVE_FAILED, { source: "openbuilds", context: "handOverSpace" }));
    }
  };

  const others = (choices.data ?? []).filter((entry) => entry.id !== space?.id);
  const known = [...(crowd.data?.runners ?? []), ...(crowd.data?.moderators ?? [])];
  const moderators = [...(crowd.data?.moderators ?? []).map((person) => ({ id: person.id, handle: person.handle ?? "someone", avatarUrl: person.avatarUrl })), ...added.filter((person) => !known.some((entry) => entry.id === person.id)).map((person) => ({ ...person, avatarUrl: null as string | null }))];

  const infoRows = about ? (
    <Row label={SETTINGS_COPY.info} id="space-info" group hint={SETTINGS_COPY.infoHint} phone={phone} top>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {info.map((line, index) => (
          <div key={index} style={{ display: "flex", flexDirection: phone ? "column" : "row", gap: 8 }}>
            <FieldInput aria-label={SETTINGS_COPY.infoLine(index + 1)} phone={phone} value={line.text} maxLength={200} onChange={(event) => setLine(index, { text: event.target.value })} />
            <FieldInput aria-label={SETTINGS_COPY.infoLink(index + 1)} phone={phone} value={line.href ?? ""} placeholder={SETTINGS_COPY.linkPlaceholder} onChange={(event) => setLine(index, { href: event.target.value })} />
          </div>
        ))}
      </div>
    </Row>
  ) : null;

  const body: ReactNode =
    !draft || !crowd.data ? null : (
      <div>
        <p style={SUBTITLE}>{runs ? SETTINGS_COPY.runner : SETTINGS_COPY.moderator}</p>
        {infoRows}
        {runs ? (
          <>
            <Row label={SETTINGS_COPY.purpose} id="space-purpose" phone={phone} top>
              <FieldArea id="space-purpose" phone={phone} rows={2} titled={false} value={purpose} maxLength={DESCRIPTION_MAX} onChange={(event) => setPurpose(event.target.value)} />
            </Row>
            {about ? (
              <>
                <Row label={SETTINGS_COPY.examples} id="space-examples" hint={SETTINGS_COPY.examplesHint} phone={phone}>
                  <FieldInput id="space-examples" phone={phone} value={examples} onChange={(event) => setExamples(event.target.value)} />
                </Row>
                <Row label={SETTINGS_COPY.notFor} id="space-not-for" phone={phone}>
                  <FieldInput id="space-not-for" phone={phone} value={notFor} maxLength={280} onChange={(event) => setNotFor(event.target.value)} />
                </Row>
              </>
            ) : null}
            <Row label="Rules" id="space-rules" phone={phone} top>
              <FieldArea id="space-rules" phone={phone} rows={5} titled={false} value={draft.rules} maxLength={RULES_MAX} onChange={(event) => set("rules", event.target.value)} />
            </Row>
            <WhoCanPost value={draft.whoCanPost} stored={space?.whoCanPost ?? "anyone"} onChange={(value) => set("whoCanPost", value)} phone={phone} />
            <Row label={SETTINGS_COPY.moderators} id="space-moderators" group phone={phone} top>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                {moderators.map((person) => (
                  <Avatar key={person.id} size={24} userId={person.id} name={person.handle} src={person.avatarUrl} />
                ))}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <FieldInput aria-label="Moderator handle" phone={phone} value={handle} placeholder="@handle" onChange={(event) => setHandle(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), void addModerator())} />
                <PostControl onClick={() => void addModerator()} disabled={!handle.trim()}>
                  {SETTINGS_COPY.add}
                </PostControl>
              </div>
            </Row>
            {about ? (
              <Row label={SETTINGS_COPY.handOver} id="space-hand-over" group hint={SETTINGS_COPY.handOverHint} phone={phone} top>
                <div style={{ display: "flex", gap: 8 }}>
                  <FieldInput aria-label="Hand over to" phone={phone} value={heir} placeholder="@handle" onChange={(event) => setHeir(event.target.value)} />
                  <PostControl onClick={() => void handOver()} disabled={!heir.trim()}>
                    {SETTINGS_COPY.handOver}
                  </PostControl>
                </div>
              </Row>
            ) : null}
            <Row label="Open posts in" id="space-view" group phone={phone}>
              <SegmentedField
                label="Open posts in"
                items={[
                  { value: "thread", label: "Replies" },
                  { value: "wall", label: SHARED_WORK_COPY.side },
                ]}
                value={draft.defaultView}
                onChange={(value) => set("defaultView", value)}
                phone={phone}
              />
            </Row>
            <Row label="Start from another space's settings" id="space-copy" group phone={phone}>
              <div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <PostControl aria-label="Start from another space's settings">Choose a space</PostControl>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" style={{ zIndex: 80 }}>
                    {others.length === 0 ? <DropdownMenuItem disabled>No other spaces</DropdownMenuItem> : null}
                    {others.map((entry) => (
                      <DropdownMenuItem key={entry.id} onSelect={() => setDraft((current) => { const next = copySettings(entry); return next.whoCanPost === "invite" && space?.whoCanPost !== "invite" ? { ...next, whoCanPost: current?.whoCanPost ?? "anyone" } : next; })}>
                        {entry.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </Row>
          </>
        ) : null}
        {error ? (
          <p role="alert" style={{ margin: "8px 0 0", fontFamily: FIGTREE, fontSize: 13, color: t.text }}>
            {error}
          </p>
        ) : null}
      </div>
    );

  return (
    <div data-testid="space-settings" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {body}
      {draft ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={FOOT_NOTE} />
          <RecipeButton phone={phone} onClick={() => setDraft(null)} disabled={busy}>
            {SETTINGS_COPY.discard}
          </RecipeButton>
          <RecipeButton phone={phone} variant="primary" onClick={() => void save()} disabled={busy}>
            {SETTINGS_COPY.save}
          </RecipeButton>
        </div>
      ) : null}
    </div>
  );
}

export default SpaceSettings;
