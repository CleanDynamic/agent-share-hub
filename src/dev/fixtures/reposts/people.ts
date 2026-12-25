// RP-00: the people of the reposts sample community (design/reference/reposts/README.md, "Sample data"). All of it is made up.

/** A row of `profiles`, as the posts' author embed reads it. */
export interface PersonRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_private: boolean;
}

const person = (n: number, username: string, display_name: string): PersonRow => ({
  id: `a1000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  username,
  display_name,
  avatar_url: null,
  is_private: false,
});

/** The builder of the inheritance tax calculator. */
export const AMARA = person(1, "amara", "Amara Bennett");
export const TOM = person(2, "tom", "Tom Okafor");
export const PRIYA = person(3, "priya", "Priya Shah");
export const ANA = person(4, "ana", "Ana Reyes");
/** The reader. The id is the member the walks sign in as (`MEMBER.id` in e2e/pagestate/network.ts, which reads files and so can't be imported here; the fixture test keeps the two together). */
export const KIT: PersonRow = { ...person(5, "kit", "Kit Ward"), id: "00000000-0000-4000-8000-00000000beef" };
export const MAYA = person(6, "maya", "Maya Chen");
export const LEE = person(7, "lee", "Lee Park");

export const PEOPLE: readonly PersonRow[] = [AMARA, TOM, PRIYA, ANA, KIT, MAYA, LEE];

/** Whom Kit follows. Not Maya: Maya's request reaches Kit because Lee passes it on. */
export const KIT_FOLLOWS: readonly PersonRow[] = [AMARA, TOM, PRIYA, ANA, LEE];
