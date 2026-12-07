local _, addon = ...
local events = CreateFrame("Frame")
local gearNames = {"Head","Neck","Shoulders","Shirt","Chest","Waist","Legs","Feet","Wrists","Hands",
    "Ring 1","Ring 2","Trinket 1","Trinket 2","Back","Main hand","Off-hand","Ranged","Tabard"}
local panel, scroll, content, transfer, message, options
local currentTab = "Gear"
local widgets = {text={}, item={}, check={}, choice={}}
local equipment = {}
local slotOrder={}
for i,name in ipairs(gearNames) do slotOrder[name]=i end
slotOrder.Ring=slotOrder["Ring 1"]
slotOrder.Trinket=slotOrder["Trinket 1"]
slotOrder["One-hand"]=slotOrder["Main hand"]
slotOrder["Two-hand"]=slotOrder["Main hand"]

local function itemIcon(id)
    return C_Item and C_Item.GetItemIconByID and C_Item.GetItemIconByID(id) or 134400
end

local function identity()
    local first, last = UnitFullName("player")
    return first or "", last or "", UnitFactionGroup("player") or "", UnitGUID("player") or ""
end

local function refreshGear()
    if InCombatLockdown() then return false end
    local _, _, _, guid = identity()
    if guid == "" then return false end
    local snapshot = {}
    for slot = 1, #gearNames do
        local id = GetInventoryItemID("player", slot)
        local link = GetInventoryItemLink("player", slot)
        snapshot[slot] = { id = id or 0, link = link }
        if id and not link then
            C_Item.RequestLoadItemDataByID(id)
        end
    end
    equipment = snapshot
    return true
