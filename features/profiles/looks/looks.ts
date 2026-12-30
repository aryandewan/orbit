/** The twelve looks. Each one is a block of CSS in looks.css, nothing more. */
export const looks = [
  { id: "plain", name: "Plain", picture: false },
  { id: "night", name: "Night", picture: true },
  { id: "loud", name: "Loud", picture: false },
  { id: "letter", name: "Letter", picture: true },
  { id: "poster", name: "Poster", picture: true },
  { id: "index", name: "Index", picture: false },
  { id: "receipt", name: "Receipt", picture: true },
  { id: "stickers", name: "Stickers", picture: false },
  { id: "contactsheet", name: "Contact sheet", picture: false },
  { id: "departures", name: "Departures", picture: false },
  { id: "desktop", name: "Desktop", picture: false },
  { id: "notebook", name: "Notebook", picture: false },
] as const;

export type LookId = (typeof looks)[number]["id"];
export const lookIds = looks.map((look) => look.id) as [LookId, ...LookId[]];

/** Looks that are built around one large picture. */
export const usesPicture = (id: LookId): boolean => looks.some((look) => look.id === id && look.picture);
