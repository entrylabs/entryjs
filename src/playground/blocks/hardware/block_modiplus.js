'use strict';

/**
 * MODI+ (모디 플러스) 블록
 *
 * 연결 프로그램(entry-hw 의 modiplus.js)과 주고받는 값
 *  - 받는 값: Entry.hw.portData.modules = { button:[{clicked,...}], dial:[{turn,speed}], ... }
 *  - 보내는 값: Entry.hw.sendQueue.cmd[키] = { seq, t:종류, i:몇 번째, p:속성번호, v:[[자료형, 값], ...] }
 */
// 스피커 멜로디와 디스플레이 그림: [장치 안의 파일 이름, 한글 이름, 영문 이름]. 모디 블록과 같은 목록이다.
const MODIPLUS_MELODIES = [
    ['Delibes.mid', '들리브 \'실비아 : 피치카토\'', 'Delibes \'Sylvia : Pizzicato\''],
    ['London.mid', '런던 다리가 무너지네', 'London Bridge is Falling Down'],
    ['OldMac.mid', '맥도널드 노인', 'Old MacDonald Had a Farm'],
    ['Mozart21.mid', '모차르트 \'피아노협주곡 21번 2악장\'', 'Mozart \'Piano Concerto No.21\''],
    ['Verdi.mid', '베르디 \'여자의 마음\'', 'Verdi \'Le Donna E mobile\''],
    ['Vivaldi.mid', '비발디 \'사계 : 봄\'', 'Vivaldi \'Four Seasons: Spring\''],
    ['Bizet.mid', '비제 \'카르맨 : 투우사\'', 'Bizet \'Carmen : Les Toreadors\''],
    ['Sousa.mid', '수자 \'워싱턴 포스트 행진곡\'', 'Sousa \'The Washington Post\''],
    ['SchubeD.mid', '슈베르트 \'송어\'', 'Schubert \'Die Forelle(The Trout)\''],
    ['Jonasson.mid', '요나손 \'뻐꾹 왈츠\'', 'Jonasson \'The Cuckoo Waltz\''],
    ['Fucik.mid', '푸치크 \'검투사의 입장\'', 'Fucik \'Entry of the Gladiators\''],
    ['Mary.mid', 'Mary had a Little Lamb(떳다 떳다 비행기)', 'Mary had a Little Lamb'],
    ['Dvorak.mid', '드보르작 \'교향곡 제 9번\'', 'Dvorak \'Symphony No.9\''],
    ['Rossini.mid', '로시니 \'윌리암 텔 서곡\'', 'Rossini \'William Tell Overture\''],
    ['Mozart40.mid', '모차르트 \'교향곡 제 40번\'', 'Mozart \'Symphony No.40\''],
    ['MozartQ.mid', '모차르트 \'밤의 여왕\'', 'Mozart \'Queen of the night\''],
    ['BachO.mid', '오펜바흐 \'지옥의 오르페우스\'', 'Offenbach \'orpheus in the Underworld\''],
    ['Grieg.mid', '그리그 \'피아노 협주곡\'', 'Grieg \'Piano Concerto\''],
    ['BachD.mid', '바흐 \'토카타와 푸가 D단조\'', 'Bach \'Toccata And Fugue In D Minor\''],
    ['Beeth5.mid', '베토벤 \'교향곡 제 5번\'', 'Beethoven \'Symphony No. 5: I\''],
    ['BeethF.mid', '베토벤 \'엘리제를 위하여\'', 'Beethoven \'Für Elise(For Elise)\''],
    ['Straus.mid', '슈트라우스 \'아름다운 도나우강\'', 'Straus \'blue Danube\''],
    ['Tchaiko1.mid', '차이콥스키 \'피아노 협주곡 1번\'', 'Tchaikovsky \'Piano Concerto No.1\''],
    ['Necke.mid', '네케 \'크시코스의 우편마차\'', 'Necke \'Csikos post\''],
    ['MozartR.mid', '모짜르트 \'터키 행진곡\'', 'Mozart \'Rondo Alla Turca(Turkish March)\''],
    ['Brahms5.mid', '브람스 \'헝가리 무곡 5번\'', 'Brahms \'Hungarian Dance No.5\''],
    ['TchaikoD.mid', '차이코프스키 \'사탕요정의 춤\'', 'Tchaikovsky \'Dance of the Sugar Plum Fairy\''],
    ['Spider.mid', '거미가 줄을 타고 올라갑니다', 'Itsy Bitsy Spider'],
    ['Farmer.mid', '델의 농부', 'The Farmer In The Dell'],
    ['Liszt.mid', '리스트 \'사랑의 꿈 3번\'', 'Liszt \'Liebestraum No.3(Love Dream)\''],
    ['Mozart16.mid', '모차르트 \'피아노 소나타 16번\'', 'Mozart \'Piano Sonata no.16\''],
    ['BachG.mid', '바흐 \'미뉴에트 G장조\'', 'Bach \'Minuet in G\''],
    ['twinkle.mid', '반짝반짝 작은 별', 'Twinkle Twinkle Little Star'],
    ['BeethG.mid', '베토벤 \'미뉴에트 G장조\'', 'Beethoven \'Minuet in G\''],
    ['Bocc.mid', '보케리니 \'미뉴에트\'', 'Boccherini \'Minuet\''],
    ['Brahms16.mid', '브람스 \'왈츠\'', 'Brahms \'16 Waltzes\''],
    ['BrahmsL.mid', '브람스 \'자장가\'', 'Brahms \'Lullaby\'\''],
    ['SchubeW.mid', '슈베르트 \'자장가\'', 'Schubert \'Wiegenlied(Lullaby)\''],
    ['yankee.mid', '양키 두들', 'Yankee Doodle'],
    ['ElgarS.mid', '엘가 \'사랑의 인사\'', 'Elgar \'Salut d\'Amour(Love\'s Greeting)\''],
    ['Wyman.mid', '와이먼 \'은파\'', 'Wyman \'Silver Waves\''],
    ['TchaikoW.mid', '차이콥스키 \'꽃의 왈츠\'', 'Tchaikovsky \'Waltz of the Flowers\''],
    ['TchaikoS.mid', '차이콥스키 \'백조의 호수 : 정경\'', 'Tchaikovsky \'Swan Lake : Scene\''],
    ['Mendel.mid', '멘델스존 \'결혼 행진곡\'', 'Mendelssohn \'Wedding March\''],
    ['Wagner.mid', '바그너 \'결혼 행진곡\'', 'Wagner \'Bridal Chorus\''],
    ['ElgarP.mid', '엘가 \'위풍당당 행진곡\'', 'Elgar \'Pomp and Circumstance March\''],
    ['Birthday.mid', '생일축하 합니다', 'Happy Birthday to You'],
    ['Jingle.mid', '징글벨', 'Jingle Bells'],
    ['Merry.mid', '메리크리스마스', 'We Wish You a Merry Christmas'],
    ['Emotion1.mid', '감정음 1 (신남)', 'Emotional Sound 1 (Excitement)'],
    ['Emotion2.mid', '감정음 2 (우울)', 'Emotional Sound 2 (Depressed)'],
    ['Emotion3.mid', '감정음 3 (기쁨)', 'Emotional Sound 3 (Joy)'],
    ['Warning1.mid', '경고음 1', 'Warning Horn 1'],
    ['Warning2.mid', '경고음 2', 'Warning Horn 2'],
    ['Start1.mid', '시작음 1', 'Start Sound 1'],
    ['Start2.mid', '시작음 2', 'Start Sound 2'],
    ['Complet1.mid', '완료음 1', 'Complete Sound 1'],
    ['Complet2.mid', '완료음 2', 'Complete Sound 2'],
    ['Start.wav', '시작', 'Start'],
    ['Complete.wav', '완료', 'Complete'],
    ['Win.wav', '승리', 'Win'],
    ['Camera.wav', '카메라', 'Camera'],
    ['Bomb.wav', '폭탄', 'Bomb'],
    ['Car.wav', '자동차', 'Car'],
    ['Siren.wav', '사이렌', 'Siren'],
    ['Alarm.wav', '알람', 'Alarm'],
    ['Exciting.wav', '신나는', 'Exciting'],
    ['Bouncing.wav', '통통 튀는', 'Bouncing'],
    ['Robot.wav', '로봇', 'Robot'],
    ['Success.wav', '성공', 'Success'],
    ['bell1.mid', '알림음1', 'Alert Sound 1'],
];
const MODIPLUS_PICTURES = [
    ['smileb', '환하게 웃는', 'Smiling brightly'],
    ['love', '사랑에 빠진', 'Falling in love'],
    ['smiling', '미소짓는', 'Smiling'],
    ['angry', '화난', 'Angry'],
    ['tired', '지친', 'Tired'],
    ['surprise', '놀란', 'Surprised'],
    ['cry', '우는', 'Crying'],
    ['dizzy', '어지러운', 'Dizzy'],
    ['bilnd', '모른척 하는', 'Rolling Eyes'],
    ['sleeping', '자는', 'Sleeping'],
    ['emv', '당황한', 'Embarrassed'],
    ['proud', '뿌듯한', 'Proud'],
    ['dog', '강아지', 'Dog'],
    ['cat', '고양이', 'Cat'],
    ['rabbit', '토끼', 'Rabbit'],
    ['chick', '병아리', 'Chick'],
    ['lion', '사자', 'Lion'],
    ['turtle', '거북이', 'Turtle'],
    ['sparrow', '참새', 'Sparrow'],
    ['penguin', '펭귄', 'Penguin'],
    ['butfly', '나비', 'Butterfly'],
    ['fish', '물고기', 'Fish'],
    ['dolphin', '돌고래', 'Dolphin'],
    ['hedgeh', '고슴도치', 'Hedgehog'],
    ['flower', '꽃', 'Flower'],
    ['tree', '나무', 'Tree'],
    ['sun', '해', 'Sun'],
    ['star', '별', 'Star'],
    ['moon', '달', 'Moon'],
    ['earth', '지구', 'Earth'],
    ['space', '우주', 'Space'],
    ['cloud', '구름', 'Cloud'],
    ['rain', '비', 'Rain'],
    ['snow', '눈', 'Snow'],
    ['wind', '바람', 'Wind'],
    ['thunder', '번개', 'Thunder'],
    ['water', '물방울', 'Water Drop'],
    ['fire', '불', 'Fire'],
    ['apple', '사과', 'Apple'],
    ['banana', '바나나', 'Banana'],
    ['strawb', '딸기', 'Strawberry'],
    ['peach', '복숭아', 'Peach'],
    ['waterm', '수박', 'Watermelon'],
    ['chicken', '치킨', 'Chicken'],
    ['pizza', '피자', 'Pizza'],
    ['hamburg', '햄버거', 'Hamburger'],
    ['cake', '케이크', 'Cake'],
    ['nuddle', '국수', 'Noodle'],
    ['donut', '도넛', 'Donut'],
    ['candy', '사탕', 'Candy'],
    ['baby', '아기', 'Baby'],
    ['girl', '여자아이', 'Girl'],
    ['boy', '남자아이', 'Boy'],
    ['women', '여자어른', 'Women'],
    ['men', '남자어른', 'Men'],
    ['grandm', '할머니', 'Grandmother'],
    ['grandf', '할아버지', 'Grandfather'],
    ['teacher', '선생님', 'Teacher'],
    ['program', '프로그래머', 'Programmer'],
    ['police', '경찰', 'Police'],
    ['doctor', '의사', 'Doctor'],
    ['farmer', '농부', 'Farmer'],
    ['car', '자동차', 'Car'],
    ['ship', '배', 'Ship'],
    ['airplane', '비행기', 'Airplane'],
    ['train', '기차', 'Train'],
    ['bus', '버스', 'Bus'],
    ['policec', '경찰차', 'Police car'],
    ['ambul', '구급차', 'Ambulance'],
    ['rocket', '로켓', 'Rocket'],
    ['hotair', '열기구', 'Hot-air balloon'],
    ['helicop', '헬리콥터', 'Helicopter'],
    ['sportsc', '스포츠카', 'Sports car'],
    ['bicycle', '자전거', 'Bicycle'],
    ['devil', '악마', 'Devil'],
    ['angel', '천사', 'Angel'],
    ['dragon', '용', 'Dragon'],
    ['santa', '산타', 'Santa Claus'],
    ['ludolf', '루돌프', 'Ludolf'],
    ['ghost', '유령', 'Ghost'],
    ['witch', '마녀', 'Witch'],
    ['pumpkin', '할로윈 호박', 'Halloween Pumpkin'],
    ['wand', '지팡이', 'Magic Wand'],
    ['hat', '마술모자', 'Magic Hat'],
    ['ball', '수정구슬', 'Crystal Ball'],
    ['potion', '물약', 'Potion'],
    ['school', '학교', 'School'],
    ['park', '공원', 'Park'],
    ['hospital', '병원', 'Hospital'],
    ['build', '빌딩', 'Building'],
    ['apart', '아파트', 'Apartment'],
    ['amuse', '놀이공원', 'Amusement Park'],
    ['brick', '벽돌집', 'A House of Brick'],
    ['cabin', '통나무집', 'Log Cabin'],
    ['straw', '지푸라기집', 'A House of Straw'],
    ['vacant', '공터', 'Vacant Lot'],
    ['field', '밭', 'Field'],
    ['mountain', '산', 'Mountain'],
    ['game', '게임기', 'Game Console'],
    ['microp', '마이크', 'Microphone'],
    ['speaker', '스피커', 'Speaker'],
    ['watch', '시계', 'Watch'],
    ['tele', '전화기', 'Telephone'],
    ['camera', '카메라', 'Camera'],
    ['tv', 'TV', 'TV'],
    ['radio', '라디오', 'Radio'],
    ['book', '책', 'Book'],
    ['micros', '현미경', 'Microscope'],
    ['teles', '망원경', 'Telescope'],
    ['waste', '쓰레기통', 'Wastebin'],
    ['mask', '마스크', 'Mask'],
    ['flag', '깃발', 'Flag'],
    ['letter', '편지', 'Letter'],
    ['soccer', '축구공', 'Soccer Ball'],
    ['basket', '농구공', 'Basketball'],
    ['piano', '피아노', 'Piano'],
    ['gittar', '기타', 'Guitar'],
    ['drum', '드럼', 'Drum'],
    ['siren', '사이렌', 'Siren'],
    ['giftbox', '선물 상자', 'Gift box'],
    ['crown', '왕관', 'Crown'],
    ['dice', '주사위', 'Dice'],
    ['medal', '메달', 'Medal'],
    ['key', '열쇠', 'Key'],
    ['jewerly', '보석', 'Jewerly'],
    ['coin', '동전', 'Coin'],
    ['comm', '통신', 'Communication'],
    ['battery', '배터리', 'Battery'],
    ['download', '다운로드', 'Download'],
    ['check', '체크', 'Check'],
    ['x', '엑스', 'X'],
    ['play', '실행', 'Play'],
    ['stop2', '정지', 'Stop'],
    ['pause', '일시정지', 'Pause'],
    ['power', '전원', 'Power'],
    ['bulb', '전구', 'Bulb'],
    ['straigh', '직진 표지판', 'Straight Sign'],
    ['lefts', '좌회전 표지판', 'Turn Left Sign'],
    ['rights', '우회전 표지판', 'Turn Right Sign'],
    ['stop', '멈춤 표지판', 'Stop Sign'],
    ['prize', '당첨', 'Winning'],
    ['losing', '꽝', 'Losing'],
    ['retry', '재시도', 'Retry'],
    ['thumbs', '엄지척', 'Thumbs up'],
    ['scissors', '가위', 'Scissors'],
    ['rock', '바위', 'Rock'],
    ['paper', '보', 'Paper'],
    ['up', '위쪽 화살표', 'Up Arrow'],
    ['down', '아래쪽 화살표', 'Down Arrow'],
    ['righta', '오른쪽 화살표', 'Right Arrow'],
    ['lefta', '왼쪽 화살표', 'Left Arrow'],
    ['heart', '하트', 'Heart'],
    ['note', '음표', 'Musical Note'],
    ['1bird', '참새 한 마리', 'One Sparrow'],
    ['2birds', '참새 두 마리', 'Two Sparrows'],
    ['3birds', '참새 세 마리', 'Three Sparrows'],
];
// 선택 칸 이름 (모듈 문구와 같은 방식으로 언어 파일에 넣는다)
const melodyLabels = (index) =>
    MODIPLUS_MELODIES.reduce((labels, item) => ({ ...labels, [`modiplus_melody_${item[0]}`]: item[index] }), {});
