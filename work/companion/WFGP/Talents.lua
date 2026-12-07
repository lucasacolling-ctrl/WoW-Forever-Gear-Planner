local _, addon = ...

function addon.drawTalentGrid(plan, parent, y, pool)
    local live=addon.liveRanks()
    local groups, byTree={},{}
    for _, talent in ipairs(plan.rows) do
        local tree=byTree[talent.tree]
        if not tree then tree={name=talent.tree,rows={}};byTree[talent.tree]=tree;groups[#groups+1]=tree end
        tree.rows[#tree.rows+1]=talent
    end
    local function take(kind,index)
        pool[kind]=pool[kind] or {}
        local widget=pool[kind][index]
        if not widget then
            if kind=="heading" then
                widget=parent:CreateFontString(nil,"OVERLAY","GameFontNormal")
            else
                widget=CreateFrame("Button",nil,parent)
                widget:SetSize(32,32)
                widget.border=widget:CreateTexture(nil,"BACKGROUND")
                widget.border:SetAllPoints()
                widget.icon=widget:CreateTexture(nil,"ARTWORK")
                widget.icon:SetPoint("TOPLEFT",2,-2)
                widget.icon:SetPoint("BOTTOMRIGHT",-2,2)
                widget.points=widget:CreateFontString(nil,"OVERLAY","GameFontNormalSmall")
                widget.points:SetPoint("BOTTOMRIGHT",2,0)
                widget.delta=widget:CreateFontString(nil,"OVERLAY","GameFontHighlightSmall")
                widget.delta:SetPoint("TOPRIGHT",4,5)
            end
            pool[kind][index]=widget
        end
        widget:ClearAllPoints()
        widget:Show()
        return widget
    end
    local nodeIndex,lastTier=0,0
    for treeIndex, tree in ipairs(groups) do
        local start=9+(treeIndex-1)*184
        local heading=take("heading",treeIndex)
        local currentTotal,targetTotal=0,0
        for _, talent in ipairs(tree.rows) do
            currentTotal=currentTotal+(live and live[talent.id] and live[talent.id].rank or 0)
            targetTotal=targetTotal+talent.rank
        end
        heading:SetPoint("TOPLEFT",parent,"TOPLEFT",start,-y)
        heading:SetText(tree.name.."  "..(live and currentTotal or "?").." / "..targetTotal)
        for _, talent in ipairs(tree.rows) do
            local current=live and live[talent.id]
            local rank=current and current.rank
            local delta=rank and talent.rank-rank
            nodeIndex=nodeIndex+1
            local icon=take("node",nodeIndex)
            local tier,column=talent.tier or 0,talent.column or 0
            lastTier=math.max(tier,lastTier)
            icon:SetPoint("TOPLEFT",parent,"TOPLEFT",start+column*42,-y-24-tier*42)
            local texture=current and current.spell and C_Spell and C_Spell.GetSpellTexture and C_Spell.GetSpellTexture(current.spell)
            icon.icon:SetTexture(texture or talent.icon or 134400)
            icon.icon:SetDesaturated((rank or 0)==0 and talent.rank==0)
            if delta and delta>0 then icon.border:SetColorTexture(.22,.85,.49,1)
            elseif delta and delta<0 then icon.border:SetColorTexture(.92,.27,.30,1)
            elseif talent.rank>0 then icon.border:SetColorTexture(.89,.69,.25,1)
            else icon.border:SetColorTexture(.32,.42,.56,1) end
            icon.points:SetText((rank or "?").."/"..talent.rank)
            icon.delta:SetText(delta and delta~=0 and string.format(delta>0 and "|cff55e88a+%d|r" or "|cffff7272%d|r",delta) or "")
            icon:SetScript("OnEnter",function(self)
                GameTooltip:SetOwner(self,"ANCHOR_RIGHT")
                if current and current.spell then GameTooltip:SetSpellByID(current.spell) else GameTooltip:SetText(talent.name) end
                GameTooltip:AddLine("Current rank: "..(rank or "Unavailable"),1,1,1)
                GameTooltip:AddLine("Suggested rank: "..talent.rank,1,1,1)
                GameTooltip:Show()
            end)
            icon:SetScript("OnLeave",function() GameTooltip:Hide() end)
        end
    end
    return 24+(lastTier+1)*42
end

function addon.liveRanks()
    local traits = C_Traits
    if InCombatLockdown() or not traits or not C_ClassTalents then return end
    local configID = C_ClassTalents.GetActiveConfigID()
    local config = configID and traits.GetConfigInfo(configID)
    if not config or not config.treeIDs then return end
    local ranks = {}
    for _, treeID in ipairs(config.treeIDs) do
        for _, nodeID in ipairs(traits.GetTreeNodes(treeID) or {}) do
            local node = traits.GetNodeInfo(configID, nodeID)
            if node and (node.maxRanks or 0) > 0 and node.isVisible ~= false then
                local active = node.activeEntry and node.activeEntry.entryID
                for _, entryID in ipairs(node.entryIDs or {}) do
                    local entry = traits.GetEntryInfo(configID, entryID)
                    local id = entry and entry.definitionID
                    if id then
                        local definition = traits.GetDefinitionInfo(id)
                        local rank = (not active or active == entryID) and (node.ranksPurchased or node.currentRank or 0) or 0
                        if not ranks[id] or ranks[id].rank < rank then
                            ranks[id] = {rank=rank, spell=definition and definition.spellID}
                        end
                    end
                end
            end
        end
    end
    return next(ranks) and ranks or nil
end

function addon.parseTalents(header, body, playerFirst, playerLast, playerFaction, playerClass)
    local first,last,faction,class,build,mode =
        header:match("^WFGP%-TALENTS%-1\t([^\t]+)\t([^\t]*)\t([^\t]+)\t([^\t]+)\t([^\t]+)\t([^\t]+)\t[^\t]*$")
    if not first or first:lower() ~= playerFirst:lower() or last:lower() ~= playerLast:lower()
        or faction ~= playerFaction or class:upper() ~= playerClass or (mode ~= "PvE" and mode ~= "PvP") then
        return nil, "Paste a talent plan for this character and class."
    end
    local rows, seen, total = {}, {}, 0
    for line in body:gmatch("[^\n]+") do
        local id, rank, tree, name = line:match("^(%d+)\t([0-5])\t([^\t]+)\t([^\t]+)$")
        id, rank = tonumber(id), tonumber(rank)
        if not id or id < 1 or seen[id] or #rows >= 100 then return nil, "The talent plan is invalid or incomplete." end
        total = total + rank
        seen[id] = true
        rows[#rows+1] = {id=id, rank=rank, tree=tree, name=name}
    end
    if total < 1 or total > 51 then return nil, "The talent plan has an invalid point total." end
    return {name=build, mode=mode, rows=rows}
end

function addon.renderTalents(add, plan)
    if not plan then
        add("text","No build available","The addon needs a dominant talent tree to pick a featured build. You can still paste a specific build in Transfer.")
        return
    end
    add("text",plan.name .. "  ·  " .. plan.mode,"Current rank / Suggested rank")
    local live = addon.liveRanks()
    if not live then
        add("text","Live ranks are unavailable","Leave combat or open the WoW talents window, then select this tab again.")
    end
    local tree
    for _, talent in ipairs(plan.rows) do
        local current = live and live[talent.id]
        if talent.rank > 0 or (current and current.rank > 0) then
            if tree ~= talent.tree then
                tree = talent.tree
                add("text",tree)
            end
            local delta = current and talent.rank - current.rank
            local rankText = (current and current.rank or "?") .. " / " .. talent.rank
            local change = delta and delta ~= 0 and string.format(delta > 0 and "  |cff55e88a+%d|r" or "  |cffff7272%d|r",delta) or ""
            local icon = current and current.spell and C_Spell and C_Spell.GetSpellTexture and C_Spell.GetSpellTexture(current.spell)
            if not icon then
                icon=tonumber(talent.icon)
                if not icon and talent.icon then icon="Interface\\Icons\\" .. talent.icon end
            end
            local row = add("item",talent.name .. "  ·  " .. rankText .. change,nil,icon)
            row:SetScript("OnEnter",function(self)
                GameTooltip:SetOwner(self,"ANCHOR_RIGHT")
                if current and current.spell then GameTooltip:SetSpellByID(current.spell) else GameTooltip:SetText(talent.name) end
                GameTooltip:AddLine("Current rank: " .. (current and current.rank or "Unavailable"),1,1,1)
                GameTooltip:AddLine("Suggested rank: " .. talent.rank,1,1,1)
                GameTooltip:Show()
            end)
            row:SetScript("OnLeave",function() GameTooltip:Hide() end)
        end
    end
end
