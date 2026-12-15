import React, {useRef, useState} from 'react';
import {ActivityIndicator, Platform, StyleSheet, View} from 'react-native';
import {Pressable} from '../../ui/Pressable';
import {track} from '../../../analytics';
import {CircleAlert, Info} from 'lucide-react-native';
// 소셜 로그인 로고는 각 사의 브랜드 정책 때문에 디자인 시안 대신 기존 로고를 쓴다
// (apple.svg·kakao.svg 는 Font Awesome Free 5 아이콘, CC BY 4.0)
import AppleLogo from '../../../assets/svgs/apple.svg';
import KakaoLogo from '../../../assets/svgs/kakao.svg';
import GoogleLogo from '../../../assets/svgs/google.svg';
import {useAuth, type SignInResult} from '../../../hooks/useAuth';
import {color, layout, radius, space} from '../../../theme';
import type {Provider} from '../../../types/auth';
import {Text} from '../../ui/Text';
import {ConfirmDialog} from '../../ui/feedback/ConfirmDialog';

const buttons = [
  {provider: 'apple', name: 'Apple', title: 'Apple로 계속하기', logo: AppleLogo, logoColor: '#000000'},
  {provider: 'kakao', name: '카카오', title: '카카오로 계속하기', logo: KakaoLogo, logoColor: '#000000'},
  {provider: 'google', name: 'Google', title: 'Google로 계속하기', logo: GoogleLogo, logoColor: undefined},
] as const;

interface SocialLoginButtonsProps {
  /** 로그인(게스트면 연결)에 성공했을 때. 이미 가입된 계정으로 바꿔 로그인한 경우도 포함 */
  onSignedIn: () => void;
}

/**
 * Apple·카카오·Google 로그인 버튼 묶음. 로그인 화면과 운동 뒤 로그인 권유 화면이 같이 쓴다.
 * 게스트면 지금 계정에 연결하고(기록 유지), 그 소셜 계정이 이미 가입돼 있으면 확인 뒤 그 계정으로 로그인한다.
 */
export function SocialLoginButtons({onSignedIn}: SocialLoginButtonsProps) {
  const {signInWithProvider, isLoading} = useAuth();
  const [activeProvider, setActiveProvider] = useState<Provider | null>(null);
  const [hasError, setHasError] = useState(false);
  const [googleUnavailable, setGoogleUnavailable] = useState(false);
  // 연결하려던 소셜 계정이 이미 다른 계정에 쓰이는 경우의 이어서 로그인
  const [exists, setExists] = useState<Extract<SignInResult, {status: 'exists'}> | null>(null);
  const existsProvider = useRef<Provider | null>(null);
  const signingIn = useRef(false);

  const handleSignIn = async (provider: Provider) => {
    if (signingIn.current) {
      return;
    }
    signingIn.current = true;
    setActiveProvider(provider);
    setHasError(false);

    try {
      const result = await signInWithProvider(provider);
      track('login_finished', {provider, result: result.status});
      if (result.status === 'success') {
        onSignedIn();
      } else if (result.status === 'exists') {
        existsProvider.current = provider;
        setExists(result);
      } else if (result.status === 'failed') {
        if (result.reason === 'play-services-unavailable') {
          setGoogleUnavailable(true);
        } else {
          setHasError(true);
        }
      }
    } finally {
      signingIn.current = false;
      setActiveProvider(null);
    }
  };

  const continueWithExisting = async () => {
    const pending = exists;
    const provider = existsProvider.current;
    setExists(null);
    if (!pending) {
      return;
    }
    try {
      await pending.continueSignIn();
      track('login_finished', {provider: provider ?? 'unknown', result: 'success'});
      onSignedIn();
    } catch (error) {
      console.error('기존 계정 로그인 실패:', error);
      setHasError(true);
    }
  };

  return (
    <View style={styles.buttons}>
      {googleUnavailable && (
        <View accessibilityRole="alert" style={[styles.notice, styles.warning]}>
          <Info size={16} color={color.record} accessible={false} />
          <Text variant="caption" style={styles.noticeText}>
            이 기기에서는 Google 로그인을 쓸 수 없어요. 카카오로 계속해 주세요
          </Text>
        </View>
      )}
      {hasError && (
        <View accessibilityRole="alert" style={[styles.notice, styles.error]}>
          <CircleAlert size={16} color={color.alert} accessible={false} />
          <Text variant="caption" style={styles.noticeText}>
            로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요
          </Text>
        </View>
      )}
      {buttons.map(({provider, name, title, logo: Logo, logoColor}) => {
        if (provider === 'apple' && Platform.OS !== 'ios') {
          return null;
        }
        const busy = provider === activeProvider;
        const disabled = activeProvider !== null || isLoading || (provider === 'google' && googleUnavailable);
        const tint = provider === 'google' ? 'text' : 'onAccent';

        return (
          <Pressable
            trackName={`로그인: ${provider}`}
            key={provider}
            accessibilityRole="button"
            accessibilityState={{disabled, busy}}
            disabled={disabled}
            onPress={() => handleSignIn(provider)}
            style={({pressed}) => [styles.button, styles[provider], (pressed || (disabled && !busy)) && styles.dimmed]}>
            {busy ? (
              <ActivityIndicator size="small" color={color[tint]} />
            ) : (
              <Logo width={20} height={20} color={logoColor} />
            )}
            <Text color={tint} weight={700}>
              {busy ? `${name}로 로그인 중…` : title}
            </Text>
          </Pressable>
        );
      })}
      <ConfirmDialog
        visible={exists !== null}
        title="이미 가입된 계정이에요"
        message="그 계정으로 로그인하면 그 계정의 기록이 보여요. 로그인 없이 쌓은 지금 기록은 옮겨지지 않고, 다시 볼 수 없어요."
        confirmLabel="그 계정으로 로그인"
        cancelLabel="취소"
        onConfirm={continueWithExisting}
        onCancel={() => setExists(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: {gap: 10},
  button: {
    minHeight: layout.primaryButtonHeight,
    paddingHorizontal: space[12],
    paddingVertical: space[8],
    borderRadius: radius.m,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
  },
  apple: {backgroundColor: color.onBrand},
  kakao: {backgroundColor: '#FEE500'},
  google: {backgroundColor: color.surface2, borderColor: color.border, borderWidth: 1},
  dimmed: {opacity: 0.4},
  notice: {flexDirection: 'row', alignItems: 'center', gap: space[8], borderRadius: radius.m, padding: space[12]},
  noticeText: {flex: 1},
  warning: {backgroundColor: `${color.record}1F`},
  error: {backgroundColor: `${color.alert}1F`},
});
