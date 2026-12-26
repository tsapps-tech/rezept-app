"""Baut public/bls.json aus dem Bundeslebensmittelschlüssel (BLS) 4.0. Nur nötig, wenn eine neue Ausgabe erscheint.

Quelle: Max Rubner-Institut (2025), CC BY 4.0, https://blsdb.de/download
Aufruf: python3 scripts/build-bls.py <Pfad zu BLS_4_0_Daten_2025_DE.xlsx>   (braucht openpyxl, MIT)

"-" und leere Felder heißen "keine Angabe" und werden null, nie 0. Spuren und Werte unter der Nachweis- oder
Bestimmungsgrenze sowie "Logische Annahme" sind ungenau und stehen als [Wert] in der Datei.
"""
import json
import sys

import openpyxl

KEYS = {
    'ENERCC': 'kcal', 'PROT625': 'protein', 'CHO': 'carbs', 'SUGAR': 'sugar', 'FAT': 'fat', 'FASAT': 'saturatedFat',
    'FIBT': 'fiber', 'NACL': 'salt', 'VITAA': 'vitaminA_ug', 'VITD': 'vitaminD_ug', 'VITE': 'vitaminE_mg', 'VITK': 'vitaminK_ug',
    'THIA': 'vitaminB1_mg', 'RIBF': 'vitaminB2_mg', 'NIAEQ': 'niacin_mg', 'VITB6': 'vitaminB6_ug', 'FOL': 'folate_ug',
    'VITB12': 'vitaminB12_ug', 'VITC': 'vitaminC_mg', 'K': 'potassium_mg', 'CA': 'calcium_mg', 'MG': 'magnesium_mg',
    'P': 'phosphorus_mg', 'FE': 'iron_mg', 'ZN': 'zinc_mg', 'ID': 'iodine_ug',
}
UNITS = {'kcal': 'kcal', 'ug': 'µg', 'mg': 'mg'}
INEXACT = {'TR', '<LOD', '<LOQ', '<LOD or <LOQ'}


def cell(value, origin):
    if value is None or value == '-':
        return None
    if value in INEXACT:
        return [0]
    if not isinstance(value, (int, float)):
        raise ValueError(f'Unbekannte Angabe: {value!r}')
    number = float(f'{value:.4g}')
    number = int(number) if number == int(number) else number
    return [number] if origin == 'Logische Annahme' else number


rows = openpyxl.load_workbook(sys.argv[1], read_only=True).worksheets[0].iter_rows(values_only=True)
header = next(rows)
columns = {}
for i, title in enumerate(header):
    code = str(title).split(' ')[0]
    if code in KEYS and 'Datenherkunft' not in title and 'Referenz' not in title:
        unit = UNITS.get(KEYS[code].split('_')[-1], 'g')
        assert f'[{unit}/100g]' in title, f'Andere Einheit als erwartet: {title}'
        columns[code] = i
assert len(columns) == len(KEYS), set(KEYS) - set(columns)
foods = [[row[0], row[1].strip(), *(cell(row[columns[c]], row[columns[c] + 1]) for c in KEYS)] for row in rows if row[0]]

# Gemischtes Hackfleisch fehlt im BLS. Mittelwert aus Rind und Schwein, als Schätzung gekennzeichnet.
beef, pork = (next(food for food in foods if food[0] == code) for code in ('U010100', 'U020100'))
flat = lambda value: value[0] if isinstance(value, list) else value
foods.append(['U010100+U020100', 'Hackfleisch gemischt, roh (Mittelwert aus Rind und Schwein)', *(
    None if a is None or b is None else [float(f'{(flat(a) + flat(b)) / 2:.4g}')] for a, b in zip(beef[2:], pork[2:]))])

with open('public/bls.json', 'w', encoding='utf-8') as file:
    json.dump({'version': '4.0', 'keys': list(KEYS.values()), 'foods': foods}, file, ensure_ascii=False, separators=(',', ':'))
print(len(foods), 'Lebensmittel')
