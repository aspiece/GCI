(function () {
  var count=document.getElementById('resultCount'), noResults=document.getElementById('noResults'), loadError=document.getElementById('loadError');
  var yearFilter=document.getElementById('yearFilter'), identityFilter=document.getElementById('identityFilter'), sortFilter=document.getElementById('sortFilter'), searchFilter=document.getElementById('searchFilter'), reset=document.getElementById('resetFilters');
  var sections={local:{section:document.getElementById('localSection'),grid:document.getElementById('localGrid')},michigan:{section:document.getElementById('michiganSection'),grid:document.getElementById('michiganGrid')},national:{section:document.getElementById('nationalSection'),grid:document.getElementById('nationalGrid')}};
  var scholarships=[];
  function matchesSelection(values,selected){return selected==='all'||(values||[]).indexOf(selected)!==-1;}
  function isCurrentlyOpen(item,now){var opens=Date.parse(item.opensAt),deadline=Date.parse(item.deadline);return Number.isFinite(opens)&&Number.isFinite(deadline)&&now>=opens&&now<=deadline;}
  function sectionFor(item){
    var locations=item.locations||[];
    if(locations.indexOf('genesee')!==-1)return 'local';
    if(locations.indexOf('national')!==-1)return 'national';
    if(locations.indexOf('michigan')!==-1)return 'michigan';
    return 'national';
  }
  function createCard(item){
    var card=document.createElement('article');card.className='scholarship-card';
    var label=document.createElement('span');label.className='category-label';label.textContent=item.provider;
    var heading=document.createElement('h2'),title=document.createElement('a');title.href='details.html?id='+encodeURIComponent(item.id);title.textContent=item.name;heading.appendChild(title);
    var deadline=document.createElement('p');deadline.className='scholarship-deadline';var strong=document.createElement('strong');strong.textContent='Deadline: ';deadline.append(strong,document.createTextNode(item.deadlineDisplay));
    var description=document.createElement('p');description.textContent=item.description;
    var heading2=document.createElement('h3');heading2.className='eligibility-summary-heading';heading2.textContent='Eligibility requirements';
    var list=document.createElement('ul');list.className='eligibility-summary';item.eligibilitySummary.forEach(function(text){var li=document.createElement('li');li.textContent=text;list.appendChild(li);});
    var actions=document.createElement('div');actions.className='card-actions';var learn=document.createElement('a');learn.className='learn-more';learn.href='details.html?id='+encodeURIComponent(item.id);learn.textContent='Learn more';var apply=document.createElement('a');apply.className='apply-now';apply.href=item.applyLink||item.link;if(!String(apply.href).startsWith('mailto:')){apply.target='_blank';apply.rel='noopener';}apply.textContent='Apply now';actions.append(learn,apply);
    card.append(label,heading,deadline,description,heading2,list,actions);return card;
  }
  function render(){
    var now=Date.now(),query=searchFilter.value.trim().toLowerCase();
    var shown=scholarships.filter(function(item){var searchable=[item.name,item.provider,item.description,item.eligibilitySummary.join(' '),item.requirements.join(' ')].join(' ').toLowerCase();return isCurrentlyOpen(item,now)&&matchesSelection(item.levels,yearFilter.value)&&matchesSelection(item.groups,identityFilter.value)&&(!query||searchable.includes(query));});
    shown.sort(function(a,b){if(sortFilter.value==='name-asc')return a.name.localeCompare(b.name);var d=Date.parse(a.deadline)-Date.parse(b.deadline);return sortFilter.value==='deadline-desc'?-d:d;});
    Object.keys(sections).forEach(function(key){sections[key].grid.replaceChildren();});shown.forEach(function(item){sections[sectionFor(item)].grid.appendChild(createCard(item));});Object.keys(sections).forEach(function(key){sections[key].section.hidden=sections[key].grid.childElementCount===0;});
    count.textContent=shown.length+(shown.length===1?' currently open scholarship':' currently open scholarships');noResults.hidden=shown.length!==0;
  }
  [yearFilter,identityFilter,sortFilter].forEach(function(control){control.addEventListener('change',render);});searchFilter.addEventListener('input',render);
  reset.addEventListener('click',function(){yearFilter.value='all';identityFilter.value='all';sortFilter.value='deadline-asc';searchFilter.value='';render();});
  fetch('scholarships.json').then(function(response){if(!response.ok)throw new Error('Scholarship data request failed');return response.json();}).then(function(items){scholarships=items;render();}).catch(function(){count.textContent='Scholarships unavailable';loadError.hidden=false;});
}());
