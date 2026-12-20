// Without JavaScript the complete, grouped directory remains readable.
const directory = document.querySelector('.article-directory');
const controls = directory.querySelector('.topic-controls');
const select = controls.querySelector('select');
const count = controls.querySelector('[role=status]');
const languageLink = document.querySelector('.language-switch a');
const groups = [...directory.querySelectorAll('.article-topic')];
const list = document.createElement('ul');
list.className = 'entries article-list';

for (const group of groups) {
  const heading = group.querySelector('h2');
  select.add(new Option(heading.textContent, heading.id));
  for (const card of group.querySelectorAll('li')) {
    card.dataset.topic = heading.id;
    list.append(card);
  }
  group.remove();
}

directory.append(list);
controls.hidden = false;

function showTopic(topic) {
  select.value = topic;
  if (select.selectedIndex < 0) select.value = '';
  let total = 0;
  for (const card of list.children) {
    card.hidden = select.value !== '' && card.dataset.topic !== select.value;
    if (!card.hidden) total++;
  }
  count.textContent = document.documentElement.lang === 'zh-CN'
    ? total + ' 篇'
    : total + (total === 1 ? ' article' : ' articles');
  languageLink.hash = select.value;
}

select.addEventListener('change', () => {
  const url = new URL(location.href);
  url.hash = select.value;
  history.pushState(null, '', url);
  showTopic(select.value);
});
window.addEventListener('hashchange', () => showTopic(location.hash.slice(1)));
showTopic(location.hash.slice(1));
