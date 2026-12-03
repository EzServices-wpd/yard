/** Every user-visible word of the stock-change note, in one spot so the wording can be swapped without touching logic.
 * Approved by Ezra at 11:44 AM ET on Dec 3, relayed by YARD Chief: "Switched to {stock}", "Added"/"Removed" labels
 * (e.g. "Added: Rail"), and the count line (e.g. "16 → 10 parts"). "Undo" and "Dismiss" are existing strings, unchanged. */
export const STOCK_CHANGE_TEXT = {
  switched: (stock: string) => `Switched to ${stock}`,
  added: "Added",
  removed: "Removed",
  parts: "parts",
  undo: "Undo",
  dismiss: "Dismiss",
};
