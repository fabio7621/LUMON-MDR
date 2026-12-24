const preference = 'mdr.language';
let language = 'zh';
try {
  if (globalThis.localStorage?.getItem(preference) === 'en') language = 'en';
} catch {
  // A local file or a private window can have storage disabled.
}

export function getLanguage() {
  return language;
}

export function setLanguage(next) {
  language = next === 'en' ? 'en' : 'zh';
  try {
    globalThis.localStorage?.setItem(preference, language);
  } catch {
    // Keep the selection for the current session.
  }
}

export function t(zh, en) {
  return language === 'en' ? en : zh;
}

// Capture the original Chinese once. Only leaf nodes have data-en, so
// changing a caption never replaces an icon, a canvas or an event listener.
export function bindPage() {
  const update = [];
  for (const node of document.querySelectorAll('[data-en]')) {
    const zh = node.textContent.trim();
    update.push(() => (node.textContent = t(zh, node.dataset.en)));
  }
  for (const node of document.querySelectorAll('[data-en-label]')) {
    const zh = node.getAttribute('aria-label');
    update.push(() => {
      const label = t(zh, node.dataset.enLabel);
      node.setAttribute('aria-label', label);
      if (node.hasAttribute('title')) node.title = label;
    });
  }
  const choices = document.querySelectorAll('[data-language]');
  return () => {
    document.documentElement.lang = t('zh-Hant-TW', 'en');
    for (const apply of update) apply();
    for (const button of choices)
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
  };
}
