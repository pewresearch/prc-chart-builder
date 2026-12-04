/**
 * Shared chart template library fetch + filter for Select Chart (admin wizard
 * + CPT shell).
 *
 * Templates are cached at module scope for the lifetime of the admin/editor
 * page so remounting the wizard (modal close/reopen, library ↔ create) does
 * not refetch. Call {@link invalidateChartTemplatesCache} after creating or
 * updating a chart template in-session.
 *
 * Template content stays an unparsed string. Cards render the stored preview
 * image, and only the template the user picks is parsed.
 */
import { useEffect, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const INDEX_STORAGE_KEY = 'prcChartBuilderTemplateIndex';

/**
 * @typedef {Object} TemplateIndex
 * @property {Object[]}                         templates     Template rows.
 * @property {Object.<string, number>}          counts        Template count per chart type slug.
 * @property {{ slug: string, name: string }[]} researchAreas Research areas used by any template.
 * @property {string}                           version       Server version hash.
 */

/** @type {null|TemplateIndex} */
let indexCache = null;
/** @type {Promise<TemplateIndex>|null} */
let indexInflight = null;

/**
 * Drop the in-memory template library so the next consumer refetches.
 */
export function invalidateChartTemplatesCache() {
	indexCache = null;
	indexInflight = null;
	try {
		window.sessionStorage.removeItem(INDEX_STORAGE_KEY);
	} catch (_) {
		// sessionStorage unavailable.
	}
}

/**
 * @return {boolean} Whether a successful index fetch is already cached.
 */
export function hasChartTemplatesCache() {
	return indexCache !== null;
}

/**
 * @return {{ restUrl: string, nonce: string }} REST base URL and nonce.
 */
function getRestConfig() {
	const restUrl = (window?.prcChartBuilderLibrary?.restUrl || '').replace(
		/\/$/,
		''
	);
	const nonce = window?.prcChartBuilderLibrary?.nonce || '';
	return { restUrl, nonce };
}

/**
 * @param {string} url
 * @param {Object} headers
 * @return {Promise<{ data: *, response: Response }>} Parsed JSON and response.
 */
async function fetchJson(url, headers) {
	const response = await fetch(url, { headers });
	if (!response.ok) {
		let message = `${response.status} ${response.statusText}`;
		try {
			const body = await response.json();
			if (body?.message) {
				message = `${message} — ${body.message}`;
			}
		} catch (_) {
			// Non-JSON error body; ignore.
		}
		const err = new Error(`${message} (${url})`);
		err.status = response.status;
		throw err;
	}
	return { data: await response.json(), response };
}

/**
 * Read index from sessionStorage when version matches.
 *
 * @param {string} version Server version hash.
 * @return {TemplateIndex|null} Cached index or null when stale/missing.
 */
function readIndexFromSession(version) {
	try {
		const raw = window.sessionStorage.getItem(INDEX_STORAGE_KEY);
		if (!raw) {
			return null;
		}
		const parsed = JSON.parse(raw);
		if (parsed?.version === version && parsed?.templates) {
			return parsed;
		}
	} catch (_) {
		// Ignore parse / storage errors.
	}
	return null;
}

/**
 * Persist index to sessionStorage.
 *
 * @param {TemplateIndex} index Index payload.
 */
function writeIndexToSession(index) {
	try {
		window.sessionStorage.setItem(INDEX_STORAGE_KEY, JSON.stringify(index));
	} catch (_) {
		// sessionStorage unavailable or quota exceeded.
	}
}

/**
 * Fetch the template library (metadata + content) from the custom REST endpoint.
 *
 * @return {Promise<TemplateIndex>} Template index payload.
 */
async function fetchTemplateIndex() {
	const { restUrl, nonce } = getRestConfig();
	if (!restUrl) {
		throw new Error(
			__('Chart builder REST URL is not available.', 'prc-chart-builder')
		);
	}

	const headers = { 'X-WP-Nonce': nonce };
	const { data } = await fetchJson(
		`${restUrl}/prc-chart-builder/v1/chart-templates`,
		headers
	);

	const index = {
		templates: Array.isArray(data?.templates) ? data.templates : [],
		counts:
			data?.counts && typeof data.counts === 'object' ? data.counts : {},
		researchAreas: Array.isArray(data?.researchAreas)
			? data.researchAreas
			: [],
		version: typeof data?.version === 'string' ? data.version : '',
	};

	const fromSession = readIndexFromSession(index.version);
	if (fromSession) {
		return fromSession;
	}

	writeIndexToSession(index);
	return index;
}

/**
 * Fetch (or return cached) chart template index.
 *
 * @return {Promise<TemplateIndex>} Template index payload.
 */
export function loadChartTemplatesLibrary() {
	if (indexCache) {
		return Promise.resolve(indexCache);
	}
	if (indexInflight) {
		return indexInflight;
	}

	indexInflight = fetchTemplateIndex()
		.then((result) => {
			indexCache = result;
			indexInflight = null;
			return result;
		})
		.catch((err) => {
			indexInflight = null;
			throw err;
		});

	return indexInflight;
}

/**
 * Warm the cache without waiting (fire-and-forget). Safe to call early on
 * admin/editor boot so the wizard opens against a hot cache.
 */
export function prefetchChartTemplatesLibrary() {
	loadChartTemplatesLibrary().catch(() => {
		// Prefetch failures are surfaced when a consumer actually needs data.
	});
}

/**
 * Map a template index row to a wizard picker item. The content stays an
 * unparsed string so a long template list costs no upfront block parsing.
 *
 * @param {Object} row Template row from the index endpoint.
 * @return {Object} DataViews item.
 */
export function mapTemplateRowToPickerItem(row) {
	return {
		name: `chart-template-${row.id}`,
		title: row.title || '',
		description: row.excerpt || '',
		content: row.content || '',
		previewUrl: row.previewUrl || '',
		previewFullUrl: row.previewFullUrl || '',
	};
}

/**
 * Narrow index rows to one chart type and, optionally, one research area.
 * A research area is a strict match, so untagged templates drop out.
 *
 * @param {Object[]} rows         Template rows in index order.
 * @param {string}   typeSlug     Chart type slug.
 * @param {string}   researchArea Research area slug, or '' for all areas.
 * @return {{ templates: Object[], typeTotal: number }} Matching rows and the
 *         count of rows for the type across every research area.
 */
export function selectTemplatesForType(rows, typeSlug, researchArea) {
	if (!typeSlug) {
		return { templates: [], typeTotal: 0 };
	}

	const ofType = rows.filter((row) => row.typeSlug === typeSlug);
	const templates = researchArea
		? ofType.filter((row) =>
				(row.researchAreas || []).some(
					(area) => area.slug === researchArea
				)
			)
		: ofType;

	return { templates, typeTotal: ofType.length };
}

/**
 * Load published chart templates, expose per-type counts and research areas,
 * and filter the list by the selected chart type and research area.
 *
 * The research area lives in this hook, so it survives switching chart types.
 *
 * @param {Object|null} selectedType Chart type term (`{ slug, label }`) or null.
 * @return {{
 *   templates: Object[],
 *   templatesLoading: boolean,
 *   templatesError: string|null,
 *   templateCounts: Object.<string, number>,
 *   researchAreas: { slug: string, name: string }[],
 *   researchArea: string,
 *   setResearchArea: Function,
 *   typeTotal: number,
 * }} Hook state for the template library UI.
 */
export default function useChartTemplates(selectedType) {
	const [index, setIndex] = useState(() => indexCache);
	const [templatesLoading, setTemplatesLoading] = useState(
		() => !hasChartTemplatesCache()
	);
	const [templatesError, setTemplatesError] = useState(null);
	const [researchArea, setResearchArea] = useState('');

	useEffect(() => {
		let cancelled = false;

		if (!hasChartTemplatesCache()) {
			setTemplatesLoading(true);
		}

		loadChartTemplatesLibrary()
			.then((result) => {
				if (cancelled) {
					return;
				}
				setIndex(result);
				setTemplatesError(null);
			})
			.catch((err) => {
				if (cancelled) {
					return;
				}
				// eslint-disable-next-line no-console
				console.error(
					'[prc-chart-builder] Failed to load template library:',
					err
				);
				setTemplatesError(
					err?.message ||
						__(
							'Failed to load the template library.',
							'prc-chart-builder'
						)
				);
			})
			.finally(() => {
				if (!cancelled) {
					setTemplatesLoading(false);
				}
			});

		return () => {
			cancelled = true;
		};
	}, []);

	const { templates, typeTotal } = useMemo(() => {
		const selected = selectTemplatesForType(
			index?.templates || [],
			selectedType?.slug || '',
			researchArea
		);
		return {
			templates: selected.templates.map(mapTemplateRowToPickerItem),
			typeTotal: selected.typeTotal,
		};
	}, [index, selectedType, researchArea]);

	return {
		templates,
		templatesLoading,
		templatesError,
		templateCounts: index?.counts || {},
		researchAreas: index?.researchAreas || [],
		researchArea,
		setResearchArea,
		typeTotal,
	};
}
