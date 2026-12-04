import html2canvas from 'html2canvas';

const CAPTURE_SCALE = 2;
const SVG_NS = 'http://www.w3.org/2000/svg';
const SVG_TEXT = 'svg text, svg tspan';
const CSS_URL = /url\((['"]?)([^'")]+)\1\)/g;
const FONT_PROPERTIES = [
	'font-family',
	'font-size',
	'font-weight',
	'font-style',
	'letter-spacing',
];

function unquote(value) {
	return value.trim().replace(/^['"]|['"]$/g, '');
}

function familiesUsedBySvgText(root) {
	const view = root.ownerDocument.defaultView;
	const families = new Set();
	root.querySelectorAll(SVG_TEXT).forEach((node) => {
		view.getComputedStyle(node)
			.getPropertyValue('font-family')
			.split(',')
			.forEach((family) => families.add(unquote(family).toLowerCase()));
	});
	return families;
}

function faceFamily(face) {
	const match = face.match(/font-family\s*:\s*([^;}]+)/i);
	return match ? unquote(match[1]).toLowerCase() : null;
}

function withAbsoluteUrls(face, base) {
	return face.replace(
		CSS_URL,
		(match, quote, url) => `url("${new URL(url, base).href}")`
	);
}

// Every browser that runs the editor reads woff2, so the other formats in a
// face would only add to the size of each captured SVG.
function preferWoff2(face) {
	return face.replace(/(src\s*:\s*)([^;}]+)/i, (match, prefix, sources) => {
		const woff2 = sources
			.split(/,(?=\s*(?:url|local)\()/)
			.find((source) => /format\(\s*['"]?woff2['"]?\s*\)/i.test(source));
		return woff2 ? `${prefix}${woff2.trim()}` : match;
	});
}

function readableRules(sheet) {
	try {
		return Array.from(sheet.cssRules);
	} catch {
		return null;
	}
}

// Typekit serves its CSS from another origin without `crossorigin`, so the
// page cannot read its rules. The CSS allows CORS, so fetch a copy instead.
async function fetchedFontFaces(href) {
	try {
		const response = await fetch(href, { mode: 'cors' });
		if (!response.ok) {
			return [];
		}
		return (await response.text()).match(/@font-face\s*\{[^}]*\}/g) ?? [];
	} catch {
		return [];
	}
}

async function fontFacesIn(sheet, doc) {
	const base = sheet.href || doc.baseURI;
	const rules = readableRules(sheet);
	let faces = [];
	if (rules) {
		faces = rules
			.map((rule) => rule.cssText)
			.filter((text) => text.startsWith('@font-face'));
	} else if (sheet.href) {
		faces = await fetchedFontFaces(sheet.href);
	}
	return faces.map((face) => withAbsoluteUrls(preferWoff2(face), base));
}

async function dataUrl(url) {
	const response = await fetch(url, { mode: 'cors' });
	if (!response.ok) {
		throw new Error(`Could not load font ${url}`);
	}
	const blob = await response.blob();
	return new Promise((resolve, reject) => {
		const reader = new window.FileReader();
		reader.onload = () => resolve(reader.result);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(blob);
	});
}

// A face that cannot be loaded is dropped, so that label falls back to
// another font instead of failing the whole capture.
async function inlineFontFiles(face) {
	const urls = Array.from(face.matchAll(CSS_URL), (match) => match[2]);
	try {
		let inlined = face;
		for (const url of urls) {
			inlined = inlined.split(url).join(await dataUrl(url));
		}
		return inlined;
	} catch {
		return null;
	}
}

/**
 * Build `@font-face` CSS for the fonts that an element's SVG text uses.
 *
 * The fonts are inlined as data URLs, because an SVG drawn as an image cannot
 * load external files.
 *
 * @param {HTMLElement} root Element that holds the chart SVG.
 * @return {Promise<string>} CSS for `embedSvgFonts`.
 */
async function loadSvgFontCss(root) {
	const doc = root.ownerDocument;
	const families = familiesUsedBySvgText(root);
	const faces = (
		await Promise.all(
			Array.from(doc.styleSheets).map((sheet) => fontFacesIn(sheet, doc))
		)
	)
		.flat()
		.filter((face) => families.has(faceFamily(face)));

	const inlined = await Promise.all(faces.map(inlineFontFiles));
	return inlined.filter(Boolean).join('\n');
}

/**
 * Reset CSS `zoom` on an element and its ancestors.
 *
 * The wizard preview card uses `zoom` to fit the chart in the pane.
 * html2canvas does not support `zoom`: it draws text at the unzoomed size in
 * zoomed boxes, so words overlap, SVG labels grow, and pseudo-element content
 * is lost. Use this on the html2canvas clone so the capture draws the chart at
 * its real size.
 *
 * @param {HTMLElement} element Cloned element that html2canvas will draw.
 */
function clearCssZoom(element) {
	const view = element.ownerDocument.defaultView;
	for (let node = element; node; node = node.parentElement) {
		const zoom = view.getComputedStyle(node).getPropertyValue('zoom');
		if (zoom && zoom !== '1' && zoom !== 'normal') {
			node.style.setProperty('zoom', '1');
		}
	}
}

/**
 * Make SVG text keep its fonts when html2canvas draws the SVG as an image.
 *
 * html2canvas serializes each SVG into an image. An SVG image cannot see the
 * page stylesheets or its web fonts, so labels fall back to a default font
 * and size. This writes the computed font onto each text node and adds the
 * font faces to each SVG.
 *
 * @param {HTMLElement} root    Cloned element that html2canvas will draw.
 * @param {string}      fontCss `@font-face` rules with fonts as data URLs.
 */
function embedSvgFonts(root, fontCss) {
	const view = root.ownerDocument.defaultView;

	root.querySelectorAll(SVG_TEXT).forEach((node) => {
		const computed = view.getComputedStyle(node);
		FONT_PROPERTIES.forEach((property) => {
			const value = computed.getPropertyValue(property);
			if (value) {
				node.style.setProperty(property, value);
			}
		});
	});

	if (!fontCss) {
		return;
	}
	root.querySelectorAll('svg').forEach((svg) => {
		const style = root.ownerDocument.createElementNS(SVG_NS, 'style');
		style.textContent = fontCss;
		svg.insertBefore(style, svg.firstChild);
	});
}

/**
 * Render a DOM element to a PNG blob in the browser.
 *
 * @param {HTMLElement|null} element Element to capture.
 * @return {Promise<Blob>} PNG image of the element.
 */
export async function captureElementPng(element) {
	if (!element) {
		throw new Error('Nothing to capture.');
	}

	const fontCss = await loadSvgFontCss(element);
	const canvas = await html2canvas(element, {
		scale: CAPTURE_SCALE,
		backgroundColor: '#ffffff',
		useCORS: true,
		logging: false,
		onclone: (clonedDocument, clonedElement) => {
			clearCssZoom(clonedElement);
			embedSvgFonts(clonedElement, fontCss);
		},
	});

	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) {
				resolve(blob);
				return;
			}
			reject(new Error('Could not create a PNG from the capture.'));
		}, 'image/png');
	});
}
