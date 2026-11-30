import {signInAsGuest} from '../../src/remote/guest';
import {supabase} from '../../src/lib/supabase';

jest.mock('@env', () => ({SUPABASE_URL: 'https://example.supabase.co', SUPABASE_ANON_KEY: 'anon'}), {
  virtual: true,
});
jest.mock('../../src/lib/supabase', () => ({
  supabase: {auth: {getSession: jest.fn(), signInAnonymously: jest.fn()}},
}));

const getSession = supabase.auth.getSession as jest.Mock;
const signInAnonymously = supabase.auth.signInAnonymously as jest.Mock;

describe('remote/guest signInAsGuest', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInAnonymously.mockResolvedValue({error: null});
  });

  it('저장된 세션이 없으면 익명 계정을 만든다', async () => {
    getSession.mockResolvedValue({data: {session: null}, error: null});
    await signInAsGuest();
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('세션이 살아 있으면 새로 만들지 않는다', async () => {
    getSession.mockResolvedValue({data: {session: {user: {id: 'u1'}}}, error: null});
    await signInAsGuest();
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it('저장된 세션 갱신이 실패하면(오프라인) 새 계정으로 덮어쓰지 않고 던진다', async () => {
    const offline = new Error('network');
    getSession.mockResolvedValue({data: {session: null}, error: offline});
    await expect(signInAsGuest()).rejects.toBe(offline);
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it('익명 로그인이 실패하면 던진다', async () => {
    getSession.mockResolvedValue({data: {session: null}, error: null});
    const failure = new Error('disabled');
    signInAnonymously.mockResolvedValue({error: failure});
    await expect(signInAsGuest()).rejects.toBe(failure);
  });
});
