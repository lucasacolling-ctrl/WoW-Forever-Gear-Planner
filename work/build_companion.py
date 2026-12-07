from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED
base=Path('work/companion')
source=Path('work/fel-ledger/dist/route-data.js').read_text(encoding='utf-8').split('window.questData = ',1)[1]
data,_=json.JSONDecoder().raw_decode(source)
quote=lambda value: json.dumps(value,ensure_ascii=False)
text=['local _, addon = ...','addon.attunement = {']
for faction, rows in data.items():
 text.append('    '+faction+' = {')
 for row in rows:
  text.append('        {'+', '.join(map(quote,row))+'},')
 text.append('    },')
text.append('}')
checklists = [
 ('barrow', 'Barrow Deeps · Inner door checklist', [
  ('Choose an entrance', 'Enter from Mount Hyjal (near 70, 62), Winterspring, or Blackmaw Hold, Azshara. The first section is available on entry.'),
  ('Chillhowl', 'Defeat Chillhowl and collect the encounter’s Brooch fragment.'),
  ('Khalith the Dreadspinner', 'Defeat Khalith and collect the fragment.'),
  ('Amethrax', 'Defeat Amethrax and collect the fragment.'),
  ('Ravus and Darlissa', 'Defeat this encounter and collect its fragment.'),
  ('Elder Tangleclaw', 'Defeat Elder Tangleclaw and collect the last of the five fragments.'),
  ('Earn Watchers reputation', 'Look for reputation quests and rewards, including the Unsullied Owl Statuette if it drops. The Watchers gather near the Winterspring entrance. The required standing is unconfirmed.'),
  ('Reforge the Brooch of the Wardens', 'Once all five fragments and the standing requirement are met, reforge the Brooch and use it to open the door to the final three encounters.'),
 ]),
 ('hyjal', 'Hyjal Summit · Raid prep checklist', [
  ('Reach level 60', 'Hyjal Summit is a level-60, 20-player raid. Entry is walk-in.'),
  ('Find the raid entrance', 'Travel to the summit of Mount Hyjal near Nordrassil, the World Tree.'),
  ('Prepare your raid group', 'Bring your raid gear, consumables, and repairs before entering with your group.'),
 ]),
]
text.append('addon.raidChecklists = {')
for key, title, steps in checklists:
 text.append('    {'+quote(key)+','+quote(title)+',{')
 for step in steps:
  text.append('        {'+', '.join(map(quote,step))+'},')
 text.append('    }},')
text.append('}')
raids = [
 ('Onyxia’s Lair · 40 players', 'Wyrmbog, Dustwallow Marsh. Complete your faction’s checklist below and bring a Drakefire Amulet.'),
 ('Barrow Deeps · 10 players', 'Walk in from Mount Hyjal, Winterspring, or Blackmaw Hold, Azshara. For the inner door after the first five bosses, collect the fragments and earn Watchers reputation to reforge the Brooch of the Wardens.'),
 ('Hyjal Summit · 20 players', 'Walk in near Nordrassil, Mount Hyjal. There is no entry quest.'),
]
text.append('addon.raidEntries = {')
for row in raids:
 text.append('    {'+', '.join(map(quote,row))+'},')
text.append('}')
(base/'WFGP/Attunement.lua').write_text('\n'.join(text)+'\n',encoding='utf-8')
toc = (base/'WFGP/WFGP.toc').read_text(encoding='utf-8')
version = next(line.removeprefix('## Version: ').strip() for line in toc.splitlines() if line.startswith('## Version: '))
archive = f'outputs/WoW Forever Gear Planner Companion v{version}.zip'
with ZipFile(archive,'w',ZIP_DEFLATED) as z:
 for file in sorted(base.rglob('*')):
  if file.is_file(): z.write(file,file.relative_to(base))
with ZipFile(archive) as z:
 assert z.testzip() is None
