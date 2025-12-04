import pandas as pd
import json
from datetime import datetime, timedelta

def time_to_string(time_val):
    """時刻データを文字列に変換"""
    if pd.isna(time_val):
        return None
    if isinstance(time_val, str):
        return time_val
    # datetime.time型の場合
    if hasattr(time_val, 'hour'):
        return f"{time_val.hour:02d}:{time_val.minute:02d}"
    return str(time_val)

def subtract_minutes(time_str, minutes):
    """時刻文字列から指定分数を引く"""
    if not time_str:
        return None
    try:
        h, m = map(int, time_str.split(':'))
        dt = datetime(2000, 1, 1, h, m)
        dt_new = dt - timedelta(minutes=minutes)
        return f"{dt_new.hour:02d}:{dt_new.minute:02d}"
    except:
        return None

def extract_bus_schedule(df, start_row, direction):
    """バスの時刻表データを抽出"""
    schedule = []

    # 時刻データの行を取得
    time_columns = [col for col in df.columns if 'Unnamed' in str(col)]

    for idx, row in df.iterrows():
        if idx < start_row:
            continue
        if pd.isna(row.iloc[0]) and pd.isna(row.iloc[1]):
            break

        stop_name_ja = row.iloc[0] if not pd.isna(row.iloc[0]) else None
        stop_name_en = row.iloc[1] if not pd.isna(row.iloc[1]) else None

        if stop_name_ja:
            times = []
            for col in time_columns:
                time_val = row[col]
                time_str = time_to_string(time_val)
                if time_str:
                    times.append(time_str)

            schedule.append({
                "stop_ja": stop_name_ja,
                "stop_en": stop_name_en,
                "times": times
            })

    return schedule

def extract_ferry_schedule(df, direction):
    """フェリーの時刻表データを抽出"""
    schedule = []

    for idx, row in df.iterrows():
        time_val = row.iloc[0]
        ferry_name = row.iloc[1]

        if pd.isna(time_val):
            continue
        if "⇒" in str(time_val):  # 方向表示の行はスキップ
            continue

        time_str = time_to_string(time_val)
        if time_str and not pd.isna(ferry_name):
            schedule.append({
                "time": time_str,
                "ferry": str(ferry_name).strip()
            })

    return schedule

def extract_kakeroma_bus_schedule(df):
    """加計呂麻島内バスの時刻表を抽出"""
    outbound = []
    inbound = []

    is_inbound = False

    for idx, row in df.iterrows():
        # 復路の開始を検出
        if "行き" in str(row.iloc[0]):
            is_inbound = True
            continue

        stop_name = row.iloc[0]
        if pd.isna(stop_name):
            continue

        times = []
        for col in df.columns[1:]:
            time_val = row[col]
            time_str = time_to_string(time_val)
            if time_str:
                times.append(time_str)

        stop_data = {
            "stop": str(stop_name).strip(),
            "times": times
        }

        if is_inbound:
            inbound.append(stop_data)
        else:
            outbound.append(stop_data)

    return {"outbound": outbound, "inbound": inbound}

# Excelファイルを読み込み
file_path = '/Users/shoeigoto/Desktop/奄美乗り換えDB.xlsx'

# 全データを格納する辞書
transit_data = {
    "amami_island": {
        "airport_to_shimabus": {},
        "shimabus_to_koniya": {}
    },
    "ferries": {
        "koniya_to_sesou": {},
        "koniya_to_ikuma": {}
    },
    "kakeroma_buses": {}
}

# 1. 空港→しまバス本社前
print("Processing: 空港-しまバス本社前...")
df = pd.read_excel(file_path, sheet_name='空港-しまバス本社前')
airport_to_shimabus_outbound = []
airport_to_shimabus_inbound = []

