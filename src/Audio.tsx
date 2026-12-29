import AsyncStorage from '@react-native-async-storage/async-storage';
import Slider from '@react-native-community/slider';
import { Asset } from 'expo-asset';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, Switch, Text, View } from 'react-native';

const files = {
  bgm: require('../assets/audio/bgm.mp3'),
  tap: require('../assets/audio/tap.mp3'),
  reveal: require('../assets/audio/reveal.mp3'),
};
const key = 'crossroads.sound.v1';
type Effect = 'tap' | 'reveal';
type Channel = 'music' | 'effects';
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
    interruptionMode: 'mixWithOthers',
    shouldPlayInBackground: false,
  }).catch(() => {});
  const bgm = createAudioPlayer(files.bgm);
  const effects = { tap: createAudioPlayer(files.tap), reveal: createAudioPlayer(files.reveal) };
  bgm.loop = true;
  return {
    unlock() {},
    update(music, volume) {
      bgm.volume = music;
      if (!music) bgm.pause();
      else if (!bgm.playing) bgm.play();
      for (const player of Object.values(effects)) {
        player.volume = volume;
        if (!volume) player.pause();
      }
    },
    play(name) {
      const player = effects[name];
      if (player.volume > 0) {
        void player.seekTo(0).catch(() => {});
        player.play();
      }
    },
    dispose() {
      for (const player of [bgm, ...Object.values(effects)]) player.release();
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
  const playing: Partial<Record<keyof typeof files, AudioBufferSourceNode>> = {};
  let unlocked = false;

  function start(name: keyof typeof files) {
    const gain = name === 'bgm' ? music : effects;
    if (!unlocked || !gain.gain.value || !clips[name]) return;
    if (name === 'bgm' && playing.bgm) return;
    playing[name]?.stop();
    const source = context.createBufferSource();
    source.buffer = clips[name];
    source.loop = name === 'bgm';
    source.connect(gain);
    playing[name] = source;
    source.start();
  }

  async function load(name: keyof typeof files) {
    const uri = Asset.fromModule(files[name]).uri;
    const response = await fetch(uri, { signal: controller.signal });
    if (!response.ok) return;
    clips[name] = await context.decodeAudioData(await response.arrayBuffer());
    if (name === 'bgm' && !controller.signal.aborted) start(name);
  }
  for (const name of ['tap', 'reveal', 'bgm'] as const) void load(name).catch(() => {});

  function unlock() {
    if (context.state !== 'running') void context.resume().catch(() => {});
    unlocked = true;
    start('bgm');
  }
  document.addEventListener('click', unlock, true);
  document.addEventListener('keydown', unlock, true);
  return {
    unlock,
    play(name) {
      unlock();
      start(name);
    },
    update(bgm, volume) {
      music.gain.value = bgm;
      effects.gain.value = volume;
      if (bgm) start('bgm');
      else {
        playing.bgm?.stop();
        delete playing.bgm;
      }
      if (!volume) {
        playing.tap?.stop();
        playing.reveal?.stop();
      }
    },
    dispose() {
      document.removeEventListener('click', unlock, true);
      document.removeEventListener('keydown', unlock, true);
      controller.abort();
      void context.close().catch(() => {});
    },
  };
}

type Controls = Pick<Playback, 'play' | 'unlock'> & {
  settings: Settings;
  change: (channel: Channel, patch: Partial<Settings[Channel]>, persist: boolean) => void;
};
const Sound = createContext<Controls | null>(null);
export function useSound() {
  return useContext(Sound)!;
}

export function AudioProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(defaults);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const player = useRef<Playback | null>(null);
  const edited = useRef(false);

  useEffect(() => {
    let mounted = true;
    const listener = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    if (Platform.OS !== 'web') player.current = nativeAudio();
    else if (typeof AudioContext !== 'undefined') player.current = webAudio();
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!raw || !mounted || edited.current) return;
        const saved = JSON.parse(raw);
        for (const channel of ['music', 'effects']) {
          const item = saved?.[channel];
          if (
            typeof item?.enabled !== 'boolean' ||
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
    player.current?.update(volume('music'), volume('effects'));
  }, [settings, active]);

  function change(channel: Channel, patch: Partial<Settings[Channel]>, persist: boolean) {
    edited.current = true;
    player.current?.unlock();
    const next = { ...settings, [channel]: { ...settings[channel], ...patch } };
    setSettings(next);
    if (persist) void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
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
      {(['music', 'effects'] as const).map((channel) => {
        const label = channel === 'music' ? '背景音乐' : '交互音效';
        const { enabled, volume } = settings[channel];
        return (
          <View key={channel}>
            <View style={styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text style={styles.level}>{volume}%</Text>
              <Switch
                accessibilityLabel={label}
                value={enabled}
                trackColor={{ true: '#e75336', false: '#c6ab93' }}
                onValueChange={(value) => change(channel, { enabled: value }, true)}
              />
            </View>
            <Slider
              accessibilityLabel={label + '音量'}
              style={styles.track}
              minimumValue={0}
              maximumValue={100}
              value={volume}
              step={1}
              thumbTintColor="#e75336"
              minimumTrackTintColor="#e75336"
              maximumTrackTintColor="#e4cbab"
              onValueChange={(value) => change(channel, { volume: Math.round(value) }, false)}
              onSlidingComplete={(value) => {
                change(channel, { volume: Math.round(value) }, true);
                if (channel === 'effects' && enabled && value > 0) play('tap');
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#ffedc2', borderRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 10 },
  label: { fontWeight: '700', color: '#522c1a', fontSize: 18, flex: 1 },
  level: { fontSize: 17, color: '#73432c', fontVariant: ['tabular-nums'] },
  track: { width: '100%', height: 40 },
});
