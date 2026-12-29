#!/usr/bin/env python3
"""
Parse authoritative Chinese higher-education source files into clean JSON
for seeding the SQLite database.

Sources (in data/raw/):
1. moe_2025_2.pdf         - 教育部《普通高等学校本科专业目录（2025年）》 (教高函〔2025〕3号 附件2)
2. double_first_class_r2.pdf - 教育部第二轮“双一流”建设高校及建设学科名单 (教研函〔2022〕1号 附件1)
3. discipline_eval_r4.csv - 教育部第四轮全国高校学科评估结果 (2017年官方公布)
"""

import csv
import json
import os
import re
import pdfplumber

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "data", "processed")
os.makedirs(OUT, exist_ok=True)


def parse_moe_majors_2025():
    pdf_path = os.path.join(RAW, "moe_2025_2.pdf")
    disciplines = []
    categories = []
    majors = []

    current_discipline = None
    current_category = None

    # Handle multi-line note continuations
    re_discipline = re.compile(r"^(\d{2})\s*学科门类[：:]\s*(.+)$")
    re_category = re.compile(r"^(\d{4})\s+(.+)$")
    re_major = re.compile(r"^(\d{6,7}[A-Z]*)\s+(.+)$")
    re_page_num = re.compile(r"^[—\-–]\s*\d+\s*[—\-–]$")

    degree_by_discipline = {
        "01": "哲学",
        "02": "经济学",
        "03": "法学",
        "04": "教育学",
        "05": "文学",
        "06": "历史学",
        "07": "理学",
        "08": "工学",
        "09": "农学",
        "10": "医学",
        "12": "管理学",
        "13": "艺术学",
        "14": "交叉学科",
    }

    pending_lines = []
    with pdfplumber.open(pdf_path) as pdf:
        for page_idx in range(2, len(pdf.pages)):  # skip cover (0) & notes (1)
            text = pdf.pages[page_idx].extract_text() or ""
            for raw_line in text.splitlines():
                line = raw_line.strip()
                if not line or re_page_num.match(line):
                    continue
                pending_lines.append(line)

    i = 0
    while i < len(pending_lines):
        line = pending_lines[i]
        m_disc = re_discipline.match(line)
        if m_disc:
            code, name = m_disc.group(1), m_disc.group(2).strip()
            current_discipline = code
            disciplines.append({
                "code": code,
                "name": name,
                "level": "门类",
                "parentCode": None,
                "eduLevel": "本科",
            })
            i += 1
            continue

        m_cat = re_category.match(line)
        if m_cat:
            code, name = m_cat.group(1), m_cat.group(2).strip()
            # Handle wrapped category note if any
            current_category = code
            categories.append({
                "code": code,
                "name": name,
                "level": "专业类",
                "parentCode": current_discipline,
                "eduLevel": "本科",
            })
            i += 1
            continue

        m_maj = re_major.match(line)
        if m_maj:
            code, rest = m_maj.group(1), m_maj.group(2).strip()
            # Concatenate continuation lines (e.g., wrapped degree notes ending with ）)
            while i + 1 < len(pending_lines):
                nxt = pending_lines[i + 1]
                if re_discipline.match(nxt) or re_category.match(nxt) or re_major.match(nxt):
                    break
                rest += nxt
                i += 1

            # Extract parenthetical note if present (e.g. （注：可授经济学或管理学学士学位）)
            note = None
            name = rest
            note_match = re.search(r"[（(](注[：:].*?)[)）]", rest)
            if note_match:
                note = note_match.group(1).strip()
                name = (rest[:note_match.start()] + rest[note_match.end():]).strip()

            # Check for trailing degree/duration notes
            degree = degree_by_discipline.get(current_discipline, "")
            if note:
                deg_m = re.search(r"(?:授予|可授)(.+?学士)学位", note)
                if deg_m:
                    degree = deg_m.group(1).replace("学士", "").strip()
                elif "医学" in note:
                    degree = "医学"

            # Default duration for clinical/5-year medical/architecture programs (typical MoE norm)
            duration = 4
            if current_category in ("1002", "1003", "1004", "1005", "1006", "1008") and code not in ("100802", "100803", "100804T"):
                duration = 5
            if name in ("临床医学", "口腔医学", "中医学", "针灸推拿学", "麻醉学", "医学影像学", "儿科学", "预防医学", "法医学", "中西医临床医学", "建筑学", "城乡规划", "动物医学"):
                duration = 5

            is_special = "T" in code[6:]
            is_national_control = "K" in code[6:]

            majors.append({
                "code": code,
                "name": name,
                "eduLevel": "本科",
                "disciplineCode": current_discipline,
                "categoryCode": current_category,
                "degree": degree,
                "durationYears": duration,
                "isSpecial": is_special,
                "isNationalControl": is_national_control,
                "note": note,
            })
            i += 1
            continue

        # Unexpected stray line (log it)
        print(f"[majors] skipped stray line: {line}")
        i += 1

    with open(os.path.join(OUT, "disciplines_2025.json"), "w", encoding="utf-8") as f:
        json.dump(disciplines + categories, f, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT, "majors_2025.json"), "w", encoding="utf-8") as f:
        json.dump(majors, f, ensure_ascii=False, indent=2)

    print(f"Parsed MOE 2025 catalog: {len(disciplines)} 学科门类, {len(categories)} 专业类, {len(majors)} 本科专业")


