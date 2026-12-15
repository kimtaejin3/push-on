import React, {useContext} from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Pressable} from '../components/ui/Pressable';
import {NavigationContext} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {SocialLoginButtons} from '../components/features/account/SocialLoginButtons';
import {Text} from '../components/ui/Text';
import {Button} from '../components/ui/Button';
import {ScreenHeader} from '../components/ui/ScreenHeader';
import {useToast} from '../components/ui/feedback/ToastProvider';
import {useAchievements} from '../hooks/useAchievements';
import {LevelEmblem} from '../components/features/achievements/LevelEmblem';
import {color, layout, radius, space} from '../theme';

interface AuthScreenProps {
  /** 게스트 계정을 못 만들어 이 화면이 앱 첫 화면으로 뜬 경우(오프라인 등) 다시 시도 */
  onRetryGuest?: () => void;
}

/**
 * 로그인 화면. 두 가지로 쓰인다.
 * - 스택의 'Login' 화면: 게스트가 Apple·카카오·Google 을 연결해 기록을 계정에 보관한다.
 * - 앱 첫 화면: 게스트 계정을 만들지 못했을 때(오프라인) 다시 시도하거나 바로 로그인한다.
 */
export default function AuthScreen({onRetryGuest}: AuthScreenProps) {
  // static 내비게이션은 navigation prop 을 넘기지 않는다. 앱 첫 화면으로 쓰일 때는 내비게이션 밖이라
  // useNavigation 은 던지므로 컨텍스트를 직접 읽는다 (밖이면 undefined)
  const navigation = useContext(NavigationContext);
  const toast = useToast();
  const isRoute = navigation !== undefined;
  const {data: achievements} = useAchievements();
  const kept = achievements && achievements.input.totalReps > 0 ? achievements : null;

  const finish = () => {
    if (navigation?.canGoBack()) {
      navigation.goBack();
      toast.show('로그인했어요. 이제 기록이 계정에 안전하게 보관돼요');
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      {isRoute && <ScreenHeader title="로그인" onBack={() => navigation.goBack()} />}
      <ScrollView contentContainerStyle={styles.content}>
        {isRoute ? (
          <View style={styles.hero}>
            <Text variant="title">로그인하고 기록 보관하기</Text>
            <Text variant="label" weight={500} color="textMuted" style={styles.subtitle}>
              지금까지의 운동 기록이 그대로 계정에 이어져요.{'\n'}앱을 지우거나 폰을
              바꿔도 로그인하면 다시 볼 수 있어요.
            </Text>
            {kept && (
              <View style={styles.kept} accessibilityLabel={`보관할 기록: 레벨 ${kept.level.level}, 누적 ${kept.input.totalReps}개, 운동한 날 ${kept.input.workoutDays}일, 배지 ${kept.earnedCount}개`}>
                <LevelEmblem level={kept.level.level} size={48} />
                <View style={styles.keptText}>
                  <Text weight={800}>
                    Lv.{kept.level.level} {kept.level.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    누적 {kept.input.totalReps.toLocaleString()}개 · {kept.input.workoutDays}일 운동 · 배지{' '}
                    {kept.earnedCount}개
                  </Text>
                </View>
                <View style={styles.keptBadge}>
                  <Text variant="caption" weight={800} color="record">
                    그대로 이어져요
                  </Text>
                </View>
              </View>
            )}
          </View>
        ) : (
        <View style={styles.hero}>
          <View style={styles.wordmark} accessibilityLabel="PushOn" accessible>
            <Text numeric weight={800} style={styles.brand}>
              PUSH
            </Text>
            <Text numeric weight={800} color="active" style={styles.brand}>
              ON
            </Text>
          </View>
          <Text numeric weight={900} color="active" style={styles.heroNumber}>
            100
          </Text>
          <Text variant="title">6주 뒤, 쉬지 않고 100개</Text>
          <Text
            variant="label"
            weight={500}
            color="textMuted"
            style={styles.subtitle}>
            PT 받으러 헬스장 가기 전에,{'\n'}
            100개 먼저 만들고 가세요.
          </Text>
          {onRetryGuest && (
            <View style={styles.guest}>
              <Text variant="label" color="textMuted">
                인터넷 연결을 확인한 뒤 로그인 없이 시작할 수 있어요
              </Text>
              <Button variant="secondary" title="로그인 없이 시작하기" onPress={onRetryGuest} />
            </View>
          )}
        </View>
        )}

        <SocialLoginButtons onSignedIn={finish} />

        <View style={styles.footer}>
          <Text variant="caption" color="textMuted">
            계속하면 아래 내용에 동의하게 돼요
          </Text>
          {navigation ? (
            <View style={styles.links}>
              <Pressable trackName="이용약관" accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate('TermsOfService')}>
                <Text variant="caption" weight={600} style={styles.link}>
                  이용약관
                </Text>
              </Pressable>
              <Text variant="caption" color="textMuted">
                ·
              </Text>
              <Pressable trackName="개인정보 처리방침" accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate('PrivacyPolicy')}>
                <Text variant="caption" weight={600} style={styles.link}>
                  개인정보 처리방침
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text variant="caption" weight={600}>
              이용약관 · 개인정보 처리방침
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: color.bg},
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: space[12],
    gap: space[20],
  },
  hero: {flexGrow: 1, justifyContent: 'center', paddingVertical: space[16]},
  wordmark: {flexDirection: 'row', alignItems: 'center', gap: space[8]},
  brand: {fontSize: 28, lineHeight: 34},
  heroNumber: {fontSize: 168, lineHeight: 174},
  subtitle: {marginTop: space[12], lineHeight: 22},
  guest: {marginTop: space[24], gap: space[12]},
  footer: {alignItems: 'center', gap: space[4]},
  links: {flexDirection: 'row', alignItems: 'center', gap: 6},
  link: {textDecorationLine: 'underline'},
  kept: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    marginTop: space[24],
    padding: space[16],
    borderRadius: radius.l,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.activeSoft,
  },
  keptText: {flex: 1, gap: 2},
  keptBadge: {
    paddingHorizontal: space[8],
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: '#FFB0201F',
  },
});
