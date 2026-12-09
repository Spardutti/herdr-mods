/** Your earlier messages for ↑ and ↓ in the input, like a shell's history. */
export class Recall {
  back = 0;
  shown = null;

  /** Whether ↑ ↓ recall now: the input is empty or still holds what was recalled. */
  ready(text) {
    return text === "" || text === this.shown;
  }

  /** The next older message, or null when there is none. */
  up(sent) {
    if (this.back >= sent.length) return null;
    this.back += 1;
    return (this.shown = sent[sent.length - this.back]);
  }

  /** The next newer message, "" past the newest, or null when not recalling. */
  down(sent) {
    if (this.back === 0) return null;
    this.back -= 1;
    return (this.shown = this.back === 0 ? "" : sent[sent.length - this.back]);
  }

  reset() {
    this.back = 0;
    this.shown = null;
  }
}

/** The texts you sent, oldest first. */
export function sentTexts(rows) {
  return rows.filter((r) => r.kind === "user" && r.text).map((r) => r.text);
}
