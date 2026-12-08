import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function WordsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Words' }} />
      <Stack.Screen name="practice" options={{ title: 'Flashcards', presentation: 'modal' }} />
    </Stack>
  );
}