# 往路 (行1〜行14)
for idx in range(1, 15):
    row = df.iloc[idx]
    stop_name_en = row.iloc[0]
    stop_name_ja = row.iloc[1]
    times = []

    for col in df.columns[3:]:
        time_val = row[col]
        time_str = time_to_string(time_val)
        if time_str:
            times.append(time_str)

    airport_to_shimabus_outbound.append({
        "stop_ja": str(stop_name_ja),
        "stop_en": str(stop_name_en),
        "times": times
    })

# 復路 (行18〜行35)
for idx in range(18, 36):
    row = df.iloc[idx]
    stop_name_en = row.iloc[0]
    stop_name_ja = row.iloc[1]
    times = []

    for col in df.columns[3:]:
        time_val = row[col]
        time_str = time_to_string(time_val)
        if time_str:
            times.append(time_str)

    airport_to_shimabus_inbound.append({
        "stop_ja": str(stop_name_ja),
        "stop_en": str(stop_name_en),
        "times": times
    })

transit_data["amami_island"]["airport_to_shimabus"] = {
    "outbound": airport_to_shimabus_outbound,
    "inbound": airport_to_shimabus_inbound
}

# 2. しまバス本社前→古仁屋
print("Processing: しまバス本社前-せとうち海の駅...")
df = pd.read_excel(file_path, sheet_name='しまバス本社前-せとうち海の駅')
shimabus_to_koniya_outbound = []
shimabus_to_koniya_inbound = []

# 往路 (行0〜行9)
# まず、せとうち海の駅の時刻を取得
setouchi_times = []
row = df.iloc[9]  # せとうち海の駅
for col in df.columns[3:]:
    time_val = row[col]
    time_str = time_to_string(time_val)
    if time_str:
        setouchi_times.append(time_str)

# 古仁屋港前の時刻を計算（せとうち海の駅の5分前）
koniya_port_times = [subtract_minutes(t, 5) for t in setouchi_times]

for idx in range(0, 10):
    row = df.iloc[idx]
    stop_name_en = row.iloc[0]
    stop_name_ja = row.iloc[1]
    times = []

    for col in df.columns[3:]:
        time_val = row[col]
        time_str = time_to_string(time_val)
        if time_str:
            times.append(time_str)

    shimabus_to_koniya_outbound.append({
        "stop_ja": str(stop_name_ja),
        "stop_en": str(stop_name_en),
        "times": times
    })

    # 阿木名の後に古仁屋港前を挿入
    if idx == 8:  # 阿木名
        shimabus_to_koniya_outbound.append({
            "stop_ja": "古仁屋港前（ファミマ前）",
            "stop_en": "Koniya Port (FamilyMart)",
            "times": koniya_port_times
        })

# 復路 (行14〜行23)
# せとうち海の駅の時刻を取得
setouchi_times_return = []
row = df.iloc[14]  # せとうち海の駅
for col in df.columns[3:]:
    time_val = row[col]
    time_str = time_to_string(time_val)
    if time_str:
        setouchi_times_return.append(time_str)

for idx in range(14, 24):
    row = df.iloc[idx]
    stop_name_en = row.iloc[0]
    stop_name_ja = row.iloc[1]
    times = []

    for col in df.columns[3:]:
        time_val = row[col]
        time_str = time_to_string(time_val)
        if time_str:
            times.append(time_str)

    shimabus_to_koniya_inbound.append({
        "stop_ja": str(stop_name_ja),
        "stop_en": str(stop_name_en),
        "times": times
    })

    # せとうち海の駅の後（阿木名の前）に古仁屋港前を挿入
    if idx == 14:  # せとうち海の駅
        # 復路では古仁屋港前は出発点から5分後
        koniya_port_times_return = [subtract_minutes(t, -5) for t in setouchi_times_return if t]
        shimabus_to_koniya_inbound.append({
            "stop_ja": "古仁屋港前（ファミマ前）",
            "stop_en": "Koniya Port (FamilyMart)",
            "times": koniya_port_times_return
        })

transit_data["amami_island"]["shimabus_to_koniya"] = {
    "outbound": shimabus_to_koniya_outbound,
    "inbound": shimabus_to_koniya_inbound
}

