/* RE-16: /drafts/prepared/:id for a suggested edit of a step. The step in its two versions, exactly as the suggestion viewer draws
   them, what the step has been suggested already, the reason in a box, and Send suggestion or Discard. Nothing is sent on load.
   Only the reason can be changed here: the step's words are the ones prepared. */

import { useState } from "react";

import { Button } from "@/components/brand/Button";
import { MarkedText } from "@/components/build/pieceParts";
import { VersionsBeside, VersionsInTabs } from "@/components/build/suggestionViewer/SuggestionVersions";
import { useIsPhone } from "@/components/shell/useMinWidth";
import { pieceAddress } from "@/lib/build/addresses";
import { PREPARED_SUGGESTION_COPY as COPY, SUGGESTION_REASON_MAX, preparedSuggestionLine, type PreparedSuggestion } from "@/lib/openbuilds/preparedSuggestion";
import { PROPOSAL_COPY, type Proposal } from "@/lib/openbuilds/proposals";
import { PageLink } from "@/lib/routing/PageLink";
import { scanForSecrets } from "@/lib/secrets/scan";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";

import { Field, preparedText as text, preparedWhen } from "./preparedParts";

export interface PreparedSuggestionViewProps {
  proposal: Proposal;
  suggestion: PreparedSuggestion;
  onSave: (reason: string) => Promise<void>;
  onSend: () => Promise<void>;
  onDiscard: () => Promise<void>;
}

export function PreparedSuggestionView({ proposal: p, suggestion: s, onSave, onSend, onDiscard }: PreparedSuggestionViewProps) {
  const phone = useIsPhone();
  const [reason, setReason] = useState(p.body);
  const [busy, setBusy] = useState<null | "save" | "send" | "discard">(null);
  const [line, setLine] = useState<string | null>(null);
  const changed = reason !== p.body;
  const open = p.status === "needs_review";
  const secret = scanForSecrets(reason).length > 0;
  const size = phone ? 44 : 32;
  const link = { color: t.text, textUnderlineOffset: 3 } as const;

  const run = async (what: "save" | "send" | "discard", act: () => Promise<void>, done?: string) => {
    setBusy(what);
    setLine(null);
    try {
      await act();
      if (done) setLine(done);
    } catch (error) {
      setLine(preparedSuggestionLine(error));
    } finally {
      setBusy(null);
    }
  };

  const name = COPY.step(s.number);
  const place = { badge: s.number === null ? null : s.number, name };
  return (
    <div data-testid="prepared-suggestion" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section aria-label="Where it will appear" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <p style={text("body", t.text)}>{COPY.where(s.build?.title ?? null)}</p>
        {s.build && s.item ? (
          <p style={text("body", t.text2)}>
            <PageLink to={pieceAddress(s.build.slug, { kind: "node", id: s.nodeId }) ?? "/builds"} style={link}>{name}</PageLink>
          </p>
        ) : null}
        <p style={text("meta", t.label)}>
          {COPY.preparedBy(p.preparedBy)} {PROPOSAL_COPY.revision(p.revision)}.{open ? ` ${COPY.expires(preparedWhen(p.expiresAt))}` : null}
        </p>
      </section>

      {!open ? (
        <p role="status" style={text("body", t.text)}>
          {p.status === "posted" ? COPY.sent : p.status === "discarded" ? COPY.discardedState : COPY.expiredState}{" "}
          {p.status === "posted" && s.commentId && s.build ? <PageLink to={`/b2/${s.build.slug}#comment-${s.commentId}`} style={link}>{COPY.open}</PageLink> : null}
        </p>
      ) : null}

      <section aria-label={COPY.difference} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 style={text("heading", t.text)}>{COPY.difference}</h2>
        {s.replacesMost ? <p style={text("body", t.text)}>{COPY.most}</p> : null}
        {s.item?.versions?.kind === "three" ? <p style={text("body", t.text2)}>{COPY.changedSince}</p> : null}
        {s.item ? (
          <div style={{ boxSizing: "border-box", padding: phone ? 8 : 16, borderRadius: r.card, background: t.module, ...(phone ? { height: "min(70vh, 560px)", display: "flex" } : { maxHeight: 720, display: "flex" }) }}>
            {phone ? <VersionsInTabs item={s.item} place={place} phone live /> : <VersionsBeside item={s.item} live names={t.label} />}
          </div>
        ) : (
          <p style={text("body", t.text2)}>{COPY.gone}</p>
        )}
      </section>

      {s.already.length ? (
        <section aria-label={COPY.already} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={text("heading", t.text)}>{COPY.already}</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 16 }}>
            {s.already.map(({ item, handle, used }) => (
              <li key={item.id} data-testid="suggested-already" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <p style={text("meta", t.label)}>{COPY.by(handle, used)}</p>
                {item.comment.body ? <p style={text("body", t.text, { whiteSpace: "pre-wrap", overflowWrap: "anywhere" })}>{item.comment.body}</p> : null}
                <div style={{ maxHeight: 240, overflowY: "auto" }} tabIndex={0} role="group" aria-label={COPY.by(handle, used)}>
                  <MarkedText words={item.suggested.words} style={text("body", t.text2)} />
                  {item.suggested.facts ? <MarkedText words={item.suggested.facts} style={text("meta", t.text2)} /> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {open ? (
        <>
          <Field id="prepared-reason" label={COPY.reason} value={reason} onChange={setReason} max={SUGGESTION_REASON_MAX} rows={4} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <Button variant="primary" size={size} disabled={busy !== null || changed || secret || !s.item} onClick={() => void run("send", onSend)}>
                {busy === "send" ? COPY.sending : COPY.send}
              </Button>
              {changed ? (
                <Button variant="secondary" size={size} disabled={busy !== null || secret || reason.trim().length === 0} onClick={() => void run("save", () => onSave(reason.trim()), PROPOSAL_COPY.saved)}>
                  {PROPOSAL_COPY.save}
                </Button>
              ) : null}
              <Button variant="ghost" size={size} disabled={busy !== null} onClick={() => void run("discard", onDiscard)}>
                {PROPOSAL_COPY.discard}
              </Button>
            </div>
            <p role="status" aria-live="polite" style={text("meta", t.text2, { minHeight: 16 })}>
              {secret ? COPY.secret : (line ?? (changed ? COPY.changedFirst : ""))}
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
}
