/**
 * Roving-focus keyboard support for wizard tablists (WAI-ARIA tabs pattern).
 *
 * @param {string}   key      KeyboardEvent.key.
 * @param {string[]} tabIds   Tab IDs in visual order.
 * @param {string}   activeId Currently selected tab ID.
 * @return {string|null} The tab ID focus should move to, or null when the key is not handled.
 */
export function getNextTabId(key, tabIds, activeId) {
	const index = tabIds.indexOf(activeId);
	if (index === -1) {
		return null;
	}
	switch (key) {
		case 'ArrowRight':
			return tabIds[(index + 1) % tabIds.length];
		case 'ArrowLeft':
			return tabIds[(index - 1 + tabIds.length) % tabIds.length];
		case 'Home':
			return tabIds[0];
		case 'End':
			return tabIds[tabIds.length - 1];
		default:
			return null;
	}
}

/**
 * Moves selection and DOM focus for a keydown on a `role="tab"` element.
 * The enclosing `role="tablist"` must render its tabs in the order of `tabIds`.
 *
 * @param {KeyboardEvent} event            Keydown event from a tab.
 * @param {Object}        options
 * @param {string[]}      options.tabIds   Tab IDs in visual order.
 * @param {string}        options.activeId Currently selected tab ID.
 * @param {Function}      options.onSelect Receives the next tab ID.
 */
export function handleTabKeyDown(event, { tabIds, activeId, onSelect }) {
	const nextId = getNextTabId(event.key, tabIds, activeId);
	if (!nextId) {
		return;
	}
	event.preventDefault();
	const tabs = event.currentTarget
		.closest('[role="tablist"]')
		?.querySelectorAll('[role="tab"]');
	tabs?.[tabIds.indexOf(nextId)]?.focus();
	onSelect(nextId);
}
