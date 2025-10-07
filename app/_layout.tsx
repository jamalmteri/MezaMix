// app/_layout.js
import { Stack } from "expo-router";
import { SellerProvider } from "./../context/SellerContext.js";

export default function RootLayout() {
  return (
    <SellerProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
      </Stack>
    </SellerProvider>
  );
}