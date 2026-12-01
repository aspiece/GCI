(function () {
  var count = document.getElementById('resultCount');
  var noResults = document.getElementById('noResults');
  var loadError = document.getElementById('loadError');
  var yearFilter = document.getElementById('yearFilter');
  var identityFilter = document.getElementById('identityFilter');
  var sortFilter = document.getElementById('sortFilter');
  var searchFilter = document.getElementById('searchFilter');
  var reset = document.getElementById('resetFilters');
  var sections = {
    local: { section: document.getElementById('localSection'), grid: document.getElementById('localGrid') },
    michigan: { section: document.getElementById('michiganSection'), grid: document.getElementById('michiganGrid') },
    national: { section: document.getElementById('nationalSection'), grid: document.getElementById('nationalGrid') }
  };
  var scholarships = [];

  function matchesSelection(values, selected) {
    return selected === 'all' || (values || []).indexOf(selected) !== -1;
  }

  function isCurrentlyOpen(item, now) {
    var opensAt = Date.parse(item.opensAt);
    var deadline = Date.parse(item.deadline);
    return Number.isFinite(opensAt) && Number.isFinite(deadline) && now >= opensAt && now <= deadline;
  }

  function sectionFor(item) {
    var locations = item.locations || [];
    if (locations.indexOf('genesee') !== -1) return 'local';
    if (locations.indexOf('michigan') !== -1) return 'michigan';
    return 'national';
  }

  function createCard(item) {
    var card = document.createElement('article');
    card.className = 'scholarship-card';
    var label = document.createElement('span');
    label.className = 'category-label';
    label.textContent = item.provider;
    var heading = document.createElement('h2');
    var title = document.createElement('a');
    title.href = 'details.html?id=' + encodeURIComponent(item.id);
    title.textContent = item.name;
    heading.appendChild(title);
    var deadline = document.createElement('p');
    deadline.className = 'scholarship-deadline';
    var deadlineLabel = document.createElement('strong');
    deadlineLabel.textContent = 'Deadline: ';
    deadline.append(deadlineLabel, document.createTextNode(item.deadlineDisplay));
    var description = document.createElement('p');
    description.textContent = item.description;
    var eligibilityHeading = document.createElement('h3');
    eligibilityHeading.className = 'eligibility-summary-heading';
    eligibilityHeading.textContent = 'Eligibility requirements';
    var eligibility = document.createElement('ul');
    eligibility.className = 'eligibility-summary';
    item.eligibilitySummary.forEach(function (requirement) {
      var entry = document.createElement('li');
      entry.textContent = requirement;
      eligibility.appendChild(entry);
    });
    var actions = document.createElement('div');
    actions.className = 'card-actions';
    var learnMore = document.createElement('a');
    learnMore.className = 'learn-more';
    learnMore.href = 'details.html?id=' + encodeURIComponent(item.id);
    learnMore.textContent = 'Learn more';
    var applyNow = document.createElement('a');
    applyNow.className = 'apply-now';
    applyNow.href = item.applyLink || item.link;
    if (!String(applyNow.href).startsWith('mailto:')) {
      applyNow.target = '_blank';
      applyNow.rel = 'noopener';
    }
    applyNow.textContent = 'Apply now';
    actions.append(learnMore, applyNow);
    card.append(label, heading, deadline, description, eligibilityHeading, eligibility, actions);
    return card;
  }

  function render() {
    var now = Date.now();
    var query = searchFilter.value.trim().toLowerCase();
    var shown = scholarships.filter(function (item) {
      var searchable = [item.name, item.provider, item.description, item.eligibilitySummary.join(' '), item.requirements.join(' ')].join(' ').toLowerCase();
      return isCurrentlyOpen(item, now) &&
        matchesSelection(item.levels, yearFilter.value) &&
        matchesSelection(item.groups, identityFilter.value) &&
        (!query || searchable.includes(query));
    });
    shown.sort(function (a, b) {
      if (sortFilter.value === 'name-asc') return a.name.localeCompare(b.name);
      var difference = Date.parse(a.deadline) - Date.parse(b.deadline);
      return sortFilter.value === 'deadline-desc' ? -difference : difference;
    });

    Object.keys(sections).forEach(function (key) {
      sections[key].grid.replaceChildren();
    });
    shown.forEach(function (item) {
      sections[sectionFor(item)].grid.appendChild(createCard(item));
    });
    Object.keys(sections).forEach(function (key) {
      sections[key].section.hidden = sections[key].grid.childElementCount === 0;
    });

    count.textContent = shown.length + (shown.length === 1 ? ' currently open scholarship' : ' currently open scholarships');
    noResults.hidden = shown.length !== 0;
  }

  [yearFilter, identityFilter, sortFilter].forEach(function (control) {
    control.addEventListener('change', render);
  });
  searchFilter.addEventListener('input', render);
  reset.addEventListener('click', function () {
    yearFilter.value = 'all';
    identityFilter.value = 'all';
    sortFilter.value = 'deadline-asc';
    searchFilter.value = '';
    render();
  });

  fetch('scholarships.json')
    .then(function (response) {
      if (!response.ok) throw new Error('Scholarship data request failed');
      return response.json();
    })
    .then(function (items) {
      scholarships = items;
      render();
    })
    .catch(function () {
      count.textContent = 'Scholarships unavailable';
      loadError.hidden = false;
    });
}());
