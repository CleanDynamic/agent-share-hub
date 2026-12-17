/* CM-10 Part 4: Find spaces, in the WD recipe (`ModalShell`: a full sheet on a phone). It replaces Make a space.

   A search over name and purpose; A to Z or Newest; each space with its name and Join, its purpose, its examples and "Run by". No member
   or post counts, and nothing ranks. The footer's action is Propose a space: name, what it's for, two example posts, who will run it and
   which spaces are closest. Site admins review a proposal; until then only its proposer sees it. Proposing waits for the CM-10
   migration: before it the window lists the spaces and offers nothing more. */

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { FilterChip } from "@/components/brand/FilterChip";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/contexts/AuthContext";
import { reportError } from "@/lib/errors/report";
import { joinSpace, listFoundSpaces, listMyProposals, listMySpaces, personByHandle, proposalRefusal, proposeSpace, findSpaces, runByLine, type FindOrder } from "@/lib/openbuilds";
import { PageLink as Link } from "@/lib/routing/PageLink";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { screenError } from "@/lib/auth/authMessages";
import { SAVE_FAILED } from "@/lib/copy/copy";

import { Block, BlockHead, FieldArea, FieldInput, HINT, Hint, MODAL_WIDTH, TextLink } from "../compose/modalRecipes";
import { ModalForm, ModalShell } from "../compose/ModalFrame";
import { mySpacesKey } from "./openBuildsFeedModel";
import { foundSpacesKey, myProposalsKey } from "./spaceModel";

export const FIND_SPACES_COPY = {
  eyebrow: "OpenBuilds",
  title: "Find spaces",
  search: "Search by name or purpose",
  order: { az: "A to Z", newest: "Newest" } as Record<FindOrder, string>,
  sorted: { az: "Sorted A to Z", newest: "Newest first" } as Record<FindOrder, string>,
  join: "Join",
  joined: "Member",
  none: "No space matches. Try other words, or propose one.",
  propose: "Propose a space",
  proposeHint: "Say what it's for, give two example posts, and name who will look after it. We check it doesn't overlap a space that exists.",
  waiting: (name: string) => `Your proposal "${name}" is waiting for review. Only you can see it.`,
  declined: (name: string, why: string | null) => `Your proposal "${name}" wasn't opened${why ? `: ${why}` : "."}`,
  form: {
    title: "Propose a space",
    name: "Name",
    purpose: "What it's for",
    example: (n: number) => `Example post ${n}`,
    exampleHint: "A post you'd expect to see there",
    runners: "Who will run it",
    runnersHint: "You, and the @handles of anyone running it with you",
    closest: "Closest spaces",
    closestHint: "Which existing spaces are nearest",
    status: "Site admins review it. Until then only you see it.",
    send: "Send proposal",
    sent: "Proposal sent. Site admins review it; until then only you see it.",
  },
} as const;

const line = (size: 13 | 15, color: string, weight = 400) => ({ margin: 0, fontFamily: FIGTREE, fontSize: size, lineHeight: size === 15 ? "22px" : "20px", fontWeight: weight, color });

