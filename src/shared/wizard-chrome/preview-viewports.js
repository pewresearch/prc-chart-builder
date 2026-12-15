/**
 * Canvas widths for the Preview Chart viewport toggle, and the CSS custom
 * properties that apply them to the preview pane. Kept free of component
 * imports so the mapping can be unit tested on its own.
 */
import { __, sprintf } from '@wordpress/i18n';

import { VIEWPORT_BREAKPOINTS } from '../../chart/utils/view-helpers';

/**
 * Horizontal padding of the preview card, which sits between the pane's canvas
 * width and the width the chart actually gets. Mirrors the `padding: 16px` on
 * `.wp-block-prc-chart-builder-controller` in controller/style.scss.
 */
export const PREVIEW_CARD_PADDING = 32;

/** Narrowest canvas worth previewing. */
export const PREVIEW_MIN_WIDTH = 240;

/**
 * Preset canvas widths for the preview toggle: tablet sits one px below
 * Gutenberg's tablet→desktop (782) threshold, while mobile uses a realistic
 * phone width (380px) so charts are designed small and grow up to 479px.
 */
export const PREVIEW_VIEWPORT_WIDTHS = {
	desktop: null,
	tablet: 781,
	mobile: 380,
};

/** Narrowest canvas that counts as Desktop (Gutenberg's tablet→desktop). */
const DESKTOP_MIN_WIDTH = VIEWPORT_BREAKPOINTS.medium;

/**
 * The viewport whose settings a canvas of this width shows on the site.
 *
 * @param {number} width Canvas width in px.
 * @return {string} `'desktop'` | `'tablet'` | `'mobile'`.
 */
export function getPreviewViewportForWidth(width) {
	if (width < VIEWPORT_BREAKPOINTS.mobile) {
		return 'mobile';
	}
	return width < DESKTOP_MIN_WIDTH ? 'tablet' : 'desktop';
}

/**
 * Every viewport resolves to a definite width. A shrink-to-fit card would
 * settle at whatever the chart last rendered, which caps the preview at the
 * pane width and leaves wide charts unable to reach their authored size.
 *
 * @param {string}      viewport      `'desktop'` | `'tablet'` | `'mobile'`.
 * @param {number|null} [customWidth] Hand-picked canvas width, if any.
 * @param {number|null} [fullWidth]   Canvas width that renders the chart at
 *                                    its authored `layout.width`. Desktop
 *                                    uses it, and no viewport is wider.
 * @return {Object} Inline style for the preview pane.
 */
export function getPreviewViewportStyle(
	viewport,
	customWidth = null,
	fullWidth = null
) {
	const requested =
		customWidth || PREVIEW_VIEWPORT_WIDTHS[viewport] || fullWidth;
	// The chart never draws wider than its layout.width, so a wider card
	// only adds margin and makes the chart look smaller than on Desktop.
	const width =
		requested && fullWidth ? Math.min(requested, fullWidth) : requested;

	return {
		'--prc-chart-preview-width': width ? `${width}px` : 'max-content',
	};
}

/**
 * Help under Preview size. It explains that the size only previews the chart.
 *
 * @param {number} chartWidth Chart `layout.width` in pixels.
 * @return {string} Explainer for the preview size control.
 */
export function getPreviewSizeHelp(chartWidth) {
	return sprintf(
		/* translators: %d: chart width in pixels. */
		__(
			"This chart's max width is set to %dpx. Preview size shows how this chart will render on various devices.",
			'prc-chart-builder'
		),
		chartWidth
	);
}

/**
 * Range of canvas widths worth offering for a chart: up to its own width cap,
 * and always far enough to reach the Desktop breakpoint.
 *
 * @param {number} chartWidth The chart's `layout.width`.
 * @return {{min: number, max: number, chartWidth: number}} Inclusive slider
 *                                                         bounds, and the cap.
 */
export function getPreviewWidthRange(chartWidth) {
	const max = Math.max(chartWidth + PREVIEW_CARD_PADDING, DESKTOP_MIN_WIDTH);

	return {
		min: Math.min(PREVIEW_MIN_WIDTH, max),
		max,
		chartWidth,
	};
}
