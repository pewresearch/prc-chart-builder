const COPIED_CLASS = 'is-copied';
const COPIED_MS = 1500;

function copyText(text) {
	if (window.navigator.clipboard?.writeText) {
		return window.navigator.clipboard.writeText(text);
	}
	const field = document.createElement('textarea');
	field.value = text;
	field.setAttribute('readonly', '');
	field.style.position = 'absolute';
	field.style.left = '-9999px';
	document.body.appendChild(field);
	field.select();
	document.execCommand('copy');
	field.remove();
	return Promise.resolve();
}

document.addEventListener('click', (event) => {
	const link = event.target.closest(
		'.wp-block-prc-chart-builder-chart-index__link'
	);
	if (!link) {
		return;
	}

	event.preventDefault();
	const url = new URL(link.getAttribute('href'), window.location.href);

	copyText(url.href).then(() => {
		link.classList.add(COPIED_CLASS);
		window.setTimeout(() => link.classList.remove(COPIED_CLASS), COPIED_MS);
	});
});
