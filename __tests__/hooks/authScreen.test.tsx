import React from 'react';
import {NavigationContext} from '@react-navigation/native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import AuthScreen from '../../src/screens/AuthScreen';
import {SocialLoginButtons} from '../../src/components/features/account/SocialLoginButtons';
import {ScreenHeader} from '../../src/components/ui/ScreenHeader';

jest.mock('@react-navigation/native', () => ({
  NavigationContext: require('react').createContext(undefined),
}));
jest.mock('../../src/components/features/account/SocialLoginButtons', () => ({
  SocialLoginButtons: () => null,
}));
jest.mock('../../src/components/features/achievements/LevelEmblem', () => ({LevelEmblem: () => null}));
jest.mock('../../src/components/ui/Icon', () => ({Icon: () => null}));
jest.mock('../../src/hooks/useAchievements', () => ({useAchievements: () => ({data: null})}));
jest.mock('../../src/components/ui/feedback/ToastProvider', () => ({
  useToast: () => ({show: jest.fn()}),
}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: 'SafeAreaView'}));

const render = async (element: React.ReactElement) => {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(element);
  });
  return renderer.root;
};

// static 내비게이션은 화면에 route 만 넘기고 navigation prop 은 넘기지 않는다 (1.9.0 (4) 심사 거절 원인)
it('스택 화면으로 열리면 로그인 성공 뒤 이전 화면으로 돌아간다', async () => {
  const navigation = {goBack: jest.fn(), canGoBack: () => true, navigate: jest.fn()};
  const root = await render(
    <NavigationContext.Provider value={navigation as never}>
      <AuthScreen />
    </NavigationContext.Provider>,
  );

  expect(root.findAllByType(ScreenHeader)).toHaveLength(1);
  await act(async () => root.findByType(SocialLoginButtons).props.onSignedIn());
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
});

it('내비게이션 밖(게스트 계정을 못 만든 첫 화면)에서도 그려진다', async () => {
  const root = await render(<AuthScreen onRetryGuest={jest.fn()} />);

  expect(root.findAllByType(ScreenHeader)).toHaveLength(0);
  await act(async () => root.findByType(SocialLoginButtons).props.onSignedIn());
});
