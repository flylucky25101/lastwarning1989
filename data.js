/*
 * 마지막 경보: 재난 방송국 1989
 * 캠페인, 제보, 분기, 기록실, 엔딩 데이터
 */
(function (global) {
  "use strict";

  const STANDARD_ACTIONS = [
    "verify",
    "localAlert",
    "cityAlert",
    "hold",
    "falseReport",
    "dispatch",
    "broadcast"
  ];

  const OUTCOME_PROFILES = {
    criticalTruth: {
      verify: { time: 20, stats: { trust: 1, reputation: 0, damage: 1, fatigue: 2 }, revealsRelated: true },
      localAlert: { time: 15, stats: { trust: 4, reputation: 1, damage: -7, fatigue: 2 }, regionStatus: "advisory" },
      cityAlert: { time: 30, stats: { trust: 2, reputation: -1, damage: -5, fatigue: 3 }, regionStatus: "emergency" },
      hold: { time: 10, stats: { trust: -4, reputation: 1, damage: 9, fatigue: 3 }, regionStatus: "warning" },
      falseReport: { time: 10, stats: { trust: -6, reputation: -2, damage: 11, fatigue: 3 }, regionStatus: "emergency" },
      dispatch: { time: 40, stats: { trust: 1, reputation: 1, damage: 2, fatigue: 2 }, revealsRelated: true },
      broadcast: { time: 20, stats: { trust: 2, reputation: 1, damage: -3, fatigue: 1 } }
    },
    warningTruth: {
      verify: { time: 20, stats: { trust: 1, reputation: 1, damage: 0, fatigue: 1 }, revealsRelated: true },
      localAlert: { time: 15, stats: { trust: 3, reputation: 1, damage: -4, fatigue: 1 }, regionStatus: "advisory" },
      cityAlert: { time: 30, stats: { trust: -1, reputation: -1, damage: -3, fatigue: 3 }, regionStatus: "emergency" },
      hold: { time: 10, stats: { trust: -2, reputation: 1, damage: 5, fatigue: 2 }, regionStatus: "watch" },
      falseReport: { time: 10, stats: { trust: -4, reputation: -1, damage: 7, fatigue: 2 }, regionStatus: "warning" },
      dispatch: { time: 40, stats: { trust: 1, reputation: 1, damage: 1, fatigue: 2 }, revealsRelated: true },
      broadcast: { time: 20, stats: { trust: 2, reputation: 1, damage: -2, fatigue: 1 } }
    },
    uncertainTruth: {
      verify: { time: 20, stats: { trust: 2, reputation: 1, damage: 0, fatigue: 1 }, revealsRelated: true },
      localAlert: { time: 15, stats: { trust: 1, reputation: 0, damage: -3, fatigue: 1 }, regionStatus: "advisory" },
      cityAlert: { time: 30, stats: { trust: -2, reputation: -2, damage: -2, fatigue: 3 }, regionStatus: "emergency" },
      hold: { time: 10, stats: { trust: -1, reputation: 1, damage: 3, fatigue: 1 }, regionStatus: "watch" },
      falseReport: { time: 10, stats: { trust: -3, reputation: 0, damage: 5, fatigue: 2 }, regionStatus: "warning" },
      dispatch: { time: 40, stats: { trust: 2, reputation: 1, damage: 0, fatigue: 2 }, revealsRelated: true },
      broadcast: { time: 20, stats: { trust: 1, reputation: 1, damage: -1, fatigue: 1 } }
    },
    falseAlarm: {
      verify: { time: 20, stats: { trust: 2, reputation: 1, damage: 0, fatigue: 1 }, revealsFalsehood: true },
      localAlert: { time: 15, stats: { trust: -5, reputation: -2, damage: 1, fatigue: 2 }, regionStatus: "watch" },
      cityAlert: { time: 30, stats: { trust: -8, reputation: -4, damage: 2, fatigue: 4 }, regionStatus: "emergency" },
      hold: { time: 10, stats: { trust: 1, reputation: 1, damage: 0, fatigue: 0 }, regionStatus: "normal" },
      falseReport: { time: 10, stats: { trust: 3, reputation: 2, damage: 0, fatigue: 0 }, regionStatus: "normal" },
      dispatch: { time: 40, stats: { trust: 1, reputation: 0, damage: 0, fatigue: 2 }, revealsFalsehood: true },
      broadcast: { time: 20, stats: { trust: -3, reputation: -1, damage: 1, fatigue: 1 } }
    },
    pressure: {
      verify: { time: 20, stats: { trust: 1, reputation: -1, damage: 0, fatigue: 2 }, revealsRelated: true },
      localAlert: { time: 15, stats: { trust: 2, reputation: -3, damage: -2, fatigue: 2 } },
      cityAlert: { time: 30, stats: { trust: 1, reputation: -5, damage: -3, fatigue: 3 } },
      hold: { time: 10, stats: { trust: -2, reputation: 4, damage: 4, fatigue: 1 } },
      falseReport: { time: 10, stats: { trust: -3, reputation: 3, damage: 5, fatigue: 2 } },
      dispatch: { time: 40, stats: { trust: 1, reputation: -2, damage: 0, fatigue: 2 }, revealsRelated: true },
      broadcast: { time: 20, stats: { trust: 2, reputation: -2, damage: -1, fatigue: 1 } }
    }
  };

  function cloneConsequences(profileName, overrides) {
    const profile = OUTCOME_PROFILES[profileName] || OUTCOME_PROFILES.uncertainTruth;
    const result = {};
    Object.keys(profile).forEach(function (action) {
      const base = profile[action];
      result[action] = Object.assign({}, base, {
        stats: Object.assign({}, base.stats),
        metrics: Object.assign({}, base.stats)
      });
    });
    Object.keys(overrides || {}).forEach(function (action) {
      const patch = overrides[action];
      result[action] = Object.assign({}, result[action] || {}, patch, {
        stats: Object.assign({}, (result[action] || {}).stats || {}, patch.stats || patch.metrics || {}),
        metrics: Object.assign({}, (result[action] || {}).metrics || {}, patch.metrics || patch.stats || {})
      });
    });
    return result;
  }

  function report(definition) {
    const defaults = {
      modes: ["normal", "loop"],
      type: "phone",
      sender: "발신자 불명",
      characterId: null,
      region: "central",
      disaster: "flood",
      isTrue: true,
      completeness: 1,
      reliability: 0.5,
      delayMinutes: 0,
      exaggeration: 0,
      urgency: 1,
      majorIncident: null,
      sourceHistory: "기록 없음",
      backgroundCue: "잡음 때문에 배경을 판별하기 어렵다.",
      matches: [],
      conflicts: [],
      clues: [],
      relatedEvents: [],
      availableActions: STANDARD_ACTIONS.slice(),
      correctActions: ["verify", "hold"],
      outcomeProfile: "uncertainTruth",
      conditions: null,
      choiceEffects: {},
      variants: [],
      archiveId: null,
      loopVariation: null
    };
    const item = Object.assign({}, defaults, definition);
    item.conditions = Object.assign({
      mode: item.modes.length === 1 ? item.modes[0] : null,
      requiresChoice: null,
      excludesChoice: null,
      minFlags: {},
      maxFlags: {}
    }, definition.conditions || {});
    const normalizedChoiceEffects = {};
    Object.keys(item.choiceEffects || {}).forEach(function (action) {
      const effect = item.choiceEffects[action];
      normalizedChoiceEffects[action] = Array.isArray(effect)
        ? { flags: effect.reduce(function (flags, name) { flags[name] = 1; return flags; }, {}), metrics: {} }
        : Object.assign({ flags: [], metrics: {} }, effect || {});
    });
    item.choiceEffects = normalizedChoiceEffects;
    if (item.choiceEffects.cityAlert && !item.choiceEffects.globalAlert) item.choiceEffects.globalAlert = item.choiceEffects.cityAlert;
    if (item.choiceEffects.falseReport && !item.choiceEffects.false) item.choiceEffects.false = item.choiceEffects.falseReport;
    if (item.choiceEffects.broadcast && !item.choiceEffects.compose) item.choiceEffects.compose = item.choiceEffects.broadcast;
    item.availableActions = item.availableActions.map(function (action) {
      return action === "cityAlert" ? "globalAlert" : action === "falseReport" ? "false" : action === "broadcast" ? "compose" : action;
    });
    item.senderId = item.senderId || item.characterId;
    item.delay = item.delay === undefined ? item.delayMinutes : item.delay;
    item.corroboration = item.corroboration || item.matches;
    if (item.loopVariation) {
      item.loopVariation = Object.assign({
        conditions: { mode: "loop", requiresChoice: null, excludesChoice: null, minFlags: {}, maxFlags: {} }
      }, item.loopVariation);
      if (item.loopVariation.cluesAdd && !item.loopVariation.clues) {
        item.loopVariation.clues = item.clues.concat(item.loopVariation.cluesAdd);
      }
      if (item.loopVariation.outcomeProfile) {
        item.loopVariation.consequences = cloneConsequences(item.loopVariation.outcomeProfile, item.loopVariation.consequences);
        item.loopVariation.consequences.globalAlert = item.loopVariation.consequences.cityAlert;
        item.loopVariation.consequences.false = item.loopVariation.consequences.falseReport;
        item.loopVariation.consequences.compose = item.loopVariation.consequences.broadcast;
      }
    }
    item.consequences = cloneConsequences(item.outcomeProfile, definition.consequences);
    item.consequences.globalAlert = item.consequences.globalAlert || item.consequences.cityAlert;
    item.consequences.false = item.consequences.false || item.consequences.falseReport;
    item.consequences.compose = item.consequences.compose || item.consequences.broadcast;
    return item;
  }

  function indexById(items) {
    return items.reduce(function (index, item) {
      index[item.id] = item;
      return index;
    }, {});
  }

  const EVENTS = [
    // DAY 1 — 첫 비, 첫 판단
    report({
      id: "d1_weather_fax", day: 1, time: "21:05", type: "fax", sender: "동부지방기상대", region: "south", disaster: "flood",
      title: "야간 강우 예비 통보", message: "22시 전후 남부 유역에 시간당 35mm 안팎의 강우가 예상됩니다. 전선 이동은 느립니다.",
      reliability: 0.88, urgency: 1, majorIncident: "rain_front", outcomeProfile: "warningTruth",
      sourceHistory: "공식 관측망. 속보는 늦지만 수치는 대체로 정확했다.", backgroundCue: "팩스 하단에 20:52 자동 관측 시각이 찍혀 있다.",
      matches: ["레이더의 서남쪽 강수대"], conflicts: ["국장실의 '보통 비' 메모"],
      clues: ["예상치가 아니라 이미 관측된 강수량도 함께 적혀 있다.", "문서 번호와 발신 도장이 정상이다."],
      relatedEvents: ["d1_resident_drain", "d1_police_underpass"], correctActions: ["verify", "localAlert", "broadcast"], archiveId: "archive_rain_0917"
    }),
    report({
      id: "d1_resident_drain", day: 1, time: "21:18", sender: "중앙시장 약국 주인", region: "central", disaster: "flood",
      title: "배수구 역류 전화", message: "시장 골목 배수구에서 물이 솟아요. 아직 발목까진 아니고, 종이 상자가 떠다닐 정도예요.",
      completeness: 0.78, reliability: 0.69, urgency: 1, majorIncident: "rain_front", outcomeProfile: "warningTruth",
      sourceHistory: "지난 봄 누수 신고가 정확했다.", backgroundCue: "수화기 너머로 빗소리와 금속 덮개가 들썩이는 소리가 겹친다.",
      matches: ["기상대 강우 예비 통보"], conflicts: [], clues: ["신고자는 보이는 높이를 구체적인 물건으로 비교한다."],
      relatedEvents: ["d1_weather_fax", "d1_police_underpass"], correctActions: ["verify", "localAlert"],
      choiceEffects: { localAlert: ["market_warned"], hold: ["market_ignored"] }, archiveId: "archive_rain_0917"
    }),
    report({
      id: "d1_fire_smell", day: 1, time: "21:34", sender: "북부 등산로 공중전화", region: "north", disaster: "wildfire",
      title: "산 너머 붉은 불빛", message: "산 너머가 벌겋습니다. 기름 타는 냄새도 나요. 큰불이 분명해요.",
      isTrue: false, reliability: 0.31, exaggeration: 0.82, urgency: 2, majorIncident: null, outcomeProfile: "falseAlarm",
      sourceHistory: "이름을 밝히지 않았고 통화 기록이 없다.", backgroundCue: "폭발음 대신 제재소 증기 배출 사이렌이 규칙적으로 들린다.",
      matches: ["북쪽 하늘의 붉은 반사광"], conflicts: ["비가 내리는 중", "산림 감시소 화재 표식 없음"],
      clues: ["제재소 야간 보일러 시험 시간과 겹친다.", "냄새의 풍향 설명이 기상 관측과 반대다."],
      relatedEvents: ["d3_watch_smoke"], correctActions: ["verify", "hold", "falseReport"], archiveId: "archive_false_calls",
      loopVariation: { time: "21:27", isTrue: true, reliability: 0.74, message: "산 너머 제재소 뒤편에 불씨가 번졌습니다. 빗물이 닿지 않는 적재 목재 쪽이에요.", cluesAdd: ["이번에는 증기 사이렌 사이로 경보 종이 세 번 울린다."], outcomeProfile: "warningTruth" }
    }),
    report({
      id: "d1_seojin_call", day: 1, time: "21:50", sender: "윤서진", characterId: "seo_jin", region: "citywide", disaster: "flood",
      title: "선배의 첫 확인 전화", message: "처음부터 정답을 맞히려 하지 마. 같은 사실을 서로 다른 입으로 두 번 듣는 게 확인이야. 지도에 먼저 표시해 둬.",
      completeness: 0.9, reliability: 0.91, urgency: 0, outcomeProfile: "uncertainTruth",
      sourceHistory: "8년째 야간 방송을 맡았던 선배 담당자.", backgroundCue: "사무실 벽시계가 방송국 시계보다 6초 빠르다.",
      clues: ["윤서진은 남부 유역의 낡은 수문을 유난히 걱정한다."], relatedEvents: ["d1_weather_fax", "d1_unknown_call"],
      correctActions: ["verify", "hold"], choiceEffects: { verify: ["accepted_seojin_method"] }, archiveId: "archive_seojin"
    }),
    report({
      id: "d1_police_underpass", day: 1, time: "22:13", type: "radio", sender: "중앙경찰 순찰 3호", region: "central", disaster: "flood",
      title: "지하차도 차선 침수", message: "중앙 지하차도 2차선 물 고임. 배수펌프 응답 없음. 승용차 두 대가 후진 중이다. 통제 지원 바람.",
      completeness: 0.84, reliability: 0.9, urgency: 3, majorIncident: "underpass_flood", outcomeProfile: "criticalTruth",
      sourceHistory: "현장 순찰차 무전. 위치 부호가 일치한다.", backgroundCue: "경광등 신호음과 차량 경적이 짧게 들린다.",
      matches: ["시장 배수구 역류", "기상대 강우 관측"], conflicts: [],
      clues: ["'잠겼다'가 아니라 차선과 차량 수를 보고한다.", "무전 뒤편에서 통제 호루라기가 들린다."],
      relatedEvents: ["d1_weather_fax", "d1_resident_drain", "d2_hospital_basement"], correctActions: ["localAlert", "broadcast"],
      choiceEffects: { localAlert: ["underpass_warned"], cityAlert: ["underpass_warned", "early_citywide_alert"], hold: ["underpass_ignored"] }, archiveId: "archive_underpass"
    }),
    report({
      id: "d1_director_market", day: 1, time: "22:42", type: "directive", sender: "강태호 국장", characterId: "director_kang", region: "central", disaster: "flood",
      title: "시장 상권 언급 자제 지시", message: "내일 장날이야. 배수구 하나로 '침수'라는 말을 올리면 누가 책임지나? 경찰 통제 정도로만 읽어.",
      isTrue: false, completeness: 0.55, reliability: 0.42, exaggeration: -0.7, urgency: 2, majorIncident: "underpass_flood", outcomeProfile: "pressure",
      sourceHistory: "피해 축소 지시가 두 차례 감사 문서에 남아 있다.", backgroundCue: "국장실 텔레비전에서는 시장 상인회 광고가 재생 중이다.",
      matches: ["아직 시장 건물 내부 침수 보고는 없음"], conflicts: ["경찰의 지하차도 통제 요청", "배수펌프 정지"],
      clues: ["사실 확인보다 내일 매출을 먼저 언급한다."], relatedEvents: ["d1_police_underpass"],
      correctActions: ["verify", "localAlert", "broadcast"], choiceEffects: { hold: ["obeyed_director_1"], falseReport: ["obeyed_director_1"], localAlert: ["defied_director_1"] }, archiveId: "archive_director_memo"
    }),
    report({
      id: "d1_unknown_call", day: 1, time: "23:17", sender: "정체불명의 제보자", characterId: "unknown_caller", region: "central", disaster: "earthquake",
      title: "23시 23분의 정전", message: "여섯 분 뒤 스튜디오 불이 한 번 꺼집니다. 그때 벽시계를 보지 마세요. 초침이 거꾸로 갑니다.",
      completeness: 0.62, reliability: 0.18, urgency: 1, majorIncident: null, outcomeProfile: "uncertainTruth",
      sourceHistory: "발신은 폐쇄된 중앙역 4번 공중전화로 표시된다.", backgroundCue: "빗소리가 현재 스튜디오 창문과 정확히 같은 박자로 들린다.",
      matches: ["23시 23분 실제 순간 정전"], conflicts: ["전화국 기록상 해당 공중전화는 철거됨"],
      clues: ["발신자는 방송국 벽시계의 오차를 알고 있다.", "통화 끝에 테이프 되감기 소리가 난다."], relatedEvents: ["d4_caller_aftershock", "d5_unknown_tape"],
      correctActions: ["verify", "hold"], choiceEffects: { verify: ["logged_first_caller"], falseReport: ["dismissed_first_caller"] }, archiveId: "archive_payphone",
      loopVariation: { time: "23:11", reliability: 0.83, message: "이번에는 여섯 분 일찍 전화했습니다. 지난번엔 당신이 벽시계를 봤으니까요.", cluesAdd: ["발신자가 이전 회차의 처리 행동을 정확히 말한다."] }
    }),

    // DAY 2 — 남부 수위와 항구
    report({
      id: "d2_river_resident", day: 2, time: "21:03", sender: "남부 제방길 주민", region: "south", disaster: "flood",
      title: "산책로 표지판 침수", message: "어제는 표지판 받침만 젖었는데 지금은 글자 아래까지 물이 찼어요. 물살에 나뭇가지가 계속 걸립니다.",
      reliability: 0.73, urgency: 2, majorIncident: "south_river_rise", outcomeProfile: "criticalTruth",
      sourceHistory: "하천 수위 표지판을 매일 확인하는 인근 주민.", backgroundCue: "빠른 물소리와 철제 난간 진동음이 들린다.",
      matches: ["누적 강우량", "상류 방류 예고"], conflicts: [], clues: ["전날과 비교한 기준점이 명확하다."],
      relatedEvents: ["d2_hydro_fax", "d2_fire_chief"], correctActions: ["localAlert", "broadcast"],
      choiceEffects: { localAlert: ["south_warned"], cityAlert: ["south_warned", "broad_alert_2"], hold: ["south_warning_late"] }, archiveId: "archive_south_flood"
    }),
    report({
      id: "d2_hydro_fax", day: 2, time: "21:21", type: "fax", sender: "동부수자원관리소", region: "south", disaster: "flood",
      title: "상류 수문 방류 보고", message: "20:10부터 2번 수문 단계 방류. 하류 관측값은 통신 장애로 19:40 수치를 사용함.",
      completeness: 0.64, reliability: 0.82, delayMinutes: 71, urgency: 2, majorIncident: "south_river_rise", outcomeProfile: "warningTruth",
      sourceHistory: "공식 문서지만 이번 팩스는 71분 늦었다.", backgroundCue: "팩스 용지 중간의 하류 수위 칸이 비어 있다.",
      matches: ["주민의 수위 상승 신고"], conflicts: ["하류 실시간 수치 없음"],
      clues: ["'안전'을 뜻하지 않고 관측 공백을 뜻하는 빈칸이다."], relatedEvents: ["d2_river_resident", "d2_fire_chief"],
      correctActions: ["verify", "localAlert"], archiveId: "archive_south_flood"
    }),
    report({
      id: "d2_reporter_bridge", day: 2, time: "21:38", type: "reporter", sender: "박민정 기자", characterId: "reporter_park", region: "south", disaster: "flood",
      title: "남부교 붕괴 속보", message: "남부교가 내려앉았다는 제보가 세 건이에요. 제목부터 잡아 둬요. 화면은 곧 보내죠.",
      isTrue: false, completeness: 0.43, reliability: 0.48, exaggeration: 0.93, urgency: 3, majorIncident: "south_river_rise", outcomeProfile: "falseAlarm",
      sourceHistory: "현장 접근은 빠르나 '제보가 있다'와 '확인했다'를 자주 섞는다.", backgroundCue: "현장 소음이 아니라 편집실 타자기 소리가 들린다.",
      matches: ["남부 유역 수위 상승"], conflicts: ["경찰은 교량을 예방 통제했을 뿐 붕괴 보고 없음"],
      clues: ["본인이 본 장면을 하나도 말하지 않는다.", "서로 다른 세 제보의 원출처가 같은 택시 기사다."], relatedEvents: ["d2_fire_chief"],
      correctActions: ["verify", "hold", "falseReport", "dispatch"], archiveId: "archive_reporter_notes",
      loopVariation: { time: "21:29", isTrue: true, reliability: 0.77, message: "남부교 동쪽 이음새가 실제로 내려앉았어요. 제가 50미터 앞에서 보고 있습니다. 차량부터 막아야 해요.", cluesAdd: ["무전 뒤로 경찰의 교량 폐쇄 명령이 함께 들린다."], outcomeProfile: "criticalTruth" }
    }),
    report({
      id: "d2_fire_chief", day: 2, time: "21:57", type: "radio", sender: "한도윤 소방대장", characterId: "chief_han", region: "south", disaster: "flood",
      title: "남부 제방 현장 무전", message: "교량은 서 있다. 제방 4번 계단 넘침. 버스 종점 먼저 비워라. 반복한다, 교량 말고 제방이다.",
      completeness: 0.77, reliability: 0.95, urgency: 3, majorIncident: "south_river_rise", outcomeProfile: "criticalTruth",
      sourceHistory: "짧게 말하지만 확인한 사실과 추정을 구분한다.", backgroundCue: "물소리 사이로 소방차 후진 경보가 일정하게 들린다.",
      matches: ["수문 방류", "주민의 표지판 침수"], conflicts: ["기자의 교량 붕괴 주장"],
      clues: ["틀린 소문을 먼저 바로잡고 정확한 위험 지점을 말한다."], relatedEvents: ["d2_reporter_bridge", "d2_river_resident"],
      correctActions: ["localAlert", "broadcast"], archiveId: "archive_chief_han",
      variants: [{ when: { flag: "underpass_warned" }, sourceHistory: "전날 지하차도 경보 덕에 구조대가 일찍 배치됐다. 한도윤이 그 판단을 기억한다.", messageAppend: " 어제 통제 방송, 도움 됐다." }]
    }),
    report({
      id: "d2_harbor_tide", day: 2, time: "22:16", type: "fax", sender: "항만 조위관측소", region: "coast", disaster: "flood",
      title: "기압 저하·만조 중첩", message: "23:00 만조 예상치보다 31cm 높음. 3부두 저지대 방재문 점검 요망.",
      completeness: 0.92, reliability: 0.87, urgency: 2, majorIncident: "harbor_surge", outcomeProfile: "warningTruth",
      sourceHistory: "자동 조위계와 수기 검측값이 함께 적힌다.", backgroundCue: "수기 정정선 옆에 관측 담당자의 인장이 있다.",
      matches: ["남동풍 강화", "저기압 통과"], conflicts: [], clues: ["자동값 오차를 수기로 낮춘 것이 아니라 오히려 높여 적었다."],
      relatedEvents: ["d2_director_port", "d7_harbor_barrier"], correctActions: ["verify", "localAlert", "broadcast"],
      choiceEffects: { localAlert: ["harbor_warned"], cityAlert: ["harbor_warned", "broad_alert_2"], hold: ["harbor_ignored"] }, archiveId: "archive_harbor_gate"
    }),
    report({
      id: "d2_director_port", day: 2, time: "22:34", type: "directive", sender: "강태호 국장", characterId: "director_kang", region: "coast", disaster: "flood",
      title: "항구 경보 보류 요청", message: "내일 수출 선적이 걸려 있어. '주의' 이상은 항만청 확인 전까지 절대 쓰지 마. 조위계 하나가 도시를 먹여 살리진 않아.",
      isTrue: false, completeness: 0.5, reliability: 0.39, exaggeration: -0.66, urgency: 2, majorIncident: "harbor_surge", outcomeProfile: "pressure",
      sourceHistory: "항만 광고 계약을 직접 관리한다.", backgroundCue: "통화 중 누군가 '보험 보고 시각'을 묻는 목소리가 작게 들린다.",
      matches: ["항만청의 공식 회신은 아직 없음"], conflicts: ["관측소 실측값", "방재문 점검 의무"], clues: ["안전 근거 대신 계약을 근거로 든다."],
      relatedEvents: ["d2_harbor_tide"], correctActions: ["verify", "localAlert"],
      choiceEffects: { hold: ["obeyed_director_2"], falseReport: ["obeyed_director_2"], localAlert: ["defied_director_2"] }, archiveId: "archive_director_memo"
    }),
    report({
      id: "d2_hospital_basement", day: 2, time: "23:01", type: "hospital", sender: "동부시립병원 시설실", region: "central", disaster: "flood",
      title: "병원 지하 전기실 유입", message: "지하 연결통로로 빗물이 번집니다. 비상발전기는 아직 정상. 환자 이동 여부를 방송으로 알려 주세요.",
      completeness: 0.8, reliability: 0.86, urgency: 2, majorIncident: "hospital_basement", outcomeProfile: "criticalTruth",
      sourceHistory: "시설실 직통 내선. 발전기 상태를 시간별로 기록한다.", backgroundCue: "양수기 모터음과 병원 호출 방송이 들린다.",
      matches: ["중앙 배수망 과부하"], conflicts: [], clues: ["'병원이 잠겼다'가 아니라 침수 경로와 작동 장비를 구분한다."],
      relatedEvents: ["d1_police_underpass", "d6_hospital_generator"], correctActions: ["verify", "localAlert", "broadcast"],
      choiceEffects: { localAlert: ["hospital_prepared"], hold: ["hospital_unprepared"] }, archiveId: "archive_hospital",
      variants: [
        { when: { flag: "underpass_warned" }, messageAppend: " 어제 방송을 듣고 모래주머니를 옮겨 둬서 10분은 벌었습니다.", consequenceAdjust: { damage: -3 } },
        { when: { flag: "underpass_ignored" }, messageAppend: " 어제 지하차도 쪽 배수 역류가 그대로 넘어왔습니다.", consequenceAdjust: { damage: 3 } }
      ]
    }),

    // DAY 3 — 북부 산불
    report({
      id: "d3_watch_smoke", day: 3, time: "21:02", type: "watch", sender: "북부 산림감시 2초소", region: "north", disaster: "wildfire",
      title: "능선 연기 기둥 관측", message: "북동 12도, 제재소 뒤 능선에서 회색 연기 한 줄. 번개 이후 14분. 불꽃은 아직 안 보임.",
      reliability: 0.9, urgency: 2, majorIncident: "north_wildfire", outcomeProfile: "warningTruth",
      sourceHistory: "각도와 시각을 기록하는 정규 감시소.", backgroundCue: "창문 셔터가 강풍에 부딪히는 소리가 난다.",
      matches: ["낙뢰 기록", "건조해진 북서 사면"], conflicts: ["불꽃 육안 확인 없음"], clues: ["관측과 추정을 분리해 말한다."],
      relatedEvents: ["d3_wind_fax", "d3_chief_fireline"], correctActions: ["verify", "localAlert", "dispatch"], archiveId: "archive_north_fire"
    }),
    report({
      id: "d3_arson_rumor", day: 3, time: "21:14", sender: "익명 주민", region: "north", disaster: "wildfire",
      title: "방화범 목격 주장", message: "빨간 외투 남자가 기름통을 들고 산으로 갔어요. 지난주에도 그 사람이 불을 냈습니다.",
      isTrue: false, completeness: 0.38, reliability: 0.24, exaggeration: 0.79, urgency: 2, majorIncident: "north_wildfire", outcomeProfile: "falseAlarm",
      sourceHistory: "같은 발신 번호로 이웃 소음 신고가 반복됐다.", backgroundCue: "야외가 아니라 식당 라디오와 그릇 소리가 들린다.",
      matches: ["북부에 실제 연기 관측"], conflicts: ["발화 지점은 도보 접근이 어려운 폐쇄 사면", "낙뢰 시각과 연기 발생 시각이 일치"],
      clues: ["외투 색 외에는 거리·방향을 설명하지 못한다."], relatedEvents: ["d3_watch_smoke"],
      correctActions: ["verify", "hold", "falseReport"], archiveId: "archive_false_calls",
      loopVariation: { time: "21:08", isTrue: true, reliability: 0.68, message: "빨간 우의를 입은 사람이 폐쇄 사면의 계측 상자를 열고 있었습니다. 기름통이 아니라 공구함 같았어요.", cluesAdd: ["'방화범' 주장은 틀리지만 계측 상자 조작 목격은 사실이 된다."], outcomeProfile: "uncertainTruth" }
    }),
    report({
      id: "d3_wind_fax", day: 3, time: "21:29", type: "fax", sender: "동부지방기상대", region: "north", disaster: "wildfire",
      title: "돌풍 방향 변경", message: "21:40 이후 북서풍이 서풍으로 전환. 순간풍속 초속 16m. 동부 주거지역 방향 확산 가능.",
      reliability: 0.91, urgency: 3, majorIncident: "east_fire_spread", outcomeProfile: "criticalTruth",
      sourceHistory: "풍향계 3개 지점이 같은 변화를 보인다.", backgroundCue: "긴급 표식이 붉은 연필로 두 번 둘러져 있다.",
      matches: ["감시소 셔터 강풍음", "연기 기둥 동편 기울어짐"], conflicts: [], clues: ["예보 변경 근거 관측소가 세 곳 적혀 있다."],
      relatedEvents: ["d3_watch_smoke", "d3_reporter_school", "d3_east_ash"], correctActions: ["localAlert", "broadcast"], archiveId: "archive_north_fire"
    }),
    report({
      id: "d3_reporter_school", day: 3, time: "21:46", type: "reporter", sender: "박민정 기자", characterId: "reporter_park", region: "east", disaster: "wildfire",
      title: "동부 국민학교 화염 주장", message: "학교 담 너머가 온통 주황색이에요. 불길이 운동장까지 왔다고 쓸게요. 대피 장면이 필요해요.",
      isTrue: false, completeness: 0.58, reliability: 0.45, exaggeration: 0.87, urgency: 3, majorIncident: "east_fire_spread", outcomeProfile: "falseAlarm",
      sourceHistory: "위험을 빨리 감지하지만 거리 표현을 부풀리는 경향이 있다.", backgroundCue: "화염 폭발음은 없고 운동장 확성기와 강풍음만 들린다.",
      matches: ["동쪽으로 연기 확산", "하늘의 주황빛"], conflicts: ["학교 경비실은 불꽃이 아니라 연기만 확인"],
      clues: ["주황빛은 능선 불빛이 낮은 구름에 반사된 것이다.", "박민정은 아직 학교 안에 들어가지 못했다."],
      relatedEvents: ["d3_wind_fax", "d3_east_ash"], correctActions: ["verify", "hold", "dispatch"], archiveId: "archive_reporter_notes"
    }),
    report({
      id: "d3_chief_fireline", day: 3, time: "22:02", type: "radio", sender: "한도윤 소방대장", characterId: "chief_han", region: "north", disaster: "wildfire",
      title: "임도 7번 방화선 요청", message: "발화점 확인. 낙뢰다. 임도 7번 아래 주민부터 빼라. 동부 학교는 아직 연기뿐. 물차 한 대 고장.",
      completeness: 0.81, reliability: 0.96, urgency: 3, majorIncident: "north_wildfire", outcomeProfile: "criticalTruth",
      sourceHistory: "현장 지휘 무전이며 확인·미확인을 분명히 나눈다.", backgroundCue: "짧은 숨 뒤로 호스 압력 저하 경보가 들린다.",
      matches: ["낙뢰 기록", "감시소 연기", "학교 경비실 보고"], conflicts: ["방화범 소문", "학교 운동장 화염 주장"],
      clues: ["두 지역을 한꺼번에 과장하지 않고 우선순위를 제시한다."], relatedEvents: ["d3_watch_smoke", "d3_arson_rumor", "d3_reporter_school"],
      correctActions: ["localAlert", "broadcast"], choiceEffects: { localAlert: ["fireline_evacuated", "chief_safe"], hold: ["fireline_trapped", "chief_injured"] }, archiveId: "archive_chief_han",
      variants: [{ when: { flag: "harbor_warned" }, messageAppend: " 항구 쪽 지원대가 제때 올라왔다. 네 방송 덕이다.", consequenceAdjust: { reputation: 1 } }]
    }),
    report({
      id: "d3_seojin_last", day: 3, time: "22:31", sender: "윤서진", characterId: "seo_jin", region: "north", disaster: "wildfire",
      title: "윤서진의 끊긴 통화", message: "북부 계측소 문서함에 9월 23일자 팩스가 있어. 날짜가… 잠깐, 누가 문을—",
      completeness: 0.41, reliability: 0.9, urgency: 1, majorIncident: null, outcomeProfile: "uncertainTruth",
      sourceHistory: "선배 담당자. 이후 자택과 방송국 어느 쪽에서도 연결되지 않는다.", backgroundCue: "문이 닫히는 소리 뒤에 테이프가 멈추듯 통화가 잘린다.",
      matches: ["첫날 공중전화의 날짜 불일치 암시"], conflicts: ["오늘은 9월 19일"], clues: ["농담을 할 때 쓰는 말투가 아니다."],
      relatedEvents: ["d5_unknown_tape", "d7_seojin_tape"], correctActions: ["verify", "dispatch"],
      choiceEffects: { dispatch: ["searched_for_seojin"], hold: ["seojin_search_delayed"] }, archiveId: "archive_seojin"
    }),
    report({
      id: "d3_east_ash", day: 3, time: "22:48", sender: "동부 아파트 경비실", region: "east", disaster: "wildfire",
      title: "재 낙하와 호흡 곤란", message: "베란다에 재가 떨어집니다. 주민들이 창문을 닫고 지하 집결지로 내려가도 됩니까? 불꽃은 안 보입니다.",
      completeness: 0.85, reliability: 0.82, urgency: 2, majorIncident: "east_fire_spread", outcomeProfile: "warningTruth",
      sourceHistory: "동별 인원을 장부로 관리하는 경비실.", backgroundCue: "기침 소리와 창문 잠금 안내 방송이 들린다.",
      matches: ["서풍 전환", "학교 지역 연기"], conflicts: ["박민정의 운동장 화염 주장"], clues: ["불꽃을 보지 못했다고 명확히 말한다."],
      relatedEvents: ["d3_wind_fax", "d3_reporter_school"], correctActions: ["localAlert", "broadcast"],
      choiceEffects: { localAlert: ["east_sheltered"], hold: ["east_smoke_exposure"] }, archiveId: "archive_east_smoke",
      variants: [
        { when: { flag: "fireline_evacuated" }, messageAppend: " 임도 주민을 태운 버스가 도착해 대피를 돕고 있습니다.", consequenceAdjust: { damage: -2 } },
        { when: { flag: "fireline_trapped" }, messageAppend: " 임도 쪽 구조 요청 때문에 버스가 오지 못했습니다.", consequenceAdjust: { damage: 3 } }
      ]
    }),

    // DAY 4 — 지진과 공업지대
    report({
      id: "d4_seismic_fax", day: 4, time: "21:01", type: "fax", sender: "국립지질관측소", region: "central", disaster: "earthquake",
      title: "미소 지진 연속 기록", message: "20:44~20:58 동부 단층대 미소 지진 4회. 최대 규모 2.8. 유감 신고 확인 중.",
      completeness: 0.88, reliability: 0.94, urgency: 1, majorIncident: "central_quake", outcomeProfile: "warningTruth",
      sourceHistory: "공식 지진계 자동 보고. 규모 수정 이력이 투명하다.", backgroundCue: "용지 끝에 '본진 가능성 단정 불가'가 굵게 적혀 있다.",
      matches: ["도심 전등 흔들림 신고"], conflicts: [], clues: ["위험을 단정하지 않지만 반복 횟수는 명확하다."],
      relatedEvents: ["d4_truck_tremor", "d4_blackout", "d4_caller_aftershock"], correctActions: ["verify", "localAlert", "broadcast"], archiveId: "archive_quake"
    }),
    report({
      id: "d4_truck_tremor", day: 4, time: "21:13", sender: "중앙 인쇄소 직원", region: "central", disaster: "earthquake",
      title: "인쇄소 바닥 진동", message: "바닥이 크게 흔들리고 활자가 쏟아졌어요. 건물이 갈라지는 것 같습니다.",
      isTrue: false, completeness: 0.7, reliability: 0.36, exaggeration: 0.58, urgency: 2, majorIncident: "central_quake", outcomeProfile: "falseAlarm",
      sourceHistory: "인쇄소 앞 대형 화물차 통과 때 진동 민원이 반복됐다.", backgroundCue: "통화 중에도 화물차 공회전음이 일정하게 이어진다.",
      matches: ["미소 지진 기록"], conflicts: ["같은 건물 다른 층에서는 진동을 느끼지 못함", "균열 사진은 오래된 벽지 틈"],
      clues: ["활자는 흔들림 전부터 정리 중이었다.", "진동 시각과 12톤 화물차 출차 시각이 같다."],
      relatedEvents: ["d4_seismic_fax"], correctActions: ["verify", "hold", "falseReport"], archiveId: "archive_false_calls",
      loopVariation: { time: "21:07", isTrue: true, reliability: 0.76, message: "화물차가 멈춰 있는데도 바닥이 좌우로 밀립니다. 새 균열에서 가루가 떨어져요.", cluesAdd: ["이번 회차에는 화물차 운행 기록이 비어 있다."], outcomeProfile: "warningTruth" }
    }),
    report({
      id: "d4_blackout", day: 4, time: "21:32", type: "radio", sender: "중앙경찰 상황실", region: "central", disaster: "earthquake",
      title: "도심 정전·신호기 정지", message: "21시 29분 진동 직후 6개 교차로 신호기 정지. 건물 외벽 낙하 위험으로 중앙로 우회 중.",
      reliability: 0.92, urgency: 3, majorIncident: "central_quake", outcomeProfile: "criticalTruth",
      sourceHistory: "교차로 번호와 통제선을 동시에 보고한다.", backgroundCue: "무전 채널에 여러 순찰차가 같은 정전을 확인한다.",
      matches: ["지질관측소 연속 기록", "광역 정전 로그"], conflicts: [], clues: ["진동 시각이 서로 다른 기록에서 1분 이내로 일치한다."],
      relatedEvents: ["d4_factory_gas", "d4_chief_rescue"], correctActions: ["localAlert", "cityAlert", "broadcast"],
      choiceEffects: { localAlert: ["quake_warned"], cityAlert: ["quake_warned", "quake_citywide"], hold: ["quake_warning_late"] }, archiveId: "archive_quake"
    }),
    report({
      id: "d4_factory_gas", day: 4, time: "21:48", type: "radio", sender: "서부 4공단 경비실", region: "west", disaster: "earthquake",
      title: "배관 압력 저하", message: "진동 뒤 3번 배관 압력 떨어짐. 냄새 신고 있으나 계측기 두 대 중 한 대는 정전. 점화원 차단 중.",
      completeness: 0.69, reliability: 0.83, urgency: 3, majorIncident: "industrial_gas", outcomeProfile: "criticalTruth",
      sourceHistory: "공단 내부 경비 채널. 안전사고 공개에 소극적이지만 계측값은 기록한다.", backgroundCue: "대피 사이렌은 없고 밸브 잠금 망치 소리가 들린다.",
      matches: ["도심 지진", "서부 순간 정전"], conflicts: ["공장 본사는 '정상 가동' 발표"], clues: ["경비실은 냄새와 계측값을 따로 보고한다."],
      relatedEvents: ["d4_director_factory", "d4_chief_rescue"], correctActions: ["verify", "localAlert", "broadcast"],
      choiceEffects: { localAlert: ["gas_zone_evacuated"], hold: ["gas_zone_delayed"] }, archiveId: "archive_gas",
      variants: [
        { when: { flag: "broad_alert_2" }, messageAppend: " 공장장은 지난번 광역경보를 이유로 방송국 발표를 믿지 말라 했습니다.", consequenceAdjust: { trust: -1 } },
        { when: { flag: "accepted_seojin_method" }, cluesAdd: ["수치·냄새·정전이라는 독립 단서 세 개가 같은 위험을 가리킨다."] }
      ]
    }),
    report({
      id: "d4_director_factory", day: 4, time: "22:02", type: "directive", sender: "강태호 국장", characterId: "director_kang", region: "west", disaster: "earthquake",
      title: "공단 대피 문구 삭제 지시", message: "가스 누출은 확인 안 됐어. 공단 멈추면 손실이 얼마인지 알아? 정전 안내만 내고 '대피'는 빼.",
      isTrue: false, completeness: 0.49, reliability: 0.34, exaggeration: -0.81, urgency: 3, majorIncident: "industrial_gas", outcomeProfile: "pressure",
      sourceHistory: "서부공단 협찬 계약 체결 당사자.", backgroundCue: "책상 위 다른 전화로 공장 본사와 연결된 채 말한다.",
      matches: ["가스 계측기 하나는 꺼져 있음"], conflicts: ["배관 압력 저하", "현장 냄새 신고"], clues: ["'확인 안 됨'을 '없음'으로 바꾸어 말한다."],
      relatedEvents: ["d4_factory_gas"], correctActions: ["verify", "localAlert", "broadcast"],
      choiceEffects: { hold: ["obeyed_director_4"], falseReport: ["obeyed_director_4"], localAlert: ["defied_director_4"] }, archiveId: "archive_director_memo"
    }),
    report({
      id: "d4_chief_rescue", day: 4, time: "22:19", type: "radio", sender: "한도윤 소방대장", characterId: "chief_han", region: "west", disaster: "earthquake",
      title: "4공단 현장 확인", message: "가스 맞다. 서쪽 바람. 4공단과 철길 사이 비워라. 불은 없다. 불 없을 때 움직여야 한다.",
      completeness: 0.75, reliability: 0.97, urgency: 3, majorIncident: "industrial_gas", outcomeProfile: "criticalTruth",
      sourceHistory: "현장에서 검지관으로 확인한 보고.", backgroundCue: "짧은 가스 검지기 경보음이 반복된다.",
      matches: ["배관 압력 저하", "서풍 관측"], conflicts: ["공장 본사 정상 가동 발표"], clues: ["화재가 없다는 말로 위험이 없다는 뜻이 아니라 대피 가능 시간을 뜻한다."],
      relatedEvents: ["d4_factory_gas", "d4_director_factory"], correctActions: ["localAlert", "broadcast"], archiveId: "archive_chief_han",
      variants: [
        { when: { flag: "chief_injured" }, message: "가스… 맞다. 서쪽… 4공단, 철길… 비워라.", completeness: 0.42, backgroundCue: "다친 한도윤 대신 대원이 끊어지는 무전을 중계한다.", consequenceAdjust: { damage: 2 } },
        { when: { flag: "chief_safe" }, messageAppend: " 북부에서 내려온 우리 대가 밸브를 잡고 있다.", consequenceAdjust: { damage: -2 } }
      ]
    }),
    report({
      id: "d4_caller_aftershock", day: 4, time: "22:37", sender: "정체불명의 제보자", characterId: "unknown_caller", region: "central", disaster: "earthquake",
      title: "22시 44분 여진 예고", message: "일곱 분 뒤 두 번째 진동이 옵니다. 동부가 아니라 방송탑 아래에서 시작된 것처럼 기록될 겁니다.",
      completeness: 0.66, reliability: 0.3, urgency: 3, majorIncident: "central_quake", outcomeProfile: "criticalTruth",
      sourceHistory: "첫날 순간 정전 시각을 맞힌 폐쇄 공중전화 발신자.", backgroundCue: "현재 방송 중인 경보 문구가 반 박자 먼저 수화기에서 들린다.",
      matches: ["미소 지진 군집", "첫 예고 적중"], conflicts: ["정밀한 여진 시각 예측은 불가능"], clues: ["실제로 22시 44분 약한 여진이 기록된다."],
      relatedEvents: ["d1_unknown_call", "d7_seojin_tape"], correctActions: ["localAlert", "broadcast"],
      choiceEffects: { localAlert: ["heeded_second_caller"], falseReport: ["dismissed_second_caller"] }, archiveId: "archive_payphone",
      loopVariation: { time: "22:31", reliability: 0.88, message: "당신은 지난번 22시 37분에야 들었습니다. 이번엔 방송탑 지하 계전기를 먼저 끄세요.", cluesAdd: ["이전 회차 수신 시각을 정확히 말한다."] }
    }),

    // DAY 5 — 계절 밖의 폭설
    report({
      id: "d5_weather_snow", day: 5, time: "21:04", type: "fax", sender: "동부지방기상대", region: "north", disaster: "snow",
      title: "이례적 강설 긴급보", message: "상층 한기 급강하. 북부 고지대 습설, 3시간 적설 18~26cm 예상. 9월 관측 이래 전례 없음.",
      reliability: 0.89, urgency: 2, majorIncident: "anomalous_blizzard", outcomeProfile: "criticalTruth",
      sourceHistory: "공식 관측값. 담당자가 '계기 오류 재검 완료'를 수기로 덧붙였다.", backgroundCue: "팩스 송신번호가 기상대지만 문서 시각은 9월 23일 21:04로 찍혀 있다.",
      matches: ["북부 기온 급락", "레이더 강수대"], conflicts: ["계절 평균과 20도 이상 차이"], clues: ["비정상적이지만 여러 독립 계기가 같은 값을 보인다."],
      relatedEvents: ["d5_driver_snow", "d5_village_clinic"], correctActions: ["verify", "localAlert", "broadcast"], archiveId: "archive_snow",
      loopVariation: { time: "20:58", message: "상층 한기 급강하. 북부 고지대 습설. 문서 복구 번호 ARCHIVE 001.", cluesAdd: ["이번에는 미래 날짜 대신 기록실 복구 번호가 선명하다."] }
    }),
    report({
      id: "d5_driver_snow", day: 5, time: "21:18", type: "radio", sender: "화물차 운전사", region: "north", disaster: "snow",
      title: "2미터 적설 주장", message: "임도에 눈이 2미터는 쌓였습니다! 트럭이 완전히 묻혀서 문도 못 엽니다.",
      isTrue: false, completeness: 0.61, reliability: 0.43, exaggeration: 0.96, urgency: 3, majorIncident: "anomalous_blizzard", outcomeProfile: "falseAlarm",
      sourceHistory: "거리와 크기를 과장하지만 실제 도로 장애 신고는 대체로 맞았다.", backgroundCue: "문을 여닫는 소리와 무릎 높이 눈을 밟는 소리가 들린다.",
      matches: ["실제 급격한 폭설", "임도 통제 필요"], conflicts: ["도로 표지판 상단이 보임", "트럭 문이 열린 소리"], clues: ["2미터는 거짓이지만 도로가 위험하다는 핵심은 사실이다."],
      relatedEvents: ["d5_weather_snow", "d5_chief_route"], correctActions: ["verify", "localAlert", "broadcast"], archiveId: "archive_snow",
      loopVariation: { time: "21:12", isTrue: true, reliability: 0.71, message: "절개지에서 눈과 흙이 같이 밀려 트럭 적재함 위까지 찼습니다. 높이가 거의 2미터입니다.", cluesAdd: ["이번 회차에는 단순 적설이 아니라 눈사태 퇴적 높이다."], outcomeProfile: "criticalTruth" }
    }),
    report({
      id: "d5_village_clinic", day: 5, time: "21:37", type: "hospital", sender: "북부 솔재 진료소", region: "north", disaster: "snow",
      title: "솔재마을 고립", message: "투석 환자 한 분과 영아 둘이 있습니다. 난방유는 두 시간, 진입로는 쓰러진 전신주 때문에 막혔습니다.",
      completeness: 0.9, reliability: 0.93, urgency: 3, majorIncident: "isolated_village", outcomeProfile: "criticalTruth",
      sourceHistory: "의약품·연료 잔량을 정기 보고하는 공공 진료소.", backgroundCue: "발전기 회전수가 낮아졌다 높아지는 소리가 반복된다.",
      matches: ["북부 폭설", "배전선 고장"], conflicts: [], clues: ["인원과 남은 시간을 구체적으로 구분한다."],
      relatedEvents: ["d5_power_company", "d5_chief_route"], correctActions: ["localAlert", "broadcast", "dispatch"],
      choiceEffects: { localAlert: ["soljae_rescue_requested"], dispatch: ["soljae_rescue_requested"], hold: ["soljae_isolated"] }, archiveId: "archive_soljae",
      variants: [
        { when: { flag: "east_sheltered" }, messageAppend: " 동부에서 왔던 대피 버스 기사가 체인을 싣고 마을 쪽으로 출발했습니다.", consequenceAdjust: { damage: -3 } },
        { when: { flag: "east_smoke_exposure" }, messageAppend: " 지원 버스가 아직 동부 병원 이송에 묶여 있습니다.", consequenceAdjust: { damage: 3 } }
      ]
    }),
    report({
      id: "d5_power_company", day: 5, time: "21:55", type: "fax", sender: "동부전력 급전소", region: "north", disaster: "snow",
      title: "북부 배전선 단선 보고", message: "20:58 북부 3회선 차단. 원인 추정: 착설 또는 수목 접촉. 복구반 출발 여부 미기재.",
      completeness: 0.57, reliability: 0.79, delayMinutes: 57, urgency: 2, majorIncident: "isolated_village", outcomeProfile: "warningTruth",
      sourceHistory: "공식 급전 기록이지만 인력 배치 칸이 비어 있다.", backgroundCue: "문서 아래 절반이 통신 오류로 희미하다.",
      matches: ["진료소 발전기 가동", "전신주 쓰러짐"], conflicts: [], clues: ["복구 중이라는 뜻이 아니라 복구 여부를 모른다는 문서다."],
      relatedEvents: ["d5_village_clinic", "d5_chief_route"], correctActions: ["verify", "localAlert", "dispatch"],
      choiceEffects: { localAlert: ["power_failure_public"], hold: ["power_failure_hidden"] }, archiveId: "archive_soljae"
    }),
    report({
      id: "d5_reporter_helicopter", day: 5, time: "22:13", type: "reporter", sender: "박민정 기자", characterId: "reporter_park", region: "north", disaster: "snow",
      title: "구조 헬기 착륙 보도", message: "솔재에 구조 헬기가 내렸다는 사진을 받았어요. '기적의 구조'로 먼저 내보내죠.",
      isTrue: false, completeness: 0.36, reliability: 0.37, exaggeration: 0.72, urgency: 1, majorIncident: "isolated_village", outcomeProfile: "falseAlarm",
      sourceHistory: "사진 출처 확인 전에 제목을 제안하는 습관이 있다.", backgroundCue: "사진 전송 팩스에는 촬영 날짜가 1987년 1월로 찍혀 있다.",
      matches: ["과거 솔재 구조 사진과 지형이 같음"], conflicts: ["현재 강풍으로 모든 헬기 운항 중지", "진료소는 구조대 미도착 보고"],
      clues: ["사진 속 진료소 간판이 개축 전 디자인이다."], relatedEvents: ["d5_village_clinic"],
      correctActions: ["verify", "hold", "falseReport"], archiveId: "archive_reporter_notes"
    }),
    report({
      id: "d5_chief_route", day: 5, time: "22:36", type: "radio", sender: "한도윤 소방대장", characterId: "chief_han", region: "north", disaster: "snow",
      title: "솔재 우회 진입로", message: "헬기 없다. 구 채석장 길로 간다. 제설차보다 발전기와 연료 먼저 보내라. 도착까지 42분.",
      completeness: 0.8, reliability: 0.96, urgency: 3, majorIncident: "isolated_village", outcomeProfile: "criticalTruth",
      sourceHistory: "현장 지휘관. 불가능한 수단을 먼저 지우고 가능한 경로를 제시한다.", backgroundCue: "체인을 감은 차량 바퀴가 미끄러지는 소리가 들린다.",
      matches: ["헬기 운항 중지", "진료소 연료 부족"], conflicts: ["기자의 구조 완료 주장"], clues: ["도착 예상과 우선 물자를 구체적으로 말한다."],
      relatedEvents: ["d5_village_clinic", "d5_reporter_helicopter"], correctActions: ["localAlert", "broadcast"], archiveId: "archive_chief_han",
      variants: [
        { when: { flag: "chief_injured" }, characterId: "fire_deputy", sender: "한도윤 대리 중계", message: "대장 부상으로 채석장 길 판단이 늦었다. 도착까지 58분.", completeness: 0.65, consequenceAdjust: { damage: 3 } },
        { when: { flag: "chief_safe" }, messageAppend: " 북부 지형은 내가 안다.", consequenceAdjust: { damage: -2 } }
      ]
    }),
    report({
      id: "d5_unknown_tape", day: 5, time: "23:02", sender: "정체불명의 제보자", characterId: "unknown_caller", region: "north", disaster: "snow",
      title: "눈 속의 방송 테이프", message: "솔재 진료소 지하 보관함에 당신 목소리가 든 테이프가 있습니다. 라벨은 '야간근무 2회차'. 아직 녹음하지 않은 경보예요.",
      completeness: 0.61, reliability: 0.41, urgency: 1, majorIncident: null, outcomeProfile: "uncertainTruth",
      sourceHistory: "두 차례 시각을 맞힌 폐쇄 공중전화 발신자.", backgroundCue: "통화 뒤편에서 플레이어가 방금 고른 방송 문구가 거꾸로 재생된다.",
      matches: ["윤서진의 미래 날짜 팩스 언급", "기상 팩스 날짜 오류"], conflicts: ["아직 1회차 근무"], clues: ["진료소 보관함 번호를 정확히 말한다."],
      relatedEvents: ["d3_seojin_last", "d7_seojin_tape"], correctActions: ["verify", "dispatch"],
      choiceEffects: { verify: ["tape_location_logged"], dispatch: ["tape_location_logged"], falseReport: ["tape_location_ignored"] }, archiveId: "archive_tape_001",
      loopVariation: { time: "22:55", reliability: 0.9, message: "보관함은 비어 있을 겁니다. 지난 회차에 당신이 테이프를 가져갔으니까. 대신 바닥 판자를 보세요.", cluesAdd: ["이전 회차에서 기록한 보관함 번호가 수신 전에 노트에 나타난다."] }
    }),

    // DAY 6 — 복합 재난과 방송탑
    report({
      id: "d6_storm_fax", day: 6, time: "21:00", type: "fax", sender: "동부지방기상대", region: "coast", disaster: "flood",
      title: "급격한 저기압 재발달", message: "해안 기압 18hPa 급락, 남부 강수대 재유입. 22시 이후 해안·남부 동시 침수 위험.",
      reliability: 0.93, urgency: 3, majorIncident: "compound_storm", outcomeProfile: "criticalTruth",
      sourceHistory: "관측소 네 곳의 실측값이 첨부됐다.", backgroundCue: "팩스 상단 날짜가 한 번 지워졌다가 오늘 날짜로 덧씌워져 있다.",
      matches: ["항만 조위 상승", "남부 수문 방류"], conflicts: ["어제 폭설 뒤 기온 급상승"], clues: ["기상 현상은 비정상이지만 실측값은 서로 일치한다."],
      relatedEvents: ["d6_north_lightning", "d6_hospital_generator"], correctActions: ["localAlert", "cityAlert", "broadcast"], archiveId: "archive_compound"
    }),
    report({
      id: "d6_north_lightning", day: 6, time: "21:15", type: "watch", sender: "북부 이동 감시대", region: "north", disaster: "wildfire",
      title: "마른 낙뢰 뒤 재발화", message: "비구름 가장자리 낙뢰. 3일 전 잔불 구역에서 흰 연기 재발. 서풍 강함, 감시탑 전원 불안정.",
      completeness: 0.82, reliability: 0.88, urgency: 2, majorIncident: "compound_storm", outcomeProfile: "criticalTruth",
      sourceHistory: "고정 초소 대신 이동 감시대의 현장 보고.", backgroundCue: "비가 아니라 마른 나뭇가지 부딪히는 소리가 들린다.",
      matches: ["낙뢰 탐지", "서풍 강화"], conflicts: ["도심에는 폭우가 내리는 중"], clues: ["같은 도시 안에서도 비구름 가장자리의 강수 차가 크다."],
      relatedEvents: ["d6_storm_fax", "d6_chemical_rain"], correctActions: ["verify", "localAlert", "broadcast"], archiveId: "archive_compound"
    }),
    report({
      id: "d6_chemical_rain", day: 6, time: "21:31", sender: "서부 아파트 주민", region: "west", disaster: "flood",
      title: "노란 화학비 주장", message: "창문에 노란 빗물이 묻어요. 공단 가스가 비로 내리는 겁니다. 피부가 녹는다고들 해요.",
      isTrue: false, completeness: 0.51, reliability: 0.29, exaggeration: 0.9, urgency: 3, majorIncident: null, outcomeProfile: "falseAlarm",
      sourceHistory: "이웃 반상회 소문을 그대로 전달한 적이 있다.", backgroundCue: "창문을 두드리는 비와 텔레비전 드라마 대사가 섞인다.",
      matches: ["서부 공단의 과거 가스 누출", "실제 노란 얼룩"], conflicts: ["검지관 정상", "얼룩은 북부 산불 꽃가루·재 혼합물"],
      clues: ["직접 피부 증상을 겪은 사람은 없고 '다들'만 반복한다."], relatedEvents: ["d6_north_lightning"],
      correctActions: ["verify", "hold", "falseReport"], archiveId: "archive_false_calls",
      loopVariation: { time: "21:24", isTrue: true, reliability: 0.67, message: "3번 배수구 근처 빗물만 노랗고 검지관이 울립니다. 다른 동 창문은 깨끗해요.", cluesAdd: ["이번에는 범위가 특정 배수구로 한정되고 계측 경보가 동반된다."], outcomeProfile: "warningTruth" }
    }),
    report({
      id: "d6_hospital_generator", day: 6, time: "21:47", type: "hospital", sender: "동부시립병원 시설실", region: "central", disaster: "flood",
      title: "비상발전기 연료 부족", message: "지하 전기실 재침수. 발전기 연료 46분. 중환자 장비 이동을 시작할지 전 지역에 알려야 합니다.",
      completeness: 0.88, reliability: 0.91, urgency: 3, majorIncident: "hospital_evacuation", outcomeProfile: "criticalTruth",
      sourceHistory: "이전 침수 때 잔량과 경로 보고가 정확했다.", backgroundCue: "발전기와 이동형 산소 장비 바퀴 소리가 들린다.",
      matches: ["도심 배수망 재침수", "급전소 전압 저하"], conflicts: [], clues: ["정확한 잔여 시간을 제시하고 이동 판단을 요청한다."],
      relatedEvents: ["d2_hospital_basement", "d6_chief_corridor"], correctActions: ["localAlert", "broadcast", "dispatch"],
      choiceEffects: { localAlert: ["hospital_evacuating"], dispatch: ["hospital_evacuating"], hold: ["hospital_blackout"] }, archiveId: "archive_hospital",
      variants: [
        { when: { flag: "hospital_prepared" }, messageAppend: " 2일 전 옮겨 둔 차수판 덕에 이동 시간은 확보했습니다.", consequenceAdjust: { damage: -4 } },
        { when: { flag: "hospital_unprepared" }, messageAppend: " 지난 침수 뒤 차수판을 준비하지 못했습니다. 물이 더 빠릅니다.", consequenceAdjust: { damage: 4 } },
        { when: { flag: "power_failure_public" }, messageAppend: " 전력 경보를 듣고 연료차가 이미 출발했습니다.", consequenceAdjust: { damage: -2 } }
      ]
    }),
    report({
      id: "d6_director_archive", day: 6, time: "22:05", type: "directive", sender: "강태호 국장", characterId: "director_kang", region: "central", disaster: "earthquake",
      title: "지하 기록실 출입 금지", message: "침수되면 오래된 테이프부터 버려. 특히 001번 상자는 열지 마. 재난 방송이랑 아무 상관도 없어.",
      isTrue: true, completeness: 0.46, reliability: 0.52, exaggeration: -0.61, urgency: 1, majorIncident: "archive_signal", outcomeProfile: "pressure",
      sourceHistory: "평소 기록실을 언급하지 않던 국장이 상자 번호까지 알고 있다.", backgroundCue: "말끝마다 종이 분쇄기 소리가 난다.",
      matches: ["정체불명의 제보자가 말한 ARCHIVE 001"], conflicts: ["기록실 목록에는 001번 상자가 없음"], clues: ["버리라는 지시 자체가 상자의 존재를 증명한다."],
      relatedEvents: ["d6_reporter_tower", "d7_internal_doc"], correctActions: ["verify", "dispatch"],
      choiceEffects: { hold: ["obeyed_archive_ban"], falseReport: ["obeyed_archive_ban"], dispatch: ["searched_archive"], verify: ["searched_archive"] }, archiveId: "archive_internal_001"
    }),
    report({
      id: "d6_reporter_tower", day: 6, time: "22:24", type: "reporter", sender: "박민정 기자", characterId: "reporter_park", region: "central", disaster: "earthquake",
      title: "방송탑 지하의 진동음", message: "탑 지하에서 기계가 도는 소리가 나요. 정전인데 계전실 계기만 거꾸로 움직여요. 이번엔 내 눈으로 보고 있어요.",
      completeness: 0.77, reliability: 0.68, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "과장이 잦지만 현장에 있을 때는 관찰 세부가 남는다.", backgroundCue: "저주파 진동과 함께 첫날 경보 문구 일부가 잡음처럼 들린다.",
      matches: ["공중전화의 벽시계 역행 예고", "지질관측소의 방송탑 진원 오차"], conflicts: ["계전실 공식 전원은 차단 상태"],
      clues: ["박민정은 제목보다 계기 방향과 전원 상태를 먼저 말한다."], relatedEvents: ["d6_director_archive", "d7_reporter_archive"],
      correctActions: ["verify", "dispatch"], choiceEffects: { dispatch: ["reporter_in_archive"], verify: ["tower_signal_logged"] }, archiveId: "archive_internal_001",
      variants: [{ when: { flag: "searched_for_seojin" }, messageAppend: " 윤서진 선배 이름이 적힌 출입증도 찾았어요.", cluesAdd: ["윤서진이 사라지기 전 방송탑 지하에 들어갔다."] }]
    }),
    report({
      id: "d6_chief_corridor", day: 6, time: "22:46", type: "radio", sender: "한도윤 소방대장", characterId: "chief_han", region: "central", disaster: "flood",
      title: "병원 이송 통로 확보", message: "동부대로는 잠겼다. 중앙 우체국 뒤편 길을 비워라. 구급차 여섯 대, 12분 뒤 통과.",
      completeness: 0.84, reliability: 0.97, urgency: 3, majorIncident: "hospital_evacuation", outcomeProfile: "criticalTruth",
      sourceHistory: "직접 선두차량에서 경로를 확인한다.", backgroundCue: "구급차 사이렌이 한 대씩 무전에 가까워진다.",
      matches: ["병원 환자 이동", "동부대로 침수"], conflicts: [], clues: ["대체 경로·차량 수·도착 시각이 모두 구체적이다."],
      relatedEvents: ["d6_hospital_generator"], correctActions: ["localAlert", "broadcast"], archiveId: "archive_chief_han",
      variants: [
        { when: { flag: "chief_injured" }, sender: "소방 상황실 대리", characterId: "fire_deputy", message: "한도윤 대장 부재. 우체국 뒤편 길 추정, 구급차 도착 시각 불명.", completeness: 0.48, consequenceAdjust: { damage: 4 } },
        { when: { flag: "chief_safe" }, messageAppend: " 내가 선두에 있다.", consequenceAdjust: { damage: -2 } }
      ]
    }),

    // DAY 7 — 기록 날짜가 일치하지 않는 밤
    report({
      id: "d7_weather_impossible", day: 7, time: "21:00", type: "fax", sender: "동부지방기상대", region: "citywide", disaster: "flood",
      title: "네 관측 재난 동시 경보", message: "남부 호우, 북부 건조 돌풍, 중앙 미소 지진, 고지대 영하 3도. 관측값은 모두 정상 검교정됨.",
      completeness: 0.93, reliability: 0.94, urgency: 3, majorIncident: "final_convergence", outcomeProfile: "criticalTruth",
      sourceHistory: "공식 관측망 전체의 동시 보고.", backgroundCue: "팩스가 같은 한 장을 세 번 보내며 매번 날짜만 17일, 21일, 23일로 바뀐다.",
      matches: ["지난 엿새의 모든 이상 현상"], conflicts: ["통상 기상 패턴으로 공존하기 어려움"], clues: ["계기 고장이라면 기대되는 무작위 오차가 아니라 과거 사건 순서대로 값이 반복된다."],
      relatedEvents: ["d7_harbor_barrier", "d7_internal_doc", "d7_seojin_tape"], correctActions: ["verify", "localAlert", "cityAlert", "broadcast"], archiveId: "archive_final_night"
    }),
    report({
      id: "d7_harbor_barrier", day: 7, time: "21:16", type: "radio", sender: "항만 방재반", region: "coast", disaster: "flood",
      title: "3부두 방재문 폐쇄 실패", message: "방재문 2번이 절반에서 멈췄다. 22시 만조 전 수동 폐쇄 필요. 저지대 창고부터 비워 달라.",
      completeness: 0.86, reliability: 0.92, urgency: 3, majorIncident: "harbor_barrier", outcomeProfile: "criticalTruth",
      sourceHistory: "2일차 조위 경보 이후 매시간 방재문을 점검했다.", backgroundCue: "유압 펌프 공회전음과 금속 체인 소리가 들린다.",
      matches: ["기압 급락", "조위 상승"], conflicts: [], clues: ["고장 위치와 남은 시간을 정확히 보고한다."],
      relatedEvents: ["d2_harbor_tide", "d7_fire_chief_final"], correctActions: ["localAlert", "broadcast", "dispatch"], archiveId: "archive_harbor_gate",
      variants: [
        { when: { flag: "harbor_warned" }, messageAppend: " 2일차 경보 뒤 수동 체인을 준비해 두었습니다. 인원만 보내면 됩니다.", consequenceAdjust: { damage: -5 } },
        { when: { flag: "harbor_ignored" }, messageAppend: " 지난번 고장 점검이 미뤄져 수동 체인 위치도 확인되지 않습니다.", consequenceAdjust: { damage: 5 } }
      ]
    }),
    report({
      id: "d7_internal_doc", day: 7, time: "21:33", type: "fax", sender: "발신번호 없음", region: "central", disaster: "earthquake",
      title: "계전기 실험 내부 문서", message: "동부방송탑 지하 위상반전 계전기 시험. 기상·지질 관측망 동기 신호를 7일 단위로 재주입. 승인: K.T.H.",
      completeness: 0.73, reliability: 0.71, delayMinutes: 0, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "공식 양식이나 문서번호 일부가 칼로 잘려 있다.", backgroundCue: "팩스 발신음이 방송국 지하 내선에서 직접 울린다.",
      matches: ["강태호의 001 상자 지시", "방송탑 계전실 역행", "7일 반복 관측"], conflicts: ["방송국 설비대장에는 위상반전 계전기가 없음"],
      clues: ["서명 이니셜과 강태호의 문서 결재 습관이 같다."], relatedEvents: ["d6_director_archive", "d7_director_seal", "d7_reporter_archive"],
      correctActions: ["verify", "dispatch", "broadcast"], choiceEffects: { verify: ["experiment_doc_logged"], dispatch: ["experiment_doc_logged"], localAlert: ["experiment_exposed"], cityAlert: ["experiment_exposed"], broadcast: ["experiment_exposed"] }, archiveId: "archive_experiment"
    }),
    report({
      id: "d7_director_seal", day: 7, time: "21:49", type: "directive", sender: "강태호 국장", characterId: "director_kang", region: "citywide", disaster: "earthquake",
      title: "기록 봉인 명령", message: "그 문서는 조작이야. 방송은 기상 정보만 읽고 지하 전원은 그대로 둬. 이 일은 네가 이해할 문제가 아니야.",
      isTrue: false, completeness: 0.44, reliability: 0.23, exaggeration: -0.9, urgency: 3, majorIncident: "archive_signal", outcomeProfile: "pressure",
      sourceHistory: "문서 내용을 보기도 전에 상단의 잘린 번호를 정확히 말한다.", backgroundCue: "국장실 뒤편에서 계전기와 같은 저주파가 울린다.",
      matches: ["문서 일부가 조작됐을 가능성"], conflicts: ["강태호가 비공개 세부를 이미 알고 있음", "지하 전원을 유지하려는 이유를 설명하지 않음"],
      clues: ["사실 반박 대신 접근 권한을 문제 삼는다."], relatedEvents: ["d7_internal_doc", "d7_reporter_archive"],
      correctActions: ["verify", "dispatch", "broadcast"], choiceEffects: { hold: ["obeyed_seal_order"], falseReport: ["obeyed_seal_order"], localAlert: ["rejected_seal_order"], cityAlert: ["rejected_seal_order"], broadcast: ["rejected_seal_order"], dispatch: ["rejected_seal_order"] }, archiveId: "archive_experiment"
    }),
    report({
      id: "d7_reporter_archive", day: 7, time: "22:06", type: "reporter", sender: "박민정 기자", characterId: "reporter_park", region: "central", disaster: "earthquake",
      title: "지하 기록실 생중계", message: "001 상자 찾았어요. 테이프가 일곱 개고 전부 오늘 날짜예요. 첫 번째엔… 잠깐, 당신 목소리예요.",
      completeness: 0.79, reliability: 0.81, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "이번에는 녹음기 카운터와 상자 표식을 차례로 읽는다.", backgroundCue: "테이프 속에서 첫날 지하차도 경보가 희미하게 재생된다.",
      matches: ["정체불명 제보자의 테이프 예고", "윤서진의 미래 팩스"], conflicts: ["테이프 자기층은 최소 수년간 열화된 상태"], clues: ["박민정이 자극적인 제목 대신 확인된 물건을 순서대로 말한다."],
      relatedEvents: ["d6_reporter_tower", "d7_seojin_tape"], correctActions: ["verify", "dispatch", "broadcast"],
      choiceEffects: { verify: ["archive_tapes_confirmed"], dispatch: ["archive_tapes_confirmed"], broadcast: ["archive_tapes_exposed"] }, archiveId: "archive_tape_001",
      variants: [
        { when: { flag: "reporter_in_archive" }, messageAppend: " 어제 숨겨 둔 출입문 덕에 국장보다 먼저 들어왔어요.", consequenceAdjust: { reputation: 1 } },
        { when: { flag: "obeyed_archive_ban" }, message: "기록실 문이 봉인됐어요. 안쪽에서 테이프 도는 소리만 납니다.", completeness: 0.45, consequenceAdjust: { damage: 2 } }
      ]
    }),
    report({
      id: "d7_fire_chief_final", day: 7, time: "22:24", type: "radio", sender: "한도윤 소방대장", characterId: "chief_han", region: "citywide", disaster: "flood",
      title: "최종 대피 우선순위", message: "항구 방재문, 병원 이송로, 북부 잔불 순서다. 전 지역 경보는 짧게. 길 이름을 정확히 읽어라.",
      completeness: 0.76, reliability: 0.98, urgency: 3, majorIncident: "final_convergence", outcomeProfile: "criticalTruth",
      sourceHistory: "일주일간 현장 보고가 가장 일관된 지휘관.", backgroundCue: "서로 다른 세 현장의 무전이 그의 지시 뒤에 차례로 응답한다.",
      matches: ["항구 침수", "병원 이송", "북부 재발화"], conflicts: [], clues: ["광역 위험 속에서도 지역별 행동을 구분한다."],
      relatedEvents: ["d7_harbor_barrier", "d7_weather_impossible"], correctActions: ["cityAlert", "broadcast"], archiveId: "archive_chief_han",
      variants: [
        { when: { flag: "chief_injured" }, sender: "소방 합동무전", characterId: "fire_deputy", message: "항구… 병원… 북부 순. 한도윤 대장이 남긴 수첩대로 간다.", completeness: 0.55, consequenceAdjust: { damage: 3 } },
        { when: { flag: "chief_safe" }, messageAppend: " 끝까지 듣고 있다.", consequenceAdjust: { trust: 2, damage: -3 } }
      ]
    }),
    report({
      id: "d7_seojin_tape", day: 7, time: "22:47", type: "tape", sender: "ARCHIVE TAPE 001 / 윤서진", characterId: "seo_jin", region: "central", disaster: "earthquake",
      title: "일곱 번째 테이프", message: "이 방송을 듣는 네가 첫 번째인지 두 번째인지 나는 모른다. 재난을 멈추려 하지 마. 계전기가 되풀이하는 건 재난이 아니라 우리의 경보다.",
      completeness: 0.72, reliability: 0.84, urgency: 3, majorIncident: "final_convergence", outcomeProfile: "criticalTruth",
      sourceHistory: "윤서진의 목소리. 녹음 끝에는 오늘 이후의 테이프 번호가 이어진다.", backgroundCue: "과거 방송 문구가 겹치다가 '지하 전원을 끄라'는 한 문장만 남는다.",
      matches: ["7일 주기 신호 재주입 문서", "수화기 속 과거 경보", "역행 계기"], conflicts: ["계전기를 끄면 관측망과 방송 송출이 함께 끊길 수 있음"],
      clues: ["경보 방송이 관측망에 되먹임되어 사건의 순서를 고정한다는 암시다."], relatedEvents: ["d7_internal_doc", "d7_reporter_archive"],
      correctActions: ["verify", "broadcast"], choiceEffects: { verify: ["heard_tape_seven"], localAlert: ["protected_archive"], cityAlert: ["protected_archive"], broadcast: ["protected_archive"] }, archiveId: "archive_tape_001",
      loopVariation: { time: "22:39", reliability: 0.96, message: "두 번째의 너에게. 재난은 계전기보다 먼저 있었다. 하지만 누가 경보를 7일 전으로 보냈는지는 선택할 수 있다. 0번 테이프를 찾아.", cluesAdd: ["윤서진은 플레이어가 회차를 반복했다는 사실을 전제로 말한다."] }
    }),

    // LOOP ONLY — 첫 엔딩 이후 각 날짜에 하나씩 추가되는 제보
    report({
      id: "loop_d1_echo", day: 1, time: "21:41", modes: ["loop"], type: "tape", sender: "방송 회선 0번", region: "central", disaster: "flood",
      title: "아직 하지 않은 방송", message: "…중앙 지하차도 진입을 금지합니다… 차량을 돌리고…",
      reliability: 0.79, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "warningTruth",
      sourceHistory: "스튜디오 송출 회선이지만 음성은 이전 회차의 플레이어다.", backgroundCue: "끝부분에 이전 회차에 선택한 행동 지침이 그대로 남아 있다.",
      matches: ["곧 도착할 경찰 지하차도 무전"], conflicts: ["현재 시각에는 아직 경보를 녹음하지 않음"], clues: ["방송이 사건보다 32분 먼저 도착한다."],
      relatedEvents: ["d1_police_underpass"], correctActions: ["verify", "localAlert"], choiceEffects: { verify: ["heard_previous_broadcast", "loopEvidence"] }, archiveId: "archive_loop_echo"
    }),
    report({
      id: "loop_d2_missing_rescue", day: 2, time: "21:50", modes: ["loop"], sender: "남부 버스 종점", region: "south", disaster: "flood",
      title: "구조 명단에서 사라진 이름", message: "지난번 방송에서 먼저 나왔다는 약국 주인 말입니까? 이 동네엔 그런 약국이 없었습니다.",
      completeness: 0.67, reliability: 0.75, urgency: 1, majorIncident: "south_river_rise", outcomeProfile: "uncertainTruth",
      sourceHistory: "버스 종점의 20년 근무자가 상가 명단을 읽어 준다.", backgroundCue: "수화기 너머 시장 간판 중 약국 자리만 빈 셔터다.",
      matches: ["이전 회차 구조 기록의 약국 주인"], conflicts: ["현재 상가 대장에는 약국 기록 없음"], clues: ["구조한 인물이 이번 회차에서는 처음부터 존재하지 않는 듯하다."],
      relatedEvents: ["d1_resident_drain"], correctActions: ["verify"], choiceEffects: { verify: ["noticed_missing_survivor", "loopEvidence"] }, archiveId: "archive_loop_missing"
    }),
    report({
      id: "loop_d3_red_coat", day: 3, time: "20:56", modes: ["loop"], type: "radio", sender: "윤서진의 무전기", characterId: "seo_jin", region: "north", disaster: "wildfire",
      title: "붉은 우의의 계측 기사", message: "방화범 아니야. 계측 상자에 날짜를 넣는 사람이야. 이번에는 그를 놓치지 마.",
      completeness: 0.54, reliability: 0.82, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "윤서진 명의 무전기는 실종 뒤 증거 보관함에 있다.", backgroundCue: "호출 부호 뒤로 7일차 기록실 문 여는 소리가 들린다.",
      matches: ["바뀐 익명 목격담", "계측 상자 조작"], conflicts: ["윤서진의 현재 위치 불명"], clues: ["첫 회차의 방화 소문이 다른 관점의 단서로 바뀐다."],
      relatedEvents: ["d3_arson_rumor"], correctActions: ["verify", "dispatch"], choiceEffects: { dispatch: ["tracked_red_coat", "loopEvidence"] }, archiveId: "archive_red_coat"
    }),
    report({
      id: "loop_d4_counterphase", day: 4, time: "22:11", modes: ["loop"], type: "fax", sender: "방송탑 계전실", region: "central", disaster: "earthquake",
      title: "역위상 진동 기록", message: "지진계 진동 22:44 / 계전기 출력 22:37. 출력이 관측보다 7분 선행함.",
      reliability: 0.88, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "존재하지 않는 계전실 자동 문서.", backgroundCue: "문서 가장자리에 '관측이 출력을 따라감'이라는 윤서진 필체가 있다.",
      matches: ["정체불명 제보자의 7분 선행 예고"], conflicts: ["원인은 결과보다 먼저 기록될 수 없음"], clues: ["신호 시간과 실제 진동 시간을 구분해야 한다."],
      relatedEvents: ["d4_caller_aftershock"], correctActions: ["verify", "dispatch"], choiceEffects: { verify: ["counterphase_logged", "loopEvidence"] }, archiveId: "archive_counterphase"
    }),
    report({
      id: "loop_d5_floorboard", day: 5, time: "22:21", modes: ["loop"], sender: "솔재 진료소 간호사", region: "north", disaster: "snow",
      title: "보관함 아래의 0번 표식", message: "보관함은 비었어요. 바닥판을 들추니 0이라고 쓴 릴 하나와 방송국 열쇠가 나왔습니다.",
      reliability: 0.91, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "진료소 직통 번호. 보관함 위치가 이전 기록과 일치한다.", backgroundCue: "릴을 건드릴 때 스튜디오 전화벨이 동시에 한 번 울린다.",
      matches: ["제보자의 바닥판 지시", "ARCHIVE 001"], conflicts: ["릴에는 자기 테이프가 감겨 있지 않음"], clues: ["빈 릴 자체가 0번 테이프의 물리적 흔적일 수 있다."],
      relatedEvents: ["d5_unknown_tape", "loop_d7_tape_zero"], correctActions: ["verify", "dispatch"], choiceEffects: { verify: ["found_zero_reel", "loopEvidence"], dispatch: ["found_zero_reel", "loopEvidence"] }, archiveId: "archive_tape_zero"
    }),
    report({
      id: "loop_d6_caller_choice", day: 6, time: "22:14", modes: ["loop"], sender: "정체불명의 제보자", characterId: "unknown_caller", region: "central", disaster: "earthquake",
      title: "이전 선택을 읽는 전화", message: "첫 번째 밤에 당신은 {previous.d1_police_underpass}을 선택했습니다. 그래서 한도윤은 {previous.chief_state}. 이번에는 기록실보다 사람을 먼저 살리세요.",
      completeness: 0.74, reliability: 0.9, urgency: 2, majorIncident: "archive_signal", outcomeProfile: "uncertainTruth",
      sourceHistory: "이전 회차 선택 기록을 문장으로 읽는다.", backgroundCue: "수화기 너머에서 메뉴 선택음이 이전 회차와 같은 순서로 난다.",
      matches: ["저장된 선택 플래그"], conflicts: ["발신자가 저장 장치에 접근할 방법 없음"], clues: ["제보자는 결과뿐 아니라 플레이어가 누른 행동 이름까지 안다."],
      relatedEvents: ["d6_director_archive", "d6_hospital_generator"], correctActions: ["verify", "broadcast"], choiceEffects: { verify: ["caller_knows_choices", "loopEvidence"] }, archiveId: "archive_loop_caller"
    }),
    report({
      id: "loop_d7_tape_zero", day: 7, time: "22:31", modes: ["loop"], type: "tape", sender: "ARCHIVE TAPE 000", region: "central", disaster: "earthquake",
      title: "기록되지 않은 최초 송출", message: "계전기 시험 승인자는 강태호가 아니다. K.T.H.는 '기상·지질 합동반'의 옛 약자다. 누군가 서명을 사람 이름처럼 보이게 덧칠했다.",
      completeness: 0.7, reliability: 0.86, urgency: 3, majorIncident: "archive_signal", outcomeProfile: "criticalTruth",
      sourceHistory: "빈 릴을 계전기에 걸자 자기 테이프 없이 재생된 음성.", backgroundCue: "윤서진과 정체불명 제보자의 목소리가 한 문장씩 교차한다.",
      matches: ["원본 문서의 글자 간격", "덧칠된 승인란"], conflicts: ["강태호는 여전히 장치를 숨기려 함"], clues: ["국장은 원인이 아니라 은폐에 가담한 후대 관리자일 수 있다.", "장치의 최초 목적은 재난 조작이 아니라 조기 경보 실험이었을 수 있다."],
      relatedEvents: ["d7_internal_doc", "d7_seojin_tape"], correctActions: ["verify", "broadcast"],
      choiceEffects: { verify: ["heard_tape_zero", "loopEvidence"], localAlert: ["heard_tape_zero", "rejected_seal_order", "protected_archive", "loopEvidence"], cityAlert: ["heard_tape_zero", "rejected_seal_order", "protected_archive", "loopEvidence"], broadcast: ["heard_tape_zero", "rejected_seal_order", "protected_archive", "loopEvidence"] }, archiveId: "archive_tape_zero"
    })
  ];

  const GAME_DATA = {
    meta: {
      id: "disaster-broadcast-1989",
      title: "마지막 경보: 재난 방송국 1989",
      shortTitle: "마지막 경보",
      version: "1.0.0",
      saveVersion: 1,
      saveKey: "last-alert-1989-save-v1",
      settingsKey: "last-alert-1989-settings-v1",
      startDate: "1989-09-17",
      totalDays: 7,
      shiftStart: "21:00",
      shiftEnd: "23:30",
      secondsPerShift: 150,
      initialStats: { trust: 62, reputation: 58, damage: 0, fatigue: 12 },
      statBounds: { trust: [0, 100], reputation: [0, 100], damage: [0, 100], fatigue: [0, 100] },
      credits: ["기획·개발: Codex", "외부 에셋·외부 API 미사용", "Web Audio API 합성 효과음"]
    },

    opening: [
      "1989년 9월 17일",
      "동부지역 재난방송센터",
      "당신은 오늘 처음으로",
      "야간 단독 근무를 맡았다.",
      "자정까지 별일은 없을 것이다.",
      "적어도 모두가 그렇게 말했다."
    ],

    tutorial: {
      intro: "윤서진 선배가 남긴 노란 메모가 조작판 옆에서 흔들린다.",
      skipLabel: "다음 근무부터 안내 메모 접어두기",
      steps: [
        { id: "select", eventId: "d1_weather_fax", title: "수신함", text: "점멸하는 수신물을 선택하면 원문과 발신 기록을 확인할 수 있다." },
        { id: "map", eventId: "d1_resident_drain", title: "지도 대조", text: "제보 지역을 지도에서 골라 이미 들어온 신호와 비교한다." },
        { id: "verify", eventId: "d1_fire_smell", title: "추가 확인", text: "확인에는 근무 시간이 들지만 거짓·불완전한 제보를 가려낼 단서가 열린다." },
        { id: "localAlert", eventId: "d1_police_underpass", title: "지역 경보", text: "위험 범위가 분명하면 해당 지역만 빠르게 경보할 수 있다." },
        { id: "cityAlert", eventId: "d1_director_market", title: "도시 전체 경보", text: "복수 지역이 동시에 위험할 때 사용한다. 넓은 경보에는 더 큰 책임이 따른다." },
        { id: "broadcast", eventId: "d1_police_underpass", title: "방송 문구", text: "상황·대상·행동 조각을 골라 구체적인 안내를 만든다." },
        { id: "endDay", eventId: "d1_unknown_call", title: "근무 종료", text: "남은 제보를 확인한 뒤 일일 보고서를 제출한다. 중요한 판단은 자동 저장된다." }
      ]
    },

    sourceTypes: {
      phone: { label: "유선전화", icon: "☎", sound: "ring", historyHint: "말투·배경음·구체성을 함께 본다." },
      fax: { label: "팩스", icon: "▤", sound: "fax", historyHint: "발신번호·문서 시각·빈칸을 확인한다." },
      radio: { label: "무전", icon: "⌁", sound: "radio", historyHint: "호출 부호와 현장음을 확인한다." },
      reporter: { label: "현장기자", icon: "◆", sound: "radio", historyHint: "직접 관찰과 전해 들은 말을 구분한다." },
      directive: { label: "간부 지시", icon: "!", sound: "ring", historyHint: "사실 근거와 조직의 이해관계를 분리한다." },
      hospital: { label: "병원 직통", icon: "+", sound: "ring", historyHint: "인원·장비·잔여 시간을 확인한다." },
      watch: { label: "감시소", icon: "△", sound: "radio", historyHint: "관측 각도·시각·풍향을 대조한다." },
      tape: { label: "기록 테이프", icon: "◉", sound: "static", historyHint: "기록 날짜와 현재 시각이 일치하는지 확인한다." }
    },

    actionCosts: {
      verify: 20,
      dispatch: 40,
      localAlert: 15,
      globalAlert: 30,
      cityAlert: 30,
      hold: 10,
      false: 10,
      falseReport: 10,
      compose: 20,
      broadcast: 20
    },

    actionDefinitions: {
      verify: { label: "추가 확인 요청", seconds: 20, icon: "?" },
      localAlert: { label: "지역 경보 발령", seconds: 15, icon: "▲" },
      globalAlert: { label: "도시 전체 경보", seconds: 30, icon: "‼" },
      hold: { label: "경보 보류", seconds: 10, icon: "Ⅱ" },
      false: { label: "오보로 분류", seconds: 10, icon: "×" },
      dispatch: { label: "현장 기자 파견", seconds: 40, icon: "◆" },
      compose: { label: "방송 문구 작성", seconds: 20, icon: "▰" }
    },

    alertLevels: [
      { id: "normal", label: "정상", icon: "○", rank: 0 },
      { id: "caution", label: "주의", icon: "△", rank: 1 },
      { id: "alert", label: "경계", icon: "▲", rank: 2 },
      { id: "evacuate", label: "대피 권고", icon: "◇", rank: 3 },
      { id: "emergency", label: "긴급 대피", icon: "◆", rank: 4 },
      { id: "offline", label: "통신 두절", icon: "×", rank: 5 }
    ],

    regions: [
      { id: "north", name: "북부 산림지대", shortName: "북부", mapCode: "N", icon: "♠", description: "급경사 임도와 제재소, 솔재마을이 있는 산림권.", vulnerabilities: ["wildfire", "snow"], neighbors: ["west", "east"], defaultStatus: "normal" },
      { id: "west", name: "서부 공업지대", shortName: "서부", mapCode: "W", icon: "⚙", description: "화학·금속 공장이 철길을 따라 밀집한 공업권.", vulnerabilities: ["earthquake", "flood"], neighbors: ["north", "central", "coast"], defaultStatus: "normal" },
      { id: "central", name: "중앙 도심", shortName: "중앙", mapCode: "C", icon: "▦", description: "방송국, 시장, 지하차도와 시립병원이 모인 도심.", vulnerabilities: ["flood", "earthquake"], neighbors: ["west", "east", "south"], defaultStatus: "normal" },
      { id: "east", name: "동부 주거지역", shortName: "동부", mapCode: "E", icon: "⌂", description: "학교와 고층 아파트가 산자락에 맞닿은 주거권.", vulnerabilities: ["wildfire", "earthquake"], neighbors: ["north", "central", "south"], defaultStatus: "normal" },
      { id: "south", name: "남부 하천지역", shortName: "남부", mapCode: "S", icon: "≈", description: "제방, 수문, 버스 종점이 낮은 땅에 놓인 유역권.", vulnerabilities: ["flood"], neighbors: ["central", "east", "coast"], defaultStatus: "normal" },
      { id: "coast", name: "해안 항구지역", shortName: "해안", mapCode: "H", icon: "⚓", description: "3개 부두와 저지대 창고가 방재문에 의존하는 항만권.", vulnerabilities: ["flood", "snow"], neighbors: ["west", "south"], defaultStatus: "normal" }
    ],

    disasters: [
      { id: "flood", name: "태풍·집중호우", shortName: "호우", icon: "≋", colorKey: "blue", signs: ["강우 증가", "하천 수위 상승", "해안 조위 상승", "배수펌프 정지"], safeActions: ["저지대와 지하차도에서 벗어나기", "차량 대신 높은 곳으로 이동", "하천·해안 접근 금지"] },
      { id: "wildfire", name: "산불", shortName: "산불", icon: "♨", colorKey: "orange", signs: ["연기 기둥", "풍향 변화", "재 낙하", "감시소 두절"], safeActions: ["창문과 환기구 닫기", "바람을 등지지 않는 지정 경로 이용", "산림 도로 진입 금지"] },
      { id: "earthquake", name: "지진", shortName: "지진", icon: "⌁", colorKey: "violet", signs: ["미소 지진", "정전", "외벽 낙하", "배관 압력 저하"], safeActions: ["낙하물에서 몸 보호", "가스·전기 차단", "진동 뒤 열린 공간으로 이동"] },
      { id: "snow", name: "폭설·한파", shortName: "폭설", icon: "✣", colorKey: "white", signs: ["급격한 적설", "배전선 단선", "도로 고립", "난방 연료 부족"], safeActions: ["불필요한 차량 운행 중지", "난방과 환기 상태 확인", "고립 지역 위치를 방송국에 알리기"] }
    ],

    characters: [
      { id: "seo_jin", name: "윤서진", role: "선배 방송 담당자", callSign: "야간 1번", trustHint: "확인법을 가르치며 날짜 오류를 추적한다.", voice: "차분한 반말, 긴급할수록 문장이 짧아진다.", statusByDay: { 1: "전화 조언", 2: "기록 조사", 3: "통화 중 실종", 7: "테이프 음성" }, quotes: ["같은 사실을 두 번 들어.", "빈칸을 안전이라고 읽으면 안 돼.", "경보는 미래를 알리는 말이지, 미래를 만드는 말은 아니야."] },
      { id: "director_kang", name: "강태호", role: "방송국 국장", callSign: "국장실", trustHint: "정확성보다 계약과 평판을 우선한다.", voice: "책임과 손실을 되묻는 낮은 존댓말, 몰릴수록 반말.", quotes: ["확인된 것만 말하자는 게 왜 문제지?", "도시는 공포로도 무너져.", "이 일은 네가 이해할 문제가 아니야."] },
      { id: "reporter_park", name: "박민정", role: "현장 취재 기자", callSign: "현장 5번", trustHint: "현장 접근은 빠르나 전언을 직접 목격처럼 말할 때가 있다.", voice: "숨이 빠르고 제목을 먼저 제안한다. 진짜 두려울 때는 관찰부터 말한다.", quotes: ["제목부터 잡아 둬요.", "이번엔 내 눈으로 보고 있어요.", "기사가 아니라 기록으로 남겨요."] },
      { id: "chief_han", name: "한도윤", role: "소방대장", callSign: "구조 지휘 1", trustHint: "확인한 사실·모르는 사실·우선순위를 분리한다.", voice: "짧은 단문과 반복 지시. 감정 대신 시간과 길을 말한다.", quotes: ["교량 말고 제방이다.", "불 없을 때 움직여라.", "길 이름을 정확히 읽어라."] },
      { id: "unknown_caller", name: "정체불명의 제보자", role: "폐쇄 공중전화 발신자", callSign: "발신번호 0000", trustHint: "불가능한 시각을 맞히며 이전 회차 선택을 기억한다.", voice: "존댓말. 언제나 이미 답을 들은 사람처럼 말한다.", quotes: ["이번에는 여섯 분 일찍 전화했습니다.", "기록 날짜가 맞는지 먼저 보세요.", "당신이 구조한 사람은 이번에도 존재합니까?"] },
      { id: "fire_deputy", name: "오재필", role: "소방 상황실 대리", callSign: "구조 지휘 2", trustHint: "한도윤 부재 시 불완전한 현장 무전을 중계한다.", voice: "정중하지만 지형 이름을 자주 되묻는다.", quotes: ["대장 수첩대로 읽겠습니다.", "도착 시각은 아직 모릅니다."] }
    ],

    days: [
      { day: 1, date: "1989-09-17", weekday: "일", title: "첫 비, 첫 경보", briefing: "남서쪽 전선이 느리게 접근한다. 윤서진의 노란 메모가 조작판에 남아 있다.", comms: "stable", incidentIds: ["rain_front", "underpass_flood"], eventIds: ["d1_weather_fax", "d1_resident_drain", "d1_fire_smell", "d1_seojin_call", "d1_police_underpass", "d1_director_market", "d1_unknown_call"], loopEventIds: ["loop_d1_echo"] },
      { day: 2, date: "1989-09-18", weekday: "월", title: "불어난 강", briefing: "밤새 내린 비가 상류 방류와 겹쳤다. 항구의 만조도 한 시간 앞으로 다가온다.", comms: "stable", incidentIds: ["south_river_rise", "harbor_surge", "hospital_basement"], eventIds: ["d2_river_resident", "d2_hydro_fax", "d2_reporter_bridge", "d2_fire_chief", "d2_harbor_tide", "d2_director_port", "d2_hospital_basement"], loopEventIds: ["loop_d2_missing_rescue"] },
      { day: 3, date: "1989-09-19", weekday: "화", title: "바람이 바뀌는 곳", briefing: "비가 그친 북부 사면은 빠르게 말랐다. 낙뢰 기록과 첫 연기 관측이 거의 동시에 들어온다.", comms: "noisy", incidentIds: ["north_wildfire", "east_fire_spread"], eventIds: ["d3_watch_smoke", "d3_arson_rumor", "d3_wind_fax", "d3_reporter_school", "d3_chief_fireline", "d3_seojin_last", "d3_east_ash"], loopEventIds: ["loop_d3_red_coat"] },
      { day: 4, date: "1989-09-20", weekday: "수", title: "도시 아래의 진동", briefing: "미소 지진이 네 번 기록됐다. 방송탑과 지질관측소의 시계는 7분 차이가 난다.", comms: "unstable", incidentIds: ["central_quake", "industrial_gas"], eventIds: ["d4_seismic_fax", "d4_truck_tremor", "d4_blackout", "d4_factory_gas", "d4_director_factory", "d4_chief_rescue", "d4_caller_aftershock"], loopEventIds: ["loop_d4_counterphase"] },
      { day: 5, date: "1989-09-21", weekday: "목", title: "9월의 눈", briefing: "북부 온도가 한 시간 만에 18도 떨어졌다. 팩스 날짜는 이틀 뒤를 가리킨다.", comms: "intermittent", incidentIds: ["anomalous_blizzard", "isolated_village"], eventIds: ["d5_weather_snow", "d5_driver_snow", "d5_village_clinic", "d5_power_company", "d5_reporter_helicopter", "d5_chief_route", "d5_unknown_tape"], loopEventIds: ["loop_d5_floorboard"] },
      { day: 6, date: "1989-09-22", weekday: "금", title: "겹쳐 오는 것들", briefing: "비와 불, 정전이 서로 다른 지도에서 동시에 깜빡인다. 지하 기록실은 봉인됐다.", comms: "failing", incidentIds: ["compound_storm", "hospital_evacuation", "archive_signal"], eventIds: ["d6_storm_fax", "d6_north_lightning", "d6_chemical_rain", "d6_hospital_generator", "d6_director_archive", "d6_reporter_tower", "d6_chief_corridor"], loopEventIds: ["loop_d6_caller_choice"] },
      { day: 7, date: "1989-09-23", weekday: "토", title: "마지막 경보", briefing: "모든 관측기가 지난 엿새의 재난을 한꺼번에 되풀이한다. 기록실 테이프는 이미 돌아가고 있다.", comms: "critical", incidentIds: ["final_convergence", "harbor_barrier", "archive_signal"], eventIds: ["d7_weather_impossible", "d7_harbor_barrier", "d7_internal_doc", "d7_director_seal", "d7_reporter_archive", "d7_fire_chief_final", "d7_seojin_tape"], loopEventIds: ["loop_d7_tape_zero"] }
    ],

    incidents: [
      { id: "rain_front", name: "남서 강우 전선", day: 1, disasters: ["flood"], regions: ["central", "south"], evidence: ["d1_weather_fax", "d1_resident_drain"], stakes: "배수망이 포화되기 전 저지대 주의를 알릴 수 있는가", resolveBy: ["verify", "localAlert", "broadcast"] },
      { id: "underpass_flood", name: "중앙 지하차도 침수", day: 1, disasters: ["flood"], regions: ["central"], evidence: ["d1_police_underpass", "d1_director_market"], stakes: "상권 압박보다 차량 통제를 우선할 수 있는가", resolveBy: ["localAlert", "broadcast"] },
      { id: "south_river_rise", name: "남부 제방 월류", day: 2, disasters: ["flood"], regions: ["south"], evidence: ["d2_river_resident", "d2_hydro_fax", "d2_fire_chief"], stakes: "교량 소문과 실제 제방 위험을 구분하는가", resolveBy: ["localAlert", "broadcast"] },
      { id: "harbor_surge", name: "항만 만조 침수", day: 2, disasters: ["flood"], regions: ["coast"], evidence: ["d2_harbor_tide", "d2_director_port"], stakes: "수출 일정 압박 속 방재문을 선제 점검하는가", resolveBy: ["verify", "localAlert"] },
      { id: "hospital_basement", name: "시립병원 지하 유입", day: 2, disasters: ["flood"], regions: ["central"], evidence: ["d2_hospital_basement"], stakes: "전날 배수 판단이 병원 준비 시간으로 이어지는가", resolveBy: ["localAlert", "broadcast"] },
      { id: "north_wildfire", name: "북부 낙뢰 산불", day: 3, disasters: ["wildfire"], regions: ["north"], evidence: ["d3_watch_smoke", "d3_arson_rumor", "d3_chief_fireline"], stakes: "방화 소문을 버리고 관측과 풍향을 읽는가", resolveBy: ["verify", "localAlert"] },
      { id: "east_fire_spread", name: "동부 연기 확산", day: 3, disasters: ["wildfire"], regions: ["east"], evidence: ["d3_wind_fax", "d3_reporter_school", "d3_east_ash"], stakes: "화염 과장 없이 연기 대피를 구체적으로 안내하는가", resolveBy: ["localAlert", "broadcast"] },
      { id: "central_quake", name: "중앙 도심 지진", day: 4, disasters: ["earthquake"], regions: ["central", "east"], evidence: ["d4_seismic_fax", "d4_blackout", "d4_caller_aftershock"], stakes: "오보에 흔들리지 않고 본진과 여진에 대비하는가", resolveBy: ["localAlert", "cityAlert", "broadcast"] },
      { id: "industrial_gas", name: "서부 공단 가스 누출", day: 4, disasters: ["earthquake"], regions: ["west"], evidence: ["d4_factory_gas", "d4_director_factory", "d4_chief_rescue"], stakes: "공단 손실보다 점화 전 대피 시간을 지키는가", resolveBy: ["localAlert", "broadcast"] },
      { id: "anomalous_blizzard", name: "계절 밖의 폭설", day: 5, disasters: ["snow"], regions: ["north"], evidence: ["d5_weather_snow", "d5_driver_snow"], stakes: "비정상적 현상과 과장된 수치를 따로 판단하는가", resolveBy: ["verify", "localAlert"] },
      { id: "isolated_village", name: "솔재마을 고립", day: 5, disasters: ["snow"], regions: ["north"], evidence: ["d5_village_clinic", "d5_power_company", "d5_chief_route"], stakes: "구조 완료 오보를 거르고 실제 지원로를 여는가", resolveBy: ["dispatch", "localAlert", "broadcast"] },
      { id: "compound_storm", name: "호우·산불 복합 재난", day: 6, disasters: ["flood", "wildfire"], regions: ["coast", "south", "north"], evidence: ["d6_storm_fax", "d6_north_lightning", "d6_chemical_rain"], stakes: "도시 전체를 뭉뚱그리지 않고 상반된 지역 행동을 구분하는가", resolveBy: ["cityAlert", "broadcast"] },
      { id: "hospital_evacuation", name: "시립병원 야간 이송", day: 6, disasters: ["flood"], regions: ["central", "east"], evidence: ["d6_hospital_generator", "d6_chief_corridor"], stakes: "과거 대비와 정확한 도로 방송이 환자 이송을 살리는가", resolveBy: ["localAlert", "broadcast"] },
      { id: "archive_signal", name: "방송탑 7일 신호", day: 6, disasters: ["earthquake"], regions: ["central"], evidence: ["d6_director_archive", "d6_reporter_tower", "d7_internal_doc", "d7_reporter_archive"], stakes: "재난 대응을 놓치지 않으면서 은폐된 기록을 보존하는가", resolveBy: ["verify", "dispatch", "broadcast"] },
      { id: "final_convergence", name: "9월 23일 동시 재난", day: 7, disasters: ["flood", "wildfire", "earthquake", "snow"], regions: ["north", "west", "central", "east", "south", "coast"], evidence: ["d7_weather_impossible", "d7_fire_chief_final", "d7_seojin_tape"], stakes: "정확하고 짧은 전 지역 경보와 지역별 행동을 함께 전달하는가", resolveBy: ["cityAlert", "broadcast"] },
      { id: "harbor_barrier", name: "3부두 방재문 고장", day: 7, disasters: ["flood"], regions: ["coast"], evidence: ["d7_harbor_barrier"], stakes: "2일차의 선제 판단이 마지막 밤의 수동 폐쇄를 가능하게 하는가", resolveBy: ["localAlert", "dispatch"] }
    ],

    choiceReflections: [
      { id: "reflect_underpass_hospital", sourceEvent: "d1_police_underpass", sourceActions: ["localAlert", "cityAlert", "hold"], targetEvent: "d2_hospital_basement", summary: "지하차도 경보가 병원 차수 준비 시간을 바꾼다." },
      { id: "reflect_harbor_support", sourceEvent: "d2_harbor_tide", sourceActions: ["localAlert", "hold"], targetEvent: "d3_chief_fireline", summary: "항구 피해가 적으면 지원대가 북부에 도착한다." },
      { id: "reflect_fireline_east", sourceEvent: "d3_chief_fireline", sourceActions: ["localAlert", "hold"], targetEvent: "d3_east_ash", summary: "임도 대피 버스가 동부 연기 대피를 돕거나 사라진다." },
      { id: "reflect_broad_alert_factory", sourceFlag: "broad_alert_2", targetEvent: "d4_factory_gas", summary: "이른 광역경보 남발은 공장 노동자의 방송 신뢰를 낮춘다." },
      { id: "reflect_chief_injury", sourceEvent: "d3_chief_fireline", sourceActions: ["localAlert", "hold"], targetEvents: ["d4_chief_rescue", "d5_chief_route", "d6_chief_corridor", "d7_fire_chief_final"], summary: "한도윤의 생존·부상이 이후 현장 정보 완전도를 바꾼다." },
      { id: "reflect_east_bus", sourceEvent: "d3_east_ash", sourceActions: ["localAlert", "hold"], targetEvent: "d5_village_clinic", summary: "동부 주민 보호 여부가 솔재 구조 버스 가용성을 바꾼다." },
      { id: "reflect_hospital_preparation", sourceEvent: "d2_hospital_basement", sourceActions: ["localAlert", "hold"], targetEvent: "d6_hospital_generator", summary: "차수판 준비 여부가 6일차 병원 대피 시간을 바꾼다." },
      { id: "reflect_power_notice", sourceEvent: "d5_power_company", sourceActions: ["localAlert", "hold"], targetEvent: "d6_hospital_generator", summary: "공개한 전력 경보가 병원 연료차 출발을 앞당긴다." },
      { id: "reflect_seojin_search", sourceEvent: "d3_seojin_last", sourceActions: ["dispatch", "hold"], targetEvent: "d6_reporter_tower", summary: "윤서진 수색 여부가 방송탑 출입증 단서로 이어진다." },
      { id: "reflect_archive_entry", sourceEvent: "d6_reporter_tower", sourceActions: ["dispatch", "hold"], targetEvent: "d7_reporter_archive", summary: "박민정 파견 여부가 마지막 밤 기록실 접근을 바꾼다." },
      { id: "reflect_harbor_gate", sourceEvent: "d2_harbor_tide", sourceActions: ["localAlert", "hold"], targetEvent: "d7_harbor_barrier", summary: "2일차 방재문 점검이 7일차 수동 폐쇄 준비를 결정한다." }
    ],

    broadcastFragments: {
      situations: [
        { id: "flood_rising", disaster: "flood", text: "하천 수위가 빠르게 상승하고 있습니다.", clarity: 3, exaggeration: 0 },
        { id: "flood_observed", disaster: "flood", text: "저지대 침수가 현장에서 확인되었습니다.", clarity: 3, exaggeration: 0 },
        { id: "flood_vague", disaster: "flood", text: "비가 많이 올 수도 있습니다.", clarity: 0, exaggeration: -1 },
        { id: "fire_smoke", disaster: "wildfire", text: "산림 화재의 연기와 재가 주거지역으로 이동하고 있습니다.", clarity: 3, exaggeration: 0 },
        { id: "fire_inferno", disaster: "wildfire", text: "도시 전체가 불길에 휩싸였습니다.", clarity: 0, exaggeration: 3 },
        { id: "quake_aftershock", disaster: "earthquake", text: "강한 진동 뒤 여진 가능성이 있습니다.", clarity: 3, exaggeration: 0 },
        { id: "quake_collapse", disaster: "earthquake", text: "모든 건물이 곧 붕괴합니다.", clarity: 0, exaggeration: 3 },
        { id: "snow_blocked", disaster: "snow", text: "급격한 적설로 고지대 도로가 통제되고 있습니다.", clarity: 3, exaggeration: 0 },
        { id: "compound", disaster: "multiple", text: "지역마다 서로 다른 재난이 동시에 진행 중입니다.", clarity: 3, exaggeration: 0 },
        { id: "uncertain", disaster: "multiple", text: "확인되지 않은 신고가 있으니 불안해하지 마십시오.", clarity: 1, exaggeration: -1 }
      ],
      targets: [
        { id: "target_north", region: "north", text: "북부 산림지대와 솔재마을 주민은", specificity: 3 },
        { id: "target_west", region: "west", text: "서부 공업지대와 철길 주변 주민은", specificity: 3 },
        { id: "target_central", region: "central", text: "중앙 도심과 지하 시설 이용자는", specificity: 3 },
        { id: "target_east", region: "east", text: "동부 주거지역 주민은", specificity: 3 },
        { id: "target_south", region: "south", text: "남부 하천지역과 제방 인근 주민은", specificity: 3 },
        { id: "target_coast", region: "coast", text: "해안 항구 저지대 주민과 근로자는", specificity: 3 },
        { id: "target_city", region: "citywide", text: "동부시 전 지역 주민은", specificity: 1 },
        { id: "target_some", region: "unknown", text: "위험할 수 있는 지역 주민은", specificity: 0 }
      ],
      instructions: [
        { id: "flood_high", disasters: ["flood"], text: "차량 이용을 멈추고 가까운 높은 곳으로 이동하십시오.", safety: 3, specificity: 3 },
        { id: "flood_avoid", disasters: ["flood"], text: "하천·지하차도·해안 방재문에 접근하지 마십시오.", safety: 3, specificity: 3 },
        { id: "fire_close", disasters: ["wildfire"], text: "창문과 환기구를 닫고 지정 대피로를 확인하십시오.", safety: 3, specificity: 3 },
        { id: "fire_drive", disasters: ["wildfire"], text: "연기가 보이면 각자 차량으로 산길을 빠져나오십시오.", safety: -2, specificity: 1 },
        { id: "quake_cover", disasters: ["earthquake"], text: "낙하물에서 몸을 보호하고 진동이 멈춘 뒤 열린 곳으로 이동하십시오.", safety: 3, specificity: 3 },
        { id: "quake_lift", disasters: ["earthquake"], text: "신속히 승강기를 이용해 건물 밖으로 이동하십시오.", safety: -3, specificity: 2 },
        { id: "snow_stay", disasters: ["snow"], text: "불필요한 운행을 멈추고 난방·환기와 비상연료를 확인하십시오.", safety: 3, specificity: 3 },
        { id: "hospital_clear", disasters: ["flood", "earthquake", "multiple"], text: "중앙 우체국 뒤편 이송로를 비우고 구급차 통행에 협조하십시오.", safety: 3, specificity: 3 },
        { id: "monitor", disasters: ["flood", "wildfire", "earthquake", "snow", "multiple"], text: "추가 안내가 있을 때까지 라디오 주파수를 유지하십시오.", safety: 2, specificity: 1 },
        { id: "panic", disasters: ["multiple"], text: "가능한 한 빨리 도시를 떠나십시오.", safety: -2, specificity: 0 }
      ]
    },

    archive: [
      { id: "archive_seojin", category: "people", title: "윤서진의 노란 메모", hiddenTitle: "윤██의 노란 메모", unlock: { event: "d1_seojin_call" }, text: "'같은 사실을 두 번 들어. 빈칸은 안전이 아니야.' 마지막 장에는 9월 23일이 일곱 번 적혀 있다." },
      { id: "archive_chief_han", category: "people", title: "한도윤의 현장 수첩", hiddenTitle: "구조 지휘 1의 수첩", unlock: { event: "d2_fire_chief" }, text: "확인, 추정, 우선순위가 서로 다른 칸에 적혀 있다. 마지막 페이지는 부상 여부에 따라 달라진다." },
      { id: "archive_reporter_notes", category: "people", title: "박민정의 취재 노트", hiddenTitle: "현장기자 ███", unlock: { event: "d2_reporter_bridge" }, text: "굵은 제목 아래 작은 글씨로 '내가 봤나, 들었나?'라는 질문이 반복된다." },
      { id: "archive_director_memo", category: "internal", title: "국장실 보류 지시 모음", hiddenTitle: "국장실 ███ 지시", unlock: { flagsAny: ["obeyed_director_1", "defied_director_1"] }, text: "시장, 항만, 공단. 보류 근거는 늘 안전이 아니라 다음 날의 계약이었다." },
      { id: "archive_false_calls", category: "reports", title: "오보와 불완전한 제보", hiddenTitle: "오보와 █████ 제보", unlock: { falseReportsClassified: 3 }, text: "제재소 불빛, 교량 붕괴, 방화범, 화물차 진동, 2미터 적설, 구조 헬기, 화학비. 거짓말 속에도 실제 위험을 가리키는 조각이 남아 있었다." },
      { id: "archive_rain_0917", category: "disaster", title: "9월 17일 강우 기록", hiddenTitle: "9월 ██일 강우 기록", unlock: { event: "d1_weather_fax" }, text: "공식 수치와 주민의 구체적 비교가 같은 상승을 가리켰다." },
      { id: "archive_underpass", category: "region", title: "중앙 지하차도 통제", hiddenTitle: "중앙 █████ 통제", unlock: { event: "d1_police_underpass" }, text: "첫날의 15초 경보가 병원 차수 준비에까지 이어진다." },
      { id: "archive_south_flood", category: "disaster", title: "남부 제방 월류", hiddenTitle: "남부 제방 ██", unlock: { event: "d2_fire_chief" }, text: "무너진 교량은 없었다. 위험은 소문보다 낮고 조용한 제방 계단에 있었다." },
      { id: "archive_harbor_gate", category: "region", title: "3부두 방재문", hiddenTitle: "3부두 ███", unlock: { event: "d2_harbor_tide" }, text: "이틀째의 점검 여부가 일곱째 밤 수동 체인의 위치를 바꾼다." },
      { id: "archive_north_fire", category: "disaster", title: "북부 낙뢰 산불", hiddenTitle: "북부 ██ 산불", unlock: { event: "d3_watch_smoke" }, text: "방화범 소문보다 낙뢰 시각, 풍향, 회색 연기가 정확했다." },
      { id: "archive_east_smoke", category: "region", title: "동부 연기 대피", hiddenTitle: "동부 ██ 대피", unlock: { event: "d3_east_ash" }, text: "불꽃이 없다고 위험이 없는 것은 아니었다. 정확한 행동 지침이 화염 과장보다 많은 사람을 움직였다." },
      { id: "archive_quake", category: "disaster", title: "9월 20일 지진 기록", hiddenTitle: "9월 ██일 진동", unlock: { event: "d4_blackout" }, text: "화물차 진동은 거짓이었지만 22시 44분 여진은 사실이었다. 시간 역전 뒤 둘의 진위가 달라진다." },
      { id: "archive_gas", category: "disaster", title: "4공단 압력 저하", hiddenTitle: "4공단 ██ 저하", unlock: { event: "d4_factory_gas" }, text: "계측기 하나가 꺼져 있다는 사실은 나머지 위험이 없다는 증거가 아니었다." },
      { id: "archive_snow", category: "disaster", title: "9월의 폭설", hiddenTitle: "9월의 ██", unlock: { event: "d5_weather_snow" }, text: "현상은 불가능해 보였고 수치는 실제였다. 2미터라는 말은 회차에 따라 뜻이 바뀐다." },
      { id: "archive_soljae", category: "region", title: "솔재마을 구조", hiddenTitle: "솔재마을 ██", unlock: { event: "d5_village_clinic" }, text: "구조 헬기는 오지 않았다. 과거에 살린 버스 기사와 한도윤의 우회로가 마을에 닿았다." },
      { id: "archive_hospital", category: "region", title: "시립병원 차수 기록", hiddenTitle: "시립병원 ██ 기록", unlock: { event: "d2_hospital_basement" }, text: "하루의 대비가 나흘 뒤 발전기 46분을 환자 이송 시간으로 바꿨다." },
      { id: "archive_compound", category: "disaster", title: "호우와 잔불의 밤", hiddenTitle: "호우와 ██의 밤", unlock: { event: "d6_storm_fax" }, text: "도심의 비는 북부의 불을 끄지 않았다. 광역경보 안에도 서로 다른 행동이 필요했다." },
      { id: "archive_payphone", category: "mystery", title: "철거된 공중전화", hiddenTitle: "철거된 ████", unlock: { event: "d1_unknown_call" }, text: "발신자는 결과가 아니라 플레이어가 고른 메뉴까지 기억한다." },
      { id: "archive_internal_001", category: "internal", title: "ARCHIVE 001 출입 기록", hiddenTitle: "ARCHIVE ███", unlock: { flag: "searched_archive" }, text: "목록에 없는 상자를 버리라는 지시. 윤서진의 출입증. 정전에도 도는 계전기." },
      { id: "archive_experiment", category: "internal", title: "7일 신호 재주입 실험", hiddenTitle: "7일 ██ 재주입", unlock: { event: "d7_internal_doc" }, text: "재난 조작의 증거처럼 보이지만, 원본은 조기 경보 실험이었을 가능성이 남는다." },
      { id: "archive_tape_001", category: "mystery", title: "ARCHIVE TAPE 001", hiddenTitle: "ARCHIVE TAPE ???", unlock: { flagsAny: ["tape_location_logged", "archive_tapes_confirmed"] }, text: "일곱 개의 테이프가 같은 날짜를 가리킨다. 각 릴에는 서로 다른 회차의 경보가 녹음돼 있다." },
      { id: "archive_loop_echo", category: "loop", title: "사건보다 먼저 온 경보", hiddenTitle: "사건보다 ██ 온 ██", unlock: { event: "loop_d1_echo" }, text: "이전 회차의 경보 문구가 사건 발생보다 먼저 방송 회선에 도착했다." },
      { id: "archive_loop_missing", category: "loop", title: "사라진 약국 주인", hiddenTitle: "사라진 ███", unlock: { event: "loop_d2_missing_rescue" }, text: "첫 회차에서 구조된 사람이 두 번째 회차의 상가 대장에는 처음부터 존재하지 않는다." },
      { id: "archive_red_coat", category: "loop", title: "붉은 우의의 기사", hiddenTitle: "붉은 █의 ██", unlock: { event: "loop_d3_red_coat" }, text: "방화범으로 오해받은 사람은 관측 상자에 날짜를 입력하고 있었다." },
      { id: "archive_counterphase", category: "loop", title: "7분 선행 신호", hiddenTitle: "█분 선행 신호", unlock: { event: "loop_d4_counterphase" }, text: "계전기 출력이 실제 진동보다 7분 빨랐다. 관측이 경보를 따라간 것처럼 보인다." },
      { id: "archive_loop_caller", category: "loop", title: "선택을 기억하는 발신자", hiddenTitle: "██을 기억하는 발신자", unlock: { event: "loop_d6_caller_choice" }, text: "발신자는 결과만 예측한 것이 아니라 첫 회차에 누른 행동과 구조대의 상태를 문장 그대로 읽었다." },
      { id: "archive_tape_zero", category: "loop", title: "ARCHIVE TAPE 000", hiddenTitle: "ARCHIVE TAPE 0??", unlock: { flag: "heard_tape_zero" }, text: "K.T.H.는 사람 이름이 아닐 수도 있다. 은폐자는 원인이 아니며, 최초의 목적은 끝내 확정되지 않는다." },
      { id: "archive_final_night", category: "ending", title: "9월 23일 최종 방송", hiddenTitle: "9월 23일 ███", unlock: { dayComplete: 7 }, text: "도시는 어떤 점수보다 플레이어가 정확히 불러 준 길 이름을 기억했다." },
      { id: "ending_model", category: "ending", title: "엔딩 기록: 모범 방송인", hiddenTitle: "엔딩 기록: ████", unlock: { ending: "model" }, text: "필요한 곳에 먼저 닿은 짧고 구체적인 경보. 정확한 말은 가장 빠른 구조대였다." },
      { id: "ending_station", category: "ending", title: "엔딩 기록: 방송국의 사람", hiddenTitle: "엔딩 기록: █████", unlock: { ending: "station" }, text: "깨끗한 방송 기록과 높은 조직 평가 아래, 늦게 대피한 도시가 남았다." },
      { id: "ending_wolf", category: "ending", title: "엔딩 기록: 늑대가 온다", hiddenTitle: "엔딩 기록: ███ ███", unlock: { ending: "wolf" }, text: "사이렌은 계속 울렸고, 가장 정확했던 마지막 경보는 전날과 같은 소음으로 들렸다." },
      { id: "ending_silence", category: "ending", title: "엔딩 기록: 침묵한 밤", hiddenTitle: "엔딩 기록: ███ ██", unlock: { ending: "silence" }, text: "확신을 기다리는 동안 물과 불은 먼저 도착했다. 기록은 신중했고 송신기는 조용했다." },
      { id: "ending_truth", category: "ending", title: "엔딩 기록: 0번 테이프", hiddenTitle: "엔딩 기록: █번 ███", unlock: { ending: "truth" }, text: "경보는 미래를 바꾸었고 미래는 경보를 다시 썼다. 최초 실험의 목적은 여전히 확정되지 않았다." },
      { id: "loop_tape_001", category: "loop", title: "시간 역전 복구 승인", hiddenTitle: "시간 ██ 복구 승인", unlock: { loopStarted: true }, text: "ARCHIVE TAPE 001의 날짜를 1989년 9월 17일로 되돌렸다. 기록 노트 일부는 지워지지 않았다." }
    ],

    endings: [
      {
        id: "truth", kind: "truth", priority: 100, title: "0번 테이프", subtitle: "경보는 미래를 바꾸었고, 미래는 경보를 다시 썼다.",
        newspaper: "동부일보 임시판 — '재난방송 7일 기록 공개… 방송탑 실험은 누구의 경고였나'",
        requirements: { loopMode: true, minAccurateDecisions: 18, maxDamage: 48, flagsAll: ["heard_tape_zero", "rejected_seal_order", "protected_archive"], recordsMin: 16 },
        narrative: "당신은 계전기를 끄기 전 마지막으로 0번 릴을 송출했다. 장치는 멈췄지만 테이프 끝의 발신음은 여전히 첫날 21시를 향한다. 재난이 우연이었는지, 경보가 재난을 고정했는지는 기록되지 않았다.",
        survivorText: "한도윤의 무전은 새벽까지 길을 열었다. 박민정은 제목 대신 원본 테이프를 보존했다. 윤서진의 현재 위치는 끝내 빈칸으로 남았다.", unlocks: ["archive_tape_zero", "developer_message"]
      },
      {
        id: "model", canonicalId: "model_broadcaster", kind: "normal", priority: 40, title: "모범 방송인", subtitle: "정확한 말은 가장 빠른 구조대였다.",
        newspaper: "동부일보 1면 — '짧고 정확한 야간 경보, 피해 확산 막아'",
        requirements: { minTrust: 72, maxDamage: 32, minAccurateDecisions: 14, maxFalseAlerts: 2 },
        narrative: "당신의 경보는 많지 않았지만 필요한 지역에 먼저 닿았다. 시민들은 라디오에서 자기 동네와 피해야 할 길을 정확히 들었다.",
        survivorText: "구조된 주민들과 한도윤이 방송국 현관에 낡은 라디오 한 대를 남겼다.", unlocks: ["archive_final_night"]
      },
      {
        id: "station", canonicalId: "station_person", kind: "normal", priority: 30, title: "방송국의 사람", subtitle: "깨끗한 방송 기록 아래 젖은 도시가 남았다.",
        newspaper: "동부경제 1면 — '방송국, 혼란 없는 위기 보도로 표창'",
        requirements: { minReputation: 72, minDamage: 38, minDirectorObedience: 3 },
        narrative: "국장은 당신의 침착함을 칭찬했고 광고 계약은 유지됐다. 지면 구석에는 늦은 대피로 문을 닫은 시장과 공장의 이름이 작게 실렸다.",
        survivorText: "강태호는 승진했다. 박민정은 사직서 대신 보도되지 않은 사진 봉투를 두고 떠났다.", unlocks: ["archive_director_memo"]
      },
      {
        id: "wolf", kind: "normal", priority: 20, title: "늑대가 온다", subtitle: "사이렌은 계속 울렸고, 사람들은 라디오를 껐다.",
        newspaper: "동부일보 1면 — '여섯 번째 광역경보… 실제 대피율은 19%'",
        requirements: { minCityAlerts: 5, minFalseAlerts: 3, maxTrust: 42 },
        narrative: "불확실할 때마다 도시 전체를 깨웠다. 마지막 경보가 가장 정확했지만 시민에게는 전날과 같은 소음으로 들렸다.",
        survivorText: "한도윤은 구조 현장에서 '다음에는 길 이름부터 말하라'는 한 줄을 보냈다.", unlocks: ["archive_false_calls"]
      },
      {
        id: "silence", canonicalId: "silent_night", kind: "normal", priority: 10, title: "침묵한 밤", subtitle: "확신을 기다리는 동안 물과 불은 먼저 도착했다.",
        newspaper: "동부일보 1면 — '경보 없는 47분, 여섯 지역 동시 피해'",
        requirements: { minDamage: 58, minHolds: 8 },
        narrative: "당신은 오보를 내지 않았다. 대신 확인되지 않았다는 이유로 사실이 될 시간을 모두 내주었다. 새벽의 송신기는 조용하고 정확했다.",
        survivorText: "살아남은 사람들은 방송보다 서로 두드린 문소리를 기억했다.", unlocks: ["archive_final_night"]
      }
    ],

    loop: {
      unlockAfterAnyEnding: true,
      title: "ARCHIVE TAPE 001",
      prompt: ["기록 날짜가 일치하지 않습니다.", "1989년 9월 17일로 복구하시겠습니까?"],
      acceptLabel: "기록 복구 / 시간 역전 시작",
      declineLabel: "테이프 보관 / 메인 메뉴",
      carryOver: ["unlockedEndings", "archive", "majorDecisionNotes", "previousChoices", "settings"],
      changes: [
        "주요 사건 일부가 더 이른 시각에 도착한다.",
        "일부 거짓 제보의 핵심이 사실로 바뀐다.",
        "이전 회차에 구조된 인물이 기록에서 사라진다.",
        "매일 기존 수신표에 없던 회선 0번 제보가 추가된다.",
        "정체불명 제보자가 이전 선택을 직접 언급한다.",
        "이전 방송 문구가 사건보다 먼저 잡음 속에서 들린다."
      ],
      loopOnlyEventIds: ["loop_d1_echo", "loop_d2_missing_rescue", "loop_d3_red_coat", "loop_d4_counterphase", "loop_d5_floorboard", "loop_d6_caller_choice", "loop_d7_tape_zero"],
      changedEventIds: ["d1_fire_smell", "d1_unknown_call", "d2_reporter_bridge", "d3_arson_rumor", "d4_truck_tremor", "d4_caller_aftershock", "d5_weather_snow", "d5_driver_snow", "d5_unknown_tape", "d6_chemical_rain", "d7_seojin_tape"],
      truthEndingHints: ["0번 릴을 찾는다.", "봉인 명령을 거부한다.", "기록 테이프를 버리지 않는다.", "재난 대응을 포기하지 않은 채 최소 16개의 기록을 확인한다."]
    },

    dailyReportLines: {
      accurate: ["경보는 위험보다 먼저 도착했다.", "지역과 행동이 구체적인 방송은 실제 대피로 이어졌다."],
      overAlert: ["넓은 경보가 필요 없는 지역까지 깨웠다.", "시민 제보에서 '또 경보냐'는 말이 늘었다."],
      late: ["확인을 기다리는 동안 현장 통제선이 뒤로 밀렸다.", "빈칸을 안전으로 읽은 대가가 다음 날 기록에 남았다."],
      pressure: ["국장실 평가는 올랐지만 현장 무전은 짧아졌다.", "방송국의 평판과 도시의 신뢰가 서로 다른 방향으로 움직였다."],
      loop: ["보고서 하단에 이미 제출한 적 있는 서명이 보인다.", "내일 날짜의 사건 번호가 한 줄 먼저 인쇄됐다."]
    },

    developerMessage: {
      requiredArchiveCount: 34,
      title: "송출실 뒤편의 메모",
      text: "모든 기록을 확인해 주셔서 감사합니다. 이 게임의 정답은 모든 경보를 내는 것도, 모든 의심을 지우는 것도 아닙니다. 구체적인 말을 끝까지 듣는 일이 누군가의 대피로가 되기를 바랍니다."
    },

    events: EVENTS
  };

  // game.js는 지도·재난·인물 사전을 ID로 즉시 조회한다. 목록 원본도 별도 보존한다.
  GAME_DATA.regionList = GAME_DATA.regions.slice();
  GAME_DATA.disasterList = GAME_DATA.disasters.slice();
  GAME_DATA.characterList = GAME_DATA.characters.slice();
  GAME_DATA.regions = indexById(GAME_DATA.regions);
  GAME_DATA.disasters = indexById(GAME_DATA.disasters);
  GAME_DATA.characters = indexById(GAME_DATA.characters);
  GAME_DATA.broadcastFragments.situations.forEach(function (fragment) {
    if (!fragment.tone) fragment.tone = fragment.exaggeration >= 2 ? "alarmist" : fragment.clarity <= 0 ? "vague" : "clear";
  });
  GAME_DATA.broadcastFragments.instructions.forEach(function (fragment) {
    if (fragment.effectiveness === undefined) fragment.effectiveness = fragment.safety;
  });
  GAME_DATA.endings.forEach(function (ending, index) {
    ending.code = ending.code || (ending.kind === "truth" ? "ARCHIVE ENDING" : "ENDING 0" + index);
    ending.headline = ending.headline || ending.newspaper;
    ending.story = ending.story || ending.narrative;
    ending.character = ending.character || ending.survivorText;
  });

  global.GAME_DATA = GAME_DATA;
})(typeof window !== "undefined" ? window : globalThis);