# 3. 古仁屋→瀬相 (フェリー)
print("Processing: 古仁屋-瀬相...")
df = pd.read_excel(file_path, sheet_name='古仁屋-瀬相')
koniya_to_sesou_outbound = []
koniya_to_sesou_inbound = []

for idx, row in df.iterrows():
    time_val = row.iloc[0]
    ferry_name = row.iloc[1]

    if pd.isna(time_val):
        continue
    if "⇒" in str(time_val):
        # 復路の開始
        continue

    time_str = time_to_string(time_val)
    if time_str and not pd.isna(ferry_name):
        ferry_name_clean = str(ferry_name).strip()
        # フェリーの種類に応じて乗船場所を決定
        port = "せとうち海の駅" if "フェリーかけろま" in ferry_name_clean else "古仁屋港前（ファミマ前）"
        port_en = "Setouchi Uminoeki" if "フェリーかけろま" in ferry_name_clean else "Koniya Port (FamilyMart)"

        if idx < 13:
            koniya_to_sesou_outbound.append({
                "time": time_str,
                "ferry": ferry_name_clean,
                "port_ja": port,
                "port_en": port_en
            })
        else:
            koniya_to_sesou_inbound.append({
                "time": time_str,
                "ferry": ferry_name_clean,
                "port_ja": port,
                "port_en": port_en
            })

transit_data["ferries"]["koniya_to_sesou"] = {
    "outbound": koniya_to_sesou_outbound,
    "inbound": koniya_to_sesou_inbound
}

# 4. 古仁屋→生間 (フェリー)
print("Processing: 古仁屋-生間...")
df = pd.read_excel(file_path, sheet_name='古仁屋-生間')
koniya_to_ikuma_outbound = []
koniya_to_ikuma_inbound = []

for idx, row in df.iterrows():
    time_val = row.iloc[0]
    ferry_name = row.iloc[1]

    if pd.isna(time_val):
        continue
    if "⇒" in str(time_val):
        continue

    time_str = time_to_string(time_val)
    if time_str and not pd.isna(ferry_name):
        ferry_name_clean = str(ferry_name).strip()
        # 生間行きはフェリーかけろまのみ → せとうち海の駅
        port = "せとうち海の駅"
        port_en = "Setouchi Uminoeki"

        if idx < 4:
            koniya_to_ikuma_outbound.append({
                "time": time_str,
                "ferry": ferry_name_clean,
                "port_ja": port,
                "port_en": port_en
            })
        else:
            koniya_to_ikuma_inbound.append({
                "time": time_str,
                "ferry": ferry_name_clean,
                "port_ja": port,
                "port_en": port_en
            })

transit_data["ferries"]["koniya_to_ikuma"] = {
    "outbound": koniya_to_ikuma_outbound,
    "inbound": koniya_to_ikuma_inbound
}

# 5-10. 加計呂麻島内のバス
kakeroma_sheets = [
    "瀬相-西阿室",
    "瀬相-実久",
    "瀬相-秋徳（ 佐知克 ）-生間",
    "瀬相-押角-生間",
    "瀬相-阿多地",
    "生間-徳浜"
]

for sheet_name in kakeroma_sheets:
    print(f"Processing: {sheet_name}...")
    df = pd.read_excel(file_path, sheet_name=sheet_name)
    transit_data["kakeroma_buses"][sheet_name] = extract_kakeroma_bus_schedule(df)

# JSONファイルに保存
output_file = '/Users/shoeigoto/Desktop/amami-kakeroma-transit/transit_data.json'
with open(output_file, 'w', encoding='utf-8') as f:
    json.dump(transit_data, f, ensure_ascii=False, indent=2)

print(f"\n✓ データ変換完了: {output_file}")
print(f"データ構造:")
print(f"  - 奄美大島バス路線: 2路線")
print(f"  - フェリー: 2路線")
print(f"  - 加計呂麻島内バス: {len(kakeroma_sheets)}路線")
