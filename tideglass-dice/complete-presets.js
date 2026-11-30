const shapes = new Set(["d4","d6","d8","d10","d100","d12","d20"]);

function studioAppearance(id, set) {
  const finish = "tideglass-finish-" + id;
  return {
    system: id, colorset: finish, texture: finish, material: "plastic", font: "Arial",
    diceColor: set.body, labelColor: set.ink, outlineColor: set.body, edgeColor: set.edge,
    libraryDieId: "",
    systemSettings: {
      palette: "studio", surfaceColor: set.body, engravingColor: set.ink, frameColor: set.edge,
      ...(id === "kiln-dice" ? {faceOrder:"normal"} : {}),
      diceAddictionTextureEmission:false, diceAddictionFontEmission:false, diceAddictionBouncyDice:false,
    },
  };
}

// DSN 5 uses jQuery change handlers to rebuild the settings for a new system.
function fillLegacyTab(tab, appearance) {
  function write(key, value, notify=false) {
    const field = tab.querySelector(`[name$="[${key}]"]`);
    if (!field) return;
    if (field.type === "checkbox") field.checked = value;
    else field.value = value;
    if (notify) field.dispatchEvent(new Event("change",{bubbles:true}));
  }
  write("system",appearance.system,true);
  for (const [key,value] of Object.entries(appearance)) {
    if (key === "system" || key === "systemSettings") continue;
    write(key,value,key==="colorset");
    if (key.endsWith("Color")) write(key+"Selector",value);
  }
  for (const [key,value] of Object.entries(appearance.systemSettings)) write(key,value);
}

export function installCompletePresets(sets) {
  Hooks.on("renderDiceConfig",(app,html)=>{
    const root = html instanceof HTMLElement ? html : html?.[0];
    const globalSystem = root?.querySelector?.('[name="appearance[global][system]"]');
    const host = globalSystem?.closest('[data-tab="general"]') ?? root;
    const anchor = host?.querySelector?.("#dice-configuration-canvas-container") ?? globalSystem?.closest(".form-group");
    if (!anchor || host.querySelector("[data-dreamsgon-presets]")) return;
    const row=document.createElement("div");
    row.className="form-group";
    row.dataset.dreamsgonPresets="";
    const label=document.createElement("label");
    label.textContent="Complete preset";
    const picker=document.createElement("select");
    picker.id="dreamsgon-presets-"+app.id;
    label.htmlFor=picker.id;
    picker.add(new Option("Choose a complete set…",""));
    const group=document.createElement("optgroup");
    group.label="Dreamsgon Dice";
    for (const [id,set] of [...sets].sort((a,b)=>a[1].name.localeCompare(b[1].name))) {
      group.append(new Option(set.name,id));
    }
    picker.append(group);
    row.append(label,picker);
    anchor.before(row);
    function reflectSelection() {
      const tab=host.querySelector('.tabAppearance[data-tab="global"]');
      const value=key=>tab?.querySelector(`[name="appearance[global][${key}]"]`)?.value;
      const id=value("system");
      const matches=sets.has(id) && value("colorset")==="tideglass-finish-"+id &&
        value("texture")==="tideglass-finish-"+id && value("material")==="plastic" &&
        ![...host.querySelectorAll(".tabAppearance")].some(el=>shapes.has(el.dataset.tab));
      picker.value=matches?id:"";
    }
    reflectSelection();
    let applying=false;
    async function apply(id) {
      if (applying || !sets.has(id)) return;
      applying=true;
      picker.disabled=true;
      try {
        const appearance=studioAppearance(id,sets.get(id));
        if (app._rebuildAppearanceTabs && app._readFormAppearance) {
          await Promise.all((app.systemSettingsDialogList ?? []).map(dialog=>dialog.close()));
          const slots=app._readFormAppearance();
          for (const shape of shapes) delete slots[shape];
          slots.global=appearance;
          await app._rebuildAppearanceTabs(slots);
        } else {
          for (const tab of host.querySelectorAll(".tabAppearance")) {
            if (tab.dataset.tab==="global" || shapes.has(tab.dataset.tab)) fillLegacyTab(tab,appearance);
          }
        }
        app.onApply?.();
        picker.value=id;
      } finally {
        picker.disabled=false;
        applying=false;
      }
    }
    picker.addEventListener("change",event=>{
      event.stopPropagation();
      void apply(picker.value);
    });
    // Selecting a complete set in the existing Global faces list also applies
    // its studio look. Individual die tabs still support mixing faces.
    host.addEventListener("change",event=>{
      if (event.target.name==="appearance[global][system]" && sets.has(event.target.value)) void apply(event.target.value);
      else if (event.target.closest(".tabAppearance") || event.target.matches("[data-role-switcher]")) picker.value="";
    });
  });
}
