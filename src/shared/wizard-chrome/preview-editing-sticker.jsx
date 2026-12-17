/**
 * Corner flag on the chart preview while a non-default viewport is selected
 * for editing. Desktop writes the base attributes, so the flag stays hidden.
 *
 * When `onOpenOverrides` and a positive `overrideCount` are supplied, the flag
 * becomes an interactive trigger for the Viewport Overrides summary popover.
 */
import { __, _n, sprintf } from '@wordpress/i18n';

import { PREVIEW_VIEWPORTS } from './preview-viewport-toggle';

/**
 * @param {Object}        props
 * @param {string}        props.viewport          `'desktop'` | `'tablet'` | `'mobile'`.
 * @param {number}        [props.overrideCount]   Number of active overrides for `viewport`.
 * @param {Function|null} [props.onOpenOverrides] Toggle handler for the overrides popover.
 * @param {boolean}       [props.isOverridesOpen] Whether the overrides popover is open.
 * @param {Function|null} [props.anchorRef]       Ref callback for anchoring the popover.
 * @return {import('react').ReactNode} The flag, or null on the base view.
 */
export default function PreviewEditingSticker({
	viewport,
	overrideCount = 0,
	onOpenOverrides = null,
	isOverridesOpen = false,
	anchorRef = null,
}) {
	const match = PREVIEW_VIEWPORTS.find((item) => item.value === viewport);
	if (!match || match.value === 'desktop') {
		return null;
	}

	const baseLabel = sprintf(
		// translators: %s: lowercase viewport name, such as tablet or mobile.
		__('Editing %s attributes', 'prc-chart-builder'),
		match.label.toLowerCase()
	);

	if (typeof onOpenOverrides === 'function' && overrideCount > 0) {
		const countLabel = sprintf(
			// translators: %d: number of overrides on this viewport.
			_n(
				'%d override',
				'%d overrides',
				overrideCount,
				'prc-chart-builder'
			),
			overrideCount
		);

		return (
			<button
				ref={anchorRef}
				type="button"
				className="prc-chart-wizard__viewport-sticker is-interactive"
				aria-expanded={isOverridesOpen}
				aria-haspopup="dialog"
				onClick={onOpenOverrides}
			>
				<span>{baseLabel}</span>
				<span aria-hidden="true">·</span>
				<span>{countLabel}</span>
				<span
					className="prc-chart-wizard__viewport-sticker-caret"
					aria-hidden="true"
				>
					▾
				</span>
			</button>
		);
	}

	return (
		<div className="prc-chart-wizard__viewport-sticker" role="status">
			{baseLabel}
		</div>
	);
}
