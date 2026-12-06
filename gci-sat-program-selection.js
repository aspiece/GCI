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
  const firstPrompt = get("first-quick-prompt");
  const secondPrompt = get("second-quick-prompt");
  const groups = Array.from(document.querySelectorAll(".program-list > details"));
  const programs = new Map();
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
    "worked-hvac-heading", "worked-example-skill", "hvac-student-prompt", "worked-example-answer", "two-week-plan"
  ];
  const restored = new Map(ids.map(id => [get(id), get(id).innerHTML]));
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

  let modifiedCard;

  function showProgram(value, skillKey = "") {
    const program = programs.get(value);
    const pilot = program && pilots[value];
    const isPilotProgram = Boolean(pilot);
    const active = pilot && pilot.key === skillKey ? pilot : program;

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
    if (nextPrompt) nextPrompt.hidden = !isPilotProgram;
    if (isPilotProgram && firstPrompt && secondPrompt) {
      secondPrompt.open = false;
      firstPrompt.open = true;
    }
    select.value = program ? value : "";
    get("program-status").textContent = program
      ? program.name + " is selected. Prompts and teacher resources are tailored to this program."
      : "Choose a program to tailor the classroom prompts and teacher resources.";
    for (const group of groups) {
      group.hidden = Boolean(program) && group !== program.group;
      group.open = Boolean(program) && group === program.group;
    }
    for (const item of programs.values()) item.card.hidden = Boolean(program) && item !== program;
    for (const [index, card] of cards.entries()) {
      card.disclosure.open = false;
      card.panel.hidden = isPilotProgram && index > 1;
    }
    get("selected-question-stems").hidden = !program;
    get("general-question-stems").hidden = Boolean(program);
    get("general-lab-reference").hidden = Boolean(program);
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
      const [prompt, answer, followUp] = index % 2 === 0 ? model : transfer;
      const [moment, facilitation] = moments[index];
      card.title.textContent = isPilotProgram ? "Prompt " + (index + 1) + " · " + skill : moment + " · " + skill;
      const readAloud = skill === "Boundaries"
        ? "Say the punctuation mark aloud as you read the sentence so students can hear the original boundary. " + prompt
        : prompt.replaceAll("[Blank]", "blank").replaceAll("____", "blank");
      card.question.replaceChildren(...labeled("Read aloud.", readAloud).childNodes);
      card.answer.replaceChildren(answer, " ", followUp || facilitation);
    }
    get("practice-with-class-material").replaceChildren(
      ...labeled("Use today's material instead.", "Pick a short instruction, observation, or data set from " + name + ". Keep the skill and swap in details from today’s lesson.").childNodes
    );
    get("program-list-intro").textContent = "Classroom example for " + name + ". Choose All programs above to browse the full list.";
    get("selected-model-stem").textContent = model[0];
    get("selected-transfer-stem").textContent = transfer[0];
    const template = get("sat-teacher-template");
    template.textContent = restored.get(template)
      .replace("Program or course:", "Program or course: " + name)
      .replace("SAT domain and skill:", "SAT domain and skill: " + [domain, skill].filter(Boolean).join(" · "));

    get("worked-hvac-heading").textContent = "Worked example · " + name;
    get("worked-example-skill").replaceChildren(...labeled("SAT skill.", [domain, skill].filter(Boolean).join(" · ")).childNodes);
    get("hvac-student-prompt").replaceChildren(heading("h4", name + " · " + subject + " practice"), labeled("Prompt.", model[0]));
    get("worked-example-answer").replaceChildren(
      labeled("Sample answer.", model[1]),
      labeled("Follow up.", model[2] || (subject.includes("Math")
        ? "Ask students to name the quantities they used and explain how the result answers the question."
        : "Ask students to point to the detail or language choice that makes their answer work."))
    );

    const check = subject.includes("Math")
      ? "Look for a correct setup, the answer, and an explanation in the context of " + name + "."
      : "Look for an answer that fits the task and a specific reason from the prompt.";
    get("two-week-plan").replaceChildren(
      heading("h3", "Two weeks of practice · " + skill),
      labeled("Week 1.", model[0]),
      labeled("Week 2.", transfer[0]),
      labeled("What to look for.", check)
    );
    get("selected-planning-note").textContent = "Start with the " + name + " prompts above. Compare the two responses for " + skill.toLowerCase() + ", then use the steps below to plan a follow-up.";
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
  if (nextPrompt && secondPrompt) {
    nextPrompt.addEventListener("click", () => {
      if (firstPrompt) firstPrompt.open = false;
      secondPrompt.open = true;
      secondPrompt.querySelector("summary").focus();
    });
  }
  window.addEventListener("popstate", restoreSelection);
  restoreSelection();
  get("program-picker").hidden = false;
})();
