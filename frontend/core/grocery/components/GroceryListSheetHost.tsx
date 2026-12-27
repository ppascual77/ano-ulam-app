import { useEffect, useState } from "react";
import { useGroceryTabs } from "../hooks/useGroceryTabs";
import { closeGroceryList, useGrocerySheetStore } from "../store/useGrocerySheetStore";
import { FullGroceryListSheet } from "./FullGroceryListSheet";

// The grocery list sheet opened from anywhere (openGroceryList): Home's cart
// button, a save toast's "View list". Mounted once in app/_layout.tsx. The
// lists only load while it's open (and until its close animation ends).
export function GroceryListSheetHost() {
  const open = useGrocerySheetStore((s) => s.open);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);
  if (!mounted) return null;
  return <GroceryListSheet visible={open} onClosed={() => setMounted(false)} />;
}

// The same lists as Profile's Grocery tab.
function GroceryListSheet({ visible, onClosed }: { visible: boolean; onClosed: () => void }) {
  const { tabs, defaultTab, pantry } = useGroceryTabs();
  return (
    <FullGroceryListSheet
      visible={visible}
      onClose={closeGroceryList}
      onClosed={onClosed}
      initialTab={defaultTab}
      tabs={tabs}
      pantry={pantry}
    />
  );
}
