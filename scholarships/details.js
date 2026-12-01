(function () {
  var params = new URLSearchParams(window.location.search);
  var id = params.get('id');
  var error = document.getElementById('detailError');
  var content = document.getElementById('scholarshipDetails');

  fetch('scholarships.json')
    .then(function (response) {
      if (!response.ok) throw new Error('Scholarship data request failed');
      return response.json();
    })
    .then(function (items) {
      var item = items.find(function (entry) { return entry.id === id; });
      if (!item) throw new Error('Scholarship not found');

      document.title = item.name + ' | Scholarship Details';
      document.getElementById('scholarshipName').textContent = item.name;
      document.getElementById('scholarshipIntro').textContent = item.description;
      document.getElementById('scholarshipDeadline').textContent = item.deadlineDisplay;
      document.getElementById('sourceChecked').textContent = 'Information checked against the listed source on ' + item.sourceChecked + '. Verify current details on the official page.';
      document.getElementById('officialLink').href = item.link;

      var applyLink = document.getElementById('applyLink');
      applyLink.href = item.applyLink || item.link;
      if (!String(applyLink.href).startsWith('mailto:')) {
        applyLink.target = '_blank';
        applyLink.rel = 'noopener';
      }

      var list = document.getElementById('eligibilityList');
      item.requirements.forEach(function (requirement) {
        var entry = document.createElement('li');
        entry.textContent = requirement;
        list.appendChild(entry);
      });
      content.hidden = false;
    })
    .catch(function () {
      document.getElementById('scholarshipName').textContent = 'Scholarship not found';
      error.hidden = false;
    });
}());
