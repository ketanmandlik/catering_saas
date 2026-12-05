import { colors } from '@caterly/ui-tokens';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from './auth/session';
import { BusinessesScreen, JoinScreen, LoginScreen, RegisterScreen, SetupScreen, type Routes } from './screens/auth';
import { AssignedEventsScreen, BookingScreen, CalendarScreen } from './screens/bookings';
import { BusinessProfileScreen, CustomersScreen, MenuScreen, StaffScreen } from './screens/catalog';
import { InquiriesScreen, InquiryScreen } from './screens/inquiries';
import { HomeScreen, SettingsScreen, TeamScreen } from './screens/workspace';
import { Button, Heading, Problem, Screen, Spinner, useReduceMotion } from './ui';

const Stack = createNativeStackNavigator<Routes>();
const queries = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30000 } } });
const theme = { ...DefaultTheme, colors: {
  ...DefaultTheme.colors, background: colors.background, primary: colors.primary,
  card: colors.background, text: colors.textPrimary, border: colors.border,
} };

function Navigation() {
  const session = useSession();
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  if (session.starting) return <Screen standalone><Heading>Caterly</Heading><Spinner /></Screen>;
  if (session.startupError) return <Screen standalone>
    <Problem error={session.startupError} />
    <Button label={t('retry')} action={() => { void session.recover(); }} />
  </Screen>;

  const scope = session.profile?.activeTenant?.id;
  return <NavigationContainer theme={theme}>
    <Stack.Navigator screenOptions={{ headerBackTitle: t('back'), headerStyle: { backgroundColor: colors.primaryHover }, headerShadowVisible: false, headerTintColor: colors.ivory, headerTitleStyle: { fontWeight: '600' }, animation: reduceMotion ? 'none' : 'default' }}>
      {!session.profile ? <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Caterly' }} /> :
        <Stack.Group navigationKey={scope ?? 'setup'}>
          {scope ? <>
            <Stack.Screen name="Home" component={HomeScreen} options={{ title: t('home') }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: t('more') }} />
            <Stack.Screen name="Businesses" component={BusinessesScreen} options={{ title: t('business') }} />
            <Stack.Screen name="Team" component={TeamScreen} options={{ title: t('team') }} />
            <Stack.Screen name="BusinessProfile" component={BusinessProfileScreen} options={{ title: t('businessProfile') }} />
            <Stack.Screen name="Customers" component={CustomersScreen} options={{ title: t('customerList') }} />
            <Stack.Screen name="Menu" component={MenuScreen} options={{ title: t('menu') }} />
            <Stack.Screen name="Staff" component={StaffScreen} options={{ title: t('staffList') }} />
            <Stack.Screen name="Inquiries" component={InquiriesScreen} options={{ title: t('inquiries') }} />
            <Stack.Screen name="Inquiry" component={InquiryScreen} options={{ title: t('inquiry') }} />
            <Stack.Screen name="Calendar" component={CalendarScreen} options={{ title: t('calendar') }} />
            <Stack.Screen name="Booking" component={BookingScreen} options={{ title: t('booking') }} />
            <Stack.Screen name="Assigned" component={AssignedEventsScreen} options={{ title: t('assignedEvents') }} />
          </> : <Stack.Screen name="Setup" component={SetupScreen} options={{ title: t('onboarding') }} />}
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: t('register') }} />
          <Stack.Screen name="Join" component={JoinScreen} options={{ title: t('join') }} />
        </Stack.Group>}
    </Stack.Navigator>
  </NavigationContainer>;
}

export default function App() {
  return <SafeAreaProvider>
    <StatusBar barStyle="light-content" backgroundColor={colors.primaryHover} />
    <QueryClientProvider client={queries}>
      <SessionProvider><Navigation /></SessionProvider>
    </QueryClientProvider>
  </SafeAreaProvider>;
}
