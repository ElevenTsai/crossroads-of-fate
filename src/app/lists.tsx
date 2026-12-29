import { pool } from '../engine';
import Lists from '../Lists';
import { useGame } from '../state';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
export default function Manage() {
  const { data, list, change, journal, toggleRoad } = useGame();
  return (
    <SafeAreaView
      style={{
        flex: 1,
        width: '100%',
        maxWidth: 760,
        alignSelf: 'center',
        backgroundColor: '#fffaeb',
      }}
    >
      <Lists
        lists={data.lists}
        activeId={data.activeId}
        blocked={journal.round.blocked}
        available={pool(list, journal.history, journal.round).length}
        onToggleRoad={toggleRoad}
        onChange={change}
        onClose={() => router.dismissTo('/')}
      />
    </SafeAreaView>
  );
}
