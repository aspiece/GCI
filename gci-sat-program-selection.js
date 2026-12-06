(() => {
  const get = id => document.getElementById(id);
  const select = get("program-select");
  const reference = get("program-transfer-prompts");
  if (!select || !reference) return;

  const transfers = JSON.parse(reference.textContent);
  const pilotReference = get("program-skill-pilots");
  const pilots = pilotReference ? JSON.parse(pilotReference.textContent) : {};
  const skillPicker = get("program-skill-picker");
  const skillSelect = get("program-skill-select");
  const nextPrompt = get("pilot-next-prompt");
  const promptPosition = get("quick-prompt-position");
  const groups = Array.from(document.querySelectorAll(".program-list > details"));
  const programs = new Map();
  const programMaterials = {
    "agriculture-food-and-natural-resources": "a plant-growth log, water-use record, or plot comparison",
    "veterinary-medicine": "a mock appointment schedule or clinic inventory",
    "automotive-technology": "a shop estimate or a vehicle test note",
    "heavy-industrial-equipment": "an equipment inspection plan or fleet availability log",
    "aviation-academy": "a simulator route log or a comparison of flight times",
    "software-engineering": "a bug report, release note, or software test log",
    "cybersecurity": "a fictional incident report or simulated alert-review log",
    "construction-trades": "a scale drawing, cut list, or project note",
    "electrical-wiring": "a classroom layout revision or materials estimate",
    "heating-ventilation-and-air-conditioning-hvac": "a temperature log, thermostat schedule, or equipment estimate",
    "cosmetology": "a mock salon flyer, appointment schedule, or service price list",
    "culinary": "a recipe, batch test note, or portion count",
    "early-childhood-education": "a fictional classroom observation or activity completion tally",
    "teacher-cadet-academy": "an anonymized lesson reflection or a fictional exit-ticket tally",
    "forensic-science": "a comparison of classroom practice samples or a fictional lab log",
    "medical-career-foundations": "a skills station checklist or schedule for a lab simulation",
    "nursing-cna-or-pct": "a fictional handoff note or a skills-checklist tally",
    "exercise-science": "a fictional step-count log or fitness activity record",
    "medical-assistant": "a fictional intake note or a mock clinic schedule",
    "emergency-medical-technician-emt": "a classroom simulation report or practice timing log",
    "marketing-and-entrepreneurship": "a product pitch, unit-cost estimate, or school-store sales log",
    "branding-and-marketing": "two draft headlines or a mock campaign results table",
    "mechatronics": "a simulated test-cycle log or sensor trial summary",
    "public-safety-and-homeland-security": "a mock event map, directions log, or visitor survey",
    "911-dispatch-public-safety-telecommunicator-i": "a fictional call summary or classroom callback tally",
    "fire-academy": "a classroom floor plan or practice map notes",
    "us-army-jrotc": "a service project reflection or a supply count",
    "welding": "a practice sample measurement or a fabrication report",
    "genesee-county-cte-early-middle-college": "a fictional student planning note or study schedule",
    "michigan-apprentice-readiness-program-miarp": "a practice reflection, assignment checklist, or training-hours log"
  };
  const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  for (const group of groups) {
    const choices = document.createElement("optgroup");
    choices.label = group.querySelector("summary").textContent.trim();
    for (const card of group.querySelectorAll(".program-example")) {
      const name = card.querySelector("h3").textContent.trim();
      const transfer = transfers[name];
      if (!transfer) continue;
      const [skill, prompt] = card.querySelectorAll(":scope > p");
      const value = slug(name);
      const answer = card.querySelector(".program-answer p");
      programs.set(value, {
        name, card, group, skillNode: skill, promptNode: prompt, answerNode: answer,
        domain: skill.getAttribute("data-sat-domain") || "",
        skill: skill.textContent.trim().replace(/^Skill · /, ""),
        model: [prompt.textContent.trim(), answer.textContent.trim()],
        transfer
      });
      const option = document.createElement("option");
      option.value = value;
      option.textContent = name;
      choices.append(option);
    }
    if (choices.childElementCount) select.append(choices);
  }

  const cards = Array.from(document.querySelectorAll(".quick-card[name=quick-moment]"), card => ({
    panel: card,
    title: card.querySelector("summary"),
    question: card.querySelector(":scope > p"),
    answer: card.querySelector(".quick-answer p"),
    disclosure: card.querySelector(".quick-answer")
  }));
  const ids = [
    "practice-with-class-material", "program-list-intro", "sat-teacher-template",
    "worked-hvac-heading", "worked-example-skill", "hvac-student-prompt", "worked-example-answer", "two-week-plan",
    "authoring-source-cue", "lab-practice-summary", "response-pattern-example"
  ];
  const restored = new Map(ids.map(get).filter(Boolean).map(node => [node, node.innerHTML]));
  for (const card of cards) {
    for (const node of [card.title, card.question, card.answer]) restored.set(node, node.innerHTML);
  }

  const subject = get("guide-title").textContent.replace(/ Skills$/, "");
  const related = Array.from(document.querySelectorAll("a[data-other-subject]"));
  const moments = [
    ["Start a lab", "Ask pairs to point to the detail or calculation that supports their answer."],
    ["Pause during a lab", "Before resuming work, ask a student to explain the choice or result."],
    ["Try a partner check", "Have partners compare their reasoning and name one detail or step they would keep."],
    ["End class", "Ask students to say their answer and one reason before they leave."]
  ];
  const storageKey = "gci-sat-program";

  function labeled(label, text) {
    const lead = document.createElement("strong");
    lead.textContent = label;
    const line = document.createElement("p");
    line.append(lead, " " + text);
    return line;
  }

  function heading(level, text) {
    const element = document.createElement(level);
    element.textContent = text;
    return element;
  }

  function oralPrompt(prompt, skill) {
    if (skill === "Boundaries") {
      return "Say the punctuation mark aloud so students can hear the original boundary. " + prompt;
    }
    return prompt.replaceAll("[Blank]", "blank").replaceAll("____", "blank");
  }

  function teacherFollowUp(skill) {
    if (skill === "Boundaries") return "Ask students to identify which parts can stand alone as sentences and explain their punctuation choice.";
    if (skill.includes("Subject–verb agreement")) return "Ask which noun is the subject and what would change if that subject were plural.";
    if (subject.includes("Math")) return "Ask students to explain what each number or term represents in the scenario and check that the answer fits.";
    return "Ask students to point to the words or numbers in the prompt that support their answer.";
  }

  function renderLab(program, active, followUp) {
    const original = get("general-lab-content");
    const customized = get("program-lab-content");
    if (!original || !customized) {
      get("general-lab-reference").hidden = Boolean(program);
      return;
    }
    original.hidden = Boolean(program);
    customized.hidden = !program;
    const prompts = get("program-lab-prompts");
    if (!program) {
      prompts.replaceChildren();
      return;
    }

    get("lab-practice-summary").textContent = "Two-prompt practice · " + program.name;
    get("program-lab-heading").textContent = program.name + " practice";
    get("program-lab-skill").replaceChildren(
      ...labeled("SAT skill.", [active.domain, active.skill].filter(Boolean).join(" · ")).childNodes
    );
    prompts.replaceChildren(...[active.model, active.transfer].map(([prompt, answer, coaching]) => {
      const item = document.createElement("li");
      const reveal = document.createElement("details");
      reveal.append(
        heading("summary", "Reveal answer and teaching follow-up"),
        labeled("Sample answer.", answer),
        labeled("Follow up.", coaching || followUp)
      );
      item.append(labeled("Read aloud.", oralPrompt(prompt, active.skill)), reveal);
      return item;
    }));
  }

  let modifiedCard;

  function visiblePrompts() {
    return cards.filter(card => !card.panel.hidden);
  }

  function updatePromptPosition() {
    if (!promptPosition) return;
    const visible = visiblePrompts();
    const index = visible.findIndex(card => card.panel.open);
    promptPosition.textContent = index < 0
      ? visible.length + " prompts"
      : "Prompt " + (index + 1) + " of " + visible.length;
  }

  function openPrompt(card) {
    for (const entry of cards) entry.panel.open = false;
    card.disclosure.open = false;
    card.panel.open = true;
    updatePromptPosition();
  }

  function showProgram(value, skillKey = "") {
    const program = programs.get(value);
    const pilot = program && pilots[value];
    const isPilotProgram = Boolean(pilot);
    const active = pilot && pilot.key === skillKey ? pilot : program;
    const material = programMaterials[value] || "a short fictional classroom example";
    const followUp = active && teacherFollowUp(active.skill);
    renderLab(program, active, followUp);

    if (modifiedCard) {
      for (const [node, content] of modifiedCard) node.innerHTML = content;
      modifiedCard = undefined;
    }
    if (pilot && active === pilot) {
      const domainNode = program.card.querySelector(".program-domain");
      const nodes = [domainNode, program.skillNode, program.promptNode, program.answerNode];
      modifiedCard = nodes.map(node => [node, node.innerHTML]);
      domainNode.textContent = pilot.domain;
      program.skillNode.replaceChildren(...labeled("Skill", "· " + pilot.skill).childNodes);
      program.promptNode.textContent = pilot.model[0];
      program.answerNode.textContent = pilot.model[1];
    }

    if (skillPicker && skillSelect) {
      skillPicker.hidden = !isPilotProgram;
      skillSelect.replaceChildren();
      if (pilot) {
        for (const [key, label] of [["", program.skill], [pilot.key, pilot.label]]) {
          const option = document.createElement("option");
          option.value = key;
          option.textContent = label;
          skillSelect.append(option);
        }
        skillSelect.value = active === pilot ? pilot.key : "";
      }
    }

    select.value = program ? value : "";
    get("program-status").textContent = program
      ? "Showing " + program.name + " examples throughout this guide."
      : "General prompts are ready to use. Choose a program to tailor the examples.";
    for (const group of groups) {
      group.hidden = Boolean(program) && group !== program.group;
      group.open = Boolean(program) && group === program.group;
    }
    for (const item of programs.values()) item.card.hidden = Boolean(program) && item !== program;
    for (const [index, card] of cards.entries()) {
      card.disclosure.open = false;
      card.panel.hidden = isPilotProgram && index > 1;
    }
    const visible = visiblePrompts();
    if (visible.length) openPrompt(visible[0]);
    if (nextPrompt) nextPrompt.hidden = visible.length < 2;
    if (promptPosition) promptPosition.hidden = !visible.length;
    get("selected-question-stems").hidden = !program;
    get("general-question-stems").hidden = Boolean(program);
    get("selected-planning-note").hidden = !program;
    get("teacher-copy-status").textContent = "";
    for (const link of related) {
      const destination = new URL(link.href);
      if (program) destination.searchParams.set("program", value);
      else destination.searchParams.delete("program");
      destination.searchParams.delete("skill");
      link.href = destination.href;
    }

    if (!program) {
      for (const [node, contents] of restored) node.innerHTML = contents;
      return;
    }

    const {name} = program;
    const {domain, skill, model, transfer} = active;
    for (const [index, card] of cards.entries()) {
      const [prompt, answer, coaching] = index % 2 === 0 ? model : transfer;
      const [moment, facilitation] = moments[index];
      card.title.textContent = isPilotProgram ? "Prompt " + (index + 1) + " · " + skill : moment + " · " + skill;
      card.question.replaceChildren(...labeled("Read aloud.", oralPrompt(prompt, skill)).childNodes);
      card.answer.replaceChildren(answer, " ", coaching || followUp || facilitation);
    }
    get("practice-with-class-material").replaceChildren(
      ...labeled("Use today's material instead.", "Try " + material + ". Keep the same skill and swap in details from today’s lesson.").childNodes
    );
    get("program-list-intro").textContent = "Classroom example for " + name + ". Choose General use above to browse the full list.";
    get("selected-model-stem").textContent = model[0];
    get("selected-transfer-stem").textContent = transfer[0];
    const authoringCue = get("authoring-source-cue");
    if (authoringCue) authoringCue.textContent = "Start with " + material + ". Use fictional or de-identified information.";
    const template = get("sat-teacher-template");
    template.textContent = restored.get(template)
      .replace("Program or course:", "Program or course: " + name)
      .replace("SAT domain and skill:", "SAT domain and skill: " + [domain, skill].filter(Boolean).join(" · "))
      .replace(/^Source material:.*$/m, "Source material: [Use " + material + ". Paste fictional or de-identified information.]");

    get("worked-hvac-heading").textContent = "Worked example · " + name;
    get("worked-example-skill").replaceChildren(...labeled("SAT skill.", [domain, skill].filter(Boolean).join(" · ")).childNodes);
    get("hvac-student-prompt").replaceChildren(heading("h4", name + " · " + subject + " practice"), labeled("Prompt.", model[0]));
    get("worked-example-answer").replaceChildren(
      labeled("Sample answer.", model[1]),
      labeled("Follow up.", model[2] || followUp)
    );

    const check = subject.includes("Math")
      ? "Look for a correct setup, the answer, and an explanation in the context of " + name + "."
      : "Look for an answer that fits the task and a specific reason from the prompt.";
    get("two-week-plan").replaceChildren(
      heading("h3", "Two weeks of practice · " + skill),
      labeled("Week 1.", model[0]),
      labeled("Week 2.", transfer[0]),
      labeled("What to look for.", check),
      labeled("For another check.", "Keep the skill and use " + material + ".")
    );
    get("selected-planning-note").textContent = "Start with the " + name + " pair for " + skill.toLowerCase() + ".";
    const responseExample = get("response-pattern-example");
    if (responseExample) responseExample.textContent = (model[2] || followUp) + " Try the same skill with " + material + " once students have revised their work.";
  }

  function restoreSelection() {
    const url = new URL(window.location.href);
    let value = url.searchParams.get("program");
    if (value === null) {
      try { value = window.localStorage.getItem(storageKey); } catch {}
    }
    // Keep links to the former Computer Science choice on its original examples.
    showProgram(value === "computer-science" ? "software-engineering" : value, url.searchParams.get("skill"));
  }

  select.addEventListener("change", () => {
    const value = select.value;
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("program", value);
    else url.searchParams.delete("program");
    url.searchParams.delete("skill");
    try { window.history.replaceState(null, "", url); } catch {}
    try {
      if (value) window.localStorage.setItem(storageKey, value);
      else window.localStorage.removeItem(storageKey);
    } catch {}
    showProgram(value);
  });
  if (skillSelect) {
    skillSelect.addEventListener("change", () => {
      const skillKey = skillSelect.value;
      const url = new URL(window.location.href);
      if (select.value) url.searchParams.set("program", select.value);
      if (skillKey) url.searchParams.set("skill", skillKey);
      else url.searchParams.delete("skill");
      try { window.history.replaceState(null, "", url); } catch {}
      showProgram(select.value, skillKey);
    });
  }
  if (nextPrompt) {
    nextPrompt.addEventListener("click", () => {
      const visible = visiblePrompts();
      if (!visible.length) return;
      const current = visible.findIndex(card => card.panel.open);
      const next = visible[(current + 1) % visible.length];
      openPrompt(next);
      next.title.focus();
    });
  }
  for (const card of cards) {
    card.panel.addEventListener("toggle", () => {
      if (!card.panel.open) card.disclosure.open = false;
      updatePromptPosition();
    });
  }
  window.addEventListener("popstate", restoreSelection);
  restoreSelection();
  get("program-picker").hidden = false;
})();
