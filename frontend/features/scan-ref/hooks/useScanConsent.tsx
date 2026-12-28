import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ConfirmSheet } from "@/frontend/components/ui";

const STORAGE_KEY = "anoulam.scanConsent";
const AFTER_SHEET_MS = 300;

// Before the first photo leaves the phone: who reads it, and a yes to that
// (the App Store asks for one before sharing with another company's AI).
// Asked once per phone.
export function useScanConsent() {
  const agreed = useRef(false);
  const next = useRef<(() => void) | null>(null);
  const said = useRef(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v) agreed.current = true;
      })
      .catch(() => {});
  }, []);

  /** Runs `then` once they've agreed: right away if they already had. */
  const ask = (then: () => void) => {
    if (agreed.current) return then();
    next.current = then;
    said.current = false;
    setOpen(true);
  };

  const sheet = (
    <ConfirmSheet
      visible={open}
      title="Before your first scan"
      body="We send your photo to OpenAI, whose AI spots the food in it. AnoUlam doesn't keep the photo. Best to leave people and private things out of the shot."
      confirmLabel="Okay, scan my ref"
      cancelLabel="Not now"
      tone="primary"
      onCancel={() => setOpen(false)}
      onConfirm={() => {
        said.current = true;
        agreed.current = true;
        AsyncStorage.setItem(STORAGE_KEY, new Date().toISOString()).catch(() => {});
        setOpen(false);
      }}
      // Once it's really gone: a photo picker opened over a closing sheet goes
      // down with it, and never answers.
      onClosed={() => {
        const run = said.current ? next.current : null;
        next.current = null;
        if (run) setTimeout(run, AFTER_SHEET_MS);
      }}
    />
  );
  return { ask, sheet };
}
