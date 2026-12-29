import Lists from '../Lists';
import { useGame } from '../state';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
export default function Manage() {
  const { data, change } = useGame();
  return (
    <SafeAreaView
      style={{
        flex: 1,
        width: '100%',
        maxWidth: 550,
        alignSelf: 'center',
        backgroundColor: '#fffaeb',
      }}
    >
      <Lists
        lists={data.lists}
        activeId={data.activeId}
        onChange={change}
        onClose={() => router.dismissTo('/')}
      />
    </SafeAreaView>
  );
}
