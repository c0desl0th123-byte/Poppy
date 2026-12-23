// One audio mode for the whole app. Podcasts keep playing when the screen
// locks or the app is in the background (the app declares the iOS "audio"
// background mode), and lock-screen controls need exclusive playback.
export const APP_AUDIO_MODE = {
  playsInSilentMode: true,
  shouldPlayInBackground: true,
  interruptionMode: "doNotMix",
};

export function lockScreenMetadata(channel, episode) {
  return {
    title: episode?.trackName || "Podcast episode",
    artist: channel?.collectionName || channel?.artistName || "Poppy",
    artworkUrl:
      episode?.artworkUrl600 ||
      channel?.artworkUrl600 ||
      episode?.artworkUrl160 ||
      episode?.artworkUrl100 ||
      undefined,
  };
}
