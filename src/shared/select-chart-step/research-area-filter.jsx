/**
 * Research area filter above the Step 1 template grid.
 *
 * "All research areas" is the default. A chosen area is a strict match, so an
 * area with no templates for the selected chart type gets a message and a
 * one-click reset.
 */
import { Button, SelectControl } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Off until enough templates are tagged with a research area to make the
 * filter useful. Flip to true to show it in Step 1.
 */
export const SHOW_RESEARCH_AREA_FILTER = false;

/**
 * @param {Object}                           props
 * @param {{ slug: string, name: string }[]} props.researchAreas  Areas used by any template.
 * @param {string}                           props.value          Chosen area slug, '' for all.
 * @param {Function}                         props.onChange       Receives an area slug, '' for all.
 * @param {string}                           props.chartTypeLabel Selected chart type label.
 * @param {number}                           props.visibleCount   Templates the grid shows for the filter.
 * @param {number}                           props.typeTotal      Templates of the type across all areas.
 * @param {boolean}                          [props.enabled]      Show the filter. Defaults to SHOW_RESEARCH_AREA_FILTER.
 * @return {import('react').ReactNode} Filter row, or null when hidden or no area exists.
 */
export default function ResearchAreaFilter({
	researchAreas,
	value,
	onChange,
	chartTypeLabel,
	visibleCount,
	typeTotal,
	enabled = SHOW_RESEARCH_AREA_FILTER,
}) {
	if (!enabled || !researchAreas.length) {
		return null;
	}

	const chosenArea = researchAreas.find((area) => area.slug === value);
	const showEmptyState = chosenArea && visibleCount === 0 && typeTotal > 0;

	return (
		<div className="prc-chart-modal__research-area-filter">
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				className="prc-chart-modal__research-area-select"
				label={__('Research area', 'prc-chart-builder')}
				value={value}
				options={[
					{
						value: '',
						label: __('All research areas', 'prc-chart-builder'),
					},
					...researchAreas.map((area) => ({
						value: area.slug,
						label: area.name,
					})),
				]}
				onChange={(slug) => onChange(slug)}
			/>
			{showEmptyState && (
				<p className="prc-chart-modal__research-area-empty">
					{sprintf(
						/* translators: 1: research area name, 2: chart type label. */
						__(
							'No %1$s templates for %2$s yet.',
							'prc-chart-builder'
						),
						chosenArea.name,
						chartTypeLabel
					)}{' '}
					<Button variant="link" onClick={() => onChange('')}>
						{sprintf(
							/* translators: %d: number of templates for the chart type. */
							__(
								'Show all research areas (%d)',
								'prc-chart-builder'
							),
							typeTotal
						)}
					</Button>
				</p>
			)}
		</div>
	);
}
