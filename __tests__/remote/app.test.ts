import {Platform} from 'react-native';
import {getLatestAppVersion} from '../../src/remote/app';
import {supabase} from '../../src/lib/supabase';

jest.mock('../../src/lib/supabase', () => ({supabase: {from: jest.fn()}}));
const mockFrom = supabase.from as jest.Mock;

let select: jest.Mock;
let or: jest.Mock;
let order: jest.Mock;
let limit: jest.Mock;
let maybeSingle: jest.Mock;

const mockResult = (result: {data: unknown; error: unknown}) => {
  maybeSingle = jest.fn().mockResolvedValue(result);
  limit = jest.fn(() => ({maybeSingle}));
  order = jest.fn(() => ({limit}));
  or = jest.fn(() => ({order}));
  select = jest.fn(() => ({or}));
  mockFrom.mockReturnValue({select});
};

describe('remote/app', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('Android 에서는 app_versions 에서 android 또는 NULL 최신 1행을 조회한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const row = {
      version: '1.9.3',
      force_update: false,
      release_notes: '안드로이드 업데이트',
    };
    mockResult({data: row, error: null});

    await expect(getLatestAppVersion()).resolves.toEqual(row);
    expect(mockFrom).toHaveBeenCalledWith('app_versions');
    expect(select).toHaveBeenCalledWith('version, force_update, release_notes');
    expect(or).toHaveBeenCalledWith('platform.is.null,platform.eq.android');
    expect(order).toHaveBeenCalledWith('created_at', {ascending: false});
    expect(limit).toHaveBeenCalledWith(1);
    expect(maybeSingle).toHaveBeenCalledTimes(1);
  });

  it('iOS 에서는 app_versions_ios 에서 ios 또는 NULL 최신 1행을 조회한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const row = {
      version: '1.9.3',
      force_update: true,
      release_notes: 'iOS 업데이트',
    };
    mockResult({data: row, error: null});

    await expect(getLatestAppVersion()).resolves.toEqual(row);
    expect(mockFrom).toHaveBeenCalledWith('app_versions_ios');
    expect(select).toHaveBeenCalledWith('version, force_update, release_notes');
    expect(or).toHaveBeenCalledWith('platform.is.null,platform.eq.ios');
    expect(order).toHaveBeenCalledWith('created_at', {ascending: false});
    expect(limit).toHaveBeenCalledWith(1);
    expect(maybeSingle).toHaveBeenCalledTimes(1);
  });

  it('조회 결과가 없으면 null 을 반환한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    mockResult({data: null, error: null});

    await expect(getLatestAppVersion()).resolves.toBeNull();
  });

  it('Supabase 에러가 나면 경고를 남기고 null 을 반환한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    mockResult({data: null, error: {message: 'permission denied'}});

    await expect(getLatestAppVersion()).resolves.toBeNull();
    expect(console.warn).toHaveBeenCalled();
  });

  it('예외가 발생해도 null 을 반환한다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    mockFrom.mockImplementation(() => {
      throw new Error('network failure');
    });

    await expect(getLatestAppVersion()).resolves.toBeNull();
    expect(console.error).toHaveBeenCalled();
  });

  it('지원하지 않는 플랫폼이면 조회하지 않고 null 을 반환한다', async () => {
    await expect(getLatestAppVersion('web')).resolves.toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