function Propose({ onSent, spaces, phone }: { onSent: () => void; spaces: { id: string; name: string }[]; phone: boolean }) {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const [runners, setRunners] = useState("");
  const [closest, setClosest] = useState<string[]>([]);
  const [alert, setAlert] = useState<string | null>(null);
  const handles = runners.split(/[\s,]+/).map((entry) => entry.trim()).filter(Boolean);
  // The proposer always runs what they propose, so "Who will run it" is met by the proposer alone.
  const missing = proposalRefusal({ name, purpose, examples: [first, second], runnerIds: ["me"] });

  const send = async () => {
    setAlert(null);
    try {
      const people = await Promise.all(handles.map((handle) => personByHandle(handle, "proposeSpace")));
      await proposeSpace({ name, purpose, examples: [first, second], runnerIds: people.map((person) => person.id), closestSpaceIds: closest });
      toast(FIND_SPACES_COPY.form.sent);
      onSent();
    } catch (failure) {
      reportError(failure, { source: "openbuilds", context: "proposeSpace" });
      setAlert(screenError(failure, SAVE_FAILED, false));
    }
  };

  return (
    <ModalForm phone={phone} onSubmit={() => void send()} missing={missing} addLabel={FIND_SPACES_COPY.form.send} status={missing ? undefined : FIND_SPACES_COPY.form.status} alert={alert}>
      <Block noRule>
        <BlockHead label={FIND_SPACES_COPY.form.name} htmlFor="ps-name" />
        <FieldInput id="ps-name" phone={phone} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
        <div style={{ height: 12 }} />
        <BlockHead label={FIND_SPACES_COPY.form.purpose} htmlFor="ps-purpose" />
        <FieldArea id="ps-purpose" phone={phone} rows={2} titled={false} value={purpose} maxLength={280} onChange={(event) => setPurpose(event.target.value)} />
      </Block>
      <Block>
        {[
          [first, setFirst],
          [second, setSecond],
        ].map(([value, set], index) => (
          <div key={index} style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: index ? 12 : 0 }}>
            <BlockHead label={FIND_SPACES_COPY.form.example(index + 1)} htmlFor={`ps-example-${index + 1}`}>
              <span style={HINT}>{FIND_SPACES_COPY.form.exampleHint}</span>
            </BlockHead>
            <FieldInput id={`ps-example-${index + 1}`} phone={phone} value={value as string} maxLength={200} onChange={(event) => (set as (next: string) => void)(event.target.value)} />
          </div>
        ))}
      </Block>
      <Block>
        <BlockHead label={FIND_SPACES_COPY.form.runners} htmlFor="ps-runners" />
        <Hint>{FIND_SPACES_COPY.form.runnersHint}</Hint>
        <FieldInput id="ps-runners" phone={phone} value={runners} placeholder="@handle" onChange={(event) => setRunners(event.target.value)} />
      </Block>
      {spaces.length > 0 ? (
        <Block>
          <BlockHead heading label={FIND_SPACES_COPY.form.closest} id="ps-closest" />
          <Hint>{FIND_SPACES_COPY.form.closestHint}</Hint>
          <div role="group" aria-labelledby="ps-closest" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
            {spaces.map((space) => (
              <label key={space.id} htmlFor={`ps-${space.id}`} style={{ display: "flex", gap: 12, alignItems: "center", cursor: "pointer", ...line(15, t.text) }}>
                <Checkbox id={`ps-${space.id}`} checked={closest.includes(space.id)} onCheckedChange={(on) => setClosest((was) => (on === true ? [...was, space.id].slice(0, 5) : was.filter((id) => id !== space.id)))} />
                {space.name}
              </label>
            ))}
          </div>
        </Block>
      ) : null}
    </ModalForm>
  );
}

