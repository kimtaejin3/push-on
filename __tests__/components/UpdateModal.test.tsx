import React from 'react';
import {Linking, Platform} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {
  UpdateModal,
  getStoreUrls,
  openStoreUpdatePage,
} from '../../src/components/common/UpdateModal';

describe('UpdateModal store links', () => {
  let openURLSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    openURLSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('iOS 스토어 URL 은 App Store 앱 스킴과 웹 폴백을 반환한다', () => {
    expect(getStoreUrls('ios')).toEqual({
      primaryUrl: 'itms-apps://apps.apple.com/app/id6838739253',
      fallbackUrl: 'https://apps.apple.com/app/id6838739253',
    });
  });

  it('Android 스토어 URL 은 Play Store 마켓 스킴과 웹 폴백을 반환한다', () => {
    expect(getStoreUrls('android')).toEqual({
      primaryUrl: 'market://details?id=com.pushupapp',
      fallbackUrl: 'https://play.google.com/store/apps/details?id=com.pushupapp',
    });
  });

  it('iOS 에서 itms-apps 열기에 성공하면 웹 폴백을 호출하지 않는다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    await openStoreUpdatePage();

    expect(openURLSpy).toHaveBeenCalledTimes(1);
    expect(openURLSpy).toHaveBeenCalledWith(
      'itms-apps://apps.apple.com/app/id6838739253',
    );
  });

  it('iOS 에서 itms-apps 열기가 실패하면 https App Store 링크로 폴백한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    openURLSpy
      .mockRejectedValueOnce(new Error('cannot open itms-apps'))
      .mockResolvedValueOnce(undefined);

    await openStoreUpdatePage();

    expect(openURLSpy).toHaveBeenNthCalledWith(
      1,
      'itms-apps://apps.apple.com/app/id6838739253',
    );
    expect(openURLSpy).toHaveBeenNthCalledWith(
      2,
      'https://apps.apple.com/app/id6838739253',
    );
  });

  it('Android 에서 market 열기가 실패하면 Play Store 웹 링크로 폴백한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    openURLSpy
      .mockRejectedValueOnce(new Error('cannot open market'))
      .mockResolvedValueOnce(undefined);

    await openStoreUpdatePage();

    expect(openURLSpy).toHaveBeenNthCalledWith(
      1,
      'market://details?id=com.pushupapp',
    );
    expect(openURLSpy).toHaveBeenNthCalledWith(
      2,
      'https://play.google.com/store/apps/details?id=com.pushupapp',
    );
  });

  it('iOS 에서 UpdateModal 업데이트 버튼을 누르면 App Store 링크를 열고 선택 업데이트는 닫는다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const onUpdate = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(
        <UpdateModal
          visible
          version="1.9.3"
          releaseNotes="새 버전 안내"
          forceUpdate={false}
          onUpdate={onUpdate}
          onDismiss={jest.fn()}
        />,
      );
    });

    const updateButton = tree.root.find(
      node => node.props.accessibilityLabel === '업데이트하기' && node.props.onPress,
    );

    await act(async () => {
      updateButton.props.onPress();
    });

    expect(openURLSpy).toHaveBeenCalledWith(
      'itms-apps://apps.apple.com/app/id6838739253',
    );
    expect(onUpdate).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
    });
  });

  it('강제 업데이트일 때는 업데이트 버튼을 눌러도 onUpdate 로 모달을 닫지 않는다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const onUpdate = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(
        <UpdateModal
          visible
          version="1.9.3"
          releaseNotes={null}
          forceUpdate
          onUpdate={onUpdate}
        />,
      );
    });

    const updateButton = tree.root.find(
      node => node.props.accessibilityLabel === '업데이트하기' && node.props.onPress,
    );

    await act(async () => {
      updateButton.props.onPress();
    });

    expect(openURLSpy).toHaveBeenCalledWith(
      'itms-apps://apps.apple.com/app/id6838739253',
    );
    expect(onUpdate).not.toHaveBeenCalled();

    await act(async () => {
      tree.unmount();
    });
  });
});
