import * as ImageManipulator from "expo-image-manipulator";

// What gets sent to be read: 1024 px on the long side is enough to tell food
// apart, and the photo's size is most of what a scan costs. Saving it again
// as a JPEG also drops its location and other details. The scan-ref function
// refuses anything over 1100 px.
const LONG_SIDE = 1024;
const QUALITY = 0.7;

export type Shot = { uri: string; width?: number; height?: number };

const shrink = (uri: string, width = LONG_SIDE + 1, height = 0) =>
  ImageManipulator.manipulateAsync(
    uri,
    Math.max(width, height) <= LONG_SIDE ? [] : [{ resize: height > width ? { height: LONG_SIDE } : { width: LONG_SIDE } }],
    { compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );

/** The photo as base64, ready to send. */
export async function preparePhoto(shot: Shot): Promise<string> {
  let out = await shrink(shot.uri, shot.width, shot.height);
  // A sideways photo can come with its width and height swapped: go by what
  // came out.
  if (Math.max(out.width, out.height) > LONG_SIDE) out = await shrink(out.uri, out.width, out.height);
  if (!out.base64) throw new Error("No photo data");
  return out.base64.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
}
