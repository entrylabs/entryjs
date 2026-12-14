// jest 는 babel-jest 로 .ts 를 읽는다(.babelrc 의 env.test 에만 preset-typescript 가 있다).
// 번들은 지금처럼 ts-loader 가 만든다.
import { Destroyer } from '../../src/util/destroyer/Destroyer';

const createItem = (calls, name) => ({ destroy: () => calls.push(name) });

test('destroy 는 넣은 순서대로 항목을 정리하고 목록을 비운다', () => {
    const calls = [];
    const destroyer = new Destroyer();
    destroyer.add(createItem(calls, 'a'));
    destroyer.add(createItem(calls, 'b'));

    destroyer.destroy();
    destroyer.destroy();

    expect(calls).toEqual(['a', 'b']);
});

test('remove 한 항목은 정리하지 않는다', () => {
    const calls = [];
    const destroyer = new Destroyer();
    const a = createItem(calls, 'a');
    destroyer.add(a);
    destroyer.add(createItem(calls, 'b'));
    destroyer.remove(a);
    destroyer.remove(createItem(calls, '없음'));

    destroyer.destroy();

    expect(calls).toEqual(['b']);
});

test('자기 자신은 넣을 수 없다', () => {
    const destroyer = new Destroyer();
    expect(() => destroyer.add(destroyer)).toThrow("Can't add self.");
});
