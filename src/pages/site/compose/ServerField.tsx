/* RT-04 Part 1: "Which server", in Add a tool. One field. Empty, it holds the tool's own server ("Higgsfield's own ·
   mcp.higgsfield.ai", with the tool's mark); a link, npm package or repo typed over it is another server. Its line under it says so.

   `own.said` false (an older tool that never said which) shows no answer, only what to type. */

import { useId, useState } from "react";

import { ModelMark } from "@/components/brand/ModelMark";
import { maskSecrets } from "@/lib/build/mcpConfig";
import { CUSTOM_LINK_MAX } from "@/lib/build/customEntry";
import { size, space } from "@/lib/theme/space";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { TOOL_DIALOG_COPY } from "./AddToolDialog";
import { ELLIPSIS, FieldInput, Hint } from "./modalRecipes";
import { text } from "./refinedStyles";

export interface ServerFieldProps {
  id: string;
  phone: boolean;
  /** The tool's own server; null when it has none. */
  own: { tool: string; label: string; said: boolean } | null;
  link: string;
  onLink: (link: string) => void;
}

export function ServerField({ id, phone, own, link, onLink }: ServerFieldProps) {
  const says = useId();
  const [typing, setTyping] = useState(false);
  const showsOwn = Boolean(own?.said) && !link && !typing;
  return (
    <>
      <span style={{ position: "relative", display: "block", minWidth: 0 }}>
        <FieldInput
          id={id}
          phone={phone}
          value={link}
          maxLength={CUSTOM_LINK_MAX}
          autoComplete="off"
          placeholder={showsOwn ? undefined : TOOL_DIALOG_COPY.serverLink}
          aria-describedby={own?.said ? says : undefined}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          onChange={(event) => onLink(maskSecrets(event.target.value))}
        />
        {own?.said ? (
          <span
            id={says}
            data-testid="own-server"
            hidden={!showsOwn}
            style={{ position: "absolute", inset: 0, display: showsOwn ? "flex" : "none", alignItems: "center", gap: space[2], padding: `0 ${space[3]}px`, minHeight: phone ? size.touch : size.control, pointerEvents: "none", boxSizing: "border-box", ...text(textStep.meta, 400, t.text) }}
          >
            <ModelMark tool={own.tool} size={16} />
            <span style={{ minWidth: 0, ...ELLIPSIS }}>{own.label}</span>
          </span>
        ) : null}
      </span>
      {own ? <Hint>{TOOL_DIALOG_COPY.anotherByLink}</Hint> : null}
    </>
  );
}

export default ServerField;
