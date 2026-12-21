import { ASPECTS, cleanStyling, COMPOSITIONS, CONTENT_TYPES, DEFAULT_ASPECT, FIDELITY, isOneOf, PLACEMENT_MODES, RIBBONS, TEXT_MODES, TEXT_POSITIONS } from "./content";
import type { FormatSettings } from "./repo";
import { getMannequin } from "./repo";

/** Validate a format's locked settings (anything unknown falls back to a safe default). */
export function cleanFormatSettings(v: unknown, businessId: number, exampleOk: (id: number) => boolean): FormatSettings {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const ex = (o.extras && typeof o.extras === "object" ? o.extras : {}) as Record<string, unknown>;
  const st = cleanStyling(o.styling);
  delete st.wear; // product-specific – never part of a format
  delete st.patterns;
  const mid = Number(o.mannequin_id) || null;
  const eid = Number(o.example_id) || null;
  void businessId;
  return {
    content_type: isOneOf(CONTENT_TYPES, o.content_type) ? String(o.content_type) : CONTENT_TYPES[0].id,
    aspect: isOneOf(ASPECTS, o.aspect) ? String(o.aspect) : DEFAULT_ASPECT,
    composition: isOneOf(COMPOSITIONS, o.composition) ? String(o.composition) : "auto",
    text_mode: isOneOf(TEXT_MODES, o.text_mode) ? String(o.text_mode) : "system",
    text_position: isOneOf(TEXT_POSITIONS, o.text_position) ? String(o.text_position) : "ust",
    logo_mode: isOneOf(PLACEMENT_MODES, o.logo_mode) ? String(o.logo_mode) : "none",
    contact_mode: isOneOf(PLACEMENT_MODES, o.contact_mode) ? String(o.contact_mode) : "none",
    extras: {
      ...(typeof ex.ribbon === "string" && (RIBBONS as readonly string[]).includes(ex.ribbon) && ex.ribbon ? { ribbon: ex.ribbon } : {}),
      ...(ex.frame === true ? { frame: true } : {}),
    },
    mannequin_id: mid && getMannequin(mid) ? mid : null,
    styling: mid ? st : {},
    extra_story: o.extra_story === true,
    example_id: eid && exampleOk(eid) ? eid : null,
  };
}

export function cleanFidelity(v: unknown) {
  return FIDELITY.some((f) => f.id === v) ? String(v) : "guided";
}
