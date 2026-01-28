import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import CreatePlanScreen from "@/screens/CreatePlanScreen";
import TimelineScreen from "@/screens/TimelineScreen";
import ActivityModal from "@/screens/ActivityModal";
import ShareModal from "@/screens/ShareModal";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import type { RootStackParamList } from "@/types/navigation";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const screenOptions = useScreenOptions();

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="CreatePlan"
        component={CreatePlanScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Timeline"
        component={TimelineScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ActivityModal"
        component={ActivityModal}
        options={{
          presentation: "modal",
          headerTitle: "Activity",
        }}
      />
      <Stack.Screen
        name="ShareModal"
        component={ShareModal}
        options={{
          presentation: "modal",
          headerTitle: "Share Plan",
        }}
      />
    </Stack.Navigator>
  );
}