def parse_double_first_class_r2():
    pdf_path = os.path.join(RAW, "double_first_class_r2.pdf")
    full_lines = []
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ""
            for line in text.splitlines():
                s = line.strip()
                if not s:
                    continue
                if re.match(r"^[—\-–]\s*\d+\s*[—\-–]$", s):
                    continue
                if s in ("附件 1", "附件1", "第二轮“双一流”建设高校及建设学科名单", "（按学校代码排序）"):
                    continue
                if s.startswith("注："):
                    break
                full_lines.append(s)

    # Merge wrapped lines until next "学校名：" entry
    entries_text = []
    current = ""
    for line in full_lines:
        if "：" in line and not line.startswith("（"):
            # Guard against lines with colons inside parentheses or footnotes
            left = line.split("：", 1)[0].strip()
            if len(left) <= 25 and not ("、" in left) and not ("，" in left):
                if current:
                    entries_text.append(current)
                current = line
                continue
        current += line
    if current:
        entries_text.append(current)

    results = []
    for entry in entries_text:
        if "：" not in entry:
            continue
        uni_name, disc_raw = entry.split("：", 1)
        uni_name = uni_name.strip().replace("*", "").replace("（", "(").replace("）", ")")
        disc_raw = disc_raw.strip()
        if "自主确定" in disc_raw:
            subjects = ["（自主确定建设学科）"]
        else:
            subjects = [
                re.sub(r"[*]+$", "", s.strip())
                for s in re.split(r"[、，,；;]", disc_raw)
                if s.strip()
            ]
        results.append({
            "universityName": uni_name,
            "subjects": subjects,
            "raw": disc_raw,
        })

    # Clean up footnotes/trailing text if any
    results = [r for r in results if not r["universityName"].startswith("教育部") and len(r["universityName"]) >= 3]

    with open(os.path.join(OUT, "double_first_class_r2.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)

    print(f"Parsed Double First-Class Round 2: {len(results)} universities")
    for r in results[:5]:
        print("  ", r["universityName"], "->", r["subjects"][:4])


def parse_discipline_eval_r4():
    csv_path = os.path.join(RAW, "discipline_eval_r4.csv")
    records = []
    seen = set()
    with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header = next(reader, None)
        for row in reader:
            if len(row) < 4:
                continue
            disc_code = row[0].strip()
            disc_name = row[1].strip()
            grade = row[2].strip()
            if not disc_code or not grade:
                continue
            for cell in row[3:]:
                uni_name = cell.strip()
                if not uni_name:
                    continue
                key = (disc_code, uni_name)
                if key in seen:
                    continue
                seen.add(key)
                records.append({
                    "disciplineCode": disc_code,
                    "disciplineName": disc_name,
                    "grade": grade,
                    "universityName": uni_name,
                })

    with open(os.path.join(OUT, "discipline_eval_r4.json"), "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)

    unique_unis = len({r["universityName"] for r in records})
    unique_discs = len({r["disciplineCode"] for r in records})
    print(f"Parsed 4th Round Discipline Eval: {len(records)} ratings across {unique_discs} disciplines and {unique_unis} universities")


if __name__ == "__main__":
    parse_moe_majors_2025()
    parse_double_first_class_r2()
    parse_discipline_eval_r4()
