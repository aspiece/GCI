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
    "jrotc": "a service project reflection or a supply count",
    "welding": "a practice sample measurement or a fabrication report",
    "early-college": "a fictional student planning note or study schedule",
    "apprenticeship-readiness": "a practice reflection, assignment checklist, or training-hours log"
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
    coaching: card.querySelector(".quick-coaching"),
    response: card.querySelector(".quick-response"),
    transferCue: card.querySelector(".transfer-cue"),
    disclosure: card.querySelector(".quick-answer"),
    actions: card.querySelector(".quick-actions"),
    position: card.querySelector(".prompt-position"),
    next: card.querySelector("[data-next-prompt]"),
    share: card.querySelector("[data-share-prompt]"),
    shareStatus: card.querySelector(".quick-share-status"),
    shareLink: card.querySelector(".quick-share-link")
  }));
  const ids = [
    "practice-with-class-material", "program-list-intro", "sat-teacher-template",
    "worked-hvac-heading", "worked-example-skill", "hvac-student-prompt", "worked-example-answer", "two-week-plan",
    "authoring-source-cue", "lab-practice-summary", "response-pattern-example"
  ];
  const restored = new Map(ids.map(get).filter(Boolean).map(node => [node, node.innerHTML]));
  for (const card of cards) {
    for (const node of [card.title, card.question, card.answer, card.coaching, card.response].filter(Boolean)) restored.set(node, node.innerHTML);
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
  const legacyProgramKeys = new Map([
    ["computer-science", "software-engineering"],
    ["genesee-county-cte-early-middle-college", "early-college"],
    ["michigan-apprentice-readiness-program-miarp", "apprenticeship-readiness"],
    ["us-army-jrotc", "jrotc"]
  ]);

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

  function teachingCues(skill) {
    const cues = [
      ["Boundaries", "If students keep the comma by itself, ask which parts could stand alone as sentences.", "Name the punctuation you’d use and say where you’d put it."],
      ["Subject–verb agreement", "If the verb agrees with a nearby noun, ask students to remove the words between the subject and verb and say the core sentence.", "Say or jot the subject and the verb you chose."],
      ["Transitions", "If students pick a transition that sounds familiar, ask whether the second idea contrasts with, explains, or gives a result of the first.", "Choose a transition and say how the two ideas relate."],
      ["Rhetorical Synthesis", "If students include every note, ask which detail serves the stated writing goal.", "Say or jot the sentence you’d use and name the detail that serves the goal."],
      ["Central Ideas", "If students repeat one supporting detail, ask what most of the passage explains.", "State the main idea in one sentence."],
      ["Cross-Text", "If students describe just one account, ask which idea the other author would share or challenge.", "Say what the two accounts agree on or where they differ."],
      ["Text Structure", "If students restate the detail, ask what the reader would miss if the author left it out.", "Say what the detail adds to the passage."],
      ["Words in Context", "If students give a common meaning that does not fit, ask them to read the line again with their meaning substituted.", "Choose a meaning and say the phrase that helped you decide."],
      ["Inferences", "If an answer goes beyond the evidence, ask which part of the prompt supports it and what remains unknown.", "Give your answer and name one clue that supports it."],
      ["Evidence", "If students cite only one figure or detail, ask what it needs to be compared with to support the claim.", "Give the detail or numbers that support the claim."],
      ["Percentages", "If students compare counts, ask what each count is out of before comparing the percentages.", "Jot or say what you divided and what the percentage means."],
      ["probability", "If students divide by the full group, ask which cases satisfy the stated condition and belong in the denominator.", "Name the group you’re counting and what you’ll divide by."],
      ["Rate of change", "If students give the total change, ask what interval they need to divide by to find the change for one unit.", "Jot or say both changes and the resulting units."],
      ["proportional", "If students add the same amount, ask whether the quantities must change by the same amount or by the same factor.", "Give the ratio or rate you used and your result."],
      ["One-variable", "If students confuse mean and median, ask them to point to the middle observation and explain what the mean shares equally.", "Jot or say the requested measure and the step you used to find it."],
      ["inequalities", "If a student goes past the limit, ask them to plug in that value and check whether it still fits the condition.", "Say or jot the limit, then give a value that fits it."],
      ["Systems", "If students use only one equation, ask which other condition the result still needs to satisfy.", "Jot or say the two conditions your answer satisfies."],
      ["Linear", "If students mix up the starting amount and the rate, ask what happens at zero and what one more unit adds.", "Say what the key numbers represent or jot the equation you used."],
      ["Exponential", "If students add the same amount each time, ask what happens when they multiply the current value by the given factor.", "Name the starting value and the repeated multiplier."],
      ["Quadratics", "If students stop at the squared value, ask which operation gives the original quantity and which solution fits the context.", "Jot the equation and say which solution fits the situation."],
      ["Factoring", "If students combine the groups without accounting for their size, ask which factor is shared.", "Say or jot the factor shared by both terms."],
      ["Scale drawings", "If students give an answer in drawing units, ask them to convert each length before finding the area.", "Give the scale and the units of your answer."],
      ["Right triangles", "If students add the two side lengths, ask which sides form the right angle and which side the question asks for.", "Name the sides you used and give the result with units."],
      ["Circles", "If students use the radius as the diameter, ask how many radii fit across the circle.", "Name the measurement you were given and the rule you used."]
    ];
    const cue = cues.find(([name]) => skill.includes(name));
    return {
      followUp: cue?.[1] || "Ask students to point to the information in the prompt that supports their answer.",
      response: cue?.[2] || "Give your answer and one reason for it."
    };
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
    prompts.replaceChildren(...[active.model, active.transfer].map(([prompt, answer, coaching], index) => {
      const item = document.createElement("li");
      const reveal = document.createElement("details");
      reveal.append(
        heading("summary", "Reveal answer and teaching follow-up"),
        labeled("Sample answer.", answer),
        labeled("Follow up.", coaching || followUp)
      );
      if (index === 1) item.append(labeled("Independent check.", "Give students time to answer on their own before discussing."));
      item.append(labeled("Read aloud.", oralPrompt(prompt, active.skill)), reveal);
      return item;
    }));
  }

  let modifiedCard;

  function visiblePrompts() {
    return cards.filter(card => !card.panel.hidden);
  }

  function updatePromptPosition() {
    const visible = visiblePrompts();
    for (const [index, card] of visible.entries()) {
      if (card.position) card.position.textContent = "Prompt " + (index + 1) + " of " + visible.length;
    }
  }

  function openPrompt(card) {
    for (const entry of cards) entry.panel.open = entry === card;
    card.disclosure.open = false;
    if (card.shareStatus) card.shareStatus.textContent = "";
    if (card.shareLink) card.shareLink.hidden = true;
    updatePromptPosition();
  }

  function showProgram(value, skillKey = "", promptNumber = 1) {
    const program = programs.get(value);
    const pilot = program && pilots[value];
    const isPilotProgram = Boolean(pilot);
    const active = pilot && pilot.key === skillKey ? pilot : program;
    const material = programMaterials[legacyProgramKeys.get(value) ?? value] || "a short fictional classroom example";
    const {followUp, response} = active ? teachingCues(active.skill) : {};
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
      if (card.transferCue) card.transferCue.hidden = !program || index !== 1;
      if (card.actions) card.actions.hidden = card.panel.hidden;
    }
    const visible = visiblePrompts();
    if (visible.length) openPrompt(visible[Number(promptNumber) - 1] || visible[0]);
    get("selected-question-stems").hidden = !program;
    get("general-question-stems").hidden = Boolean(program);
    get("selected-planning-note").hidden = !program;
    get("teacher-copy-status").textContent = "";
    for (const link of related) {
      const destination = new URL(link.href);
      if (program) destination.searchParams.set("program", value);
      else destination.searchParams.delete("program");
      destination.searchParams.delete("skill");
      destination.searchParams.delete("prompt");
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
      if (card.response) card.response.replaceChildren(...labeled("Everyone answers.", response).childNodes);
      const tip = coaching || followUp || facilitation;
      if (card.coaching) {
        card.answer.textContent = answer;
        card.coaching.textContent = tip;
      } else {
        card.answer.replaceChildren(answer, " ", tip);
      }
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
      labeled("Week 2 · Independent check.", transfer[0]),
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
    const canonical = legacyProgramKeys.get(value);
    const key = canonical && programs.has(canonical) ? canonical : value;
    showProgram(key, url.searchParams.get("skill"), url.searchParams.get("prompt"));
  }

  select.addEventListener("change", () => {
    const value = select.value;
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("program", value);
    else url.searchParams.delete("program");
    url.searchParams.delete("skill");
    url.searchParams.delete("prompt");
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
      url.searchParams.delete("prompt");
      try { window.history.replaceState(null, "", url); } catch {}
      showProgram(select.value, skillKey);
    });
  }
  async function sharePrompt(card) {
    const index = visiblePrompts().indexOf(card);
    if (index < 0) return;
    const url = new URL(window.location.href);
    url.searchParams.set("program", select.value || "general");
    if (skillSelect?.value) url.searchParams.set("skill", skillSelect.value);
    else url.searchParams.delete("skill");
    url.searchParams.set("prompt", String(index + 1));
    url.hash = card.panel.id;
    card.shareLink.hidden = true;
    try {
      await navigator.clipboard.writeText(url.href);
      card.shareStatus.textContent = "Prompt link copied.";
    } catch {
      card.shareLink.value = url.href;
      card.shareLink.hidden = false;
      card.shareStatus.textContent = "Copy the selected link.";
      card.shareLink.select();
      card.shareLink.focus();
    }
  }

  for (const card of cards) {
    if (card.next) {
      card.next.addEventListener("click", () => {
        const visible = visiblePrompts();
        if (!visible.length) return;
        const next = visible[(visible.indexOf(card) + 1) % visible.length];
        openPrompt(next);
        next.title.focus();
      });
    }
    if (card.share) card.share.addEventListener("click", () => sharePrompt(card));
    card.panel.addEventListener("toggle", () => {
      if (!card.panel.open) card.disclosure.open = false;
      updatePromptPosition();
    });
  }
  window.addEventListener("popstate", restoreSelection);
  restoreSelection();
  get("program-picker").hidden = false;
})();
