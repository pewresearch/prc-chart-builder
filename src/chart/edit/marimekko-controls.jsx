/**
 * Marimekko chart inspector controls.
 */
import {
	SelectControl,
	__experimentalVStack as VStack,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { PanelDescription, StyledLabel } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function MarimekkoControls({
	attributes,
	setAttributes,
	curated = false,
	initialOpen,
}) {
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const marimekko = getCurrentValue('marimekko') || {};
	const orientation =
		getCurrentValue('layout', 'orientation') === 'horizontal'
			? 'horizontal'
			: 'vertical';
	const { availableCategories = [] } = attributes.io || {};

	const stackModeOptions = [
		{ value: 'percent', label: __('Share of column (100%)') },
		{ value: 'value', label: __('Value (bar mekko)') },
	];

	const widthOptions = [
		{ value: '', label: __('Sum of the series values') },
		...availableCategories.map((column) => ({
			value: column,
			label: column,
		})),
	];

	const update = (updates) => updateAttributeForDevice('marimekko', updates);

	const dependentAxis = attributes.dependentAxis || {};
	// One setAttributes call: the chart wizard merges each call into the
	// attributes it rendered with, so a second call would drop the first.
	const changeStackMode = (stackMode) => {
		const next = {
			marimekko: { ...attributes.marimekko, stackMode },
		};
		// The percent unit only reads right on a 0-100% axis.
		if (stackMode === 'value' && dependentAxis.tickUnit === '%') {
			next.dependentAxis = { ...dependentAxis, tickUnit: '' };
		}
		if (stackMode === 'percent' && !dependentAxis.tickUnit) {
			next.dependentAxis = {
				...dependentAxis,
				tickUnit: '%',
				tickUnitPosition: 'end',
			};
		}
		setAttributes(next);
	};

	return (
		<FocusedPanelBody
			panelId="marimekko"
			title={__('Marimekko configuration')}
			initialOpen={initialOpen}
		>
			<VStack spacing={4}>
				{curated && (
					<>
						<SelectControl
							__next40pxDefaultSize
							label={__('Orientation')}
							value={orientation}
							options={[
								{ value: 'vertical', label: __('Vertical') },
								{
									value: 'horizontal',
									label: __('Horizontal'),
								},
							]}
							onChange={(value) =>
								updateAttributeForDevice('layout', {
									orientation: value,
								})
							}
						/>
						{viewportChips('layout', 'orientation')}
					</>
				)}
				<SelectControl
					__next40pxDefaultSize
					label={__('Column Width')}
					help={__(
						'The table column that sets how wide each column is. Leave it on the sum to size each column by its series values.'
					)}
					value={marimekko.widthKey ?? ''}
					options={widthOptions}
					onChange={(value) => update({ widthKey: value || null })}
				/>
				{viewportChips('marimekko', 'widthKey')}

				<SelectControl
					__next40pxDefaultSize
					label={__('Column Height')}
					help={__(
						'Share of column stretches every column to the full height. Value draws heights from the values on the dependent axis, so columns end at different heights.'
					)}
					value={marimekko.stackMode ?? 'percent'}
					options={stackModeOptions}
					onChange={changeStackMode}
				/>

				<PanelDescription>
					<StyledLabel>Spacing</StyledLabel>
				</PanelDescription>

				<NumberControl
					isDragEnabled={false}
					label={__('Column Gap (px)')}
					help={__('Space between neighbouring columns.')}
					withInputField
					min={0}
					max={20}
					step={1}
					value={marimekko.columnGap ?? 2}
					onChange={(value) =>
						update({
							columnGap: formatNum(value, 'integer'),
						})
					}
				/>
				{viewportChips('marimekko', 'columnGap')}

				<NumberControl
					isDragEnabled={false}
					label={__('Segment Gap (px)')}
					help={__('Space between the segments within a column.')}
					withInputField
					min={0}
					max={20}
					step={1}
					value={marimekko.segmentGap ?? 2}
					onChange={(value) =>
						update({
							segmentGap: formatNum(value, 'integer'),
						})
					}
				/>
				{viewportChips('marimekko', 'segmentGap')}
			</VStack>
		</FocusedPanelBody>
	);
}

export default MarimekkoControls;
