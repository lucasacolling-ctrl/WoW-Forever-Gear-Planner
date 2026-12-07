local _, addon = ...
addon.attunement = {
    Alliance = {
        {"Dragonkin Menace and The True Masters", "Start with Helendis Riverhorn at Morgan’s Vigil, Burning Steppes. Take the courier chain through Lakeshire, Redridge Mountains, and Stormwind Keep, Stormwind City. Speak with Ragged John north of the Ruins of Thaurissan, Burning Steppes, then return to Marshal Maxwell at Morgan’s Vigil, Burning Steppes."},
        {"Marshal Windsor and Abandoned Hope", "Find Windsor in the Detention Block, Blackrock Depths (Blackrock Mountain). Report back to Marshal Maxwell at Morgan’s Vigil, Burning Steppes."},
        {"A Crumpled Up Note and A Shred of Hope", "After Abandoned Hope, farm the note from mobs in Blackrock Depths or quarry slaves outside the instance, Blackrock Mountain. Bring it to Windsor, then loot his lost information from General Angerforge and Golem Lord Argelmach."},
        {"Jail Break!", "Escort Windsor through Blackrock Depths, Blackrock Mountain, and report to Marshal Maxwell at Morgan’s Vigil, Burning Steppes."},
        {"Stormwind Rendezvous and The Great Masquerade", "Speak with Squire Rowe at the city gates, Stormwind City, and follow Windsor to Stormwind Keep."},
        {"The Dragon’s Eye", "Take the quest to Haleh, Winterspring. Step onto the rune deep in Mazthoril, Winterspring, to reach her and accept Drakefire Amulet."},
        {"Drakefire Amulet", "Kill General Drakkisath in Upper Blackrock Spire, Blackrock Mountain, while on the quest. Loot his blood and return to Haleh, Winterspring. Pick up General Drakkisath’s Demise first if you also want Eye of the Beast."},
    },
    Horde = {
        {"Warlord’s Command", "Get the quest from Warlord Goretooth in Kargath, Badlands. Kill Omokk, Voone and Wyrmthalak in Lower Blackrock Spire, Blackrock Mountain, and pick up the Important Blackrock Documents. Turn in to Goretooth."},
        {"Eitrigg’s Wisdom and For The Horde!", "Speak to Eitrigg and Thrall in the Valley of Wisdom, Orgrimmar. Kill Rend in Upper Blackrock Spire, Blackrock Mountain, loot his head, and choose Eye of the Beast when you return to Thrall."},
        {"The Champion of the Horde and The Testament of Rexxar", "Finish Thrall’s dialogue, find Rexxar on the road from Desolace toward Feralas, then take his testament to Myranda the Hag near Chillwind Camp, Western Plaguelands."},
        {"Oculus Illusions", "Collect 20 Black Dragonspawn Eyes in Upper Blackrock Spire, Blackrock Mountain. Return to Myranda near Chillwind Camp, Western Plaguelands, for the disguise."},
        {"Emberstrife and The Test of Skulls", "Use the disguise in Emberstrife’s Den, Dustwallow Marsh. Group up for Chronalis at the Caverns of Time, Tanaris; Scryer at Mazthoril, Winterspring; and Somnus in southeastern Swamp of Sorrows. Then head to the road to Grim Batol, Wetlands, for Axtroz."},
        {"Ascension…", "Return to Emberstrife’s Den, Dustwallow Marsh, then show the Dull Drakefire Amulet to Rexxar on the road through Desolace. Accept Blood of the Black Dragon Champion before the final UBRS run."},
        {"Blood of the Black Dragon Champion", "Kill General Drakkisath in Upper Blackrock Spire, Blackrock Mountain, while on the quest. Loot his blood and return to Rexxar on the road through Desolace for the Drakefire Amulet."},
    },
}
addon.raidChecklists = {
    {"barrow","Barrow Deeps · Inner door checklist",{
        {"Choose an entrance", "Enter from Mount Hyjal (near 70, 62), Winterspring, or Blackmaw Hold, Azshara. The first section is available on entry."},
        {"Chillhowl", "Defeat Chillhowl and collect the encounter’s Brooch fragment."},
        {"Khalith the Dreadspinner", "Defeat Khalith and collect the fragment."},
        {"Amethrax", "Defeat Amethrax and collect the fragment."},
        {"Ravus and Darlissa", "Defeat this encounter and collect its fragment."},
        {"Elder Tangleclaw", "Defeat Elder Tangleclaw and collect the last of the five fragments."},
        {"Earn Watchers reputation", "Look for reputation quests and rewards, including the Unsullied Owl Statuette if it drops. The Watchers gather near the Winterspring entrance. The required standing is unconfirmed."},
        {"Reforge the Brooch of the Wardens", "Once all five fragments and the standing requirement are met, reforge the Brooch and use it to open the door to the final three encounters."},
    }},
    {"hyjal","Hyjal Summit · Raid prep checklist",{
        {"Reach level 60", "Hyjal Summit is a level-60, 20-player raid. Entry is walk-in."},
        {"Find the raid entrance", "Travel to the summit of Mount Hyjal near Nordrassil, the World Tree."},
        {"Prepare your raid group", "Bring your raid gear, consumables, and repairs before entering with your group."},
    }},
}
addon.raidEntries = {
    {"Onyxia’s Lair · 40 players", "Wyrmbog, Dustwallow Marsh. Complete your faction’s checklist below and bring a Drakefire Amulet."},
    {"Barrow Deeps · 10 players", "Walk in from Mount Hyjal, Winterspring, or Blackmaw Hold, Azshara. For the inner door after the first five bosses, collect the fragments and earn Watchers reputation to reforge the Brooch of the Wardens."},
    {"Hyjal Summit · 20 players", "Walk in near Nordrassil, Mount Hyjal. There is no entry quest."},
}
