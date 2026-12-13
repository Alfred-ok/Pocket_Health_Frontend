/**
 * The four kinds of visit a patient can choose:
 *   In-person regular / In-person review  -> appointments (booked time slot)
 *   Virtual regular   / Virtual review    -> consultations (video, audio or chat)
 */
export type VisitType = "regular" | "review";
export type VisitMode = "in_person" | "virtual";

export const VISIT_TYPES: { value: VisitType; label: string; blurb: Record<VisitMode, string> }[] = [
  {
    value: "regular",
    label: "Regular",
    blurb: {
      in_person: "A new concern or first visit, seen at the provider's facility.",
      virtual: "A new concern or first consultation, done online.",
    },
  },
  {
    value: "review",
    label: "Review",
    blurb: {
      in_person: "A follow-up on an earlier visit: results, progress or treatment check.",
      virtual: "A follow-up online: results, progress or medication check.",
    },
  },
];

export const MODE_LABEL: Record<VisitMode, string> = { in_person: "In-person", virtual: "Virtual" };

export const normalizeVisitType = (v: string | null | undefined): VisitType => (v === "review" ? "review" : "regular");

/** e.g. "In-person review", "Virtual regular". */
export const visitLabel = (mode: VisitMode, type: string | null | undefined) =>
  `${MODE_LABEL[mode]} ${normalizeVisitType(type)}`;
