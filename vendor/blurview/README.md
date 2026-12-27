# BlurView 3.1.0

A copy of [Dimezis/BlurView](https://github.com/Dimezis/BlurView) (`version-3.1.0`, commit `15c9e3f`,
Apache 2.0, see `LICENSE.md`), which expo-blur uses on Android. It's only published on JitPack, which
turned Expo's build machines away (429) and failed every Android build.

`plugins/withLocalBlurView.js` builds this copy in its place. The code is unchanged; only the manifest and
`build.gradle` are ours.

**When expo-blur updates:** its `android/build.gradle` names the BlurView version. If that isn't 3.1.0
anymore, `npx expo prebuild` stops and says so: replace `src/` with that version's `library/src`.