const pictureLabels = (index) =>
    MODIPLUS_PICTURES.reduce((labels, item) => ({ ...labels, [`modiplus_picture_${item[0]}`]: item[index] }), {});

Entry.MODIPLUS = {
    id: '16.2',
    name: 'modiplus',
    url: 'http://www.luxrobo.com/',
    imageName: 'modiplus.png',
    title: {
        ko: 'MODI Plus',
        en: 'MODI Plus',
    },
    seq: Date.now(),
    // 지금 쓰는 연결: 라이트(브라우저 직접 연결) 모듈이 연결돼 있으면 그쪽, 아니면 프로그램(Entry.hw)
    hw() {
        const lite = Entry.hwLite && Entry.hwLite.hwModule;
        return lite && lite.hwShim ? lite.hwShim : Entry.hw;
    },
    last: {}, // 모듈별로 마지막에 보낸 명령 (같은 명령을 반복해서 보내지 않기 위함)

    // 시작하기를 눌렀을 때: 모디플래닛과 같이 모듈을 재시작한 뒤 실행 상태로 바꾼다
    onRun() {
        if (!Entry.MODIPLUS.hw() || Entry.MODIPLUS.hw().hwModule !== Entry.MODIPLUS) {
            return;
        }
        Entry.MODIPLUS.started = true;
        Entry.MODIPLUS.last = {};
        Entry.MODIPLUS.hw().sendQueue.cmd = {};
        Entry.MODIPLUS.hw().sendQueue.start = ++Entry.MODIPLUS.seq;
        Entry.MODIPLUS.hw().update();
    },

    // 시작 신호를 놓쳤더라도(화면이 먼저 뜬 경우 등) 첫 블록이 실행될 때 시작 절차를 보낸다
    ensureStarted() {
        if (!Entry.MODIPLUS.started && Entry.engine && Entry.engine.state === 'run') {
            Entry.MODIPLUS.onRun();
        }
    },

    // 정지하기를 눌렀을 때: 보낸 명령을 비우고 모듈을 재시작 → 정지 상태로 바꾼다 (출력이 모두 꺼진다)
    setZero() {
        Entry.MODIPLUS.started = false;
        Entry.MODIPLUS.last = {};
        Entry.MODIPLUS.hw().sendQueue.cmd = {};
        Entry.MODIPLUS.hw().sendQueue.reset = ++Entry.MODIPLUS.seq;
        Entry.MODIPLUS.hw().update();
    },

    // 센서 값 읽기. 모듈이 없으면 기본값을 돌려준다
    read(type, index, key, fallback = 0) {
        Entry.MODIPLUS.ensureStarted();
        const modules = (Entry.MODIPLUS.hw().portData && Entry.MODIPLUS.hw().portData.modules) || {};
        const module = (modules[type] || [])[index];
        if (!module || module[key] === undefined) {
            return fallback;
        }
        return module[key];
    },

    // 출력 모듈에 명령 보내기. 같은 키의 명령은 마지막 것만 남는다
    // force: 같은 명령이라도 매번 보낸다 (상대 각도처럼 실행할 때마다 의미가 있는 명령)
    send(type, index, property, values, slot = '', force = false) {
        Entry.MODIPLUS.ensureStarted();
        const sq = Entry.MODIPLUS.hw().sendQueue;
        if (!sq.cmd) {
            sq.cmd = {};
        }
        // 반복문 안에서 같은 명령이 계속 실행돼도 값이 바뀔 때만 보낸다
        const signature = `${slot}|${property}|${JSON.stringify(values)}`;
        if (!force && Entry.MODIPLUS.last[`${type}${index}`] === signature) {
            return;
        }
        Entry.MODIPLUS.last[`${type}${index}`] = signature;
        sq.cmd[`${type}${index}${slot}`] = {
            seq: ++Entry.MODIPLUS.seq,
            t: type,
            i: index,
            p: property,
            v: values,
        };
        Entry.MODIPLUS.hw().update();
    },

    clamp(value, min, max) {
        const number = Number(value);
        if (isNaN(number)) {
            return min > 0 ? min : 0;
        }
        return Math.max(min, Math.min(max, number));
    },
};

