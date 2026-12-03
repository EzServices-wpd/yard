/** Every user-visible word of the stock-change note, in one spot so the wording can be swapped without touching logic.
 * PLACEHOLDERS until Ezra approves them. "Undo" and the "Dismiss" aria-label already exist in the app. */
export const STOCK_CHANGE_TEXT = {
  switched: (stock: string) => `Switched to ${stock}`,
  added: "Added",
  removed: "Removed",
  parts: "parts",
  undo: "Undo",
  dismiss: "Dismiss",
};
