import { Image } from "react-native";
import { Avatar } from "@/frontend/components/ui";
import { isOfficialUser } from "../official";

// A person's avatar, or the app's logo for the official AnoUlam account.
export function UserAvatar({
  userId,
  name,
  imageUri,
  size,
}: {
  userId: string | null | undefined;
  name: string;
  imageUri?: string | null;
  size: number;
}) {
  if (isOfficialUser(userId)) {
    return (
      <Image
        source={require("@/assets/icon.png")}
        className="rounded-full border border-web-divider"
        style={{ width: size, height: size }}
      />
    );
  }
  return <Avatar name={name} imageUri={imageUri ?? undefined} size={size} />;
}