Entry.MODIPLUS.blockMenuBlocks = [
    'modiplus_button_is',
    'modiplus_dial_value',
    'modiplus_tof_value',
    'modiplus_env_value',
    'modiplus_env_color_is',
    'modiplus_imu_value',
    'modiplus_joystick_value',
    'modiplus_joystick_is',
    'modiplus_led_rgb',
    'modiplus_led_off',
    'modiplus_motor_speed',
    'modiplus_motor_angle',
    'modiplus_motor_angle_speed',
    'modiplus_motor_relative_angle',
    'modiplus_motor_stop',
    'modiplus_speaker_tune',
    'modiplus_speaker_frequency',
    'modiplus_speaker_melody',
    'modiplus_speaker_off',
    'modiplus_display_text',
    'modiplus_display_number',
    'modiplus_display_clear',
    'modiplus_display_picture',
    'modiplus_display_offset',
    'modiplus_display_move',
];

Entry.MODIPLUS.setLanguage = function () {
    return {
        ko: {
            template: {
                modiplus_button_is: '버튼 %1 이(가) %2',
                modiplus_dial_value: '다이얼 %1 의 %2',
                modiplus_tof_value: '거리 센서(ToF) %1 의 거리(cm)',
                modiplus_env_value: '환경 %1 의 %2',
                modiplus_imu_value: '자이로(IMU) %1 의 %2',
                modiplus_joystick_value: '조이스틱 %1 의 %2',
                modiplus_joystick_is: '조이스틱 %1 방향이 %2',
                modiplus_led_rgb: 'LED %1 을(를) 빨강 %2 초록 %3 파랑 %4 (으)로 켜기 %5',
                modiplus_led_off: 'LED %1 끄기 %2',
                modiplus_motor_speed: '모터 %1 %2 의 속도를 %3 %로 정하기 %4',
                modiplus_motor_angle: '모터 %1 %2 의 각도를 %3 °로 정하기 %4',
                modiplus_motor_angle_speed: '모터 %1 %2 의 각도를 %3 ° 빠르기 %4 %로 정하기 %5',
                modiplus_motor_relative_angle: '모터 %1 %2 의 각도를 %3 으로 %4 °만큼 바꾸기 %5',
                modiplus_motor_stop: '모터 %1 %2 멈추기 %3',
                modiplus_speaker_tune: '스피커 %1 의 음 %2 을(를) 크기 %3 %로 정하기 %4',
                modiplus_speaker_frequency: '스피커 %1 의 주파수를 %2 Hz 크기 %3 %로 정하기 %4',
                modiplus_speaker_off: '스피커 %1 끄기 %2',
                modiplus_display_text: '디스플레이 %1 에 글자 %2 보이기 %3',
                modiplus_display_number: '디스플레이 %1 의 %2 에 수 %3 보이기 %4',
                modiplus_display_clear: '디스플레이 %1 지우기 %2',
                modiplus_env_color_is: '환경 %1 의 색이 %2 인가?',
                modiplus_speaker_melody: '스피커 %1 에서 멜로디 %2 을(를) 크기 %3 %로 재생하기 %4',
                modiplus_display_picture: '디스플레이 %1 에 그림 %2 보이기 %3',
                modiplus_display_offset: '디스플레이 %1 의 화면 위치를 (%2, %3) (으)로 정하기 %4',
                modiplus_display_move: '디스플레이 %1 의 화면을 %2 으로 %3 px %4 으로 %5 px 이동하기 %6',
            },
            Blocks: {
                modiplus_nth_1: '1번',
                modiplus_nth_2: '2번',
                modiplus_nth_3: '3번',
                modiplus_nth_4: '4번',
                modiplus_button_clicked: '클릭됨',
                modiplus_button_double_clicked: '더블클릭됨',
                modiplus_button_pressed: '눌려 있음',
                modiplus_button_toggled: '켜짐(토글)',
                modiplus_dial_turn: '회전값',
                modiplus_dial_speed: '회전 속도',
                modiplus_env_illuminance: '밝기',
                modiplus_env_temperature: '온도(°C)',
                modiplus_env_humidity: '습도',
                modiplus_env_volume: '소리 크기',
                modiplus_imu_roll: 'X축 각도',
                modiplus_imu_pitch: 'Y축 각도',
                modiplus_imu_yaw: 'Z축 각도',
                modiplus_imu_acc_x: 'X축 가속도',
                modiplus_imu_acc_y: 'Y축 가속도',
                modiplus_imu_acc_z: 'Z축 가속도',
                modiplus_imu_gyro_x: 'X축 각속도',
                modiplus_imu_gyro_y: 'Y축 각속도',
                modiplus_imu_gyro_z: 'Z축 각속도',
                modiplus_joystick_x: 'X값',
                modiplus_joystick_y: 'Y값',
                modiplus_dir_up: '위',
                modiplus_dir_down: '아래',
                modiplus_dir_left: '왼쪽',
                modiplus_dir_right: '오른쪽',
                modiplus_dir_origin: '가운데',
                modiplus_note_low: '낮은 ',
                modiplus_note_high: '높은 ',
                modiplus_note_do: '도',
                modiplus_note_re: '레',
                modiplus_note_mi: '미',
                modiplus_note_fa: '파',
                modiplus_note_sol: '솔',
                modiplus_note_la: '라',
                modiplus_note_ti: '시',
                modiplus_clockwise: '시계 방향',
                modiplus_counter_clockwise: '반시계 방향',
                modiplus_line_1: '첫째 줄',
                modiplus_line_2: '둘째 줄',
                modiplus_line_3: '셋째 줄',
                modiplus_dial_angle: '각도(°)',
                modiplus_imu_vibration: '흔들림',
                modiplus_env_temperature_f: '온도(°F)',
                modiplus_env_red: '빨강(%)',
                modiplus_env_green: '초록(%)',
                modiplus_env_blue: '파랑(%)',
                modiplus_env_white: '흰색(%)',
                modiplus_env_black: '검정(%)',
                modiplus_env_brightness: '색상 밝기(%)',
                modiplus_color_red: '빨강',
                modiplus_color_green: '초록',
                modiplus_color_blue: '파랑',
                modiplus_color_white: '흰색',
                modiplus_color_black: '검정',
                modiplus_dir_to_right: '오른쪽',
                modiplus_dir_to_left: '왼쪽',
                modiplus_dir_to_down: '아래',
                modiplus_dir_to_up: '위',
                ...melodyLabels(1),
                ...pictureLabels(1),
            },
        },
        en: {
            template: {
                modiplus_button_is: 'button %1 is %2',
                modiplus_dial_value: '%2 of dial %1',
                modiplus_tof_value: 'distance(cm) of ToF %1',
                modiplus_env_value: '%2 of env %1',
                modiplus_imu_value: '%2 of IMU %1',
                modiplus_joystick_value: '%2 of joystick %1',
                modiplus_joystick_is: 'joystick %1 direction is %2',
                modiplus_led_rgb: 'turn on LED %1 with red %2 green %3 blue %4 %5',
                modiplus_led_off: 'turn off LED %1 %2',
                modiplus_motor_speed: 'set motor %1 %2 speed to %3 % %4',
                modiplus_motor_angle: 'set motor %1 %2 angle to %3 ° %4',
                modiplus_motor_angle_speed: 'set motor %1 %2 angle to %3 ° at speed %4 % %5',
                modiplus_motor_relative_angle: 'turn motor %1 %2 %3 by %4 ° %5',
                modiplus_motor_stop: 'stop motor %1 %2 %3',
                modiplus_speaker_tune: 'speaker %1 plays %2 at volume %3 % %4',
                modiplus_speaker_frequency: 'speaker %1 plays %2 Hz at volume %3 % %4',
                modiplus_speaker_off: 'turn off speaker %1 %2',
                modiplus_display_text: 'display %1 shows text %2 %3',
                modiplus_display_number: 'display %1 shows number %3 on %2 %4',
                modiplus_display_clear: 'clear display %1 %2',
                modiplus_env_color_is: 'env %1 sees the color %2',
                modiplus_speaker_melody: 'speaker %1 plays melody %2 at volume %3 % %4',
                modiplus_display_picture: 'display %1 shows picture %2 %3',
                modiplus_display_offset: 'set display %1 screen position to (%2, %3) %4',
                modiplus_display_move: 'move display %1 screen %2 by %3 px, %4 by %5 px %6',
            },
            Blocks: {
                modiplus_nth_1: '#1',
                modiplus_nth_2: '#2',
                modiplus_nth_3: '#3',
                modiplus_nth_4: '#4',
                modiplus_button_clicked: 'clicked',
                modiplus_button_double_clicked: 'double clicked',
                modiplus_button_pressed: 'pressed',
                modiplus_button_toggled: 'toggled on',
                modiplus_dial_turn: 'turn',
                modiplus_dial_speed: 'turn speed',
                modiplus_env_illuminance: 'illuminance',
                modiplus_env_temperature: 'temperature(°C)',
                modiplus_env_humidity: 'humidity',
                modiplus_env_volume: 'volume',
                modiplus_imu_roll: 'X angle',
                modiplus_imu_pitch: 'Y angle',
                modiplus_imu_yaw: 'Z angle',
                modiplus_imu_acc_x: 'X acceleration',
                modiplus_imu_acc_y: 'Y acceleration',
                modiplus_imu_acc_z: 'Z acceleration',
                modiplus_imu_gyro_x: 'X angular velocity',
                modiplus_imu_gyro_y: 'Y angular velocity',
                modiplus_imu_gyro_z: 'Z angular velocity',
                modiplus_joystick_x: 'X',
                modiplus_joystick_y: 'Y',
                modiplus_dir_up: 'up',
                modiplus_dir_down: 'down',
                modiplus_dir_left: 'left',
                modiplus_dir_right: 'right',
                modiplus_dir_origin: 'center',
                modiplus_note_low: 'low ',
                modiplus_note_high: 'high ',
                modiplus_note_do: 'Do',
                modiplus_note_re: 'Re',
                modiplus_note_mi: 'Mi',
                modiplus_note_fa: 'Fa',
                modiplus_note_sol: 'Sol',
                modiplus_note_la: 'La',
                modiplus_note_ti: 'Ti',
                modiplus_clockwise: 'clockwise',
                modiplus_counter_clockwise: 'counterclockwise',
                modiplus_line_1: 'line 1',
                modiplus_line_2: 'line 2',
                modiplus_line_3: 'line 3',
                modiplus_dial_angle: 'angle(°)',
                modiplus_imu_vibration: 'vibration',
                modiplus_env_temperature_f: 'temperature(°F)',
                modiplus_env_red: 'red(%)',
                modiplus_env_green: 'green(%)',
                modiplus_env_blue: 'blue(%)',
                modiplus_env_white: 'white(%)',
                modiplus_env_black: 'black(%)',
                modiplus_env_brightness: 'color brightness(%)',
                modiplus_color_red: 'red',
                modiplus_color_green: 'green',
                modiplus_color_blue: 'blue',
                modiplus_color_white: 'white',
                modiplus_color_black: 'black',
                modiplus_dir_to_right: 'right',
                modiplus_dir_to_left: 'left',
                modiplus_dir_to_down: 'down',
                modiplus_dir_to_up: 'up',
                ...melodyLabels(2),
                ...pictureLabels(2),
            },
        },
    };
};

