"""UI strings for the generated Hanabi Finder festival pages.

Labels that already exist in the app (hanabifinder/Localizable.xcstrings) reuse the
app's wording. Sentences marked "new" were written for the web pages; the Korean and
Chinese ones should get a native-speaker review.
"""

LANGS = ["en", "ja", "ko", "zh-Hans", "zh-Hant"]
PATH_PREFIX = {"en": "", "ja": "ja/", "ko": "ko/", "zh-Hans": "zh-hans/", "zh-Hant": "zh-hant/"}
HTML_LANG = {"en": "en", "ja": "ja", "ko": "ko", "zh-Hans": "zh-Hans", "zh-Hant": "zh-Hant"}
OG_LOCALE = {"en": "en_US", "ja": "ja_JP", "ko": "ko_KR", "zh-Hans": "zh_CN", "zh-Hant": "zh_TW"}
LANG_NAME = {"en": "English", "ja": "日本語", "ko": "한국어", "zh-Hans": "简体中文", "zh-Hant": "繁體中文"}

# From the app catalog.
REGION = {
    "hokkaido": {"en": "Hokkaido", "ja": "北海道", "ko": "홋카이도", "zh-Hans": "北海道", "zh-Hant": "北海道"},
    "tohoku": {"en": "Tohoku", "ja": "東北", "ko": "도호쿠", "zh-Hans": "东北", "zh-Hant": "東北"},
    "kanto": {"en": "Kanto", "ja": "関東", "ko": "간토", "zh-Hans": "关东", "zh-Hant": "關東"},
    "chubu": {"en": "Chubu", "ja": "中部", "ko": "주부", "zh-Hans": "中部", "zh-Hant": "中部"},
    "kansai": {"en": "Kansai", "ja": "関西", "ko": "간사이", "zh-Hans": "关西", "zh-Hant": "關西"},
    "chugoku": {"en": "Chugoku", "ja": "中国", "ko": "주고쿠", "zh-Hans": "中国地区", "zh-Hant": "中國地方"},
    "shikoku": {"en": "Shikoku", "ja": "四国", "ko": "시코쿠", "zh-Hans": "四国", "zh-Hant": "四國"},
    "kyushu": {"en": "Kyushu", "ja": "九州", "ko": "규슈", "zh-Hans": "九州", "zh-Hant": "九州"},
    "okinawa": {"en": "Okinawa", "ja": "沖縄", "ko": "오키나와", "zh-Hans": "冲绳", "zh-Hant": "沖繩"},
}
REGION_ORDER = ["hokkaido", "tohoku", "kanto", "chubu", "kansai", "chugoku", "shikoku", "kyushu", "okinawa"]

# App catalog, except "water" (new).
SHOW_TYPE = {
    "traditional": {"en": "Traditional", "ja": "伝統", "ko": "전통", "zh-Hans": "传统", "zh-Hant": "傳統"},
    "water": {"en": "Over water", "ja": "水上花火", "ko": "수상 불꽃", "zh-Hans": "水上烟花", "zh-Hant": "水上煙火"},
    "music_sync": {"en": "Music Sync", "ja": "音楽花火", "ko": "음악 불꽃", "zh-Hans": "音乐烟花", "zh-Hant": "音樂煙火"},
    "competition": {"en": "Competition", "ja": "競技大会", "ko": "경연 대회", "zh-Hans": "竞技大会", "zh-Hant": "競技型"},
    "drone": {"en": "Drone", "ja": "ドローン", "ko": "드론", "zh-Hans": "无人机", "zh-Hant": "無人機"},
}

