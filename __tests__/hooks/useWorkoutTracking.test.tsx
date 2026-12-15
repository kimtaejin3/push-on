import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {track} from '../../src/analytics';
import {useWorkoutTracking} from '../../src/hooks/useWorkoutTracking';
import {Pressable} from '../../src/components/ui/Pressable';

jest.mock('../../src/analytics', () => ({track: jest.fn()}));

let api: ReturnType<typeof useWorkoutTracking>;
const Probe = ({reps}: {reps: number}) => {
  api = useWorkoutTracking('challenge', false, reps);
  return null;
};
const render = (element: React.ReactElement) => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(element);
  });
  return tree;
};
const events = () => (track as jest.Mock).mock.calls.map(([name]) => name);

beforeEach(() => jest.clearAllMocks());

test('끝낸 운동은 시작·완료를 한 번씩만 보내고 중단으로 세지 않는다', () => {
  const tree = render(<Probe reps={0} />);
  api.started();
  api.started();
  api.completed({reps: 20, seconds: 40, sets: 1});
  api.completed({reps: 20, seconds: 40, sets: 1});
  act(() => tree.unmount());
  expect(events()).toEqual(['workout_started', 'workout_completed']);
});

test('시작하고 나가면 그때까지 개수와 함께 중단을 보낸다', () => {
  const tree = render(<Probe reps={0} />);
  api.started();
  act(() => tree.update(<Probe reps={7} />));
  act(() => tree.unmount());
  expect(track).toHaveBeenLastCalledWith('workout_abandoned', {
    mode: 'challenge',
    reps: 7,
    seconds: expect.any(Number),
  });
});

test('시작하지 않고 나가면 아무것도 보내지 않는다', () => {
  const tree = render(<Probe reps={0} />);
  act(() => tree.unmount());
  expect(track).not.toHaveBeenCalled();
});

test('버튼은 이름을 남기고 원래 동작을 한다. 이름이 null 이면 남기지 않는다', () => {
  const onPress = jest.fn();
  const press = (name: string | null) =>
    render(<Pressable trackName={name} onPress={onPress} />)
      .root.findByType(Pressable)
      .children.forEach(child => (child as TestRenderer.ReactTestInstance).props.onPress({}));
  press('시작');
  press(null);
  expect(onPress).toHaveBeenCalledTimes(2);
  expect((track as jest.Mock).mock.calls).toEqual([['button_tapped', {button: '시작'}]]);
});