// ── 모듈 연결 상태에 따라 블록을 흐리게(비활성) 표시한다 ──
// 모디플래닛과 같이 "모듈 종류"가 연결돼 있는지만 본다 (몇 번째인지는 보지 않는다).
Entry.MODIPLUS.BLOCK_MODULE = {
    modiplus_button_is: 'button',
    modiplus_dial_value: 'dial',
    modiplus_tof_value: 'tof',
    modiplus_env_value: 'env',
    modiplus_env_color_is: 'env',
    modiplus_imu_value: 'imu',
    modiplus_joystick_value: 'joystick',
    modiplus_joystick_is: 'joystick',
    modiplus_led_rgb: 'led',
    modiplus_led_off: 'led',
    modiplus_speaker_tune: 'speaker',
    modiplus_speaker_frequency: 'speaker',
    modiplus_speaker_melody: 'speaker',
    modiplus_speaker_off: 'speaker',
    modiplus_display_text: 'display',
    modiplus_display_number: 'display',
    modiplus_display_clear: 'display',
    modiplus_display_picture: 'display',
    modiplus_display_offset: 'display',
    modiplus_display_move: 'display',
};

// 블록이 쓰는 모듈 종류. 모디플러스 블록이 아니면 undefined
Entry.MODIPLUS.moduleTypeOf = function (block) {
    const type = block && block.type;
    if (typeof type !== 'string' || type.indexOf('modiplus_') !== 0) {
        return undefined;
    }
    if (type.indexOf('modiplus_motor_') === 0) {
        return block.params && block.params[0] === 'motorA' ? 'motorA' : 'motorB';
    }
    return Entry.MODIPLUS.BLOCK_MODULE[type];
};

