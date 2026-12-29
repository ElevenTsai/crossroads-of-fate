import { AudioProvider } from '../Audio';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { ZCOOLKuaiLe_400Regular } from '@expo-google-fonts/zcool-kuaile';
import { Store } from '../state';
export default function Layout() {
  const [loaded, error] = useFonts({ Play: ZCOOLKuaiLe_400Regular });
  if (!loaded && !error) return null;
  return (
    <Store>
      <AudioProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#f9eed7' } }}
        />
      </AudioProvider>
    </Store>
  );
}
