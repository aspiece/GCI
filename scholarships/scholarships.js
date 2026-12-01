(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('.scholarship-card'));
  var filters = {
    year: document.getElementById('yearFilter'),
    major: document.getElementById('majorFilter'),
    location: document.getElementById('locationFilter'),
    identity: document.getElementById('identityFilter'),
    category: document.getElementById('categoryFilter'),
    search: document.getElementById('searchFilter')
  };
  var count = document.getElementById('resultCount');
  var noResults = document.getElementById('noResults');
  var reset = document.getElementById('resetFilters');

  function hasFilterValue(card, attribute, value) {
    if (value === 'all') return true;
    return (card.dataset[attribute] || '').split(/\s+/).includes(value);
  }

  function applyFilters() {
    var query = filters.search.value.trim().toLowerCase();
    var visible = 0;

    cards.forEach(function (card) {
      var matches =
        hasFilterValue(card, 'year', filters.year.value) &&
        hasFilterValue(card, 'major', filters.major.value) &&
        hasFilterValue(card, 'location', filters.location.value) &&
        hasFilterValue(card, 'identity', filters.identity.value) &&
        hasFilterValue(card, 'category', filters.category.value) &&
        (!query || card.textContent.toLowerCase().includes(query));

      card.hidden = !matches;
      if (matches) visible += 1;
    });

    count.textContent = visible + (visible === 1 ? ' resource' : ' resources');
    noResults.hidden = visible !== 0;
  }

  Object.keys(filters).forEach(function (key) {
    filters[key].addEventListener(key === 'search' ? 'input' : 'change', applyFilters);
  });

  reset.addEventListener('click', function () {
    Object.keys(filters).forEach(function (key) {
      if (key === 'search') filters[key].value = '';
      else filters[key].value = 'all';
    });
    applyFilters();
  });

  applyFilters();
}());
