import { AppSwitch } from "./AppSwitch";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import { Asset } from "expo-asset";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";

const files = {
  meowThink: require("../assets/audio/meow-think.mp3"),
  meowWave: require("../assets/audio/meow-wave.mp3"),
  meowWash: require("../assets/audio/meow-wash.mp3"),
  meowRice: require("../assets/audio/meow-rice.mp3"),

  bgm: require("../assets/audio/bgm.mp3"),
  block: require("../assets/audio/block.mp3"),
  open: require("../assets/audio/open.mp3"),
  roll: require("../assets/audio/roll.mp3"),
  depart: require("../assets/audio/depart.mp3"),
  paper: require("../assets/audio/paper.mp3"),
  save: require("../assets/audio/save.mp3"),
  shuffle: require("../assets/audio/shuffle.mp3"),
  tap: require("../assets/audio/tap.mp3"),
  reveal: require("../assets/audio/reveal.mp3"),
};
const key = "crossroads.sound.v1";
type Clip = keyof typeof files;
export type Effect = Exclude<Clip, "bgm">;
const clipsToLoad = Object.keys(files) as Clip[];
type Channel = "music" | "effects";
type Settings = Record<Channel, { enabled: boolean; volume: number }>;
const defaults: Settings = {
  music: { enabled: false, volume: 35 },
  effects: { enabled: true, volume: 60 },
};

type Playback = {
  update: (music: number, effects: number) => void;
  unlock: () => void;
  play: (name: Effect) => void;
  dispose: () => void;
};

function nativeAudio(): Playback {
  void setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: "mixWithOthers",
    shouldPlayInBackground: false,
  }).catch(() => {});
  const bgm = createAudioPlayer(files.bgm);
  const effects = new Map<Effect, ReturnType<typeof createAudioPlayer>>();
  for (const name of clipsToLoad) {
    if (name !== "bgm") effects.set(name, createAudioPlayer(files[name]));
  }
  // Only one foreground cue should be audible, even when skipping the draw.
  let current: ReturnType<typeof createAudioPlayer> | undefined;
  let generation = 0;
  bgm.loop = true;
  return {
    unlock() {},
    update(music, volume) {
      bgm.volume = music;
      if (!music) bgm.pause();
      else if (!bgm.playing) bgm.play();
      if (!volume) generation++;
      for (const player of effects.values()) {
        player.volume = volume;
        if (!volume) player.pause();
      }
    },
    play(name) {
      const player = effects.get(name);
      if (!player || !player.volume) return;
      const request = ++generation;
      current?.pause();
      current = player;
      if (player.currentTime === 0) player.play();
      else
        void player
          .seekTo(0)
          .then(() => {
            if (generation === request) player.play();
          })
          .catch(() => {});
    },
    dispose() {
      generation++;
      for (const player of [bgm, ...effects.values()]) player.release();
    },
  };
}

