import { Stack } from 'expo-router';
import { TutorialProvider } from '@/ctx/TutorialContext';

export default function AppLayout() {
  return (
    <TutorialProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="home" />
        <Stack.Screen name="character-create" />
        <Stack.Screen name="subordinates" />
        <Stack.Screen name="police" />
        <Stack.Screen name="tasks" />
        <Stack.Screen name="factions" />
        <Stack.Screen name="events" />
        <Stack.Screen name="promotion" />
        <Stack.Screen name="departments" />
        <Stack.Screen name="dept-detail" />
        <Stack.Screen name="family" />
        <Stack.Screen name="recruit" />
        <Stack.Screen name="finance" />
        <Stack.Screen name="governing-areas" />
        <Stack.Screen name="construction" />
        <Stack.Screen name="livelihood" />
        <Stack.Screen name="meeting" />
        <Stack.Screen name="secretary" />
        <Stack.Screen name="leadership" />
        <Stack.Screen name="monthly-report" />
        <Stack.Screen name="enterprise-list" />
        <Stack.Screen name="fiscal" />
        <Stack.Screen name="annual-report" />
        <Stack.Screen name="ministry" />
        <Stack.Screen name="vice-premier" />
        <Stack.Screen name="exchange-officer" />
        <Stack.Screen name="concurrent-posts" />
        <Stack.Screen name="national-leaders" />
        <Stack.Screen name="military" />
        <Stack.Screen name="science-tech" />
        <Stack.Screen name="discipline-inspection" />
        <Stack.Screen name="national-center" />
        <Stack.Screen name="premier-office" />
        <Stack.Screen name="wiki" />
        <Stack.Screen name="career-history" />
        <Stack.Screen name="monument" />
        <Stack.Screen name="anti-corruption" />
        <Stack.Screen name="public-survey" />
        <Stack.Screen name="policy-research" />
        <Stack.Screen name="petition-center" />
        <Stack.Screen name="governance-actions" />
        <Stack.Screen name="public-opinion" />
        <Stack.Screen name="special-campaign" />
        <Stack.Screen name="changelog" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="satisfaction" />
      </Stack>
    </TutorialProvider>
  );
}
