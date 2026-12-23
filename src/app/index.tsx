import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';

export default function IndexScreen() {
  const { save, isLoading: gameLoading } = useGame();

  if (gameLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7F7F5' }}>
        <ActivityIndicator size="large" color="#C82829" />
      </View>
    );
  }
  if (save?.needsCharacterCreation) return <Redirect href="/(app)/character-create" />;
  return <Redirect href="/(app)/home" />;
}
