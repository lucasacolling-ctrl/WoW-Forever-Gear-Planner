local _, addon = ...

function addon.activeGuide(planning)
    local _, token = UnitClass("player")
    local class = addon.guides[token]
    if not class then return end
    local live = addon.liveRanks()
    local best, points, tied = nil, 0, false
    for _, tree in ipairs(class.trees) do
        local total = 0
        for _, node in ipairs(tree.nodes) do total = total + (live and live[node.id] and live[node.id].rank or 0) end
        if total > points then best, points, tied = tree.name, total, false
        elseif total > 0 and total == points then tied = true end
    end
    local aliases = {["Feral Combat"]="Feral",["Shadow Magic"]="Shadow",["Elemental Combat"]="Elemental"}
    local spec = best and not tied and (aliases[best] or best)
    if not class.specs[spec] then spec = nil end
    local alternate = ({Feral="Feral Tank",Demonology="Fire Demonology"})[spec]
    if alternate and class.specs[alternate] then
        local first, last = UnitFullName("player")
        local settings = (addon.desktopProfiles or {})[(first or "").." "..(last or "")]
        if settings and settings.spec == alternate then spec = alternate end
    end
    if planning and WFGPCharacter then
        local tracked=WFGPCharacter.specFocus=="off" and WFGPCharacter.offSpec or WFGPCharacter.mainSpec
        if tracked and class.specs[tracked] then spec=tracked end
    end
    return spec and class.specs[spec], spec, class
end

function addon.gearTargets(guide, faction, worn, settings, forRoute)
    local picks = {}
    for _, item in ipairs(guide.gear) do
        if item[faction] and (not forRoute or (not worn[item.id] and item.stop ~= "Source unlisted"))
            and not (item.profession ~= "" and (settings.profession or (settings.hiddenCrafts or {})[item.profession]))
            and not (settings.reputation and item.reputation) then
            picks[#picks+1] = item
        end
    end
    return picks
end

function addon.farmStops(items, desktopOrder)
    local byName, stops = {}, {}
    for _, item in ipairs(items) do
        local stop = byName[item.stop]
        if not stop then
            stop = {name=item.stop,items={},bis=0}
            byName[item.stop] = stop
            stops[#stops+1] = stop
        end
        stop.items[#stop.items+1] = item
        if item.rank == "BiS" then stop.bis = stop.bis + 1 end
    end
    if desktopOrder and #desktopOrder == #stops then
        local ordered = {}
        for _, wanted in ipairs(desktopOrder) do
            local stop = byName[wanted.name]
            if not stop or #stop.items ~= #wanted.ids then break end
            local ids = {}
            for _, id in ipairs(wanted.ids) do ids[id]=true end
            local matches = true
            for _, item in ipairs(stop.items) do
                if not ids[item.id] then matches=false; break end
            end
            if not matches then break end
            ordered[#ordered+1] = stop
        end
        if #ordered == #stops then return ordered end
    end
    table.sort(stops,function(a,b)
        if #a.items ~= #b.items then return #a.items > #b.items end
        if a.bis ~= b.bis then return a.bis > b.bis end
        return a.name < b.name
    end)
    return stops
end

function addon.recommendedTalents(guide, class, mode, index)
    local builds = guide[mode]
    if #builds == 0 then return nil, 0 end
    local build = builds[(index-1)%#builds+1]
    local rows = {}
    for _, tree in ipairs(class.trees) do
        for _, node in ipairs(tree.nodes) do
            rows[#rows+1] = {id=node.id, name=node.name, tree=tree.name, icon=node.icon,
                tier=node.tier,column=node.column,rank=build.ranks[node.id] or 0}
        end
    end
    return {name=build.name,mode=mode,rows=rows}, #builds
end
