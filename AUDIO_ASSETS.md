# 에테르 온라인 RPG v6.2 오디오 구성

이번 버전의 추가 오디오는 프로젝트용으로 직접 생성된 오리지널 WAV 리소스입니다.

## 환경음
- `ambience_town.wav` — 마을의 잔잔한 생활 소리와 종소리
- `ambience_field.wav` — 바람과 들새
- `ambience_forest.wav` — 나뭇잎과 숲새
- `ambience_abyss.wav` — 동굴 저음과 물방울 울림
- `ambience_ember.wav` — 불꽃과 용암의 저음
- `ambience_raid.wav` — 화염 폭풍과 레이드 긴장감

## 발소리
지형별 3개 변형이 랜덤 순환됩니다.
- 풀밭: `step_grass1~3.wav`
- 마을 석재: `step_stone1~3.wav`
- 심연 동굴: `step_cave1~3.wav`
- 홍염/레이드 재 지형: `step_ash1~3.wav`

## 몬스터 음성
필드·던전·보스 몬스터 13종에 개별 음성이 연결되어 있습니다.
`voice_<monsterId>.wav`

## 보스 등장음
- 고대 숲 보스
- 심연 던전 보스
- 마그마 타이탄
- 홍염룡 이그니스

## 스킬 효과음
24개 액티브 스킬마다 `skill_<skillId>.wav` 파일이 따로 있으며,
서버가 `skillId`를 전투 이펙트 이벤트에 포함해 클라이언트가 해당 효과음을 재생합니다.

## 음향 믹서
게임 내 음향 설정에서 BGM / SFX / 환경음 볼륨을 각각 조절할 수 있습니다.

## v7-5 생활 효과음
- `life_mining.wav` — 광맥 타격
- `life_logging.wav` — 벌목
- `life_herbalism.wav` — 약초 채집
- `life_fishing.wav` — 낚시 성공
- `life_craft.wav` — 생활 제작 완료
