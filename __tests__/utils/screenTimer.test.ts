import {createScreenTimer} from '../../src/analytics/screenTimer';

const setup = () => {
  let time = 0;
  const onEnter = jest.fn();
  const onLeave = jest.fn();
  const timer = createScreenTimer({onEnter, onLeave, now: () => time});
  return {timer, onEnter, onLeave, wait: (ms: number) => (time += ms)};
};

test('다른 화면으로 가면 앞 화면에 머문 시간을 보낸다', () => {
  const {timer, onEnter, onLeave, wait} = setup();
  timer.enter('Home');
  wait(12_340);
  timer.enter('Challenge');
  expect(onLeave.mock.calls).toEqual([['Home', 12.3, 'navigate']]);
  expect(onEnter.mock.calls).toEqual([['Home'], ['Challenge']]);
});

test('같은 화면이 다시 알려져도 시간을 끊지 않는다', () => {
  const {timer, onLeave, wait} = setup();
  timer.enter('Home');
  wait(1000);
  timer.enter('Home');
  wait(1000);
  timer.enter('Setting');
  expect(onLeave).toHaveBeenCalledWith('Home', 2, 'navigate');
});

test('앱을 내려 둔 시간은 세지 않는다', () => {
  const {timer, onLeave, wait} = setup();
  timer.enter('Home');
  wait(3000);
  timer.background();
  wait(600_000);
  timer.foreground();
  wait(2000);
  timer.enter('Setting');
  expect(onLeave.mock.calls).toEqual([
    ['Home', 3, 'background'],
    ['Home', 2, 'navigate'],
  ]);
});