# App catalog for rain_ok / cancel / postpone; "unknown" is new.
RAIN = {
    "rain_ok": {"en": "Proceeds even in rain", "ja": "雨天決行", "ko": "우천 시에도 진행", "zh-Hans": "雨天照常举办", "zh-Hant": "雨天照常舉行"},
    "cancel": {"en": "Cancelled if rainy", "ja": "雨天中止", "ko": "우천 시 취소", "zh-Hans": "雨天取消", "zh-Hant": "雨天取消"},
    "postpone": {"en": "Postponed to next day if rainy", "ja": "雨天翌日順延", "ko": "우천 시 다음 날로 연기", "zh-Hans": "雨天顺延至次日", "zh-Hant": "雨天順延一天"},
    "unknown": {"en": "Not confirmed — check the official site", "ja": "未確認（公式サイトをご確認ください）", "ko": "미확인 (공식 사이트를 확인해 주세요)", "zh-Hans": "未确认（请查看官方网站）", "zh-Hant": "未確認（請查看官方網站）"},
}

WEEKDAY = {
    "en": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    "ja": ["月", "火", "水", "木", "金", "土", "日"],
    "ko": ["월", "화", "수", "목", "금", "토", "일"],
    "zh-Hans": ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"],
    "zh-Hant": ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"],
}
MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def fmt_date(d, lang):
    wd = WEEKDAY[lang][d.weekday()]
    if lang == "en":
        return f"{wd}, {MONTH_EN[d.month - 1]} {d.day}, {d.year}"
    if lang == "ja":
        return f"{d.year}年{d.month}月{d.day}日（{wd}）"
    if lang == "ko":
        return f"{d.year}년 {d.month}월 {d.day}일 ({wd})"
    return f"{d.year}年{d.month}月{d.day}日（{wd}）"


def fmt_month(year, month, lang):
    if lang == "en":
        return f"{MONTH_EN[month - 1]} {year}"
    if lang == "ko":
        return f"{year}년 {month}월"
    return f"{year}年{month}月"


def fmt_short_date(d, lang):
    if lang == "en":
        return f"{MONTH_EN[d.month - 1][:3]} {d.day}"
    if lang == "ko":
        return f"{d.month}월 {d.day}일"
    return f"{d.month}月{d.day}日"


def ko_topic(word):
    """은/는 particle for a Korean word, based on its last syllable."""
    for ch in reversed(word):
        code = ord(ch) - 0xAC00
        if 0 <= code < 11172:
            return "은" if code % 28 else "는"
    return "은(는)"


def ko_copula(text):
    """이에요/예요 after the last Hangul syllable of text."""
    for ch in reversed(text):
        code = ord(ch) - 0xAC00
        if 0 <= code < 11172:
            return "이에요" if code % 28 else "예요"
        if ch.isdigit() or ch.isalpha():
            break
    return "이에요"


