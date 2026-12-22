import { useState, useRef, useEffect, useCallback } from "react";
import { ReferenceList } from "@/components/references/ReferenceList";
import { Textarea } from "@/components/ui/textarea";
import { findPeople, type PersonRow } from "@/lib/references/search";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
  className?: string;
}

export function MentionInput({ value, onChange, placeholder, maxLength, rows = 3, className = "" }: Props) {
  const [results, setResults] = useState<PersonRow[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionStart, setMentionStart] = useState<number>(-1);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const searchProfiles = useCallback(async (query: string) => {
    if (query.length < 2) { setResults([]); setShowDropdown(false); return; }
    const filtered = await findPeople(query);
    setResults(filtered);
    setShowDropdown(filtered.length > 0);
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    let newVal = e.target.value;
    if (maxLength && newVal.length > maxLength) newVal = newVal.slice(0, maxLength);
    onChange(newVal);

    // Detect @mention
    const cursor = e.target.selectionStart ?? newVal.length;
    const textBeforeCursor = newVal.slice(0, cursor);
    const atMatch = textBeforeCursor.match(/@([a-zA-Z0-9_]*)$/);
    if (atMatch) {
      setMentionStart(cursor - atMatch[0].length);
      setMentionQuery(atMatch[1]);
      if (atMatch[1].length >= 2) {
        searchProfiles(atMatch[1]);
      } else {
        setShowDropdown(false);
      }
    } else {
      setShowDropdown(false);
      setMentionStart(-1);
    }
  }

  function selectUser(user: PersonRow) {
    if (mentionStart < 0) return;
    const before = value.slice(0, mentionStart);
    const cursor = textareaRef.current?.selectionStart ?? value.length;
    const after = value.slice(cursor);
    const inserted = `@${user.username} `;
    const newValue = before + inserted + after;
    onChange(maxLength ? newValue.slice(0, maxLength) : newValue);
    setShowDropdown(false);
    setMentionStart(-1);

    // Refocus
    setTimeout(() => {
      const ta = textareaRef.current;
      if (ta) {
        const pos = before.length + inserted.length;
        ta.focus();
        ta.setSelectionRange(pos, pos);
      }
    }, 0);
  }

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className={`bg-background border-border rounded-xl text-sm resize-none ${className}`}
      />
      {showDropdown && (
        <div ref={dropdownRef}>
          <ReferenceList
            rows={results.map((user) => ({ id: user.id, name: user.display_name || user.username, detail: `@${user.username}`, mark: (user.display_name || user.username || "?")[0].toUpperCase(), picture: user.avatar_url }))}
            onPick={(index) => selectUser(results[index])}
          />
        </div>
      )}
    </div>
  );
}