export function FindSpacesWindow({ onClose, onSignIn }: { onClose: () => void; onSignIn: () => void }) {
  const phone = useIsPhone();
  const qc = useQueryClient();
  const { user } = useAuth();
  const viewerId = user?.id ?? null;
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<FindOrder>("az");
  const [proposing, setProposing] = useState(false);

  const found = useQuery({ queryKey: foundSpacesKey, queryFn: listFoundSpaces });
  const mine = useQuery({ queryKey: mySpacesKey(viewerId), queryFn: listMySpaces, enabled: viewerId !== null });
  const proposals = useQuery({ queryKey: myProposalsKey(viewerId), queryFn: listMyProposals, enabled: viewerId !== null });
  const member = useMemo(() => new Set((mine.data ?? []).map((space) => space.id)), [mine.data]);
  const shown = findSpaces(found.data ?? [], query, order);
  /** null: the proposals table is not there yet. */
  const canPropose = viewerId === null || proposals.data !== null;

  const join = async (spaceId: string) => {
    if (!viewerId) return onSignIn();
    try {
      await joinSpace(spaceId);
      void qc.invalidateQueries({ queryKey: mySpacesKey(viewerId) });
    } catch (failure) {
      toast.error(screenError(failure, SAVE_FAILED, { source: "openbuilds", context: "joinSpace" }));
    }
  };

  if (proposing) {
    return (
      <ModalShell open onOpenChange={(next) => !next && setProposing(false)} title={FIND_SPACES_COPY.form.title} eyebrow={FIND_SPACES_COPY.eyebrow} width={MODAL_WIDTH.standard} testId="propose-space-window">
        <Propose phone={phone} spaces={(found.data ?? []).map((entry) => ({ id: entry.space.id, name: entry.space.name }))} onSent={() => (setProposing(false), void qc.invalidateQueries({ queryKey: myProposalsKey(viewerId) }))} />
      </ModalShell>
    );
  }

  const open = (proposals.data ?? []).filter((entry) => entry.status !== "opened");
  return (
    <ModalShell open onOpenChange={(next) => !next && onClose()} title={FIND_SPACES_COPY.title} eyebrow={FIND_SPACES_COPY.eyebrow} width={MODAL_WIDTH.standard} testId="find-spaces-window">
      <ModalForm
        phone={phone}
        onSubmit={() => (viewerId ? setProposing(true) : onSignIn())}
        missing={null}
        blocked={!canPropose}
        addLabel={FIND_SPACES_COPY.propose}
        status={FIND_SPACES_COPY.sorted[order]}
      >
        <Block noRule>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <FieldInput type="search" aria-label={FIND_SPACES_COPY.search} placeholder={FIND_SPACES_COPY.search} phone={phone} value={query} onChange={(event) => setQuery(event.target.value)} />
            <div role="group" aria-label="Order" style={{ display: "flex", gap: 8 }}>
              {(["az", "newest"] as const).map((value) => (
                <FilterChip key={value} label={FIND_SPACES_COPY.order[value]} on={order === value} onClick={() => setOrder(value)} />
              ))}
            </div>
          </div>
        </Block>
        <Block>
          <ul aria-label="Spaces" data-testid="found-spaces" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {shown.length === 0 && !found.isPending ? <li style={line(13, t.label)}>{FIND_SPACES_COPY.none}</li> : null}
            {shown.map((entry, index) => {
              const runBy = runByLine(entry.runners);
              return (
                <li key={entry.space.id} data-testid="found-space" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "12px 0", borderTop: index ? `1px solid ${t.hairline}` : undefined }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                    <Link to={`/openbuilds/spaces/${entry.space.slug}`} onClick={onClose} style={{ ...line(15, t.text, 500), textDecoration: "none" }}>
                      {entry.space.name}
                    </Link>
                    {member.has(entry.space.id) ? <span style={line(13, t.label)}>{FIND_SPACES_COPY.joined}</span> : entry.space.whoCanPost === "invite" ? null : <TextLink onClick={() => void join(entry.space.id)} aria-label={`Join ${entry.space.name}`}>{FIND_SPACES_COPY.join}</TextLink>}
                  </div>
                  {entry.space.description ? <p style={line(15, t.text2)}>{entry.space.description}</p> : null}
                  {entry.about && entry.about.examples.length > 0 ? <p style={line(13, t.label)}>{entry.about.examples.join(", ")}</p> : null}
                  {runBy ? <p style={line(13, t.label)}>{runBy}</p> : null}
                </li>
              );
            })}
          </ul>
        </Block>
        {canPropose ? (
          <Block>
            <BlockHead heading label={FIND_SPACES_COPY.propose} />
            <Hint>{FIND_SPACES_COPY.proposeHint}</Hint>
            {open.map((entry) => (
              <p key={entry.id} style={{ ...line(13, t.text2), marginTop: 8 }}>
                {entry.status === "declined" ? FIND_SPACES_COPY.declined(entry.name, entry.declineReason) : FIND_SPACES_COPY.waiting(entry.name)}
              </p>
            ))}
          </Block>
        ) : null}
      </ModalForm>
    </ModalShell>
  );
}

export default FindSpacesWindow;
