"""Sort de `RoomScanManager.swift` ce que le direct calcule, sans ARKit ni React.

    extraire.py <RoomScanManager.swift> > Direct.swift
"""
import re
import sys

source = open(sys.argv[1], encoding='utf-8').read()
print('import Foundation\nimport RoomPlan\nimport simd\n\nenum RoomScanManager {')
for m in re.finditer(r'\n  (?:private )?static func (trouDuContour|analyserLeDirect|murDouteuxLePlusProche|forme)\(', source):
    # Jusqu'à l'accolade fermante de même retrait.
    fin = source.index('\n  }\n', m.start() + 1)
    print(source[m.start():fin].replace('private static', 'static', 1) + '\n  }')
print('}')
