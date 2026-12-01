/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import ChartPanelColorSettings from './chart-panel-color-settings';

/**
 * Axis Styles color pickers for one axis: axis stroke, grid stroke, and tick
 * label text fill. The inspector and the wizard share this component.
 *
 * @param {Object}   props
 * @param {string}   props.axisKey                  `independentAxis` or `dependentAxis`.
 * @param {Object}   props.axis                     Axis attributes for the current viewport.
 * @param {Function} props.updateAttributeForDevice Viewport-aware attribute writer.
 */
export default function AxisStyleColorSettings({
	axisKey,
	axis,
	updateAttributeForDevice,
}) {
	const setAxisValue = (key, nextValue) =>
		updateAttributeForDevice(axisKey, {
			[key]: { ...axis[key], ...nextValue },
		});

	return (
		<ChartPanelColorSettings
			__experimentalHasMultipleOrigins
			__experimentalIsRenderedInSidebar
			title={__('Axis Styles')}
			initialOpen
			colorSettings={[
				{
					value: axis.axis?.stroke,
					onChange: (value) =>
						setAxisValue('axis', { stroke: value ?? '' }),
					label: __('Axis Stroke'),
				},
				{
					value: axis.grid?.stroke,
					onChange: (value) =>
						setAxisValue('grid', { stroke: value ?? '' }),
					label: __('Grid Stroke'),
					contrast: false,
				},
				{
					value: axis.tickLabels?.fill,
					onChange: (value) =>
						setAxisValue('tickLabels', { fill: value ?? '' }),
					label: __('Text Fill'),
					contrast: 'text',
				},
			]}
		/>
	);
}