// Safari on iPhone ignores HTMLMediaElement.volume. Use two independent gain nodes.
function webAudio(): Playback {
  const context = new AudioContext();
  const music = context.createGain();
  const effects = context.createGain();
  music.connect(context.destination);
  effects.connect(context.destination);
  const controller = new AbortController();
  const clips: Partial<Record<keyof typeof files, AudioBuffer>> = {};
  const playing: Partial<Record<"music" | "effects", AudioBufferSourceNode>> =
    {};
  let unlocked = false;

  function start(name: keyof typeof files) {
    const gain = name === "bgm" ? music : effects;
    if (!unlocked || !gain.gain.value || !clips[name]) return;
    if (name === "bgm" && playing.music) return;
    const channel = name === "bgm" ? "music" : "effects";
    playing[channel]?.stop();
    const source = context.createBufferSource();
    source.buffer = clips[name];
    source.loop = name === "bgm";
    source.connect(gain);
    playing[channel] = source;
    source.start();
  }

  async function load(name: keyof typeof files) {
    const uri = Asset.fromModule(files[name]).uri;
    const response = await fetch(uri, { signal: controller.signal });
    if (!response.ok) return;
    clips[name] = await context.decodeAudioData(await response.arrayBuffer());
    if (name === "bgm" && !controller.signal.aborted) start(name);
  }
  for (const name of clipsToLoad) void load(name).catch(() => {});

  function unlock() {
    if (context.state !== "running") void context.resume().catch(() => {});
    unlocked = true;
    start("bgm");
  }
  document.addEventListener("click", unlock, true);
  document.addEventListener("keydown", unlock, true);
  return {
    unlock,
    play(name) {
      unlock();
      start(name);
    },
    update(bgm, volume) {
      music.gain.value = bgm;
      effects.gain.value = volume;
      if (bgm) start("bgm");
      else {
        playing.music?.stop();
        delete playing.music;
      }
      if (!volume) {
        playing.effects?.stop();
        delete playing.effects;
      }
    },
    dispose() {
      document.removeEventListener("click", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      controller.abort();
      void context.close().catch(() => {});
    },
  };
}

type Controls = Pick<Playback, "play" | "unlock"> & {
  settings: Settings;
  change: (
    channel: Channel,
    patch: Partial<Settings[Channel]>,
    persist: boolean,
  ) => void;
};
const Sound = createContext<Controls | null>(null);
export function useSound() {
  return useContext(Sound)!;
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(defaults);
  const [active, setActive] = useState(AppState.currentState === "active");
  const player = useRef<Playback | null>(null);
  const edited = useRef(false);
  const preview = useRef(false);

  useEffect(() => {
    let mounted = true;
    const listener = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    if (Platform.OS !== "web") player.current = nativeAudio();
    else if (typeof AudioContext !== "undefined") player.current = webAudio();
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!raw || !mounted || edited.current) return;
        const saved = JSON.parse(raw);
        for (const channel of ["music", "effects"]) {
          const item = saved?.[channel];
          if (
            typeof item?.enabled !== "boolean" ||
            !Number.isInteger(item.volume) ||
            item.volume < 0 ||
            item.volume > 100
          )
            return;
        }
        setSettings(saved);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      listener.remove();
      player.current?.dispose();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    const volume = (channel: Channel) =>
      active && settings[channel].enabled ? settings[channel].volume / 100 : 0;
    player.current?.update(volume("music"), volume("effects"));
    if (preview.current && volume("effects")) player.current?.play("save");
    preview.current = false;
  }, [settings, active]);

  function change(
    channel: Channel,
    patch: Partial<Settings[Channel]>,
    persist: boolean,
  ) {
    edited.current = true;
    player.current?.unlock();
    preview.current = channel === "effects" && patch.enabled === true;
    const next = { ...settings, [channel]: { ...settings[channel], ...patch } };
    setSettings(next);
    if (persist)
      void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  }
  return (
    <Sound.Provider
      value={{
        settings,
        change,
        unlock: () => player.current?.unlock(),
        play: (name) => player.current?.play(name),
      }}
    >
      {children}
    </Sound.Provider>
  );
}

export function SoundSettings() {
  const { settings, change, play } = useSound();
  return (
    <View style={styles.card}>
      {(["music", "effects"] as const).map((channel) => {
        const label = channel === "music" ? "背景音乐" : "交互音效";
        const { enabled, volume } = settings[channel];
        return (
          <View key={channel}>
            <View style={styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.level}>{volume}%</Text>
              <AppSwitch
                accessibilityLabel={label}
                value={enabled}
                onValueChange={(value) => {
                  change(channel, { enabled: value }, true);
                }}
              />
            </View>
            <Slider
              accessibilityLabel={label + "音量"}
              style={styles.track}
              minimumValue={0}
              maximumValue={100}
              value={volume}
              step={1}
              thumbTintColor="#e75336"
              minimumTrackTintColor="#e75336"
              maximumTrackTintColor="#e4cbab"
              onValueChange={(value) =>
                change(channel, { volume: Math.round(value) }, false)
              }
              onSlidingComplete={(value) => {
                change(channel, { volume: Math.round(value) }, true);
                if (channel === "effects" && enabled && value > 0) play("tap");
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#ffedc2",
    borderRadius: 20,
  },
  row: { flexDirection: "row", alignItems: "center", minHeight: 40, gap: 10 },
  label: { fontFamily: "Play", color: "#522c1a", fontSize: 18, flex: 1 },
  level: { fontSize: 17, color: "#73432c", fontVariant: ["tabular-nums"] },
  track: { width: "100%", height: 40 },
});
