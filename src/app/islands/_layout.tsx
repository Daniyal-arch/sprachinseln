import { Stack } from 'expo-router';

export const unstable_settings = {
  // Opening an island from another tab still puts the island list under it, so "back" works.
  initialRouteName: 'index',
};

export default function IslandsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Islands' }} />
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
