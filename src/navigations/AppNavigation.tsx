import React, {useEffect, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {ScrollView, StatusBar, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {
  createStaticNavigation,
  NavigatorScreenParams,
} from '@react-navigation/native';
import ChallengeScreen from '../screens/ChallengeScreen';
import BottomTabNavigation, {BottomTabParamList} from './BottomTabNavigation';
import SettingScreen from '../screens/SettingScreen';
import AuthScreen from '../screens/AuthScreen';
import TermsOfServiceScreen from '../screens/TermsOfServiceScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';
import AccountSettingsScreen from '../screens/AccountSettingsScreen';
import ProfileEditScreen from '../screens/ProfileEditScreen';
import SetsSetupScreen from '../screens/SetsSetupScreen';
import WorkoutScreen from '../screens/WorkoutScreen';
import ProgramTableScreen from '../screens/ProgramTableScreen';
import StreakScreen from '../screens/StreakScreen';
import WorkoutReminderScreen from '../screens/WorkoutReminderScreen';
import AchievementsScreen from '../screens/AchievementsScreen';
import EventDetailScreen from '../screens/EventDetailScreen';
import {WorkoutPlan} from '../domain/workoutSession';
import {useSession} from '../hooks/useSession';
import {Button} from '../components/ui/Button';
import {Icon} from '../components/ui/Icon';
import {Text} from '../components/ui/Text';
import {color, space} from '../theme';
import StreakRuntime from '../components/features/streak/StreakRuntime';
import {useEnsureProfile} from '../hooks/useEnsureProfile';
import {navigationRef} from './navigationRef';
import {trackScreen} from '../analytics';
import {IndeterminateBar} from '../components/ui/feedback/IndeterminateBar';
import {signInAsGuest} from '../remote/guest';
import {StartupConsent} from '../components/features/ads/StartupConsent';

const AppStack = createNativeStackNavigator({
  initialRouteName: 'Tabs',
  screenOptions: {
    headerTitleAlign: 'center',
    headerBackButtonDisplayMode: 'minimal',
    headerTintColor: color.text,
    contentStyle: {
      backgroundColor: color.bg,
    },
    headerShown: false,
  },
  screens: {
    Tabs: {
      screen: BottomTabNavigation,
    },
    Challenge: ChallengeScreen,
    SetsSetup: SetsSetupScreen,
    Workout: WorkoutScreen,
    ProgramTable: ProgramTableScreen,
    Streak: StreakScreen,
    Achievements: AchievementsScreen,
    EventDetail: EventDetailScreen,
    Setting: SettingScreen,
    TermsOfService: TermsOfServiceScreen,
    PrivacyPolicy: PrivacyPolicyScreen,
    Leaderboard: LeaderboardScreen,
    AccountSettings: AccountSettingsScreen,
    Login: AuthScreen,
    ProfileEdit: ProfileEditScreen,
    WorkoutReminder: WorkoutReminderScreen,
  },
});

const AppNavigation = createStaticNavigation(AppStack);

const trackCurrentScreen = () => trackScreen(navigationRef.getCurrentRoute()?.name);

type GuestStatus = 'idle' | 'signing' | 'failed';

/**
 * 로그인하지 않은 사람에게 익명(게스트) 계정을 자동으로 만들어 준다 (App Store 5.1.1(v)).
 * 첫 실행·로그아웃 뒤에도 로그인 화면 없이 바로 홈으로 간다. 로그인은 설정의 '로그인' 화면에서 한다.
 */
const useGuestSession = (isLoggedIn: boolean, loading: boolean) => {
  const [status, setStatus] = useState<GuestStatus>('idle');
  useEffect(() => {
    if (loading || isLoggedIn || status !== 'idle') {
      return;
    }
    setStatus('signing');
    signInAsGuest()
      .then(() => setStatus('idle'))
      .catch(error => {
        console.warn('게스트 계정 만들기 실패:', error);
        setStatus('failed');
      });
  }, [isLoggedIn, loading, status]);
  return {failed: status === 'failed', retry: () => setStatus('idle')};
};

/**
 * 앱이 켜진 채로 다른 계정이 되면(게스트가 '이미 가입된 계정'으로 로그인 등) 앞 계정의 캐시를 버리고 다시 받는다.
 * 쿼리 키 대부분에 계정이 없어, 그대로 두면 앞 계정의 기록·프로필이 보인다. 같은 계정의 토큰 갱신·연결은 건너뛴다.
 */
const useResetCacheOnUserChange = (userId: string | null) => {
  const queryClient = useQueryClient();
  const previous = useRef(userId);
  useEffect(() => {
    if (previous.current && userId && previous.current !== userId) {
      queryClient.resetQueries();
    }
    if (userId) {
      previous.current = userId;
    }
  }, [userId, queryClient]);
};

// 조건부 네비게이션 컴포넌트
const ConditionalNavigation = () => {
  const {bottom} = useSafeAreaInsets();
  const {isLoggedIn, loading, user} = useSession();
  useResetCacheOnUserChange(user?.id ?? null);
  const guest = useGuestSession(isLoggedIn, loading);
  const {
    ready: profileReady,
    loading: profileLoading,
    retry: retryProfile,
  } = useEnsureProfile();

  // 한 번 준비된 뒤에는 재확인이 있어도 네비게이터를 유지한다
  // (스플래시로 바뀌면 스택 전체가 언마운트되어 운동 중 화면이 날아간다)
  if (((loading || profileLoading) && !profileReady) || (!isLoggedIn && !guest.failed)) {
    return (
      <View style={styles.splashContainer}>
        <View style={styles.brand}>
          <Text weight={800} style={styles.wordmark}>
            PUSH{' '}
            <Text color="active" weight={800} style={styles.wordmark}>
              ON
            </Text>
          </Text>
          <Text variant="label" color="textMuted">
            바닥에 폰 하나, 개수는 앱이 세요
          </Text>
        </View>
        <View
          style={[styles.loading, {bottom: bottom + space[48]}]}
          accessibilityRole="progressbar">
          <IndeterminateBar width={160} />
          <Text variant="caption" color="textMuted">
            앱 데이터를 불러오고 있어요
          </Text>
        </View>
      </View>
    );
  }

  if (!isLoggedIn) {
    // 게스트 계정을 만들지 못했다 (오프라인 등). 다시 시도하거나 바로 로그인할 수 있다
    return <AuthScreen onRetryGuest={guest.retry} />;
  }

  if (!profileReady) {
    // 프로필 자동 생성 실패 (네트워크 등). 온보딩 화면은 없어졌으므로 재시도만 제공한다
    return (
      <ScrollView
        style={styles.profileError}
        contentContainerStyle={styles.profileErrorContent}>
        <View style={styles.profileErrorIcon}>
          <Icon name="user-round-x" size={32} color="alert" />
        </View>
        <Text weight={800} style={styles.profileErrorTitle}>
          프로필을 준비하지 못했어요
        </Text>
        <Text variant="label" color="textMuted" style={styles.profileErrorBody}>
          인터넷 연결을 확인하고 다시 시도해 주세요.{'\n'}로그인은 그대로
          유지돼요.
        </Text>
        <View style={styles.retryButton}>
          <Button
            variant="primary"
            title="다시 시도"
            icon="rotate-cw"
            onPress={retryProfile}
          />
        </View>
      </ScrollView>
    );
  }

  // 보관 중인 운동 재전송은 로그인된 동안에만 돈다
  return (
    <>
      <AppNavigation
        ref={navigationRef}
        onReady={trackCurrentScreen}
        onStateChange={trackCurrentScreen}
      />
      <StreakRuntime />
      <StartupConsent />
    </>
  );
};

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.bg,
  },
  brand: {alignItems: 'center', gap: space[8], paddingHorizontal: space[24]},
  wordmark: {fontSize: 52, lineHeight: 64, textAlign: 'center'},
  loading: {position: 'absolute', alignItems: 'center', gap: space[12]},
  profileError: {flex: 1, backgroundColor: color.bg},
  profileErrorContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: space[24],
  },
  profileErrorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.alert + '24',
    marginBottom: space[20],
  },
  profileErrorTitle: {fontSize: 20, lineHeight: 28, textAlign: 'center'},
  profileErrorBody: {textAlign: 'center', marginTop: space[8]},
  retryButton: {width: '100%', maxWidth: 329, marginTop: space[20]},
});

export type WorkoutSource =
  | {kind: 'sets'}
  | {kind: 'program'; programId: string};

export type AppStackParamList = {
  Tabs: NavigatorScreenParams<BottomTabParamList>;
  Challenge: {purpose?: 'program-test'} | undefined;
  SetsSetup: undefined;
  Workout: {plan: WorkoutPlan; source: WorkoutSource};
  ProgramTable: undefined;
  Streak: undefined;
  Achievements: undefined;
  EventDetail: {eventId: string};
  Setting: undefined;
  TermsOfService: undefined;
  PrivacyPolicy: undefined;
  Leaderboard: undefined;
  AccountSettings: undefined;
  Login: undefined;
  ProfileEdit: undefined;
  WorkoutReminder: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends AppStackParamList {}
  }
}

export default function RootNavigation() {
  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor={color.bg} />
      <ConditionalNavigation />
    </>
  );
}