T = {
    "en": {
        "nav_overview": "Overview", "nav_festivals": "Festivals", "nav_support": "Support", "nav_apps": "All apps",
        "crumb_app": "Hanabi Finder", "crumb_fest": "Fireworks festivals",
        "date": "Date", "time": "Time", "shells": "Fireworks", "visitors": "Visitors", "crowd": "Crowd level",
        "station": "Nearest station", "rain": "Rain policy", "seating": "Paid seating", "stalls": "Food stalls",
        "types": "Show types", "official": "Official Site", "location": "Location",
        "yes": "Yes", "no": "No", "seating_yes": "Paid Seating Available", "seating_link": "Tickets",
        "shells_fmt": "about {n} shells", "visitors_fmt": "about {n}", "crowd_fmt": "{n} / 5",
        "walk_fmt": "{n} min walk", "open_map": "Open in Google Maps",
        "dates_h": "All show dates", "upcoming": "Upcoming", "past": "Past",
        "spots_h": "Recommended Viewing Spots",
        "premium_more": "Hanabi Finder Premium adds {n} less-crowded hidden viewing spots for this festival.",
        "premium_more_1": "Hanabi Finder Premium adds 1 less-crowded hidden viewing spot for this festival.",
        "tips_h": "Tips", "crowd_tip_h": "Beat the crowds home",
        "faq_h": "Questions about {name}",
        "unverified": "We haven't verified this festival's details yet. Check the official website before you go.",
        "unconfirmed": "Unconfirmed",
        "disclaimer": "Schedules can change because of weather or organizer decisions. Check the official website before you set out.",
        "cta_h": "Plan the night in Hanabi Finder",
        "cta_p": "Save this festival for a 14-day venue forecast, a cancellation-risk estimate, a Lock Screen countdown to the first shell, and last-train alerts. Free on the App Store.",
        "cta_btn": "Get Hanabi Finder",
        "related_h": "More fireworks festivals in {region}",
        "updated": "Data updated {date}",
        "estimated": "Estimated date",
        "notice_est": "The {year} date is an estimate based on past years. We'll update this page when the organizer announces it.",
        "sum_est": "The {year} date hasn't been announced yet. Based on past years, it's expected around {date}, {start}–{end} JST.",
        "sum_last": "The last festival was held on {date}.",
        "title": "{name} {year}: Date, Time, Access & Viewing Spots | Hanabi Finder",
        "sum_intro": "{name} is a fireworks festival in {city}, {pref}.",
        "sum_next": "The next show is on {date}, {start}–{end} JST.",
        "sum_past": "The {year} festival was held on {date}, {start}–{end} JST. The next date has not been announced yet.",
        "sum_both": "It features about {shells} shells and draws around {visitors} visitors.",
        "sum_shells": "It features about {shells} shells.",
        "sum_visitors": "It draws around {visitors} visitors.",
        "sum_station": "The nearest station is {station} on the {line}{walk}.",
        "sum_walk": ", about {n} minutes on foot",
        "q_when": "When is {name} {year}?",
        "q_rain": "What happens to {name} if it rains?",
        "a_rain": {
            "rain_ok": "The festival goes ahead even in rain. Severe weather can still stop a show, so check the official website on the day.",
            "cancel": "The festival is cancelled if it rains. Check the official website on the day for the final decision.",
            "postpone": "If it rains, the show is postponed to the next day. Check the official website on the day for the final decision.",
            "unknown": "No rain policy has been confirmed for this festival yet. Check the official website before you go.",
        },
        "q_station": "What is the nearest station to {name}?",
        "a_station": "{station} on the {line}{walk}.",
        "q_seat": "Does {name} have paid seating?",
        "a_seat_yes": "Yes, paid seating is available. Check the official website for tickets.",
        "a_seat_no": "No paid seating is listed for this festival.",
        "hub_title": "Fireworks Festivals in Japan: Dates, Map & Guide | Hanabi Finder",
        "hub_h1": "Fireworks festivals in Japan",
        "hub_kicker": "Hanabi taikai · 花火大会",
        "hub_intro": "Hanabi Finder tracks {n} fireworks festivals (花火大会, hanabi taikai) across Japan, from the Sumida River in Tokyo to Omagari in Akita. Most large shows are held in late July and August, and others run through the rest of the year. Each guide lists the date, start time, shells, crowds, nearest station, rain policy and free viewing spots.",
        "hub_desc": "Dates, start times, stations, rain policies and viewing spots for {n} fireworks festivals (hanabi taikai) across Japan, from Sumida River to Omagari.",
        "three_h": "Japan's three great fireworks festivals",
        "upcoming_h": "Upcoming fireworks festivals",
        "past_h": "Past festivals · next date TBA",
        "more_dates": "+{n} more dates",
        "browse_all": "Browse all {n} festival guides",
    },
    "ja": {
        "nav_overview": "概要", "nav_festivals": "花火大会一覧", "nav_support": "サポート", "nav_apps": "アプリ一覧",
        "crumb_app": "Hanabi Finder", "crumb_fest": "花火大会",
        "date": "日程", "time": "時間", "shells": "打ち上げ数", "visitors": "来場者数", "crowd": "混雑度",
        "station": "最寄り駅", "rain": "雨天時", "seating": "有料席", "stalls": "屋台",
        "types": "花火の種類", "official": "公式サイト", "location": "場所",
        "yes": "あり", "no": "なし", "seating_yes": "有料席あり", "seating_link": "チケット",
        "shells_fmt": "約{n}発", "visitors_fmt": "約{n}人", "crowd_fmt": "{n} / 5",
        "walk_fmt": "徒歩{n}分", "open_map": "Googleマップで開く",
        "dates_h": "開催日一覧", "upcoming": "開催予定", "past": "終了",
        "spots_h": "おすすめ観覧スポット",
        "premium_more": "Hanabi Finder プレミアムでは、この大会の混雑が少ない穴場スポットをさらに{n}か所見られます。",
        "premium_more_1": "Hanabi Finder プレミアムでは、この大会の混雑が少ない穴場スポットをさらに1か所見られます。",
        "tips_h": "ヒント", "crowd_tip_h": "帰りの混雑回避",
        "faq_h": "{name}のよくある質問",
        "unverified": "この大会の情報はまだ確認中です。お出かけ前に公式サイトをご確認ください。",
        "unconfirmed": "未確認",
        "disclaimer": "天候や主催者の判断により日程が変わることがあります。お出かけ前に公式サイトをご確認ください。",
        "cta_h": "Hanabi Finderで当日の計画を",
        "cta_p": "この大会を保存すると、14日前からの会場の天気予報、中止リスクの目安、打ち上げまでのロック画面カウントダウン、終電アラートが使えます。App Storeで無料。",
        "cta_btn": "Hanabi Finderを入手",
        "related_h": "{region}のほかの花火大会",
        "updated": "データ更新日：{date}",
        "estimated": "日程予想",
        "notice_est": "{year}年の日程は例年の開催時期にもとづく予想です。主催者の発表があり次第、このページを更新します。",
        "sum_est": "{year}年の日程はまだ発表されていません。例年の開催時期から、{date} {start}〜{end}頃の開催が見込まれます。",
        "sum_last": "前回は{date}に開催されました。",
        "title": "{name} {year}｜日程・時間・アクセス・観覧スポット｜Hanabi Finder",
        "sum_intro": "{name}は、{pref}{city}で開催される花火大会です。",
        "sum_next": "次回は{date} {start}〜{end}に開催予定です。",
        "sum_past": "{year}年は{date} {start}〜{end}に開催されました。次回の日程はまだ発表されていません。",
        "sum_both": "打ち上げ数は約{shells}発、来場者は約{visitors}人です。",
        "sum_shells": "打ち上げ数は約{shells}発です。",
        "sum_visitors": "来場者は約{visitors}人です。",
        "sum_station": "最寄り駅は{line}の{station}です{walk}。",
        "sum_walk": "（徒歩約{n}分）",
        "q_when": "{name} {year}はいつ開催されますか？",
        "q_rain": "{name}は雨の場合どうなりますか？",
        "a_rain": {
            "rain_ok": "雨天決行です。ただし荒天時は中止になることもあるため、当日は公式サイトをご確認ください。",
            "cancel": "雨天の場合は中止です。最終的な開催可否は当日に公式サイトでご確認ください。",
            "postpone": "雨天の場合は翌日に順延されます。最終的な開催可否は当日に公式サイトでご確認ください。",
            "unknown": "雨天時の対応はまだ確認できていません。お出かけ前に公式サイトをご確認ください。",
        },
        "q_station": "{name}の最寄り駅はどこですか？",
        "a_station": "{line}の{station}です{walk}。",
        "q_seat": "{name}に有料席はありますか？",
        "a_seat_yes": "はい、有料席があります。チケットは公式サイトでご確認ください。",
        "a_seat_no": "この大会の有料席は掲載されていません。",
        "hub_title": "全国の花火大会 日程・会場ガイド｜Hanabi Finder",
        "hub_h1": "全国の花火大会",
        "hub_kicker": "日程・会場・アクセス",
        "hub_intro": "Hanabi Finderは、東京の隅田川から秋田の大曲まで、全国{n}の花火大会を掲載しています。大規模な花火大会の多くは7月下旬から8月に開催され、それ以外の季節にも各地で開かれています。各ページで日程、開始時刻、打ち上げ数、混雑度、最寄り駅、雨天時の対応、観覧スポットを確認できます。",
        "hub_desc": "隅田川から大曲まで、全国{n}の花火大会の日程・開始時刻・最寄り駅・雨天時の対応・観覧スポットをまとめたガイド。",
        "three_h": "日本三大花火大会",
        "upcoming_h": "開催予定の花火大会",
        "past_h": "終了した大会・次回日程未定",
        "more_dates": "ほか{n}日程",
        "browse_all": "全{n}大会のガイドを見る",
    },
    "ko": {
        "nav_overview": "개요", "nav_festivals": "불꽃축제", "nav_support": "지원", "nav_apps": "모든 앱",
        "crumb_app": "Hanabi Finder", "crumb_fest": "불꽃축제",
        "date": "일정", "time": "시간", "shells": "불꽃 수", "visitors": "방문객 수", "crowd": "혼잡도",
        "station": "가장 가까운 역", "rain": "우천 시", "seating": "유료석", "stalls": "노점",
        "types": "불꽃 종류", "official": "공식 사이트", "location": "위치",
        "yes": "있음", "no": "없음", "seating_yes": "유료석 있음", "seating_link": "티켓",
        "shells_fmt": "약 {n}발", "visitors_fmt": "약 {n}명", "crowd_fmt": "{n} / 5",
        "walk_fmt": "도보 {n}분", "open_map": "Google 지도에서 열기",
        "dates_h": "전체 일정", "upcoming": "예정", "past": "종료",
        "spots_h": "추천 관람 스팟",
        "premium_more": "Hanabi Finder 프리미엄에서는 이 축제의 혼잡이 적은 숨은 명당 {n}곳을 더 볼 수 있어요.",
        "premium_more_1": "Hanabi Finder 프리미엄에서는 이 축제의 혼잡이 적은 숨은 명당 1곳을 더 볼 수 있어요.",
        "tips_h": "팁", "crowd_tip_h": "귀갓길 혼잡 피하기",
        "faq_h": "{name} 자주 묻는 질문",
        "unverified": "이 축제 정보는 아직 확인 중이에요. 방문 전에 공식 사이트를 꼭 확인해 주세요.",
        "unconfirmed": "미확인",
        "disclaimer": "일정은 날씨나 주최 측 사정으로 바뀔 수 있어요. 출발 전에 공식 사이트를 확인해 주세요.",
        "cta_h": "Hanabi Finder로 불꽃축제 계획 세우기",
        "cta_p": "이 축제를 저장하면 14일 전부터 행사장 날씨 예보, 취소 위험 예측, 잠금 화면 불꽃쇼 카운트다운, 막차 알림을 받을 수 있어요. App Store에서 무료.",
        "cta_btn": "Hanabi Finder 받기",
        "related_h": "{region}의 다른 불꽃축제",
        "updated": "데이터 업데이트: {date}",
        "estimated": "예상 일정",
        "notice_est": "{year}년 일정은 예년 개최 시기를 바탕으로 한 예상이에요. 주최 측이 발표하면 이 페이지를 업데이트할게요.",
        "sum_est": "{year}년 일정은 아직 발표되지 않았어요. 예년 개최 시기를 보면 {date} {start}~{end}(일본 시간) 무렵 열릴 것으로 예상돼요.",
        "sum_last": "지난 행사는 {date}에 열렸어요.",
        "title": "{name} {year} | 일정·시간·교통·관람 스팟 | Hanabi Finder",
        "sum_intro": "{name}{topic} {pref} {city}에서 열리는 불꽃축제예요.",
        "sum_next": "다음 행사는 {date} {start}~{end}(일본 시간)에 열릴 예정이에요.",
        "sum_past": "{year}년 행사는 {date} {start}~{end}(일본 시간)에 열렸어요. 다음 일정은 아직 발표되지 않았어요.",
        "sum_both": "불꽃은 약 {shells}발, 관람객은 약 {visitors}명 규모예요.",
        "sum_shells": "불꽃은 약 {shells}발이에요.",
        "sum_visitors": "관람객은 약 {visitors}명 규모예요.",
        "sum_station": "가장 가까운 역은 {line} {station}{walk}{cop}.",
        "sum_walk": "(도보 약 {n}분)",
        "q_when": "{name} {year}은 언제 열리나요?",
        "q_rain": "비가 오면 {name}{topic} 어떻게 되나요?",
        "a_rain": {
            "rain_ok": "비가 와도 진행돼요. 다만 악천후에는 중단될 수 있으니 당일 공식 사이트를 확인해 주세요.",
            "cancel": "비가 오면 취소돼요. 최종 개최 여부는 당일 공식 사이트에서 확인해 주세요.",
            "postpone": "비가 오면 다음 날로 연기돼요. 최종 개최 여부는 당일 공식 사이트에서 확인해 주세요.",
            "unknown": "우천 시 대응은 아직 확인되지 않았어요. 방문 전에 공식 사이트를 확인해 주세요.",
        },
        "q_station": "{name}에서 가장 가까운 역은 어디인가요?",
        "a_station": "{line} {station}{walk}{cop}.",
        "q_seat": "{name}에 유료석이 있나요?",
        "a_seat_yes": "네, 유료석이 있어요. 티켓은 공식 사이트에서 확인해 주세요.",
        "a_seat_no": "이 축제에는 등록된 유료석이 없어요.",
        "hub_title": "일본 불꽃축제 일정·장소 가이드 | Hanabi Finder",
        "hub_h1": "일본 불꽃축제",
        "hub_kicker": "하나비 · 花火大会",
        "hub_intro": "Hanabi Finder는 도쿄 스미다강부터 아키타 오마가리까지 일본 전국 {n}개 불꽃축제(하나비 타이카이)를 소개해요. 대형 불꽃축제는 대부분 7월 하순부터 8월 사이에 열리고, 다른 계절에도 곳곳에서 열려요. 각 가이드에서 일정, 시작 시간, 불꽃 수, 혼잡도, 가장 가까운 역, 우천 시 대응, 관람 스팟을 확인할 수 있어요.",
        "hub_desc": "스미다강부터 오마가리까지, 일본 전국 {n}개 불꽃축제의 일정·시작 시간·가까운 역·우천 시 대응·관람 스팟 가이드.",
        "three_h": "일본 3대 불꽃축제",
        "upcoming_h": "예정된 불꽃축제",
        "past_h": "종료된 축제 · 다음 일정 미정",
        "more_dates": "외 {n}개 일정",
        "browse_all": "전체 {n}개 축제 가이드 보기",
    },
    "zh-Hans": {
        "nav_overview": "概览", "nav_festivals": "烟花大会", "nav_support": "支持", "nav_apps": "全部应用",
        "crumb_app": "Hanabi Finder", "crumb_fest": "烟花大会",
        "date": "日期", "time": "时间", "shells": "燃放数量", "visitors": "观众人数", "crowd": "拥挤程度",
        "station": "最近车站", "rain": "雨天安排", "seating": "付费座位", "stalls": "小吃摊",
        "types": "烟花类型", "official": "官方网站", "location": "位置",
        "yes": "有", "no": "无", "seating_yes": "设有付费座位", "seating_link": "购票",
        "shells_fmt": "约{n}发", "visitors_fmt": "约{n}人", "crowd_fmt": "{n} / 5",
        "walk_fmt": "步行{n}分钟", "open_map": "在 Google 地图中打开",
        "dates_h": "全部日期", "upcoming": "即将举办", "past": "已结束",
        "spots_h": "推荐观赏点",
        "premium_more": "升级 Hanabi Finder 高级版，可再查看本场大会{n}个人少的小众观赏点。",
        "premium_more_1": "升级 Hanabi Finder 高级版，可再查看本场大会1个人少的小众观赏点。",
        "tips_h": "小贴士", "crowd_tip_h": "返程避开拥挤",
        "faq_h": "关于{name}的常见问题",
        "unverified": "本场大会的信息仍在核实中，出发前请务必查看官方网站。",
        "unconfirmed": "未确认",
        "disclaimer": "日程可能因天气或主办方决定而变更，出发前请查看官方网站。",
        "cta_h": "用 Hanabi Finder 规划烟花之夜",
        "cta_p": "收藏本场大会，即可查看会场14天天气预报、取消风险评估、锁定屏幕燃放倒计时和末班车提醒。App Store 免费下载。",
        "cta_btn": "获取 Hanabi Finder",
        "related_h": "{region}的更多烟花大会",
        "updated": "数据更新：{date}",
        "estimated": "预计日期",
        "notice_est": "{year}年的日期是根据往年举办时间的预测，主办方公布后我们会更新本页。",
        "sum_est": "{year}年的日期尚未公布。根据往年举办时间，预计在{date} {start}–{end}（日本时间）前后举办。",
        "sum_last": "上一届于{date}举办。",
        "title": "{name} {year}｜日期、时间、交通与观赏点｜Hanabi Finder",
        "sum_intro": "{name}是在{pref}{city}举办的烟花大会。",
        "sum_next": "下一场将于{date} {start}–{end}（日本时间）举办。",
        "sum_past": "{year}年的大会已于{date} {start}–{end}（日本时间）举办。下次日期尚未公布。",
        "sum_both": "燃放约{shells}发烟花，观众约{visitors}人。",
        "sum_shells": "燃放约{shells}发烟花。",
        "sum_visitors": "观众约{visitors}人。",
        "sum_station": "最近车站为{line}{station}{walk}。",
        "sum_walk": "，步行约{n}分钟",
        "q_when": "{name} {year}什么时候举办？",
        "q_rain": "{name}遇到下雨怎么办？",
        "a_rain": {
            "rain_ok": "雨天照常举办。但恶劣天气时仍可能中止，当天请查看官方网站。",
            "cancel": "下雨时取消。是否举办以当天官方网站公告为准。",
            "postpone": "下雨时顺延至次日。是否举办以当天官方网站公告为准。",
            "unknown": "雨天安排尚未确认，出发前请查看官方网站。",
        },
        "q_station": "{name}的最近车站是哪里？",
        "a_station": "{line}{station}{walk}。",
        "q_seat": "{name}有付费座位吗？",
        "a_seat_yes": "有，设有付费座位。购票信息请查看官方网站。",
        "a_seat_no": "本场大会未列出付费座位。",
        "hub_title": "日本烟花大会日程与会场指南｜Hanabi Finder",
        "hub_h1": "日本烟花大会",
        "hub_kicker": "花火大会 · 日程与会场",
        "hub_intro": "Hanabi Finder 收录了日本全国{n}场烟花大会，从东京隅田川到秋田大曲。大型烟花大会大多在7月下旬至8月举办，其他季节各地也有烟花活动。每份指南都列出日期、开始时间、燃放数量、拥挤程度、最近车站、雨天安排和观赏点。",
        "hub_desc": "从隅田川到大曲，日本全国{n}场烟花大会的日期、开始时间、最近车站、雨天安排与观赏点指南。",
        "three_h": "日本三大烟花大会",
        "upcoming_h": "即将举办的烟花大会",
        "past_h": "已结束的大会 · 下次日期待定",
        "more_dates": "另有{n}个日期",
        "browse_all": "查看全部{n}场大会指南",
    },
    "zh-Hant": {
        "nav_overview": "概覽", "nav_festivals": "煙火大會", "nav_support": "支援", "nav_apps": "所有 App",
        "crumb_app": "Hanabi Finder", "crumb_fest": "煙火大會",
        "date": "日期", "time": "時間", "shells": "施放數量", "visitors": "觀眾人數", "crowd": "擁擠程度",
        "station": "最近車站", "rain": "雨天安排", "seating": "付費座位", "stalls": "小吃攤",
        "types": "煙火類型", "official": "官方網站", "location": "位置",
        "yes": "有", "no": "無", "seating_yes": "設有付費座位", "seating_link": "購票",
        "shells_fmt": "約{n}發", "visitors_fmt": "約{n}人", "crowd_fmt": "{n} / 5",
        "walk_fmt": "步行{n}分鐘", "open_map": "在 Google 地圖中開啟",
        "dates_h": "全部日期", "upcoming": "即將舉辦", "past": "已結束",
        "spots_h": "推薦觀賞點",
        "premium_more": "升級 Hanabi Finder 進階版，可再查看本場大會{n}個人潮較少的私房觀賞點。",
        "premium_more_1": "升級 Hanabi Finder 進階版，可再查看本場大會1個人潮較少的私房觀賞點。",
        "tips_h": "小提示", "crowd_tip_h": "避開回程人潮",
        "faq_h": "關於{name}的常見問題",
        "unverified": "本場大會的資訊仍在確認中，出發前請務必查看官方網站。",
        "unconfirmed": "未確認",
        "disclaimer": "日程可能因天候或主辦單位決定而變更，出發前請查看官方網站。",
        "cta_h": "用 Hanabi Finder 規劃煙火之夜",
        "cta_p": "收藏本場大會，就能查看會場14天天氣預報、取消風險評估、鎖定畫面施放倒數和末班車提醒。App Store 免費下載。",
        "cta_btn": "下載 Hanabi Finder",
        "related_h": "{region}的更多煙火大會",
        "updated": "資料更新：{date}",
        "estimated": "預計日期",
        "notice_est": "{year}年的日期是依往年舉辦時間的預測，主辦單位公布後我們會更新本頁。",
        "sum_est": "{year}年的日期尚未公布。依往年舉辦時間，預計在{date} {start}–{end}（日本時間）前後舉行。",
        "sum_last": "上一屆於{date}舉行。",
        "title": "{name} {year}｜日期、時間、交通與觀賞點｜Hanabi Finder",
        "sum_intro": "{name}是在{pref}{city}舉辦的煙火大會。",
        "sum_next": "下一場預計於{date} {start}–{end}（日本時間）舉行。",
        "sum_past": "{year}年的大會已於{date} {start}–{end}（日本時間）舉行。下次日期尚未公布。",
        "sum_both": "施放約{shells}發煙火，觀眾約{visitors}人。",
        "sum_shells": "施放約{shells}發煙火。",
        "sum_visitors": "觀眾約{visitors}人。",
        "sum_station": "最近車站為{line}{station}{walk}。",
        "sum_walk": "，步行約{n}分鐘",
        "q_when": "{name} {year}什麼時候舉行？",
        "q_rain": "{name}遇到下雨怎麼辦？",
        "a_rain": {
            "rain_ok": "雨天照常舉行。但天候惡劣時仍可能中止，當天請查看官方網站。",
            "cancel": "下雨時取消。是否舉行以當天官方網站公告為準。",
            "postpone": "下雨時順延一天。是否舉行以當天官方網站公告為準。",
            "unknown": "雨天安排尚未確認，出發前請查看官方網站。",
        },
        "q_station": "{name}的最近車站是哪裡？",
        "a_station": "{line}{station}{walk}。",
        "q_seat": "{name}有付費座位嗎？",
        "a_seat_yes": "有，設有付費座位。購票資訊請查看官方網站。",
        "a_seat_no": "本場大會未列出付費座位。",
        "hub_title": "日本煙火大會日程與會場指南｜Hanabi Finder",
        "hub_h1": "日本煙火大會",
        "hub_kicker": "花火大會 · 日程與會場",
        "hub_intro": "Hanabi Finder 收錄日本各地{n}場煙火大會，從東京隅田川到秋田大曲。大型煙火大會多在7月下旬至8月舉行，其他季節各地也有煙火活動。每份指南都列出日期、開始時間、施放數量、擁擠程度、最近車站、雨天安排和觀賞點。",
        "hub_desc": "從隅田川到大曲，日本各地{n}場煙火大會的日期、開始時間、最近車站、雨天安排與觀賞點指南。",
        "three_h": "日本三大煙火大會",
        "upcoming_h": "即將舉辦的煙火大會",
        "past_h": "已結束的大會 · 下次日期未定",
        "more_dates": "另有{n}個日期",
        "browse_all": "查看全部{n}場大會指南",
    },
}
