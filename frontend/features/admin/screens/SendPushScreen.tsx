import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react-native";
import { Text } from "@/frontend/components/ui/Text";
import { AppText, Button, Card, ChipSelect, ConfirmSheet, Screen, TextField, Toast, type ToastState } from "@/frontend/components/ui";
import { colors } from "@/frontend/constants/theme";
import {
  getPushAudience,
  getSentPushes,
  NoPushPhonesError,
  PUSH_BODY_MAX,
  PUSH_TITLE_MAX,
  PushAlreadySentError,
  sendAdminPush,
  type PushDraft,
  type PushScreen,
} from "@/api/adminPush";
import { AdminHeader } from "../components/AdminHeader";
import { FieldLabel, InlineError } from "../components/AdminUi";

const SCREEN_OPTIONS: { id: PushScreen; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "price_watch", label: "Price Watch" },
  { id: "discover", label: "Discover" },
  { id: "meal_planner", label: "Meal Planner" },
];

const audienceKey = ["admin", "pushAudience"] as const;
const historyKey = ["admin", "sentPushes"] as const;

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-PH")} ${n === 1 ? one : many}`;
const phonesLabel = (n: number) => count(n, "phone", "phones");
const sentWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function CharCount({ length, max }: { length: number; max: number }) {
  return (
    <Text className="mt-1 text-right font-inter-regular text-small text-ink-subtle">
      {length}/{max}
    </Text>
  );
}