// 블록에서 고른 "몇 번째" 값 (0부터). 모터 블록은 A/B 칸 다음에 있다
Entry.MODIPLUS.nthOf = function (block) {
    const position = block.type.indexOf('modiplus_motor_') === 0 ? 1 : 0;
    return Number(block.params && block.params[position]) || 0;
};

// 해당 종류의 모듈이 몇 개 연결돼 있는지
Entry.MODIPLUS.moduleCount = function (moduleType) {
    const hw = Entry.MODIPLUS.hw();
    if (!moduleType || !hw || !hw.programConnected || hw.hwModule !== Entry.MODIPLUS) {
        return 0;
    }
    const modules = (hw.portData && hw.portData.modules) || {};
    return (modules[moduleType] || []).length;
};

// 지금 연결된 모듈 종류 목록
Entry.MODIPLUS.connectedTypes = function () {
    const hw = Entry.MODIPLUS.hw();
    if (!hw || !hw.programConnected || hw.hwModule !== Entry.MODIPLUS) {
        return [];
    }
    const modules = (hw.portData && hw.portData.modules) || {};
    return Object.keys(modules).filter((type) => (modules[type] || []).length > 0);
};

Entry.MODIPLUS.refreshBlockState = function () {
    const playground = Entry.playground;
    if (!playground) {
        return;
    }
    const connected = Entry.MODIPLUS.connectedTypes();
    // 모듈 구성이 바뀌면 "몇 번째" 선택 칸의 목록도 다시 만든다
    const signature = connected
        .map((type) => `${type}:${Entry.MODIPLUS.moduleCount(type)}`)
        .sort()
        .join(',');
    const changed = signature !== Entry.MODIPLUS.lastModuleSignature;
    Entry.MODIPLUS.lastModuleSignature = signature;
    const boards = [
        playground.mainWorkspace && playground.mainWorkspace.board,
        playground.blockMenu,
    ];
    boards.forEach((board) => {
        const code = board && board.code;
        if (!code || !code.getBlockList) {
            return;
        }
        const inMenu = board === playground.blockMenu;
        code.getBlockList().forEach((block) => {
            const moduleType = Entry.MODIPLUS.moduleTypeOf(block);
            const view = block.view;
            if (!moduleType || !view) {
                return;
            }
            if (changed) {
                (view._contents || []).forEach((field) => {
                    if (field instanceof Entry.FieldDropdownDynamic) {
                        field.updateValue();
                    }
                });
            }
            // 종류가 연결돼 있고, 고른 번호의 모듈도 실제로 있어야 켠다
            let disabled = Entry.MODIPLUS.nthOf(block) >= Entry.MODIPLUS.moduleCount(moduleType);
            // 꾸러미의 모터 블록은 A/B 를 고르기 전이므로, 둘 중 하나만 연결돼 있어도 켜 둔다
            if (inMenu && moduleType.indexOf('motor') === 0) {
                disabled = connected.indexOf('motorA') < 0 && connected.indexOf('motorB') < 0;
            }
            // 뒤에 이어 붙은 블록은 같은 그룹 안에 들어 있으므로, 이 블록의 몸통과 내용만 흐리게 한다
            [view.pathGroup, view.contentSvgGroup].forEach((group) => {
                const node = group && (group.node || group);
                if (node && node.classList) {
                    node.classList.toggle('modiplusBlockDisabled', disabled);
                }
            });
        });
    });
};

Entry.MODIPLUS.watchBlockState = function () {
    if (typeof document === 'undefined') {
        return;
    }
    if (!document.getElementById('modiplusBlockStyle')) {
        const style = document.createElement('style');
        style.id = 'modiplusBlockStyle';
        style.textContent = '.modiplusBlockDisabled { opacity: 0.35; filter: grayscale(1); }';
        document.head.appendChild(style);
    }
    // 화면이 다시 그려지면 표시가 사라지므로 주기적으로 다시 칠한다
    clearInterval(window.__modiplusBlockTimer);
    window.__modiplusBlockTimer = setInterval(() => {
        try {
            Entry.MODIPLUS.refreshBlockState();
        } catch (e) {
            // 화면 전환 중에는 블록 그림이 잠깐 없을 수 있다
        }
    }, 500);
};

