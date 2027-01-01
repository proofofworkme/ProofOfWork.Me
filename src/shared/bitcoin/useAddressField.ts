import { useCallback, useState } from "react";
import { addressesInSmallLetters } from "./typedAddress.mjs";

/** The text a field shows for what was just typed or pasted into it. The cursor stays where it is. */
export function typedAddresses(typed: string) {
  const text = addressesInSmallLetters(typed);
  const field = document.activeElement;
  if (text !== typed && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value === typed) {
    // React would write the changed text itself, and that moves the cursor to the end of the field.
    const { selectionStart, selectionEnd } = field;
    field.value = text;
    field.setSelectionRange(selectionStart, selectionEnd);
  }
  return text;
}

/** State of a field that takes addresses. */
export function useAddressField(): [string, (text: string) => void] {
  const [text, setText] = useState("");
  return [text, useCallback((typed: string) => setText(typedAddresses(typed)), [])];
}
