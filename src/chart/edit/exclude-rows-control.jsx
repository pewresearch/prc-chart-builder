/**
 * WordPress dependencies
 */
import { FormTokenField } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import useKeepSuggestionScroll from '../../shared/curated-controls/use-keep-suggestion-scroll';

/**
 * Token field for the series to leave out. It is configured like the Color
 * palettes field: focusing it lists every series, so people pick instead of
 * typing a name to match. Typed text that is not a series is not accepted.
 * A token already excluded stays, so a series that left the data can still be
 * removed.
 *
 * @param {Object}                    props
 * @param {string[]}                  props.options  Series available to exclude.
 * @param {string[]}                  props.value    Excluded series.
 * @param {Function}                  props.onChange Called with the next excluded series.
 * @param {import('react').ReactNode} [props.help]   Help text under the field.
 */
export default function ExcludeRowsControl({ options, value, onChange, help }) {
	const fieldRef = useKeepSuggestionScroll();
	const isAllowed = (token) =>
		options.includes(token) || value.includes(token);

	return (
		<div ref={fieldRef}>
			<FormTokenField
				label={__('Exclude rows', 'prc-chart-builder')}
				value={value}
				suggestions={options}
				onChange={(tokens) => onChange(tokens.filter(isAllowed))}
				help={help}
				__experimentalValidateInput={isAllowed}
				__experimentalExpandOnFocus
				__experimentalShowHowTo={false}
				__nextHasNoMarginBottom
				__next40pxDefaultSize
			/>
		</div>
	);
}