Entry.MODIPLUS.getBlocks = function () {
    Entry.MODIPLUS.watchBlockState();
    if (!Entry.MODIPLUS.runListenerAdded && Entry.addEventListener) {
        Entry.MODIPLUS.runListenerAdded = true;
        Entry.addEventListener('run', Entry.MODIPLUS.onRun);
    }

    const HW = EntryStatic.colorSet.block.default.HARDWARE;
    const HW_DARK = EntryStatic.colorSet.block.darken.HARDWARE;
    const ARROW = EntryStatic.colorSet.arrow.default.HARDWARE;
    const L = Lang.Blocks;

    // 자주 쓰는 칸 모양
    const dropdown = (options) => ({
        type: 'Dropdown',
        options,
        value: options[0][1],
        fontSize: 11,
        bgColor: HW_DARK,
        arrowColor: ARROW,
    });
    // "몇 번째 모듈" 선택 칸 (같은 종류가 여러 개일 때 연결된 순서)
    // 모디플래닛과 같이 연결된 모듈 수만큼만 고를 수 있다. 연결된 것이 없으면 지금 값만 보인다
    const nthLabels = [L.modiplus_nth_1, L.modiplus_nth_2, L.modiplus_nth_3, L.modiplus_nth_4];
    const nthLabel = (i) => nthLabels[i] || String(i + 1);
    const nth = () => ({
        type: 'DropdownDynamic',
        value: '0',
        needDeepCopy: true, // 블록마다 선택지가 다르므로 따로 가진다
        fontSize: 11,
        bgColor: HW_DARK,
        arrowColor: ARROW,
        menuName(block) {
            const count = Entry.MODIPLUS.moduleCount(Entry.MODIPLUS.moduleTypeOf(block));
            const options = [];
            for (let i = 0; i < count; i++) {
                options.push([nthLabel(i), String(i)]);
            }
            // 연결되지 않은 번호가 이미 골라져 있으면 그 번호도 보여 준다 (블록은 흐리게 표시된다)
            const current = Entry.MODIPLUS.nthOf(block);
            if (current >= count) {
                options.push([nthLabel(current), String(current)]);
            }
            return options;
        },
    });
    const motorKind = () =>
        dropdown([
            ['A', 'motorA'],
            ['B', 'motorB'],
        ]);
    // 모디플래닛과 같은 음계: 낮은 도(523Hz) ~ 높은 시(3951Hz)
    const noteNames = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
    const noteTable = [
        [L.modiplus_note_low, [523, 587, 659, 698, 783, 880, 988]],
        ['', [1046, 1174, 1318, 1397, 1567, 1760, 1975]],
        [L.modiplus_note_high, [2093, 2349, 2637, 2793, 3135, 3520, 3951]],
    ];
    const notes = [];
    noteTable.forEach(([prefix, frequencies]) => {
        frequencies.forEach((frequency, i) => {
            notes.push([`${prefix}${L[`modiplus_note_${noteNames[i]}`]}`, String(frequency)]);
        });
    });
    const valueSlot = () => ({ type: 'Block', accept: 'string', defaultType: 'number' });
    const indicator = () => ({ type: 'Indicator', img: 'block_icon/hardware_icon.svg', size: 12 });
    const number = (value) => ({ type: 'number', params: [String(value)] });
    const text = (value) => ({ type: 'text', params: [value] });

    const base = {
        color: HW,
        outerLine: HW_DARK,
        fontColor: '#fff',
        isNotFor: ['modiplus', 'ModiplusLite'],
        events: {},
    };
    const index = (script) => Number(script.getField('NTH', script)) || 0;

    const blocks = {
        //region 입력 모듈
        modiplus_button_is: {
            ...base,
            skeleton: 'basic_boolean_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_button_clicked, 'clicked'],
                    [L.modiplus_button_double_clicked, 'doubleClicked'],
                    [L.modiplus_button_pressed, 'pressed'],
                    [L.modiplus_button_toggled, 'toggled'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_button_is' },
            paramsKeyMap: { NTH: 0, STATE: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                return !!Entry.MODIPLUS.read(
                    'button',
                    index(script),
                    script.getField('STATE', script),
                    false
                );
            },
        },
        modiplus_dial_value: {
            ...base,
            skeleton: 'basic_string_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_dial_turn, 'turn'],
                    [L.modiplus_dial_angle, 'angle'],
                    [L.modiplus_dial_speed, 'speed'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_dial_value' },
            paramsKeyMap: { NTH: 0, KEY: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                const key = script.getField('KEY', script);
                if (key === 'angle') {
                    // 모디플래닛과 같이 위치(0~100)에 3.6 을 곱해 각도로 바꾼다
                    return (
                        Math.round(Entry.MODIPLUS.read('dial', index(script), 'turn') * 3.6 * 10) /
                        10
                    );
                }
                return Entry.MODIPLUS.read('dial', index(script), key);
            },
        },
        modiplus_tof_value: {
            ...base,
            skeleton: 'basic_string_field',
            statements: [],
            params: [nth()],
            def: { params: [null], type: 'modiplus_tof_value' },
            paramsKeyMap: { NTH: 0 },
            class: 'modiplus_input',
            func(sprite, script) {
                return Entry.MODIPLUS.read('tof', index(script), 'distance');
            },
        },
        modiplus_env_value: {
            ...base,
            skeleton: 'basic_string_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_env_illuminance, 'illuminance'],
                    [L.modiplus_env_temperature, 'temperature'],
                    [L.modiplus_env_temperature_f, 'temperatureF'],
                    [L.modiplus_env_humidity, 'humidity'],
                    [L.modiplus_env_volume, 'volume'],
                    [L.modiplus_env_red, 'red'],
                    [L.modiplus_env_green, 'green'],
                    [L.modiplus_env_blue, 'blue'],
                    [L.modiplus_env_white, 'white'],
                    [L.modiplus_env_black, 'black'],
                    [L.modiplus_env_brightness, 'brightness'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_env_value' },
            paramsKeyMap: { NTH: 0, KEY: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                const key = script.getField('KEY', script);
                if (key === 'temperatureF') {
                    // 섭씨 값을 화씨로 바꾼다 (모디 블록과 같은 식)
                    return Math.round((Entry.MODIPLUS.read('env', index(script), 'temperature') * 1.8 + 32) * 10) / 10;
                }
                return Entry.MODIPLUS.read('env', index(script), key);
            },
        },
        modiplus_env_color_is: {
            ...base,
            skeleton: 'basic_boolean_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_color_red, '1'],
                    [L.modiplus_color_green, '2'],
                    [L.modiplus_color_blue, '3'],
                    [L.modiplus_color_white, '4'],
                    [L.modiplus_color_black, '5'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_env_color_is' },
            paramsKeyMap: { NTH: 0, COLOR: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                // 환경 모듈이 알려 주는 색 번호 (1 빨강 2 초록 3 파랑 4 흰색 5 검정, 0 은 모름)
                return (
                    Number(Entry.MODIPLUS.read('env', index(script), 'colorClass')) ===
                    Number(script.getField('COLOR', script))
                );
            },
        },
        modiplus_imu_value: {
            ...base,
            skeleton: 'basic_string_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_imu_roll, 'roll'],
                    [L.modiplus_imu_pitch, 'pitch'],
                    [L.modiplus_imu_yaw, 'yaw'],
                    [L.modiplus_imu_acc_x, 'accX'],
                    [L.modiplus_imu_acc_y, 'accY'],
                    [L.modiplus_imu_acc_z, 'accZ'],
                    [L.modiplus_imu_gyro_x, 'gyroX'],
                    [L.modiplus_imu_gyro_y, 'gyroY'],
                    [L.modiplus_imu_gyro_z, 'gyroZ'],
                    [L.modiplus_imu_vibration, 'vibration'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_imu_value' },
            paramsKeyMap: { NTH: 0, KEY: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                const key = script.getField('KEY', script);
                const value = Entry.MODIPLUS.read('imu', index(script), key);
                // 모디플래닛과 같이 각도 외의 값은 정수로 돌려준다
                return ['roll', 'pitch', 'yaw'].includes(key) ? value : Math.round(value);
            },
        },
        modiplus_joystick_value: {
            ...base,
            skeleton: 'basic_string_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_joystick_x, 'x'],
                    [L.modiplus_joystick_y, 'y'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_joystick_value' },
            paramsKeyMap: { NTH: 0, KEY: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                return Entry.MODIPLUS.read(
                    'joystick',
                    index(script),
                    script.getField('KEY', script)
                );
            },
        },
        modiplus_joystick_is: {
            ...base,
            skeleton: 'basic_boolean_field',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_dir_up, 'up'],
                    [L.modiplus_dir_down, 'down'],
                    [L.modiplus_dir_left, 'left'],
                    [L.modiplus_dir_right, 'right'],
                    [L.modiplus_dir_origin, 'origin'],
                ]),
            ],
            def: { params: [null, null], type: 'modiplus_joystick_is' },
            paramsKeyMap: { NTH: 0, DIRECTION: 1 },
            class: 'modiplus_input',
            func(sprite, script) {
                const direction = Entry.MODIPLUS.read(
                    'joystick',
                    index(script),
                    'direction',
                    'origin'
                );
                return direction === script.getField('DIRECTION', script);
            },
        },
        //endregion

        //region LED
        modiplus_led_rgb: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), valueSlot(), valueSlot(), valueSlot(), indicator()],
            def: {
                params: [null, number(100), number(100), number(100), null],
                type: 'modiplus_led_rgb',
            },
            paramsKeyMap: { NTH: 0, RED: 1, GREEN: 2, BLUE: 3 },
            class: 'modiplus_led',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                send('led', index(script), 16, [
                    ['u16', clamp(script.getNumberValue('RED', script), 0, 100)],
                    ['u16', clamp(script.getNumberValue('GREEN', script), 0, 100)],
                    ['u16', clamp(script.getNumberValue('BLUE', script), 0, 100)],
                ]);
                return script.callReturn();
            },
        },
        modiplus_led_off: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), indicator()],
            def: { params: [null, null], type: 'modiplus_led_off' },
            paramsKeyMap: { NTH: 0 },
            class: 'modiplus_led',
            func(sprite, script) {
                Entry.MODIPLUS.send('led', index(script), 16, [
                    ['u16', 0],
                    ['u16', 0],
                    ['u16', 0],
                ]);
                return script.callReturn();
            },
        },
        //endregion

        //region 모터 (모디플래닛과 같이 모터 A / 모터 B 를 따로 센다)
        modiplus_motor_speed: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [motorKind(), nth(), valueSlot(), indicator()],
            def: { params: [null, null, number(100), null], type: 'modiplus_motor_speed' },
            paramsKeyMap: { KIND: 0, NTH: 1, SPEED: 2 },
            class: 'modiplus_motor',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                send(script.getField('KIND', script), index(script), 17, [
                    ['s32', clamp(script.getNumberValue('SPEED', script), -100, 100)],
                ]);
                return script.callReturn();
            },
        },
        modiplus_motor_angle: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [motorKind(), nth(), valueSlot(), indicator()],
            def: { params: [null, null, number(0), null], type: 'modiplus_motor_angle' },
            paramsKeyMap: { KIND: 0, NTH: 1, ANGLE: 2 },
            class: 'modiplus_motor',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                // 각도, 빠르기 70, 모드 1 (모디플래닛의 "각도를 정하기" 와 같다)
                send(script.getField('KIND', script), index(script), 18, [
                    ['s16', clamp(script.getNumberValue('ANGLE', script), 0, 360)],
                    ['s16', 70],
                    ['s16', 1],
                ]);
                return script.callReturn();
            },
        },
        modiplus_motor_angle_speed: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [motorKind(), nth(), valueSlot(), valueSlot(), indicator()],
            def: {
                params: [null, null, number(0), number(100), null],
                type: 'modiplus_motor_angle_speed',
            },
            paramsKeyMap: { KIND: 0, NTH: 1, ANGLE: 2, SPEED: 3 },
            class: 'modiplus_motor',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                send(script.getField('KIND', script), index(script), 18, [
                    ['s16', clamp(script.getNumberValue('ANGLE', script), 0, 360)],
                    ['s16', clamp(script.getNumberValue('SPEED', script), 0, 100)],
                    ['s16', 0],
                ]);
                return script.callReturn();
            },
        },
        modiplus_motor_relative_angle: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [
                motorKind(),
                nth(),
                dropdown([
                    [L.modiplus_clockwise, '1'],
                    [L.modiplus_counter_clockwise, '-1'],
                ]),
                valueSlot(),
                indicator(),
            ],
            def: {
                params: [null, null, null, number(0), null],
                type: 'modiplus_motor_relative_angle',
            },
            paramsKeyMap: { KIND: 0, NTH: 1, DIRECTION: 2, ANGLE: 3 },
            class: 'modiplus_motor',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                const direction = Number(script.getField('DIRECTION', script)) || 1;
                const angle =
                    clamp(script.getNumberValue('ANGLE', script), -32000, 32000) * direction;
                // 실행할 때마다 그만큼 더 도는 명령이라 같은 값이어도 매번 보낸다
                send(
                    script.getField('KIND', script),
                    index(script),
                    19,
                    [
                        ['s16', angle],
                        ['s16', 70],
                    ],
                    '',
                    true
                );
                return script.callReturn();
            },
        },
        modiplus_motor_stop: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [motorKind(), nth(), indicator()],
            def: { params: [null, null, null], type: 'modiplus_motor_stop' },
            paramsKeyMap: { KIND: 0, NTH: 1 },
            class: 'modiplus_motor',
            func(sprite, script) {
                // 정지 명령(20)은 데이터가 비어 있으면 모터가 듣지 않는다. 레츠모디 앱처럼 0 네 바이트를 붙인다
                Entry.MODIPLUS.send(script.getField('KIND', script), index(script), 20, [
                    ['u32', 0],
                ]);
                return script.callReturn();
            },
        },
        //endregion

        //region 스피커 (음 높이는 모디플래닛과 같은 주파수)
        modiplus_speaker_tune: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), dropdown(notes), valueSlot(), indicator()],
            def: { params: [null, '1046', number(100), null], type: 'modiplus_speaker_tune' },
            paramsKeyMap: { NTH: 0, NOTE: 1, VOLUME: 2 },
            class: 'modiplus_speaker',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                send('speaker', index(script), 16, [
                    ['u16', Number(script.getField('NOTE', script))],
                    ['u16', clamp(script.getNumberValue('VOLUME', script), 0, 100)],
                ]);
                return script.callReturn();
            },
        },
        modiplus_speaker_frequency: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), valueSlot(), valueSlot(), indicator()],
            def: {
                params: [null, number(1046), number(100), null],
                type: 'modiplus_speaker_frequency',
            },
            paramsKeyMap: { NTH: 0, FREQUENCY: 1, VOLUME: 2 },
            class: 'modiplus_speaker',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                send('speaker', index(script), 16, [
                    ['u16', clamp(script.getNumberValue('FREQUENCY', script), 0, 20000)],
                    ['u16', clamp(script.getNumberValue('VOLUME', script), 0, 100)],
                ]);
                return script.callReturn();
            },
        },
        modiplus_speaker_melody: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [
                nth(),
                dropdown(MODIPLUS_MELODIES.map(([file]) => [L[`modiplus_melody_${file}`], file])),
                valueSlot(),
                indicator(),
            ],
            def: {
                params: [null, null, number(50), null],
                type: 'modiplus_speaker_melody',
            },
            paramsKeyMap: { NTH: 0, MELODY: 1, VOLUME: 2 },
            class: 'modiplus_speaker',
            func(sprite, script) {
                const file = String(script.getField('MELODY', script));
                // .mid 는 멜로디(속성 19), 그 밖의 소리 파일은 음악(속성 18). 상태 1 = 재생 시작
                Entry.MODIPLUS.send(
                    'speaker',
                    index(script),
                    file.indexOf('.mid') >= 0 ? 19 : 18,
                    [
                        ['u8', 1],
                        ['u8', Entry.MODIPLUS.clamp(script.getNumberValue('VOLUME', script), 0, 100)],
                        ['string', `res/${file}`],
                    ],
                    '_melody',
                    true
                );
                return script.callReturn();
            },
        },
        modiplus_speaker_off: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), indicator()],
            def: { params: [null, null], type: 'modiplus_speaker_off' },
            paramsKeyMap: { NTH: 0 },
            class: 'modiplus_speaker',
            func(sprite, script) {
                Entry.MODIPLUS.send('speaker', index(script), 16, [
                    ['u16', 0],
                    ['u16', 0],
                ]);
                return script.callReturn();
            },
        },
        //endregion

        //region 디스플레이
        modiplus_display_text: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), { type: 'Block', accept: 'string' }, indicator()],
            def: { params: [null, text('Hello'), null], type: 'modiplus_display_text' },
            paramsKeyMap: { NTH: 0, TEXT: 1 },
            class: 'modiplus_display',
            func(sprite, script) {
                const value = String(script.getStringValue('TEXT', script)).slice(0, 100);
                Entry.MODIPLUS.send('display', index(script), 17, [['text', value]], '_text');
                return script.callReturn();
            },
        },
        modiplus_display_number: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_line_1, '0'],
                    [L.modiplus_line_2, '20'],
                    [L.modiplus_line_3, '40'],
                ]),
                valueSlot(),
                indicator(),
            ],
            def: { params: [null, null, number(0), null], type: 'modiplus_display_number' },
            paramsKeyMap: { NTH: 0, LINE: 1, VALUE: 2 },
            class: 'modiplus_display',
            func(sprite, script) {
                // 모디플래닛과 같이 x=1, y=0/20/40 (세 줄)
                const line = Number(script.getField('LINE', script)) || 0;
                Entry.MODIPLUS.send(
                    'display',
                    index(script),
                    22,
                    [
                        ['u8', 1],
                        ['u8', line],
                        ['float', Number(script.getNumberValue('VALUE', script)) || 0],
                    ],
                    `_line${line}`
                );
                return script.callReturn();
            },
        },
        modiplus_display_clear: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), indicator()],
            def: { params: [null, null], type: 'modiplus_display_clear' },
            paramsKeyMap: { NTH: 0 },
            class: 'modiplus_display',
            func(sprite, script) {
                Entry.MODIPLUS.send('display', index(script), 21, [['u8', 1]], '_clear');
                return script.callReturn();
            },
        },
        modiplus_display_picture: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [
                nth(),
                dropdown(MODIPLUS_PICTURES.map(([file]) => [L[`modiplus_picture_${file}`], file])),
                indicator(),
            ],
            def: { params: [null, null, null], type: 'modiplus_display_picture' },
            paramsKeyMap: { NTH: 0, PICTURE: 1 },
            class: 'modiplus_display',
            func(sprite, script) {
                // 96 x 96 화면 전체에 그린다
                Entry.MODIPLUS.send(
                    'display',
                    index(script),
                    19,
                    [
                        ['u8', 0],
                        ['u8', 0],
                        ['u8', 96],
                        ['u8', 96],
                        ['string', `res/${script.getField('PICTURE', script)}.bmp`],
                    ],
                    '_picture',
                    true
                );
                return script.callReturn();
            },
        },
        modiplus_display_offset: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [nth(), valueSlot(), valueSlot(), indicator()],
            def: {
                params: [null, number(0), number(0), null],
                type: 'modiplus_display_offset',
            },
            paramsKeyMap: { NTH: 0, X: 1, Y: 2 },
            class: 'modiplus_display',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                send(
                    'display',
                    index(script),
                    25,
                    [
                        ['s8', clamp(script.getNumberValue('X', script), -128, 127)],
                        ['s8', clamp(script.getNumberValue('Y', script), -128, 127)],
                    ],
                    '_offset'
                );
                return script.callReturn();
            },
        },
        modiplus_display_move: {
            ...base,
            skeleton: 'basic',
            statements: [],
            params: [
                nth(),
                dropdown([
                    [L.modiplus_dir_to_right, 'right'],
                    [L.modiplus_dir_to_left, 'left'],
                ]),
                valueSlot(),
                dropdown([
                    [L.modiplus_dir_to_down, 'down'],
                    [L.modiplus_dir_to_up, 'up'],
                ]),
                valueSlot(),
                indicator(),
            ],
            def: {
                params: [null, null, number(10), null, number(10), null],
                type: 'modiplus_display_move',
            },
            paramsKeyMap: { NTH: 0, X_DIR: 1, X: 2, Y_DIR: 3, Y: 4 },
            class: 'modiplus_display',
            func(sprite, script) {
                const { clamp, send } = Entry.MODIPLUS;
                const x = clamp(script.getNumberValue('X', script), 0, 127);
                const y = clamp(script.getNumberValue('Y', script), 0, 127);
                send(
                    'display',
                    index(script),
                    26,
                    [
                        ['s8', script.getField('X_DIR', script) === 'left' ? -x : x],
                        ['s8', script.getField('Y_DIR', script) === 'up' ? -y : y],
                    ],
                    '_move',
                    true // 실행할 때마다 한 번씩 움직인다
                );
                return script.callReturn();
            },
        },
        //endregion
    };

    // ── 엔트리 파이썬 모드: 블록 <-> `MODIPlus.함수(인자...)` 변환 ──
    // 인자 순서는 블록 칸 순서와 같고, 칸 종류에서 변환 규칙을 만든다. (표시 이름과 인자 목록만 아래에 적는다)
    const PY_SYNTAX = {
        modiplus_button_is: 'MODIPlus.button_is(%1, %2)',
        modiplus_dial_value: 'MODIPlus.dial_value(%1, %2)',
        modiplus_tof_value: 'MODIPlus.tof_distance(%1)',
        modiplus_env_value: 'MODIPlus.env_value(%1, %2)',
        modiplus_env_color_is: 'MODIPlus.env_color_is(%1, %2)',
        modiplus_imu_value: 'MODIPlus.imu_value(%1, %2)',
        modiplus_joystick_value: 'MODIPlus.joystick_value(%1, %2)',
        modiplus_joystick_is: 'MODIPlus.joystick_is(%1, %2)',
        modiplus_led_rgb: 'MODIPlus.led_rgb(%1, %2, %3, %4)',
        modiplus_led_off: 'MODIPlus.led_off(%1)',
        modiplus_motor_speed: 'MODIPlus.motor_speed(%1, %2, %3)',
        modiplus_motor_angle: 'MODIPlus.motor_angle(%1, %2, %3)',
        modiplus_motor_angle_speed: 'MODIPlus.motor_angle_speed(%1, %2, %3, %4)',
        modiplus_motor_relative_angle: 'MODIPlus.motor_relative_angle(%1, %2, %3, %4)',
        modiplus_motor_stop: 'MODIPlus.motor_stop(%1, %2)',
        modiplus_speaker_tune: 'MODIPlus.speaker_tune(%1, %2, %3)',
        modiplus_speaker_frequency: 'MODIPlus.speaker_frequency(%1, %2, %3)',
        modiplus_speaker_melody: 'MODIPlus.speaker_melody(%1, %2, %3)',
        modiplus_speaker_off: 'MODIPlus.speaker_off(%1)',
        modiplus_display_text: 'MODIPlus.display_text(%1, %2)',
        modiplus_display_number: 'MODIPlus.display_number(%1, %2, %3)',
        modiplus_display_clear: 'MODIPlus.display_clear(%1)',
        modiplus_display_picture: 'MODIPlus.display_picture(%1, %2)',
        modiplus_display_offset: 'MODIPlus.display_offset(%1, %2, %3)',
        modiplus_display_move: 'MODIPlus.display_move(%1, %2, %3, %4, %5)',
    };
    const { converters } = Entry.block;
    // 값이 모두 숫자인 선택칸(몇 번째, 방향, 음의 주파수, 줄)은 따옴표 없이, 문자인 칸은 따옴표로 감싼다
    const isNumericDropdown = (options) => options.every(([, value]) => value !== '' && !isNaN(Number(value)));
    Object.keys(PY_SYNTAX).forEach((type) => {
        const block = blocks[type];
        const textParams = block.params.map((param) => {
            if (param.type === 'Indicator') {
                return null;
            }
            if (param.type === 'Block') {
                return { type: 'Block', accept: 'string' };
            }
            const options =
                param.type === 'DropdownDynamic'
                    ? [1, 2, 3, 4].map((n) => [String(n), String(n - 1)])
                    : param.options;
            return {
                type: 'Dropdown',
                options,
                value: param.type === 'DropdownDynamic' ? '0' : param.value,
                fontSize: 11,
                bgColor: HW_DARK,
                arrowColor: ARROW,
                converter: isNumericDropdown(options)
                    ? converters.returnStringOrNumberByValue
                    : converters.returnStringValue,
            };
        });
        const isParam = block.skeleton.indexOf('_field') > 0;
        block.syntax = {
            js: [],
            py: [
                isParam
                    ? { syntax: PY_SYNTAX[type], blockType: 'param', textParams }
                    : { syntax: PY_SYNTAX[type], textParams },
            ],
        };
    });

    return blocks;
};

module.exports = Entry.MODIPLUS;