// Admin > Send Notification: write a one-off push, send it to your own phone
// to check it, then to everyone with notifications on. It can't be taken
// back, so "Send to everyone" waits for a test of exactly this message
// (unless this account has no phone to test on) and asks once more.
export default function SendPushScreen() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [screen, setScreen] = useState<PushScreen>("home");
  // The message last sent as a test: editing anything asks for a new one.
  const [testedKey, setTestedKey] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = (message: string, tone: ToastState["tone"] = "success") => setToast({ id: Date.now(), message, tone });

  const audience = useQuery({ queryKey: audienceKey, queryFn: getPushAudience, staleTime: 0 });
  const history = useQuery({ queryKey: historyKey, queryFn: getSentPushes, staleTime: 0 });

  const draft: PushDraft = { title: title.trim(), body: body.trim(), screen };
  const draftKey = JSON.stringify(draft);
  const complete = !!draft.title && !!draft.body;
  const canTest = audience.data?.ownPhones !== 0;
  const tested = testedKey === draftKey;

  const send = useMutation({
    mutationFn: ({ message, everyone }: { message: PushDraft; everyone: boolean }) => sendAdminPush(message, everyone),
    onSuccess: (phones, { message, everyone }) => {
      if (everyone) {
        setTitle("");
        setBody("");
        setTestedKey(null);
        showToast(`Sent to ${phonesLabel(phones)}`);
      } else {
        setTestedKey(JSON.stringify(message));
        showToast(`Test sent to your ${phones === 1 ? "phone" : `${phones} phones`}`);
      }
    },
    onError: (error, { everyone }) => {
      if (error instanceof PushAlreadySentError) showToast("This message already went out to everyone today.", "error");
      else if (error instanceof NoPushPhonesError)
        showToast(everyone ? "Nobody has notifications on yet." : "Turn on notifications in Settings first.", "error");
      // The connection may have dropped after it was sent, so don't say it wasn't.
      else showToast(everyone ? "Couldn't confirm it was sent. Check Sent below before trying again." : "The test didn't go through. Please try again.", "error");
    },
    onSettled: (_data, _error, { everyone }) => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: audienceKey });
      if (everyone) void queryClient.invalidateQueries({ queryKey: historyKey });
    },
  });
  const sendingTest = send.isPending && !send.variables.everyone;
  const sendingAll = send.isPending && send.variables.everyone;

  const reach = audience.data ? `${count(audience.data.people, "person", "people")} on ${phonesLabel(audience.data.phones)}` : null;

  return (
    <Screen padded={false}>
      <AdminHeader title="Send Notification" subtitle={reach ? `reaches ${count(audience.data!.people, "person", "people")}` : undefined} />
      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ paddingBottom: 40, gap: 20 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View>
          <TextField
            label="Title"
            labelPosition="outside"
            placeholder="Media Noche na sa Thursday"
            value={title}
            onChangeText={setTitle}
            maxLength={PUSH_TITLE_MAX}
            editable={!send.isPending}
          />
          <CharCount length={title.length} max={PUSH_TITLE_MAX} />
        </View>
        <View>
          <TextField
            label="Message"
            labelPosition="outside"
            placeholder="What should people know?"
            value={body}
            onChangeText={setBody}
            maxLength={PUSH_BODY_MAX}
            multiline
            editable={!send.isPending}
          />
          <CharCount length={body.length} max={PUSH_BODY_MAX} />
        </View>

        <View className="gap-3">
          <FieldLabel hint="Where a tap on the notification lands.">Opens</FieldLabel>
          <ChipSelect
            options={SCREEN_OPTIONS}
            mode="single"
            required
            value={[screen]}
            onChange={([next]) => !send.isPending && setScreen(next as PushScreen)}
          />
        </View>

        <View className="gap-3">
          <FieldLabel>Preview</FieldLabel>
          <Card variant="outlined">
            <View className="flex-row gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary">
                <BellRing color={colors.white} size={20} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-body text-ink-emphasis">{draft.title || "Title"}</Text>
                <Text className="font-inter-regular text-body text-ink">{draft.body || "Your message shows here."}</Text>
              </View>
            </View>
          </Card>
        </View>

        <View className="gap-3">
          <Text className="font-inter-regular text-small text-ink-subtle">
            {canTest
              ? "Send a test first. Changing the message needs a new test."
              : "This account has no phone with notifications on, so there's no test. Turn them on in Settings to get one."}
          </Text>
          {canTest && (
            <Button
              label={tested ? "Send another test" : "Send a test to me"}
              variant="outline"
              celebrate={false}
              loading={sendingTest}
              disabled={!complete || send.isPending}
              onPress={() => send.mutate({ message: draft, everyone: false })}
            />
          )}
          <Button
            label="Send to everyone"
            celebrate={false}
            disabled={!complete || !audience.data || (canTest && !tested) || send.isPending}
            onPress={() => setConfirming(true)}
          />
          {audience.isError && <InlineError>Couldn't check who this reaches. Go back and open this page again.</InlineError>}
        </View>

        <View className="mt-4 gap-3">
          <AppText variant="sectionTitle" dot>
            Sent
          </AppText>
          {history.isError ? (
            <InlineError>Couldn't load what was sent.</InlineError>
          ) : history.data?.length === 0 ? (
            <Text className="font-inter-regular text-body text-ink-subtle">Nothing sent from here yet.</Text>
          ) : (
            history.data?.map((push) => (
              <Card key={push.id} variant="outlined">
                <Text className="font-inter-semibold text-body text-ink-emphasis">{push.title}</Text>
                <Text className="font-inter-regular text-body text-ink">{push.body}</Text>
                <Text className="mt-2 font-inter-regular text-small text-ink-subtle">
                  {sentWhen(push.sentAt)} · {phonesLabel(push.phones)}
                </Text>
              </Card>
            ))
          )}
        </View>
      </ScrollView>

      <ConfirmSheet
        visible={confirming}
        title="Send to everyone?"
        body={`“${draft.title}” goes to ${reach ?? "everyone with notifications on"}. You can't take it back.`}
        confirmLabel="Send"
        tone="primary"
        busy={sendingAll}
        onCancel={() => setConfirming(false)}
        onConfirm={() => send.mutate({ message: draft, everyone: true })}
      />
      <Toast toast={toast} onHide={() => setToast(null)} />
    </Screen>
  );
}
