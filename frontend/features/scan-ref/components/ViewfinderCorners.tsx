import { View } from "react-native";

const CORNERS = [
  { place: "left-4 top-4 rounded-tl-xl", white: "border-l-2 border-t-2", locked: "border-l-4 border-t-4" },
  { place: "right-4 top-4 rounded-tr-xl", white: "border-r-2 border-t-2", locked: "border-r-4 border-t-4" },
  { place: "bottom-4 left-4 rounded-bl-xl", white: "border-b-2 border-l-2", locked: "border-b-4 border-l-4" },
  { place: "bottom-4 right-4 rounded-br-xl", white: "border-b-2 border-r-2", locked: "border-b-4 border-r-4" },
];

/** The camera frame's four corners, over whatever they're placed in.
 *  `locked`: thick and green, the ref fills the frame. */
export function ViewfinderCorners({ locked = false }: { locked?: boolean }) {
  return CORNERS.map((c) => (
    <View key={c.place} className={`absolute h-9 w-9 ${c.place} ${locked ? `border-trend-down ${c.locked}` : `border-white ${c.white}`}`} />
  ));
}