end
local function snapshotText()
    local first, last, faction, guid = identity()
    local _, spec = addon.activeGuide()
    local _, class = UnitClass("player")
    local lines = { table.concat({"WFGP-GEAR-1", first, last, guid, faction, GetServerTime(), spec or "", class or ""}, "\t") }
    for slot, item in ipairs(equipment) do lines[#lines+1] = slot .. "\t" .. item.id end
    return table.concat(lines, "\n")
end
local function saveSnapshot()
    if #equipment == #gearNames then
        WFGPCharacter.snapshotHex = snapshotText():gsub(".",function(char) return string.format("%02x",char:byte()) end)
    end
end
local function routeSettings()
    local first,last = identity()
    local desktop = (addon.desktopProfiles or {})[first.." "..last] or {}
    local localFilters = WFGPCharacter.filters or {}
    local profession = localFilters.profession
    local reputation = localFilters.reputation
    if profession == nil then profession = desktop.profession end
    if reputation == nil then reputation = desktop.reputation end
    return {profession=profession,reputation=reputation,hiddenCrafts=desktop.hiddenCrafts,owned=desktop.owned,route=desktop.route}
end

local function setTooltip(button, link, itemID, slot)
    button:SetScript("OnEnter", function(self)
        GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
        if slot then
            GameTooltip:SetInventoryItem("player", slot)
        elseif link then
            GameTooltip:SetHyperlink(link)
        else
            GameTooltip:SetItemByID(itemID)
        end
        GameTooltip:Show()
        if not slot and GameTooltip_ShowCompareItem then GameTooltip_ShowCompareItem(GameTooltip) end
    end)
    button:SetScript("OnLeave", function() GameTooltip:Hide() end)
end

local function button(parent, caption, width, action)
    local widget = CreateFrame("Button", nil, parent, "UIPanelButtonTemplate")
    widget:SetSize(width, 24)
    widget:SetText(caption)
    widget:SetScript("OnClick", action)
    return widget
end

local function clear()
    GameTooltip:Hide()
    for _, pool in pairs(widgets) do
        for _, widget in pairs(pool) do
            widget:Hide()
            widget:ClearAllPoints()
        end
    end
    scroll:SetVerticalScroll(0)
end
local function trackSpec()
    if InCombatLockdown() then return end
    local _, spec = addon.activeGuide()
    if not spec then return end
    local record=WFGPCharacter
    if not record.mainSpec then
        record.mainSpec=spec
    elseif record.lastDetected~=spec and record.mainSpec~=spec then
        record.pendingSpec=spec
    elseif record.mainSpec==spec then
        record.pendingSpec=nil
    end
    record.lastDetected=spec
end

local function row(kind, index, y)
    local widget = widgets[kind][index]
    if not widget then
        if kind == "check" then
            widget = CreateFrame("Frame", nil, content)
            widget.check = CreateFrame("CheckButton", nil, widget, "UICheckButtonTemplate")
            widget.check:SetSize(20,20)
            widget.check:SetPoint("TOPLEFT",3,-2)
        elseif kind == "item" then
            widget = CreateFrame("Button", nil, content)
            widget:SetHighlightTexture("Interface\\Buttons\\UI-Listbox-Highlight2", "ADD")
            widget.icon = widget:CreateTexture(nil,"ARTWORK")
            widget.icon:SetSize(24,24)
            widget.icon:SetPoint("TOPLEFT",5,-3)
            widget.icon:SetTexCoord(.07,.93,.07,.93)
        else
            widget = CreateFrame("Frame", nil, content)
        end
        local title = widget:CreateFontString(nil, "OVERLAY", "GameFontNormal")
        title:SetPoint("TOPLEFT", kind == "item" and 37 or (kind == "check" and 30 or 5), -4)
        title:SetWidth(520)
        title:SetJustifyH("LEFT")
        local detail = widget:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
        detail:SetPoint("TOPLEFT", title, "BOTTOMLEFT", 0, -4)
        detail:SetWidth(520)
        detail:SetJustifyH("LEFT")
        widget.title, widget.detail = title, detail
        widgets[kind][index] = widget
    end
    widget:SetPoint("TOPLEFT", content, "TOPLEFT", 0, -y)
    widget:Show()
    return widget
end

local function render()
    if not panel or not panel:IsShown() then return end
    clear()
    local transferring = currentTab == "Sync"
    local filtersVisible=currentTab=="Farm Route" or currentTab=="Gear"
    options:SetShown(currentTab~="Attunement" and not transferring)
    options.gearSort:SetShown(currentTab=="Gear")
    options.gearSort:SetText(WFGPCharacter.gearSort=="slot" and "Sort by guide order" or "Sort by slot")
    options.profession:SetShown(filtersVisible)
    options.reputation:SetShown(filtersVisible)
    options.profession.caption:SetShown(filtersVisible)
    options.reputation.caption:SetShown(filtersVisible)
    options.mode:SetShown(currentTab=="Talents")
    local filters=routeSettings()
    options.profession:SetChecked(filters.profession)
    options.reputation:SetChecked(filters.reputation)
    scroll:SetPoint("TOPLEFT",16,options:IsShown() and -107 or -76)
    scroll:SetShown(not transferring)
    transfer:SetShown(transferring)
    if transferring then return end
    local y, n, choiceIndex = 0, 0, 0
    local function add(kind, title, detail, icon)
        n = n + 1
        local widget = row(kind, n, y)
        widget.title:SetText(title)
        widget.detail:SetText(detail or "")
        if kind=="item" then widget.icon:SetTexture(icon or 134400) end
        local height = math.max(28, widget.title:GetStringHeight() + widget.detail:GetStringHeight() + 14)
        widget:SetSize(560, height)
        y = y + height + 4
        return widget
    end
    local function choices(entries, action)
        for index, entry in ipairs(entries) do
            choiceIndex=choiceIndex+1
            local widget=widgets.choice[choiceIndex]
            if not widget then
                widget=button(content,"",180)
                widgets.choice[choiceIndex]=widget
            end
            widget:SetText(entry[1])
            widget:SetPoint("TOPLEFT",content,"TOPLEFT",((index-1)%3)*186,-y-math.floor((index-1)/3)*28)
            local value=entry[2]
            widget:SetScript("OnClick",function() action(value);render() end)
            widget:Show()
        end
        y=y+math.ceil(#entries/3)*28
    end
    if currentTab=="Gear" or currentTab=="Farm Route" or currentTab=="Talents" then
        local record=WFGPCharacter
        if record.pendingSpec then
            add("text","New active spec: "..record.pendingSpec,"Choose where to track it for gear and talent recommendations.")
            choices({{"Make Main spec","main"},{"Track as Off spec","off"},{"Keep current plans","ignore"}},function(role)
                if role=="main" then record.mainSpec=record.pendingSpec;record.specFocus="main"
                elseif role=="off" then record.offSpec=record.pendingSpec;record.specFocus="off" end
                record.pendingSpec=nil
            end)
        end
        if record.offSpec then
            local mainLabel="Main: "..record.mainSpec
            local offLabel="Off: "..record.offSpec
            if record.specFocus=="off" then offLabel="["..offLabel.."]" else mainLabel="["..mainLabel.."]" end
            choices({{mainLabel,"main"},{offLabel,"off"}},function(focus)
                record.specFocus=focus
            end)
        end
    end
    local guide,spec,class = addon.activeGuide(true)
    if currentTab == "Gear" or currentTab == "Farm Route" then
        local route = currentTab == "Farm Route"
        if not guide then
            add("text", "Specialization unavailable", "Spend talent points in a primary tree and reopen this tab out of combat.")
        else
            local worn = {}
            for _, item in ipairs(equipment) do worn[item.id] = true end
            if route then for id in pairs(filters.owned or {}) do worn[id]=true end end
            local _,_,faction = identity()
            local targets=addon.gearTargets(guide,faction,worn,filters,route)
            add("text",spec .. " · Wowhead PvE",route and "Ordered by remaining targets, then BiS count." or "Best-in-slot gear and guide alternatives.")
            if not route and guide.sets and #guide.sets>0 then
                WFGPCharacter.gearSets=WFGPCharacter.gearSets or {}
                local selected=WFGPCharacter.gearSets[spec]
                local sets={{selected and "All guide picks" or "[All guide picks]",false}}
                local ids
                for _, set in ipairs(guide.sets) do
                    sets[#sets+1]={set.name==selected and "["..set.name.."]" or set.name,set.name}
                    if selected==set.name then
                        ids={}
                        for _, id in ipairs(set.ids) do ids[id]=true end
                    end
                end
                choices(sets,function(name) WFGPCharacter.gearSets[spec]=name or nil end)
                if ids then
                    local matching={}
                    for _, item in ipairs(targets) do if ids[item.id] then matching[#matching+1]=item end end
                    targets=matching
                end
            end
            if route then
                if #targets==0 then add("text","No remaining targets match these filters.") end
                for priority, group in ipairs(addon.farmStops(targets,filters.route)) do
                    add("text",priority .. ". " .. group.name .. "  ·  " .. group.bis .. " BiS / " .. #group.items .. " targets")
                    for _, item in ipairs(group.items) do
                        setTooltip(add("item",item.slot .. " · " .. item.rank .. " · " .. item.name,item.source,itemIcon(item.id)),nil,item.id)
                    end
                end
            else
                local bySlot=WFGPCharacter.gearSort=="slot"
                if bySlot then
                    table.sort(targets,function(a,b)
                        local aa,bb=slotOrder[a.slot] or 99,slotOrder[b.slot] or 99
                        if aa~=bb then return aa<bb end
                        if a.slot~=b.slot then return a.slot<b.slot end
                        if a.rank~=b.rank then return a.rank=="BiS" end
                        return a.name<b.name
                    end)
                end
                local slot
                for _, item in ipairs(targets) do
                    if bySlot and slot~=item.slot then slot=item.slot; add("text",slot) end
                    local label=(worn[item.id] and "Equipped · " or "") .. item.rank .. " · " .. item.name
                    if not bySlot then label=item.slot .. " · " .. label end
                    setTooltip(add("item",label,item.source,itemIcon(item.id)),nil,item.id)
                end
            end
        end
    elseif currentTab == "Talents" then
        local mode=WFGPCharacter.mode or "PvE"
        options.mode:SetText(mode=="PvE" and "Switch to PvP" or "Switch to PvE")
        local plan
        if guide then
            WFGPCharacter.builds=WFGPCharacter.builds or {}
            local key=spec..mode
            local index=WFGPCharacter.builds[key] or 1
            local builds={}
            for i, build in ipairs(guide[mode]) do builds[i]={i==index and "["..build.name.."]" or build.name,i} end
            if WFGPCharacter.talents then builds[#builds+1]={index==0 and "[Imported build]" or "Imported build",0} end
            choices(builds,function(value) WFGPCharacter.builds[key]=value end)
            if index~=0 then plan=addon.recommendedTalents(guide,class,mode,index) end
        end
        if plan then
            add("text",plan.name.." · "..mode,"Current / suggested points. Green adds points. Red removes points.")
            y=y+addon.drawTalentGrid(plan,content,y,widgets)
        else addon.renderTalents(add,WFGPCharacter.talents) end
    else
        local _, _, faction = identity()
        for _, raid in ipairs(addon.raidEntries or {}) do add("text",raid[1],raid[2]) end
        local function checklist(title,subtitle,key,steps)
            add("text",title,subtitle)
            for i, step in ipairs(steps) do
                local index=key and key..":"..i or i
                local widget=add("check",step[1],step[2])
                widget.check:SetChecked(WFGPCharacter.done[index])
                widget.check:SetScript("OnClick",function(self)
                    WFGPCharacter.done[index]=self:GetChecked() and true or nil
                end)
            end
        end
        checklist("Onyxia quest checklist",faction,nil,addon.attunement[faction] or {})
        for _, raid in ipairs(addon.raidChecklists or {}) do
            checklist(raid[2],nil,raid[1],raid[3])
        end
    end
    content:SetHeight(math.max(1, y))
end

local function exportGear()
    if not refreshGear() then
        message:SetText("Leave combat before capturing equipped gear.")
        return
    end
    saveSnapshot()
    transfer.edit:SetText(snapshotText())
    transfer.edit:SetFocus()
    transfer.edit:HighlightText()
    message:SetText("Press Ctrl+C, then paste into Game addon in the desktop planner.")
end

local function importPlan()
    if InCombatLockdown() then return end
    local text = transfer.edit:GetText():gsub("\r", "")
    local header = text:match("^[^\n]+") or ""
    if header:match("^WFGP%-TALENTS%-1\t") then
        local first, last, faction = identity()
        local _, class = UnitClass("player")
        local plan, err = addon.parseTalents(header,text:sub(#header+2),first,last,faction,class)
        if not plan then message:SetText(err); return end
        WFGPCharacter.talents = plan
        local _,spec=addon.activeGuide(true)
        if spec then
            WFGPCharacter.builds=WFGPCharacter.builds or {}
            WFGPCharacter.mode=plan.mode
            WFGPCharacter.builds[spec..plan.mode]=0
        end
        currentTab = "Talents"
        render()
        return
    end
    local first, last, faction, spec, mode = header:match("^WFGP%-PLAN%-1\t([^\t]+)\t([^\t]*)\t([^\t]+)\t([^\t]+)\t([^\t]+)$")
    local ownFirst, ownLast, ownFaction = identity()
    if not first or first:lower() ~= ownFirst:lower() or last:lower() ~= ownLast:lower() or faction ~= ownFaction then
        message:SetText("Paste the desktop farm plan for this character.")
        return
    end
    local items = {}
    for line in text:sub(#header+2):gmatch("[^\n]+") do
        local id, stop, rank, name, source = line:match("^(%d+)\t([^\t]+)\t([^\t]+)\t([^\t]+)\t(.*)$")
        if not id or tonumber(id) < 1 or #items >= 1000 then
            message:SetText("The farm plan is invalid or incomplete.")
            return
        end
        items[#items+1] = {id=tonumber(id),stop=stop,rank=rank,name=name,source=source}
    end
    WFGPCharacter.plan = {spec=spec,mode=mode,items=items}
    message:SetText("Imported " .. #items .. " targets. Open Farm Route to view them.")
end

local function fitPanel()
    if not UIParent then return end
    local width,height=UIParent:GetWidth(),UIParent:GetHeight()
    if width>0 and height>0 then panel:SetScale(math.min(1,width*.78/650,height*.82/490)) end
end
local function createPanel()
    panel = CreateFrame("Frame", "WFGPWindow", UIParent, "BackdropTemplate")
    panel:SetSize(650, 490)
    fitPanel()
    panel:SetClampedToScreen(true)
    panel:SetPoint("CENTER")
    panel:SetFrameStrata("DIALOG")
    panel:SetBackdrop({bgFile="Interface\\Buttons\\WHITE8X8",edgeFile="Interface\\Buttons\\WHITE8X8",edgeSize=1})
    panel:SetBackdropColor(.045,.08,.14,.98)
    panel:SetBackdropBorderColor(.30,.52,.76,1)
    panel:EnableMouse(true)
    panel:SetMovable(true)
    panel:RegisterForDrag("LeftButton")
    panel:SetScript("OnDragStart", panel.StartMoving)
    panel:SetScript("OnDragStop", panel.StopMovingOrSizing)
    panel:SetScript("OnHide", function() GameTooltip:Hide() end)
    local title = panel:CreateFontString(nil,"OVERLAY","GameFontHighlightLarge")
    title:SetPoint("TOPLEFT",18,-14)
    title:SetText("WoW Forever Gear Planner")
    local close = CreateFrame("Button",nil,panel,"UIPanelCloseButton")
    close:SetPoint("TOPRIGHT")
    for i, tab in ipairs({"Gear","Farm Route","Attunement","Talents","Sync"}) do
        local name = tab
        button(panel,name,120,function()
            currentTab=name
            if name == "Gear" then refreshGear() end
            render()
        end):SetPoint("TOPLEFT",16+(i-1)*123,-41)
    end
    scroll = CreateFrame("ScrollFrame",nil,panel,"UIPanelScrollFrameTemplate")
    scroll:SetPoint("TOPLEFT",16,-76)
    scroll:SetPoint("BOTTOMRIGHT",-34,14)
    content = CreateFrame("Frame",nil,scroll)
    content:SetSize(570,1)
    scroll:SetScrollChild(content)
    options=CreateFrame("Frame",nil,panel)
    options:SetPoint("TOPLEFT",16,-73)
    options:SetSize(600,28)
    options.gearSort=button(options,"Sort by slot",145,function()
        WFGPCharacter.gearSort=WFGPCharacter.gearSort=="slot" and "guide" or "slot"
        render()
    end)
    options.gearSort:SetPoint("TOPLEFT",430,0)
    local function filter(key,label,x)
        local check=CreateFrame("CheckButton",nil,options,"UICheckButtonTemplate")
        check:SetSize(20,20)
        check:SetPoint("TOPLEFT",x,0)
        local caption=options:CreateFontString(nil,"OVERLAY","GameFontHighlightSmall")
        caption:SetPoint("LEFT",check,"RIGHT",4,0)
        caption:SetText(label)
        check.caption=caption
        check:SetScript("OnClick",function(self)
            WFGPCharacter.filters=WFGPCharacter.filters or {}
            WFGPCharacter.filters[key]=self:GetChecked() and true or false
            render()
        end)
        return check
    end
    options.profession=filter("profession","Exclude profession gear",0)
    options.reputation=filter("reputation","Exclude reputation gear",212)
    options.mode=button(options,"Switch to PvP",135,function()
        WFGPCharacter.mode=WFGPCharacter.mode=="PvP" and "PvE" or "PvP"
        WFGPCharacter.build=1
        render()
    end)
    options.mode:SetPoint("TOPLEFT")
    transfer = CreateFrame("Frame",nil,panel)
    transfer:SetPoint("TOPLEFT",16,-79)
    transfer:SetPoint("BOTTOMRIGHT",-16,14)
    button(transfer,"Copy equipped snapshot",190,exportGear):SetPoint("TOPLEFT")
    button(transfer,"Load pasted plan",185,importPlan):SetPoint("TOPLEFT",200,0)
    button(transfer,"Sync on reload",145,function()
        if InCombatLockdown() then message:SetText("Leave combat before syncing."); return end
        if refreshGear() then saveSnapshot() end
        ReloadUI()
    end):SetPoint("TOPLEFT",393,0)
    message = transfer:CreateFontString(nil,"OVERLAY","GameFontHighlightSmall")
    message:SetPoint("TOPLEFT",0,-32)
    message:SetText("Copy equipped gear, or paste a desktop farm plan or talent build below.")
    local editor = CreateFrame("ScrollFrame",nil,transfer,"UIPanelScrollFrameTemplate")
    editor:SetPoint("TOPLEFT",0,-56)
    editor:SetPoint("BOTTOMRIGHT",-26,5)
    local edit = CreateFrame("EditBox",nil,editor)
    edit:SetFontObject(GameFontHighlightSmall)
    edit:SetMultiLine(true)
    edit:SetAutoFocus(false)
    edit:SetWidth(565)
    edit:SetHeight(280)
    edit:SetScript("OnEscapePressed",edit.ClearFocus)
    editor:SetScrollChild(edit)
    transfer.edit=edit
    table.insert(UISpecialFrames,"WFGPWindow")
    panel:HookScript("OnShow",fitPanel)
end

local function createMinimapButton()
    if not Minimap or WFGPMinimapButton then return end
    local launcher=CreateFrame("Button","WFGPMinimapButton",Minimap)
    launcher:SetSize(30,30)
    launcher:SetPoint("CENTER",Minimap,"CENTER",-53,-53)
    launcher:SetFrameLevel(Minimap:GetFrameLevel()+8)
    local icon=launcher:CreateTexture(nil,"ARTWORK")
    icon:SetSize(19,19)
    icon:SetPoint("CENTER")
    icon:SetTexture(133739)
    icon:SetTexCoord(.08,.92,.08,.92)
    local border=launcher:CreateTexture(nil,"OVERLAY")
    border:SetSize(52,52)
    border:SetPoint("TOPLEFT")
    border:SetTexture("Interface\\Minimap\\MiniMap-TrackingBorder")
    launcher:SetHighlightTexture("Interface\\Minimap\\UI-Minimap-ZoomButton-Highlight","ADD")
    launcher:SetScript("OnClick",function() SlashCmdList.WFGP() end)
    launcher:SetScript("OnEnter",function(self)
        GameTooltip:SetOwner(self,"ANCHOR_LEFT")
        GameTooltip:SetText("WoW Forever Gear Planner")
        GameTooltip:AddLine("Click to open the planner",1,1,1)
        GameTooltip:Show()
    end)
    launcher:SetScript("OnLeave",function() GameTooltip:Hide() end)
end

events:RegisterEvent("PLAYER_LOGIN")
events:RegisterEvent("PLAYER_EQUIPMENT_CHANGED")
events:RegisterEvent("PLAYER_REGEN_ENABLED")
events:RegisterEvent("TRAIT_CONFIG_UPDATED")
events:RegisterEvent("PLAYER_LOGOUT")
events:RegisterEvent("DISPLAY_SIZE_CHANGED")
events:RegisterEvent("UI_SCALE_CHANGED")
events:SetScript("OnEvent",function(_, event)
    WFGPCharacter=WFGPCharacter or {done={}}
    WFGPCharacter.done=WFGPCharacter.done or {}
    if event=="PLAYER_LOGIN" or event=="TRAIT_CONFIG_UPDATED" or event=="PLAYER_REGEN_ENABLED" then trackSpec() end
    if event=="PLAYER_LOGIN" then createMinimapButton() end
    if event=="DISPLAY_SIZE_CHANGED" or event=="UI_SCALE_CHANGED" then
        if panel then fitPanel() end
    elseif event == "TRAIT_CONFIG_UPDATED" then
        render()
    elseif refreshGear() then
        saveSnapshot()
        if event ~= "PLAYER_LOGOUT" then render() end
    end
end)

SLASH_WFGP1="/wfgp"
SlashCmdList.WFGP=function()
    if InCombatLockdown() then return end
    WFGPCharacter=WFGPCharacter or {done={}}
    trackSpec()
    if panel and panel:IsShown() then panel:Hide(); return end
    if not panel then createPanel() end
    panel:Show()
    refreshGear()
    render()
end
